import type { ExtractedInvoice } from "./invoiceSchema.ts";
import type { ValidationReport } from "./validation.ts";

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildInvoiceCsv(invoice: ExtractedInvoice, report: ValidationReport): string {
  const headers = [
    "vendor",
    "invoice_number",
    "date",
    "currency",
    "line_item_description",
    "quantity",
    "unit_price",
    "line_amount",
    "subtotal",
    "tax",
    "discount",
    "total",
    "validation_status",
    "confidence_flag",
  ];

  const rows: string[][] = [];

  if (invoice.line_items.length === 0) {
    rows.push([
      invoice.vendor ?? "",
      invoice.invoice_number ?? "",
      invoice.date ?? "",
      invoice.currency,
      "",
      "",
      "",
      "",
      invoice.subtotal !== null ? invoice.subtotal.toFixed(2) : "",
      invoice.tax !== null ? invoice.tax.toFixed(2) : "",
      invoice.discount !== null ? invoice.discount.toFixed(2) : "",
      invoice.total !== null ? invoice.total.toFixed(2) : "",
      report.status,
      report.confidence,
    ]);
  } else {
    invoice.line_items.forEach((item) => {
      rows.push([
        invoice.vendor ?? "",
        invoice.invoice_number ?? "",
        invoice.date ?? "",
        invoice.currency,
        item.description,
        String(item.quantity),
        item.unit_price.toFixed(2),
        item.amount.toFixed(2),
        invoice.subtotal !== null ? invoice.subtotal.toFixed(2) : "",
        invoice.tax !== null ? invoice.tax.toFixed(2) : "",
        invoice.discount !== null ? invoice.discount.toFixed(2) : "",
        invoice.total !== null ? invoice.total.toFixed(2) : "",
        report.status,
        report.confidence,
      ]);
    });
  }

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
