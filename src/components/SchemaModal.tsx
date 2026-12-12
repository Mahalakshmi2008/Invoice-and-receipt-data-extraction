import React from "react";
import { X } from "lucide-react";
import { INVOICE_JSON_SCHEMA_SPEC } from "../shared/invoiceSchema.ts";

interface SchemaModalProps {
  open: boolean;
  onClose: () => void;
}

export const SchemaModal: React.FC<SchemaModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schema-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 id="schema-modal-title" className="text-base font-semibold text-slate-900">
              Fixed JSON Schema & Validation Rules
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Enforced at runtime via Zod schema validation and deterministic arithmetic checks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close schema dialog"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Fixed Output Contract
            </h3>
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
              {INVOICE_JSON_SCHEMA_SPEC}
            </pre>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Rule-Based Audit Layer
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li>
                <span className="font-medium text-slate-900">1. Line-Item Arithmetic:</span>{" "}
                Verifies <code className="font-mono text-slate-800">quantity × unit_price ≈ amount</code> (±0.02).
              </li>
              <li>
                <span className="font-medium text-slate-900">2. Total Sum Check:</span>{" "}
                Audits <code className="font-mono text-slate-800">Σ(line_items) + tax - discount ≈ total</code> (±0.02).
              </li>
              <li>
                <span className="font-medium text-slate-900">3. Subtotal Check:</span>{" "}
                When subtotal is printed, verifies <code className="font-mono text-slate-800">Σ(line_items) ≈ subtotal</code>.
              </li>
              <li>
                <span className="font-medium text-slate-900">4. ISO Date Format:</span>{" "}
                Validates calendar accuracy against <code className="font-mono text-slate-800">YYYY-MM-DD</code>.
              </li>
              <li>
                <span className="font-medium text-slate-900">5. Required Fields & Confidence:</span>{" "}
                Flags missing vendor, invoice number, date, line items, or total as Review / Flagged.
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
