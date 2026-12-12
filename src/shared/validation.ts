import type { ExtractedInvoice } from "./invoiceSchema.ts";

export type CheckSeverity = "pass" | "warning" | "error";
export type ValidationStatus = "passed" | "review" | "flagged";
export type ConfidenceLevel = "High" | "Medium" | "Low";

export interface ValidationCheck {
  id: string;
  label: string;
  severity: CheckSeverity;
  message: string;
}

export interface ValidationReport {
  status: ValidationStatus;
  confidence: ConfidenceLevel;
  itemsSum: number;
  expectedTotal: number;
  totalDelta: number | null;
  lineItemDiscrepancies: number[];
  missingFields: string[];
  checks: ValidationCheck[];
  summaryMessage: string;
}

const TOLERANCE = 0.02;

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrencyValue(value: number | null | undefined, currency = "USD"): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  const symbolMap: Record<string, string> = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    CAD: "C$",
    AUD: "A$",
    INR: "₹",
    JPY: "¥",
  };
  const prefix = symbolMap[currency.toUpperCase()] ?? `${currency.toUpperCase()} `;
  const sign = value < 0 ? "-" : "";
  return `${sign}${prefix}${Math.abs(value).toFixed(2)}`;
}

export function isValidIsoDate(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function validateInvoice(invoice: ExtractedInvoice): ValidationReport {
  const checks: ValidationCheck[] = [];
  const currency = invoice.currency || "USD";

  // 1. Line item math checks
  const lineItemDiscrepancies: number[] = [];
  invoice.line_items.forEach((item, index) => {
    const computed = roundMoney(item.quantity * item.unit_price);
    const diff = Math.abs(computed - item.amount);
    if (diff > TOLERANCE) {
      lineItemDiscrepancies.push(index);
    }
  });

  if (invoice.line_items.length === 0) {
    checks.push({
      id: "line-items-presence",
      label: "Line Items",
      severity: "error",
      message: "No line items were extracted from the document.",
    });
  } else if (lineItemDiscrepancies.length > 0) {
    const firstIdx = lineItemDiscrepancies[0];
    const firstItem = invoice.line_items[firstIdx];
    const expectedLine = roundMoney(firstItem.quantity * firstItem.unit_price);
    checks.push({
      id: "line-item-math",
      label: "Line-Item Arithmetic",
      severity: "error",
      message: `${lineItemDiscrepancies.length} line item(s) have qty × unit price mismatch (e.g., "${firstItem.description}": ${firstItem.quantity} × ${formatCurrencyValue(firstItem.unit_price, currency)} = ${formatCurrencyValue(expectedLine, currency)}, reads ${formatCurrencyValue(firstItem.amount, currency)}).`,
    });
  } else {
    checks.push({
      id: "line-item-math",
      label: "Line-Item Arithmetic",
      severity: "pass",
      message: `All ${invoice.line_items.length} line item(s) match quantity × unit price.`,
    });
  }

  // 2. Sum checks (items + tax - discount vs total)
  const itemsSum = roundMoney(
    invoice.line_items.reduce((acc, item) => acc + item.amount, 0)
  );
  const taxVal = invoice.tax ?? 0;
  const discountVal = invoice.discount ?? 0;
  const expectedTotal = roundMoney(itemsSum + taxVal - discountVal);
  const totalDelta =
    invoice.total !== null ? roundMoney(invoice.total - expectedTotal) : null;

  if (invoice.subtotal !== null) {
    const subtotalDiff = Math.abs(itemsSum - invoice.subtotal);
    if (subtotalDiff > TOLERANCE) {
      checks.push({
        id: "subtotal-check",
        label: "Subtotal Verification",
        severity: "error",
        message: `Line items sum to ${formatCurrencyValue(itemsSum, currency)}, but subtotal reads ${formatCurrencyValue(invoice.subtotal, currency)}.`,
      });
    } else {
      checks.push({
        id: "subtotal-check",
        label: "Subtotal Verification",
        severity: "pass",
        message: `Subtotal ${formatCurrencyValue(invoice.subtotal, currency)} matches line items sum.`,
      });
    }
  }

  if (invoice.total === null) {
    checks.push({
      id: "total-sum-check",
      label: "Total Sum Check",
      severity: "error",
      message: `Total amount is missing; expected ${formatCurrencyValue(expectedTotal, currency)} from items${taxVal ? " + tax" : ""}${discountVal ? " - discount" : ""}.`,
    });
  } else if (totalDelta !== null && Math.abs(totalDelta) > TOLERANCE) {
    const taxPart = invoice.tax !== null ? ` + tax (${formatCurrencyValue(taxVal, currency)})` : "";
    const discPart = invoice.discount ? ` - discount (${formatCurrencyValue(discountVal, currency)})` : "";
    checks.push({
      id: "total-sum-check",
      label: "Total Sum Check",
      severity: "error",
      message: `Mismatch: items (${formatCurrencyValue(itemsSum, currency)})${taxPart}${discPart} = ${formatCurrencyValue(expectedTotal, currency)}, total reads ${formatCurrencyValue(invoice.total, currency)}.`,
    });
  } else {
    checks.push({
      id: "total-sum-check",
      label: "Total Sum Check",
      severity: "pass",
      message: `Items${taxVal ? " + tax" : ""}${discountVal ? " - discount" : ""} equals total ${formatCurrencyValue(invoice.total, currency)}.`,
    });
  }

  // 3. Date format validation
  if (!invoice.date) {
    checks.push({
      id: "date-format",
      label: "Date Format (ISO)",
      severity: "warning",
      message: invoice.raw_date
        ? `Date "${invoice.raw_date}" could not be normalized to YYYY-MM-DD.`
        : "Invoice date is missing.",
    });
  } else if (!isValidIsoDate(invoice.date)) {
    checks.push({
      id: "date-format",
      label: "Date Format (ISO)",
      severity: "error",
      message: `Date "${invoice.date}" is not a valid YYYY-MM-DD calendar date.`,
    });
  } else {
    checks.push({
      id: "date-format",
      label: "Date Format (ISO)",
      severity: "pass",
      message: `Normalized ISO date ${invoice.date} is valid.`,
    });
  }

  // 4. Required fields check
  const missingFields: string[] = [];
  if (!invoice.vendor || !invoice.vendor.trim()) missingFields.push("Vendor");
  if (!invoice.invoice_number || !invoice.invoice_number.trim()) missingFields.push("Invoice number");
  if (!invoice.date || !invoice.date.trim()) missingFields.push("Date");
  if (invoice.total === null) missingFields.push("Total");
  if (invoice.line_items.length === 0) missingFields.push("Line items");

  if (missingFields.length > 0) {
    checks.push({
      id: "required-fields",
      label: "Required Fields",
      severity: "warning",
      message: `Missing required field(s): ${missingFields.join(", ")}.`,
    });
  } else {
    checks.push({
      id: "required-fields",
      label: "Required Fields",
      severity: "pass",
      message: "All required header and total fields are present.",
    });
  }

  // 5. Status & confidence classification
  const errorCount = checks.filter((c) => c.severity === "error").length;
  const warningCount = checks.filter((c) => c.severity === "warning").length;

  let status: ValidationStatus = "passed";
  let confidence: ConfidenceLevel = "High";
  let summaryMessage = "All arithmetic, schema, and date checks passed. Ready for CSV export.";

  if (errorCount > 0) {
    status = "flagged";
    confidence = "Low";
    const primaryError = checks.find((c) => c.severity === "error");
    summaryMessage = `${primaryError?.message ?? "Arithmetic mismatch detected."} Flagged for human review before export.`;
  } else if (warningCount > 0) {
    status = "review";
    confidence = "Medium";
    const primaryWarning = checks.find((c) => c.severity === "warning");
    summaryMessage = `${primaryWarning?.message ?? "Incomplete metadata."} Recommended for quick review before export.`;
  }

  return {
    status,
    confidence,
    itemsSum,
    expectedTotal,
    totalDelta,
    lineItemDiscrepancies,
    missingFields,
    checks,
    summaryMessage,
  };
}
