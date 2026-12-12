import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { ExtractedInvoice, LineItem } from "../shared/invoiceSchema.ts";
import {
  formatCurrencyValue,
  roundMoney,
  validateInvoice,
} from "../shared/validation.ts";
import { buildInvoiceCsv, triggerCsvDownload } from "../shared/csvExport.ts";
import type { ExtractionRecord } from "../types/app.ts";

interface ReviewWorkspaceProps {
  record: ExtractionRecord;
  onUpdateInvoice: (updated: ExtractedInvoice) => void;
  onResetEdits: () => void;
  onBackToInput: () => void;
}

function parseNullableNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export const ReviewWorkspace: React.FC<ReviewWorkspaceProps> = ({
  record,
  onUpdateInvoice,
  onResetEdits,
  onBackToInput,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [confirmFlaggedExport, setConfirmFlaggedExport] = useState(false);

  const invoice = record.editedInvoice;
  const validation = useMemo(() => validateInvoice(invoice), [invoice]);

  const isDirty = useMemo(
    () => JSON.stringify(record.originalInvoice) !== JSON.stringify(record.editedInvoice),
    [record.originalInvoice, record.editedInvoice]
  );

  const updateField = <K extends keyof ExtractedInvoice>(
    key: K,
    value: ExtractedInvoice[K]
  ) => {
    onUpdateInvoice({
      ...invoice,
      [key]: value,
    });
  };

  const updateLineItem = (
    index: number,
    patch: Partial<LineItem>,
    autoCalcAmount = false
  ) => {
    const nextItems = invoice.line_items.map((item, idx) => {
      if (idx !== index) return item;
      const merged = { ...item, ...patch };
      if (autoCalcAmount) {
        merged.amount = roundMoney(merged.quantity * merged.unit_price);
      }
      return merged;
    });
    onUpdateInvoice({ ...invoice, line_items: nextItems });
  };

  const addLineItem = () => {
    onUpdateInvoice({
      ...invoice,
      line_items: [
        ...invoice.line_items,
        { description: "New line item", quantity: 1, unit_price: 0, amount: 0 },
      ],
    });
  };

  const removeLineItem = (index: number) => {
    onUpdateInvoice({
      ...invoice,
      line_items: invoice.line_items.filter((_, idx) => idx !== index),
    });
  };

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(invoice, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const executeCsvExport = () => {
    const csv = buildInvoiceCsv(invoice, validation);
    const safeName = (invoice.invoice_number || invoice.vendor || "invoice")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-");
    triggerCsvDownload(`${safeName}.csv`, csv);
    setConfirmFlaggedExport(false);
  };

  const handleExportClick = () => {
    if (validation.status === "flagged" && !confirmFlaggedExport) {
      setConfirmFlaggedExport(true);
      return;
    }
    executeCsvExport();
  };

  const statusConfig = {
    passed: {
      label: "Validated · High Confidence",
      icon: CheckCircle2,
      containerClass: "border-emerald-200 bg-emerald-50 text-emerald-900",
      iconClass: "text-emerald-600",
    },
    review: {
      label: "Review Recommended · Medium Confidence",
      icon: AlertTriangle,
      containerClass: "border-amber-200 bg-amber-50 text-amber-900",
      iconClass: "text-amber-600",
    },
    flagged: {
      label: "Flagged for Review · Low Confidence",
      icon: ShieldAlert,
      containerClass: "border-red-200 bg-red-50 text-red-900",
      iconClass: "text-red-600",
    },
  }[validation.status];

  const StatusIcon = statusConfig.icon;

  return (
    <div className="space-y-6">
      {/* Contextual Top Subbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToInput}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            New invoice
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-slate-900">
              {record.source.label}
            </h1>
            <p className="text-xs text-slate-500 tabular-nums">
              Extracted in {record.latencyMs} ms · Confidence: {validation.confidence}
              {isDirty ? " · Edited locally" : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <button
              type="button"
              onClick={onResetEdits}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset edits
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyJson()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
          >
            {copiedJson ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied JSON
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy JSON
              </>
            )}
          </button>
        </div>
      </div>

      {/* Side-by-Side Workspace matching wireframe */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Left: Original Invoice */}
        <section className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Original invoice</h2>
            <span className="text-xs text-slate-500">
              {record.source.kind.toUpperCase()}
              {record.source.fileName ? ` · ${record.source.fileName}` : ""}
            </span>
          </div>

          <div className="flex-1 bg-slate-50/70 p-5">
            {record.source.kind === "image" && record.source.previewUrl ? (
              <div className="flex h-full min-h-[420px] items-center justify-center rounded-lg border border-slate-200 bg-white p-3">
                <img
                  src={record.source.previewUrl}
                  alt={`Original uploaded invoice: ${record.source.label}`}
                  className="max-h-[640px] w-full object-contain"
                />
              </div>
            ) : record.source.kind === "pdf" && record.source.previewUrl ? (
              <div className="flex h-full min-h-[520px] flex-col rounded-lg border border-slate-200 bg-white overflow-hidden">
                <iframe
                  title={`PDF preview for ${record.source.label}`}
                  src={record.source.previewUrl}
                  className="h-full min-h-[520px] w-full"
                />
              </div>
            ) : (
              <pre className="h-full min-h-[420px] whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-5 font-mono text-xs leading-relaxed text-slate-800">
                {record.source.rawText || "No raw text available."}
              </pre>
            )}
          </div>
        </section>

        {/* Right: Extracted Fields & Validation */}
        <section className="lg:col-span-7 flex flex-col rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3.5">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-slate-900">Extracted fields</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {invoice.line_items.length} line item{invoice.line_items.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium">
              <StatusIcon className={`h-4 w-4 ${statusConfig.iconClass}`} />
              <span className="text-slate-800">{statusConfig.label}</span>
            </div>
          </div>

          <div className="flex-1 space-y-6 p-6">
            {/* Header Fields Table */}
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-slate-500">Vendor</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={invoice.vendor ?? ""}
                    onChange={(e) => updateField("vendor", e.target.value || null)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 text-sm font-medium text-slate-900">
                    {invoice.vendor ?? <span className="text-red-600">Missing</span>}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-500">Invoice no.</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={invoice.invoice_number ?? ""}
                    onChange={(e) =>
                      updateField("invoice_number", e.target.value || null)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 font-mono text-sm font-medium text-slate-900">
                    {invoice.invoice_number ?? (
                      <span className="font-sans text-amber-700">Missing</span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-500">
                  Date (ISO YYYY-MM-DD)
                  {invoice.raw_date && invoice.raw_date !== invoice.date
                    ? ` · Original: ${invoice.raw_date}`
                    : ""}
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={invoice.date ?? ""}
                    placeholder="YYYY-MM-DD"
                    onChange={(e) => updateField("date", e.target.value || null)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 font-mono text-sm text-slate-900 tabular-nums">
                    {invoice.date ?? <span className="font-sans text-amber-700">Missing</span>}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-500">Currency</label>
                {isEditing ? (
                  <input
                    type="text"
                    maxLength={6}
                    value={invoice.currency}
                    onChange={(e) =>
                      updateField("currency", e.target.value.toUpperCase() || "USD")
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 font-mono text-sm text-slate-900">
                    {invoice.currency}
                  </div>
                )}
              </div>
            </div>

            {/* Line Items Table */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-700">Line items</h3>
                {isEditing && (
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add item
                  </button>
                )}
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2.5 font-medium">Description</th>
                      <th className="px-3 py-2.5 text-right font-medium w-20">Qty</th>
                      <th className="px-3 py-2.5 text-right font-medium w-28">Unit price</th>
                      <th className="px-3 py-2.5 text-right font-medium w-28">Amount</th>
                      {isEditing && <th className="px-2 py-2.5 w-9" aria-label="Actions" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {invoice.line_items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isEditing ? 5 : 4}
                          className="px-3 py-4 text-center text-slate-500"
                        >
                          No line items extracted.
                        </td>
                      </tr>
                    ) : (
                      invoice.line_items.map((item, idx) => {
                        const hasLineError = validation.lineItemDiscrepancies.includes(idx);
                        return (
                          <tr
                            key={idx}
                            className={
                              hasLineError
                                ? "bg-red-50/70"
                                : "hover:bg-slate-50/80 transition-colors"
                            }
                          >
                            <td className="px-3 py-2 text-slate-900">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) =>
                                    updateLineItem(idx, { description: e.target.value })
                                  }
                                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                                />
                              ) : (
                                <div className="flex items-center gap-2">
                                  <span>{item.description}</span>
                                  {hasLineError && (
                                    <span className="text-[11px] font-medium text-red-700">
                                      (Math mismatch)
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-800">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="any"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateLineItem(
                                      idx,
                                      { quantity: Number(e.target.value) || 0 },
                                      true
                                    )
                                  }
                                  className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right font-mono text-xs tabular-nums focus:border-blue-700 focus:outline-none"
                                />
                              ) : (
                                item.quantity
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-800">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.unit_price}
                                  onChange={(e) =>
                                    updateLineItem(
                                      idx,
                                      { unit_price: Number(e.target.value) || 0 },
                                      true
                                    )
                                  }
                                  className="w-24 rounded border border-slate-300 px-1.5 py-1 text-right font-mono text-xs tabular-nums focus:border-blue-700 focus:outline-none"
                                />
                              ) : (
                                formatCurrencyValue(item.unit_price, invoice.currency)
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-medium tabular-nums text-slate-900">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.amount}
                                  onChange={(e) =>
                                    updateLineItem(idx, {
                                      amount: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-24 rounded border border-slate-300 px-1.5 py-1 text-right font-mono text-xs tabular-nums focus:border-blue-700 focus:outline-none"
                                />
                              ) : (
                                formatCurrencyValue(item.amount, invoice.currency)
                              )}
                            </td>
                            {isEditing && (
                              <td className="px-2 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => removeLineItem(idx)}
                                  aria-label={`Remove ${item.description}`}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Totals Row */}
            <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs text-slate-500">Subtotal</label>
                {isEditing ? (
                  <input
                    type="number"
                    step="0.01"
                    placeholder="—"
                    value={invoice.subtotal ?? ""}
                    onChange={(e) =>
                      updateField("subtotal", parseNullableNumber(e.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums focus:border-blue-700 focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 font-mono text-sm tabular-nums text-slate-800">
                    {formatCurrencyValue(invoice.subtotal, invoice.currency)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-500">Tax</label>
                {isEditing ? (
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={invoice.tax ?? ""}
                    onChange={(e) =>
                      updateField("tax", parseNullableNumber(e.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums focus:border-blue-700 focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 font-mono text-sm tabular-nums text-slate-800">
                    {formatCurrencyValue(invoice.tax, invoice.currency)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-500">Discount</label>
                {isEditing ? (
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={invoice.discount ?? ""}
                    onChange={(e) =>
                      updateField("discount", parseNullableNumber(e.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums focus:border-blue-700 focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 font-mono text-sm tabular-nums text-slate-800">
                    {invoice.discount !== null && invoice.discount !== 0
                      ? `-${formatCurrencyValue(invoice.discount, invoice.currency)}`
                      : "—"}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">Total</label>
                  {isEditing &&
                    validation.totalDelta !== null &&
                    Math.abs(validation.totalDelta) > 0.02 && (
                      <button
                        type="button"
                        onClick={() => updateField("total", validation.expectedTotal)}
                        className="text-[11px] font-medium text-blue-700 hover:underline"
                      >
                        Use {formatCurrencyValue(validation.expectedTotal, invoice.currency)}
                      </button>
                    )}
                </div>
                {isEditing ? (
                  <input
                    type="number"
                    step="0.01"
                    value={invoice.total ?? ""}
                    onChange={(e) =>
                      updateField("total", parseNullableNumber(e.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm font-semibold tabular-nums focus:border-blue-700 focus:outline-none"
                  />
                ) : (
                  <div
                    className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                      validation.status === "flagged" ? "text-red-700" : "text-slate-900"
                    }`}
                  >
                    {formatCurrencyValue(invoice.total, invoice.currency)}
                  </div>
                )}
              </div>
            </div>

            {/* Validation Callout Banner (matching wireframe mismatch alert) */}
            <div className={`rounded-lg border p-4 ${statusConfig.containerClass}`}>
              <div className="flex items-start gap-3">
                <StatusIcon className={`mt-0.5 h-4 w-4 shrink-0 ${statusConfig.iconClass}`} />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold">{validation.summaryMessage}</p>
                  <p className="opacity-85 tabular-nums">
                    Computed items sum:{" "}
                    <span className="font-mono font-medium">
                      {formatCurrencyValue(validation.itemsSum, invoice.currency)}
                    </span>{" "}
                    · Expected total:{" "}
                    <span className="font-mono font-medium">
                      {formatCurrencyValue(validation.expectedTotal, invoice.currency)}
                    </span>
                    {validation.totalDelta !== null &&
                    Math.abs(validation.totalDelta) > 0.02
                      ? ` · Delta: ${validation.totalDelta > 0 ? "+" : ""}${formatCurrencyValue(
                          validation.totalDelta,
                          invoice.currency
                        )}`
                      : ""}
                  </p>
                </div>
              </div>
            </div>

            {/* Detailed Rule Checks */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">Rule-based audit checks</h3>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                {validation.checks.map((check) => (
                  <div
                    key={check.id}
                    className="flex items-start justify-between gap-4 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      {check.severity === "pass" ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : check.severity === "warning" ? (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      ) : (
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                      )}
                      <div>
                        <span className="font-medium text-slate-900">{check.label}: </span>
                        <span className="text-slate-600">{check.message}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Inline Flagged Export Confirmation */}
          {confirmFlaggedExport && (
            <div className="mx-6 mb-4 flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <span>
                This invoice is currently flagged for mismatch review. Export CSV anyway or edit fields first?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmFlaggedExport(false);
                    setIsEditing(true);
                  }}
                  className="rounded-md border border-amber-300 bg-white px-3 py-1.5 font-medium text-amber-900 hover:bg-amber-100"
                >
                  Edit first
                </button>
                <button
                  type="button"
                  onClick={executeCsvExport}
                  className="rounded-md bg-amber-800 px-3 py-1.5 font-medium text-white hover:bg-amber-900"
                >
                  Confirm CSV export
                </button>
              </div>
            </div>
          )}

          {/* Footer Action Buttons matching wireframe */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4 rounded-b-xl">
            <button
              type="button"
              onClick={() => {
                setConfirmFlaggedExport(false);
                setIsEditing((prev) => !prev);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
              {isEditing ? "Done editing" : "Edit fields"}
            </button>

            <button
              type="button"
              onClick={handleExportClick}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
