import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Play,
  Square,
  XCircle,
} from "lucide-react";
import { SAMPLE_INVOICES, type SampleInvoice } from "../data/sampleInvoices.ts";
import { ExtractedInvoiceSchema, type ExtractedInvoice } from "../shared/invoiceSchema.ts";
import { roundMoney, validateInvoice } from "../shared/validation.ts";
import type {
  BenchmarkFieldMatch,
  BenchmarkRowResult,
  BenchmarkSummary,
  ExtractionRecord,
} from "../types/app.ts";

interface BenchmarkViewProps {
  lastSummary: BenchmarkSummary | null;
  onSaveSummary: (summary: BenchmarkSummary) => void;
  onInspectResult: (record: ExtractionRecord) => void;
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function numbersMatch(a: number | null, b: number | null): boolean {
  if (a === null && b === null) return true;
  if (a === null || b === null) return false;
  return Math.abs(a - b) <= 0.02;
}

function compareAgainstGroundTruth(
  extracted: ExtractedInvoice,
  truth: ExtractedInvoice
): { fields: BenchmarkFieldMatch; matched: number; total: number } {
  const vendorMatch =
    normalizeText(extracted.vendor) === normalizeText(truth.vendor) ||
    (normalizeText(extracted.vendor).length > 3 &&
      normalizeText(truth.vendor).includes(normalizeText(extracted.vendor)));

  const invMatch =
    normalizeText(extracted.invoice_number) === normalizeText(truth.invoice_number);

  const dateMatch = (extracted.date ?? "") === (truth.date ?? "");
  const currencyMatch =
    extracted.currency.toUpperCase() === truth.currency.toUpperCase();

  const taxMatch =
    numbersMatch(extracted.tax, truth.tax) ||
    ((extracted.tax === null || extracted.tax === 0) &&
      (truth.tax === null || truth.tax === 0));

  const totalMatch = numbersMatch(extracted.total, truth.total);
  const lineCountMatch = extracted.line_items.length === truth.line_items.length;

  const extractedItemsSum = roundMoney(
    extracted.line_items.reduce((acc, item) => acc + item.amount, 0)
  );
  const truthItemsSum = roundMoney(
    truth.line_items.reduce((acc, item) => acc + item.amount, 0)
  );
  const lineSumMatch = Math.abs(extractedItemsSum - truthItemsSum) <= 0.02;

  const fields: BenchmarkFieldMatch = {
    vendor: vendorMatch,
    invoice_number: invMatch,
    date: dateMatch,
    currency: currencyMatch,
    tax: taxMatch,
    total: totalMatch,
    line_items_count: lineCountMatch,
    line_items_sum: lineSumMatch,
  };

  const values = Object.values(fields);
  const matched = values.filter(Boolean).length;
  return { fields, matched, total: values.length };
}

export const BenchmarkView: React.FC<BenchmarkViewProps> = ({
  lastSummary,
  onSaveSummary,
  onInspectResult,
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [progressCount, setProgressCount] = useState(0);
  const [liveRows, setLiveRows] = useState<BenchmarkRowResult[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef(false);

  const displayedRows = isRunning ? liveRows : (lastSummary?.rows ?? []);

  const runBenchmark = async () => {
    abortRef.current = false;
    setIsRunning(true);
    setErrorMsg(null);
    setProgressCount(0);
    setLiveRows([]);

    const collectedRows: BenchmarkRowResult[] = [];

    for (let i = 0; i < SAMPLE_INVOICES.length; i += 1) {
      if (abortRef.current) break;
      const sample: SampleInvoice = SAMPLE_INVOICES[i];
      setProgressCount(i + 1);

      try {
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rawText: sample.rawText }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `HTTP ${res.status}`);
        }

        const parsed = ExtractedInvoiceSchema.parse(data.invoice);
        const validation = validateInvoice(parsed);
        const comparison = compareAgainstGroundTruth(parsed, sample.groundTruth);
        const actualFlagged = validation.status === "flagged";

        const row: BenchmarkRowResult = {
          sampleId: sample.id,
          title: sample.title,
          layoutType: sample.layoutType,
          expectedFlagged: sample.expectedFlagged,
          actualFlagged,
          flagCorrect: actualFlagged === sample.expectedFlagged,
          matchedFields: comparison.matched,
          totalFields: comparison.total,
          fieldAccuracyPct: Math.round((comparison.matched / comparison.total) * 100),
          fields: comparison.fields,
          latencyMs: Number(data.latencyMs) || 0,
          extractedInvoice: parsed,
          validation,
        };
        collectedRows.push(row);
      } catch (err) {
        const fallbackEmpty: ExtractedInvoice = {
          vendor: null,
          invoice_number: null,
          date: null,
          raw_date: null,
          currency: "USD",
          line_items: [],
          subtotal: null,
          tax: null,
          discount: null,
          total: null,
          extraction_notes: null,
        };
        collectedRows.push({
          sampleId: sample.id,
          title: sample.title,
          layoutType: sample.layoutType,
          expectedFlagged: sample.expectedFlagged,
          actualFlagged: false,
          flagCorrect: false,
          matchedFields: 0,
          totalFields: 8,
          fieldAccuracyPct: 0,
          fields: {
            vendor: false,
            invoice_number: false,
            date: false,
            currency: false,
            tax: false,
            total: false,
            line_items_count: false,
            line_items_sum: false,
          },
          latencyMs: 0,
          extractedInvoice: fallbackEmpty,
          validation: validateInvoice(fallbackEmpty),
          error: (err as Error).message,
        });
        setErrorMsg((err as Error).message);
      }

      setLiveRows([...collectedRows]);
    }

    if (collectedRows.length > 0) {
      const totalMatched = collectedRows.reduce((s, r) => s + r.matchedFields, 0);
      const totalPossible = collectedRows.reduce((s, r) => s + r.totalFields, 0);
      const flagCorrectCount = collectedRows.filter((r) => r.flagCorrect).length;
      const schemaValidCount = collectedRows.filter((r) => !r.error).length;
      const totalLatency = collectedRows.reduce((s, r) => s + r.latencyMs, 0);

      const summary: BenchmarkSummary = {
        ranAt: new Date().toISOString(),
        layoutsEvaluated: collectedRows.length,
        totalLayouts: SAMPLE_INVOICES.length,
        overallFieldAccuracyPct:
          totalPossible > 0 ? Math.round((totalMatched / totalPossible) * 1000) / 10 : 0,
        mismatchDetectionPct: Math.round(
          (flagCorrectCount / collectedRows.length) * 1000
        ) / 10,
        schemaValidCount,
        avgLatencyMs: Math.round(totalLatency / collectedRows.length),
        rows: collectedRows,
      };
      onSaveSummary(summary);
    }

    setIsRunning(false);
  };

  const handleStop = () => {
    abortRef.current = true;
  };

  const activeSummary = useMemo(() => {
    if (!isRunning && lastSummary) return lastSummary;
    if (liveRows.length === 0) return null;
    const totalMatched = liveRows.reduce((s, r) => s + r.matchedFields, 0);
    const totalPossible = liveRows.reduce((s, r) => s + r.totalFields, 0);
    const flagCorrectCount = liveRows.filter((r) => r.flagCorrect).length;
    const schemaValidCount = liveRows.filter((r) => !r.error).length;
    const totalLatency = liveRows.reduce((s, r) => s + r.latencyMs, 0);
    return {
      ranAt: new Date().toISOString(),
      layoutsEvaluated: liveRows.length,
      totalLayouts: SAMPLE_INVOICES.length,
      overallFieldAccuracyPct:
        totalPossible > 0 ? Math.round((totalMatched / totalPossible) * 1000) / 10 : 0,
      mismatchDetectionPct: Math.round((flagCorrectCount / liveRows.length) * 1000) / 10,
      schemaValidCount,
      avgLatencyMs: Math.round(totalLatency / liveRows.length),
      rows: liveRows,
    } satisfies BenchmarkSummary;
  }, [isRunning, lastSummary, liveRows]);

  const handleInspect = (row: BenchmarkRowResult) => {
    const sample = SAMPLE_INVOICES.find((s) => s.id === row.sampleId);
    if (!sample) return;
    onInspectResult({
      source: {
        id: sample.id,
        label: sample.title,
        kind: "text",
        rawText: sample.rawText,
      },
      originalInvoice: row.extractedInvoice,
      editedInvoice: structuredClone(row.extractedInvoice),
      validation: row.validation,
      latencyMs: row.latencyMs,
      extractedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Field-level accuracy benchmark
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Measures live extraction accuracy across 8 fields per document (vendor, invoice #, date,
            currency, tax, total, line-item count, line-item sum) and mismatch detection across all{" "}
            {SAMPLE_INVOICES.length} invoice layouts.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isRunning ? (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 transition-colors"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop ({progressCount}/{SAMPLE_INVOICES.length})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void runBenchmark()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 whitespace-nowrap shrink-0 transition-colors"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Run 15-layout benchmark
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Field-level accuracy</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {activeSummary ? `${activeSummary.overallFieldAccuracyPct}%` : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {activeSummary
              ? `Across ${activeSummary.layoutsEvaluated} evaluated layouts`
              : "Run benchmark to measure"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Audit flag accuracy</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {activeSummary ? `${activeSummary.mismatchDetectionPct}%` : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Correct pass vs. mismatch flagging
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Schema pass rate</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {activeSummary
              ? `${activeSummary.schemaValidCount}/${activeSummary.layoutsEvaluated}`
              : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Valid Zod JSON responses
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Average latency</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {activeSummary ? `${activeSummary.avgLatencyMs} ms` : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            End-to-end API response time
          </div>
        </div>
      </div>

      {/* Results Table or Empty State */}
      {displayedRows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            No benchmark results recorded yet
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Click &ldquo;Run 15-layout benchmark&rdquo; to evaluate extraction accuracy and arithmetic
            mismatch detection across all 15 sample invoices in real time.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-3 font-medium">Layout</th>
                <th className="px-2.5 py-3 text-center font-medium">Vendor</th>
                <th className="px-2.5 py-3 text-center font-medium">Inv #</th>
                <th className="px-2.5 py-3 text-center font-medium">Date</th>
                <th className="px-2.5 py-3 text-center font-medium">Tax</th>
                <th className="px-2.5 py-3 text-center font-medium">Total</th>
                <th className="px-2.5 py-3 text-center font-medium">Items</th>
                <th className="px-2.5 py-3 text-center font-medium">Audit Flag</th>
                <th className="px-4 py-3 text-right font-medium">Score</th>
                <th className="px-4 py-3 text-right font-medium">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {displayedRows.map((row) => (
                <tr key={row.sampleId} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.title}</div>
                    <div className="text-slate-500 tabular-nums">
                      {row.layoutType} · {row.latencyMs} ms
                    </div>
                  </td>
                  {[
                    row.fields.vendor,
                    row.fields.invoice_number,
                    row.fields.date,
                    row.fields.tax,
                    row.fields.total,
                    row.fields.line_items_count && row.fields.line_items_sum,
                    row.flagCorrect,
                  ].map((ok, idx) => (
                    <td key={idx} className="px-2.5 py-3 text-center">
                      {ok ? (
                        <CheckCircle2
                          aria-label="Match"
                          className="mx-auto h-4 w-4 text-emerald-600"
                        />
                      ) : (
                        <XCircle
                          aria-label="Mismatch"
                          className="mx-auto h-4 w-4 text-red-600"
                        />
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                    {row.matchedFields}/{row.totalFields} ({row.fieldAccuracyPct}%)
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleInspect(row)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
              {isRunning && progressCount <= SAMPLE_INVOICES.length && (
                <tr>
                  <td colSpan={10} className="px-4 py-3 text-slate-600">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                      Evaluating layout {progressCount} of {SAMPLE_INVOICES.length}...
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
