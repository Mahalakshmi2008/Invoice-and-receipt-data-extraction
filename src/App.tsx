import { useEffect, useState } from "react";
import { InputWorkspace } from "./components/InputWorkspace.tsx";
import { ReviewWorkspace } from "./components/ReviewWorkspace.tsx";
import { SampleLibrary } from "./components/SampleLibrary.tsx";
import { BenchmarkView } from "./components/BenchmarkView.tsx";
import { SchemaModal } from "./components/SchemaModal.tsx";
import type { ExtractedInvoice } from "./shared/invoiceSchema.ts";
import { ExtractedInvoiceSchema } from "./shared/invoiceSchema.ts";
import { validateInvoice } from "./shared/validation.ts";
import type { SampleInvoice } from "./data/sampleInvoices.ts";
import type {
  BenchmarkSummary,
  DocumentSource,
  ExtractionRecord,
} from "./types/app.ts";

type ActiveTab = "extractor" | "samples" | "benchmark";

const BENCHMARK_STORAGE_KEY = "invoice_extractor_benchmark_v1";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("extractor");
  const [currentRecord, setCurrentRecord] = useState<ExtractionRecord | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [schemaModalOpen, setSchemaModalOpen] = useState(false);
  const [benchmarkSummary, setBenchmarkSummary] = useState<BenchmarkSummary | null>(
    () => {
      try {
        const raw = localStorage.getItem(BENCHMARK_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as BenchmarkSummary) : null;
      } catch {
        return null;
      }
    }
  );

  useEffect(() => {
    return () => {
      if (currentRecord?.source.previewUrl) {
        URL.revokeObjectURL(currentRecord.source.previewUrl);
      }
    };
  }, [currentRecord]);

  const handleSaveBenchmark = (summary: BenchmarkSummary) => {
    setBenchmarkSummary(summary);
    try {
      localStorage.setItem(BENCHMARK_STORAGE_KEY, JSON.stringify(summary));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleExtract = async (source: DocumentSource) => {
    setIsExtracting(true);
    setExtractError(null);
    try {
      const payload: {
        rawText?: string;
        file?: { name: string; mimeType: string; base64: string };
      } = {};

      if (source.rawText) {
        payload.rawText = source.rawText;
      }
      if (source.base64 && source.mimeType && source.fileName) {
        payload.file = {
          name: source.fileName,
          mimeType: source.mimeType,
          base64: source.base64,
        };
      }

      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || `Extraction failed (HTTP ${response.status}).`);
      }

      const validatedInvoice = ExtractedInvoiceSchema.parse(data.invoice);
      const validation = validateInvoice(validatedInvoice);

      setCurrentRecord({
        source,
        originalInvoice: validatedInvoice,
        editedInvoice: structuredClone(validatedInvoice),
        validation,
        latencyMs: Number(data.latencyMs) || 0,
        extractedAt: new Date().toISOString(),
      });
      setActiveTab("extractor");
    } catch (err) {
      setExtractError((err as Error).message || "Failed to extract invoice data.");
      setActiveTab("extractor");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSelectSample = async (sample: SampleInvoice) => {
    await handleExtract({
      id: sample.id,
      label: sample.title,
      kind: "text",
      rawText: sample.rawText,
    });
  };

  const handleUpdateInvoice = (updated: ExtractedInvoice) => {
    setCurrentRecord((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        editedInvoice: updated,
        validation: validateInvoice(updated),
      };
    });
  };

  const handleResetEdits = () => {
    setCurrentRecord((prev) => {
      if (!prev) return null;
      const cloned = structuredClone(prev.originalInvoice);
      return {
        ...prev,
        editedInvoice: cloned,
        validation: validateInvoice(cloned),
      };
    });
  };

  const handleBackToInput = () => {
    setCurrentRecord(null);
    setExtractError(null);
    setActiveTab("extractor");
  };

  const handleInspectBenchmarkRow = (record: ExtractionRecord) => {
    setCurrentRecord(record);
    setExtractError(null);
    setActiveTab("extractor");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={handleBackToInput}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-800 transition-colors"
          >
            Invoice Data Extractor
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Primary"
            className="flex items-center gap-6 text-sm font-medium overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => setActiveTab("extractor")}
              className={`border-b-2 py-1 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === "extractor"
                  ? "border-blue-800 text-slate-900"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Extractor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("samples")}
              className={`border-b-2 py-1 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === "samples"
                  ? "border-blue-800 text-slate-900"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Sample Invoices
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("benchmark")}
              className={`border-b-2 py-1 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === "benchmark"
                  ? "border-blue-800 text-slate-900"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Accuracy Benchmark
            </button>
            <button
              type="button"
              onClick={() => setSchemaModalOpen(true)}
              className="border-b-2 border-transparent py-1 text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 transition-colors"
            >
              Schema Spec
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            {activeTab === "extractor" && !currentRecord ? (
              <button
                type="button"
                onClick={() => setActiveTab("benchmark")}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
              >
                Run Benchmark
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBackToInput}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
              >
                New Invoice
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8">
        {activeTab === "extractor" &&
          (currentRecord ? (
            <ReviewWorkspace
              record={currentRecord}
              onUpdateInvoice={handleUpdateInvoice}
              onResetEdits={handleResetEdits}
              onBackToInput={handleBackToInput}
            />
          ) : (
            <InputWorkspace
              onExtract={handleExtract}
              onOpenSamples={() => setActiveTab("samples")}
              isExtracting={isExtracting}
              errorMessage={extractError}
            />
          ))}

        {activeTab === "samples" && (
          <SampleLibrary
            onSelectSample={handleSelectSample}
            isExtracting={isExtracting}
          />
        )}

        {activeTab === "benchmark" && (
          <BenchmarkView
            lastSummary={benchmarkSummary}
            onSaveSummary={handleSaveBenchmark}
            onInspectResult={handleInspectBenchmarkRow}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Invoice Data Extractor · Structured AP extraction with deterministic sum auditing
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSchemaModalOpen(true)}
              className="hover:text-slate-800 transition-colors"
            >
              View JSON Schema
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("samples")}
              className="hover:text-slate-800 transition-colors"
            >
              15 Sample Layouts
            </button>
          </div>
        </div>
      </footer>

      <SchemaModal
        open={schemaModalOpen}
        onClose={() => setSchemaModalOpen(false)}
      />
    </div>
  );
}
