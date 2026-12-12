import { z } from "zod";

export const LineItemSchema = z.object({
  description: z.string().min(1, "Line item description is required"),
  quantity: z.number().finite(),
  unit_price: z.number().finite(),
  amount: z.number().finite(),
});

export const ExtractedInvoiceSchema = z.object({
  vendor: z.string().nullable(),
  invoice_number: z.string().nullable(),
  date: z.string().nullable(),
  raw_date: z.string().nullable(),
  currency: z.string().min(1).default("USD"),
  line_items: z.array(LineItemSchema),
  subtotal: z.number().finite().nullable(),
  tax: z.number().finite().nullable(),
  discount: z.number().finite().nullable(),
  total: z.number().finite().nullable(),
  extraction_notes: z.string().nullable(),
});

export type LineItem = z.infer<typeof LineItemSchema>;
export type ExtractedInvoice = z.infer<typeof ExtractedInvoiceSchema>;

export const INVOICE_JSON_SCHEMA_SPEC = `{
  "vendor": "string | null",
  "invoice_number": "string | null",
  "date": "YYYY-MM-DD | null",
  "raw_date": "string | null",
  "currency": "ISO-4217 string (default USD)",
  "line_items": [
    {
      "description": "string",
      "quantity": "number",
      "unit_price": "number",
      "amount": "number"
    }
  ],
  "subtotal": "number | null",
  "tax": "number | null",
  "discount": "number | null",
  "total": "number | null",
  "extraction_notes": "string | null"
}`;
