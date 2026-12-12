import type { ExtractedInvoice } from "../shared/invoiceSchema.ts";
import type { ValidationReport } from "../shared/validation.ts";

export interface DocumentSource {
  id: string;
  label: string;
  kind: "text" | "image" | "pdf";
  rawText?: string;
  fileName?: string;
  mimeType?: string;
  previewUrl?: string;
  base64?: string;
  fileSizeBytes?: number;
}

export interface ExtractionRecord {
  source: DocumentSource;
  originalInvoice: ExtractedInvoice;
  editedInvoice: ExtractedInvoice;
  validation: ValidationReport;
  latencyMs: number;
  extractedAt: string;
}

export interface BenchmarkFieldMatch {
  vendor: boolean;
  invoice_number: boolean;
  date: boolean;
  currency: boolean;
  tax: boolean;
  total: boolean;
  line_items_count: boolean;
  line_items_sum: boolean;
}

export interface BenchmarkRowResult {
  sampleId: string;
  title: string;
  layoutType: string;
  expectedFlagged: boolean;
  actualFlagged: boolean;
  flagCorrect: boolean;
  matchedFields: number;
  totalFields: number;
  fieldAccuracyPct: number;
  fields: BenchmarkFieldMatch;
  latencyMs: number;
  extractedInvoice: ExtractedInvoice;
  validation: ValidationReport;
  error?: string;
}

export interface BenchmarkSummary {
  ranAt: string;
  layoutsEvaluated: number;
  totalLayouts: number;
  overallFieldAccuracyPct: number;
  mismatchDetectionPct: number;
  schemaValidCount: number;
  avgLatencyMs: number;
  rows: BenchmarkRowResult[];
}
