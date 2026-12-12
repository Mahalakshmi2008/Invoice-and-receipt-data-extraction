import React, { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Search, ShieldAlert, AlertTriangle } from "lucide-react";
import { SAMPLE_INVOICES, type SampleInvoice } from "../data/sampleInvoices.ts";
import { formatCurrencyValue } from "../shared/validation.ts";

interface SampleLibraryProps {
  onSelectSample: (sample: SampleInvoice) => Promise<void>;
  isExtracting: boolean;
}

type CategoryFilter = "all" | "valid" | "error" | "edge-case";

export const SampleLibrary: React.FC<SampleLibraryProps> = ({
  onSelectSample,
  isExtracting,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return SAMPLE_INVOICES.filter((sample) => {
      if (filter !== "all" && sample.category !== filter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          sample.title.toLowerCase().includes(q) ||
          sample.layoutType.toLowerCase().includes(q) ||
          sample.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filter, query]);

  const handleExtract = async (sample: SampleInvoice) => {
    setActiveId(sample.id);
    try {
      await onSelectSample(sample);
    } finally {
      setActiveId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          15 sample invoice layouts
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Diverse accounts-payable formats including SaaS billing, freight BOLs, thermal receipts,
          European VAT invoices, email prose, and deliberate arithmetic errors for audit verification.
        </p>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start">
          {(
            [
              { id: "all", label: `All (${SAMPLE_INVOICES.length})` },
              {
                id: "valid",
                label: `Valid (${SAMPLE_INVOICES.filter((s) => s.category === "valid").length})`,
              },
              {
                id: "error",
                label: `Deliberate Errors (${SAMPLE_INVOICES.filter((s) => s.category === "error").length})`,
              },
              {
                id: "edge-case",
                label: `Edge Cases (${SAMPLE_INVOICES.filter((s) => s.category === "edge-case").length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by vendor or layout..."
            aria-label="Filter sample invoices"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
        </div>
      </div>

      {/* High-density Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="px-4 py-3 font-medium">Vendor & Layout</th>
              <th className="px-4 py-3 font-medium">Invoice #</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 text-right font-medium">Items</th>
              <th className="px-4 py-3 text-right font-medium">Printed Total</th>
              <th className="px-4 py-3 font-medium">Expected Audit</th>
              <th className="px-4 py-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No sample invoices match your current filter.
                </td>
              </tr>
            ) : (
              filtered.map((sample) => {
                const isRunningThis = isExtracting && activeId === sample.id;
                return (
                  <tr key={sample.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 max-w-sm">
                      <div className="font-medium text-slate-900">
                        {sample.title}
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {sample.layoutType} · {sample.description}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap">
                      {sample.groundTruth.invoice_number ?? (
                        <span className="font-sans text-amber-700">Missing</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {sample.groundTruth.date}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {sample.groundTruth.line_items.length}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCurrencyValue(
                        sample.groundTruth.total,
                        sample.groundTruth.currency
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {sample.expectedFlagged ? (
                        <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Mismatch flagged
                        </span>
                      ) : sample.category === "edge-case" ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Edge case
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Valid sum
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isExtracting}
                        onClick={() => void handleExtract(sample)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                      >
                        {isRunningThis ? "Extracting..." : "Extract"}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
