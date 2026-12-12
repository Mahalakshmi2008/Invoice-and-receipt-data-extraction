import React, { useRef, useState } from "react";
import { Upload, FileText, X, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import type { DocumentSource } from "../types/app.ts";
import { SAMPLE_INVOICES, type SampleInvoice } from "../data/sampleInvoices.ts";

interface InputWorkspaceProps {
  onExtract: (source: DocumentSource) => Promise<void>;
  onOpenSamples: () => void;
  isExtracting: boolean;
  errorMessage: string | null;
}

const ACCEPTED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read uploaded file."));
    reader.readAsDataURL(file);
  });
}

export const InputWorkspace: React.FC<InputWorkspaceProps> = ({
  onExtract,
  onOpenSamples,
  isExtracting,
  errorMessage,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pastedText, setPastedText] = useState(SAMPLE_INVOICES[0].rawText);
  const [uploadedFile, setUploadedFile] = useState<{
    file: File;
    kind: "image" | "pdf" | "text";
    previewUrl?: string;
    base64?: string;
    textContent?: string;
  } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSelectedFile = async (file: File) => {
    setLocalError(null);
    const mime = file.type || (file.name.endsWith(".txt") ? "text/plain" : "");
    if (!ACCEPTED_MIME_TYPES.has(mime)) {
      setLocalError(
        `Unsupported file "${file.name}". Please upload a PDF, PNG, JPG, WEBP, or TXT invoice.`
      );
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setLocalError("File exceeds 15 MB limit. Please upload a smaller invoice.");
      return;
    }

    if (mime === "text/plain") {
      const textContent = await file.text();
      setUploadedFile({ file, kind: "text", textContent });
      setPastedText(textContent);
      return;
    }

    const base64 = await fileToBase64(file);
    const previewUrl = URL.createObjectURL(file);
    const kind = mime === "application/pdf" ? "pdf" : "image";
    setUploadedFile({ file, kind, previewUrl, base64 });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleSelectedFile(file);
    }
  };

  const handleClearFile = () => {
    if (uploadedFile?.previewUrl) {
      URL.revokeObjectURL(uploadedFile.previewUrl);
    }
    setUploadedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    setLocalError(null);
    if (uploadedFile && uploadedFile.kind !== "text") {
      await onExtract({
        id: `file-${Date.now()}`,
        label: uploadedFile.file.name,
        kind: uploadedFile.kind,
        fileName: uploadedFile.file.name,
        mimeType: uploadedFile.file.type,
        previewUrl: uploadedFile.previewUrl,
        base64: uploadedFile.base64,
        fileSizeBytes: uploadedFile.file.size,
        rawText: pastedText.trim() || undefined,
      });
      return;
    }

    if (!pastedText.trim()) {
      setLocalError("Upload a PDF/image invoice or paste invoice text before extracting.");
      return;
    }

    await onExtract({
      id: `text-${Date.now()}`,
      label: uploadedFile?.file.name ?? "Pasted Invoice Text",
      kind: "text",
      rawText: pastedText.trim(),
      fileName: uploadedFile?.file.name,
    });
  };

  const handleQuickSample = async (sample: SampleInvoice) => {
    handleClearFile();
    setPastedText(sample.rawText);
    await onExtract({
      id: sample.id,
      label: sample.title,
      kind: "text",
      rawText: sample.rawText,
    });
  };

  const displayedError = localError || errorMessage;
  const quickSamples = [
    SAMPLE_INVOICES[0], // ACME Supplies (Mismatch)
    SAMPLE_INVOICES[1], // Northwind Cloud
    SAMPLE_INVOICES[3], // Bistro Meridian
    SAMPLE_INVOICES[6], // Atelier Nord EUR
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Extract & audit invoice data
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Upload a PDF or receipt image, or paste raw invoice text. Every extraction is validated
            against a fixed JSON schema and audited for line-item arithmetic mismatches before CSV export.
          </p>
        </div>
      </div>

      {displayedError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{displayedError}</span>
        </div>
      )}

      {/* Main 2-column Input Area matching wireframe */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        {/* Left: Upload a file */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Upload a file</h2>
            <span className="text-xs text-slate-500">PDF, PNG, JPG, WEBP, TXT</span>
          </div>

          {!uploadedFile ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-1 min-h-[260px] flex-col items-center justify-center rounded-lg border border-dashed px-6 py-8 text-center transition-colors ${
                isDragging
                  ? "border-blue-700 bg-blue-50/60"
                  : "border-slate-300 bg-slate-50/70 hover:border-slate-400"
              }`}
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-900">Drop an invoice here</p>
              <p className="mt-1 text-xs text-slate-500">
                PDF, PNG, JPG, WEBP, or plain-text receipt up to 15 MB
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,application/pdf,image/png,image/jpeg,image/webp,text/plain"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleSelectedFile(file);
                }}
                className="sr-only"
                aria-label="Choose invoice file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0 transition-colors"
              >
                Choose file
              </button>
            </div>
          ) : (
            <div className="flex flex-1 min-h-[260px] flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {uploadedFile.file.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {uploadedFile.kind.toUpperCase()} · {formatFileSize(uploadedFile.file.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearFile}
                  aria-label="Remove selected file"
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {uploadedFile.kind === "image" && uploadedFile.previewUrl && (
                <div className="mt-4 flex-1 overflow-hidden rounded-md border border-slate-200 bg-white flex items-center justify-center max-h-48">
                  <img
                    src={uploadedFile.previewUrl}
                    alt={`Preview of ${uploadedFile.file.name}`}
                    className="max-h-48 w-auto object-contain"
                  />
                </div>
              )}

              {uploadedFile.kind === "pdf" && (
                <div className="mt-4 rounded-md border border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-600">
                  PDF staged for local side-by-side preview and structured extraction.
                </div>
              )}

              {uploadedFile.kind === "text" && (
                <div className="mt-4 rounded-md border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                  Text file parsed locally into the editor on the right.
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: Or paste invoice text */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <label htmlFor="invoice-text-input" className="text-sm font-semibold text-slate-900">
              Or paste invoice text
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  handleClearFile();
                  setPastedText(SAMPLE_INVOICES[0].rawText);
                }}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Load ACME sample
              </button>
              <button
                type="button"
                onClick={() => setPastedText("")}
                className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            </div>
          </div>

          <textarea
            id="invoice-text-input"
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder={`ACME Supplies\nInvoice INV-2041\nDate 2026-11-18\nWidgets x 4  40.00\nCables x 2   15.00\nTax           5.50\nTotal        62.00`}
            className="flex-1 min-h-[260px] w-full resize-none rounded-lg border border-slate-200 bg-slate-50/60 p-4 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
          />
        </section>
      </div>

      {/* Bottom Action Bar matching wireframe */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            disabled={isExtracting}
            onClick={() => void handleSubmit()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 whitespace-nowrap shrink-0 transition-colors"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Extracting fields...
              </>
            ) : (
              <>
                Extract data
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
          <p className="text-xs text-slate-500">
            Text files are parsed locally first; PDFs and images are previewed locally and structured by the extraction API.
          </p>
        </div>
      </div>

      {/* Quick Sample Strip */}
      <div className="border-t border-slate-200 pt-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Quick test layouts
          </h3>
          <button
            type="button"
            onClick={onOpenSamples}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
          >
            Browse all 15 sample invoices →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickSamples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isExtracting}
              onClick={() => void handleQuickSample(sample)}
              className="group flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 text-left hover:border-slate-300 hover:bg-slate-50/70 disabled:opacity-60 transition-colors"
            >
              <div>
                <div className="text-xs text-slate-500">
                  {sample.layoutType}
                  {sample.expectedFlagged ? " · Deliberate mismatch" : ""}
                </div>
                <div className="mt-1 text-sm font-medium text-slate-900 group-hover:text-blue-800">
                  {sample.title.split(" · ")[0]}
                </div>
                <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                  {sample.description}
                </p>
              </div>
              <div className="mt-3 text-xs font-medium text-blue-700">
                Load & extract
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
