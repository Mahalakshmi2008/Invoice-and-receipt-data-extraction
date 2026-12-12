# Invoice Data Extractor

An accounts-payable invoice and receipt extraction tool that converts unstructured documents (PDFs, receipt images, or pasted text) into schema-validated JSON, runs deterministic arithmetic and format validation, supports inline human review/editing, and exports clean CSVs.

## Key Features

- **Multi-Format Input**: Drag-and-drop PDF, PNG, JPG, WEBP, or plain-text invoices, or paste raw invoice text directly. Text files are parsed locally first; PDFs and images are previewed locally and processed via the server-side Gemini extraction endpoint (`/api/extract`).
- **Fixed Schema Validation (`Zod`)**: Enforces a strict output schema (`vendor`, `invoice_number`, `date`, `raw_date`, `currency`, `line_items[]`, `subtotal`, `tax`, `discount`, `total`, `extraction_notes`) on every API response before returning to the UI.
- **Deterministic Rule-Based Validation Layer**:
  1. **Line-Item Arithmetic**: Checks `quantity × unit_price ≈ amount` (±0.02 tolerance).
  2. **Total Sum Check**: Audits `Σ(line_items) + tax - discount ≈ total` (±0.02) and surfaces exact arithmetic deltas (e.g., `Mismatch: items ($55.00) + tax ($5.50) = $60.50, total reads $62.00`).
  3. **Subtotal Verification**: Audits `Σ(line_items) ≈ subtotal` when a subtotal is printed.
  4. **ISO Date Check**: Verifies `YYYY-MM-DD` formatting and valid calendar dates.
  5. **Required Fields & Confidence Flag**: Classifies each document as `Passed (High)`, `Review Recommended (Medium)`, or `Flagged for Review (Low)`.
- **Side-by-Side Review, Inline Editing & CSV Export**: Inspect the original document beside extracted fields, edit any header field or line item with real-time validation recalculation, copy validated JSON, or export normalized line-item CSVs.
- **15 Varied Sample Layouts & Live Accuracy Benchmark**: Includes 15 diverse layouts (SaaS statements, freight BOLs, thermal POS receipts, EU comma-decimal VAT invoices, legal retainers, unstructured email invoices, and 3 deliberate arithmetic mismatch cases) with a live benchmark runner measuring field-level accuracy and mismatch detection rate.

## Project Structure

- `server.ts` — Express + Vite middleware server exposing `POST /api/extract` using `@google/genai` (`gemini-4-hydrogen`) with strict `responseSchema` and Zod validation.
- `src/shared/invoiceSchema.ts` — Fixed Zod schema and TypeScript contracts.
- `src/shared/validation.ts` — Deterministic rule-based validation engine and currency/date utilities.
- `src/shared/csvExport.ts` — RFC-4180 compliant CSV serializer and browser download trigger.
- `src/data/sampleInvoices.ts` — 15 varied invoice layouts with ground-truth JSON annotations.
- `src/components/` — `InputWorkspace.tsx`, `ReviewWorkspace.tsx`, `SampleLibrary.tsx`, `BenchmarkView.tsx`, and `SchemaModal.tsx`.

## Running Locally

```bash
npm install
# Set GEMINI_API_KEY in environment
npm run dev
```

For production builds:

```bash
npm run build
NODE_ENV=production npm start
```
