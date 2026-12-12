import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { z } from "zod";
import { ExtractedInvoiceSchema } from "./src/shared/invoiceSchema.ts";
import { validateInvoice } from "./src/shared/validation.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-4-hydrogen";

const ExtractRequestSchema = z
  .object({
    rawText: z.string().optional(),
    file: z
      .object({
        name: z.string(),
        mimeType: z.string(),
        base64: z.string(),
      })
      .optional(),
  })
  .refine((data) => Boolean(data.rawText?.trim()) || Boolean(data.file?.base64), {
    message: "Provide either invoice text or an uploaded PDF/image file.",
  });

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

const SYSTEM_INSTRUCTION = `You are a precision Accounts-Payable Invoice & Receipt Extraction Engine.
Your job is to convert unstructured invoice text, PDFs, or receipt images into strict structured JSON matching the response schema.

CRITICAL EXTRACTION RULES:
1. NEVER auto-correct or recalculate printed numbers. Always extract the literal values printed on the document for every line item amount, subtotal, tax, discount, and total—even if the arithmetic on the document is wrong. Our downstream validation layer audits the math.
2. Line items: extract every billable product/service line with description, quantity (default 1 if omitted), unit_price (derive unit_price = amount if quantity is 1 and unit_price is omitted), and line amount. Do NOT include tax, subtotal, discount, or total rows inside line_items.
3. Dates: record the exact date text in raw_date, and normalize date to strict ISO-8601 YYYY-MM-DD. Watch for European DD.MM.YYYY or DD/MM/YYYY vs US MM/DD/YYYY cues.
4. Currency & number formatting: convert European decimal commas (e.g., "1.250,00 €") to standard JSON floats (1250.0) and set currency to the 3-letter ISO-4217 code (USD, EUR, GBP, CAD, etc.).
5. Discounts: if a discount or coupon is listed, store discount as a positive number (e.g., "-$55.00" -> 55.0), or null if no discount exists.
6. Missing fields: if vendor, invoice_number, date, subtotal, tax, discount, or total is absent on the document, return null—never invent missing identifiers.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    vendor: {
      type: Type.STRING,
      nullable: true,
      description: "Legal or trading name of the vendor/merchant issuing the invoice.",
    },
    invoice_number: {
      type: Type.STRING,
      nullable: true,
      description: "Invoice, receipt, or reference number, or null if absent.",
    },
    date: {
      type: Type.STRING,
      nullable: true,
      description: "Invoice date normalized to YYYY-MM-DD, or null if missing.",
    },
    raw_date: {
      type: Type.STRING,
      nullable: true,
      description: "Exact raw date string as printed on the document.",
    },
    currency: {
      type: Type.STRING,
      description: "3-letter ISO-4217 currency code such as USD, EUR, GBP.",
    },
    line_items: {
      type: Type.ARRAY,
      description: "Extracted itemized charges (excluding subtotal, tax, discount, and total).",
      items: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          unit_price: { type: Type.NUMBER },
          amount: { type: Type.NUMBER },
        },
        required: ["description", "quantity", "unit_price", "amount"],
      },
    },
    subtotal: {
      type: Type.NUMBER,
      nullable: true,
      description: "Printed subtotal before tax/discounts if shown, else null.",
    },
    tax: {
      type: Type.NUMBER,
      nullable: true,
      description: "Printed tax/VAT amount if shown, else null.",
    },
    discount: {
      type: Type.NUMBER,
      nullable: true,
      description: "Positive discount amount if a discount/coupon is deducted, else null.",
    },
    total: {
      type: Type.NUMBER,
      nullable: true,
      description: "Printed grand total / balance due.",
    },
    extraction_notes: {
      type: Type.STRING,
      nullable: true,
      description: "Optional brief note if any text was ambiguous or partially legible.",
    },
  },
  required: [
    "vendor",
    "invoice_number",
    "date",
    "raw_date",
    "currency",
    "line_items",
    "subtotal",
    "tax",
    "discount",
    "total",
    "extraction_notes",
  ],
};

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the server environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 400 * Math.pow(2, attempt - 1)));
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "20mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, model: MODEL_NAME });
  });

  app.post("/api/extract", async (req, res) => {
    const startTime = Date.now();
    try {
      const parsedBody = ExtractRequestSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: parsedBody.error.issues[0]?.message ?? "Invalid request payload.",
        });
        return;
      }

      const { rawText, file } = parsedBody.data;
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (file) {
        const normalizedMime = file.mimeType === "image/jpg" ? "image/jpeg" : file.mimeType;
        if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
          res.status(400).json({
            error: `Unsupported file type "${file.mimeType}". Upload PDF, PNG, JPG, or WEBP.`,
          });
          return;
        }
        parts.push({
          inlineData: {
            mimeType: normalizedMime,
            data: file.base64,
          },
        });
        parts.push({
          text: `Extract all structured invoice fields from the attached document (${file.name}).`,
        });
      }

      if (rawText?.trim()) {
        parts.push({
          text: `Extract all structured invoice fields from the following document text:\n\n${rawText.trim()}`,
        });
      }

      const ai = createGeminiClient();
      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: { parts },
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const responseText = (response.text ?? "").trim();
      if (!responseText) {
        res.status(502).json({ error: "Model returned an empty response." });
        return;
      }

      let rawJson: unknown;
      try {
        rawJson = JSON.parse(responseText);
      } catch {
        res.status(502).json({
          error: "Model output could not be parsed as valid JSON.",
          rawOutput: responseText,
        });
        return;
      }

      const schemaResult = ExtractedInvoiceSchema.safeParse(rawJson);
      if (!schemaResult.success) {
        res.status(422).json({
          error: "Extracted JSON failed strict schema validation.",
          issues: schemaResult.error.issues,
          rawOutput: rawJson,
        });
        return;
      }

      const invoice = schemaResult.data;
      const validation = validateInvoice(invoice);
      const latencyMs = Date.now() - startTime;

      res.json({
        invoice,
        validation,
        latencyMs,
        schemaValid: true,
      });
    } catch (error) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" && errObj.status >= 400 ? errObj.status : 500;
      const message =
        errObj?.message || "Extraction failed due to an unexpected server error.";
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("/{*path}", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Invoice Data Extractor listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
