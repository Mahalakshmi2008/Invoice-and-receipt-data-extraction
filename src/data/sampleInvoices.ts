import type { ExtractedInvoice } from "../shared/invoiceSchema.ts";

export interface SampleInvoice {
  id: string;
  title: string;
  layoutType: string;
  category: "valid" | "error" | "edge-case";
  expectedFlagged: boolean;
  description: string;
  rawText: string;
  groundTruth: ExtractedInvoice;
}

export const SAMPLE_INVOICES: SampleInvoice[] = [
  {
    id: "acme-supplies",
    title: "ACME Supplies · Standard Itemized (Mismatch)",
    layoutType: "Plain Text Summary",
    category: "error",
    expectedFlagged: true,
    description: "Compact plain-text invoice with deliberate +$1.50 total discrepancy.",
    rawText: `ACME Supplies
Invoice INV-2041
Date 2026-11-18

Widgets x 4          40.00
Cables x 2           15.00
Tax                   5.50

Total                62.00`,
    groundTruth: {
      vendor: "ACME Supplies",
      invoice_number: "INV-2041",
      date: "2026-11-18",
      raw_date: "2026-11-18",
      currency: "USD",
      line_items: [
        { description: "Widgets", quantity: 4, unit_price: 10.0, amount: 40.0 },
        { description: "Cables", quantity: 2, unit_price: 7.5, amount: 15.0 },
      ],
      subtotal: null,
      tax: 5.5,
      discount: null,
      total: 62.0,
      extraction_notes: null,
    },
  },
  {
    id: "northwind-cloud",
    title: "Northwind Cloud Services · SaaS Billing",
    layoutType: "Tabular SaaS Statement",
    category: "valid",
    expectedFlagged: false,
    description: "Multi-line SaaS subscription with volume discount and sales tax.",
    rawText: `NORTHWIND CLOUD SERVICES INC.
742 Evergreen Way, Seattle, WA 98101
INVOICE #: NWC-2026-8812
BILLING DATE: 2026-10-01
BILL TO: Meridian Operations Group

DESCRIPTION                     QTY    UNIT PRICE      AMOUNT
---------------------------------------------------------------
Enterprise Seats (Monthly)       25        $24.00     $600.00
API Overage Pack (100k req)       3        $45.00     $135.00
Dedicated VPC Add-on              1       $120.00     $120.00
---------------------------------------------------------------
Subtotal:                                             $855.00
Loyalty Discount:                                     -$55.00
WA State Tax (8.0%):                                   $64.00
TOTAL DUE (USD):                                      $864.00`,
    groundTruth: {
      vendor: "Northwind Cloud Services Inc.",
      invoice_number: "NWC-2026-8812",
      date: "2026-10-01",
      raw_date: "2026-10-01",
      currency: "USD",
      line_items: [
        { description: "Enterprise Seats (Monthly)", quantity: 25, unit_price: 24.0, amount: 600.0 },
        { description: "API Overage Pack (100k req)", quantity: 3, unit_price: 45.0, amount: 135.0 },
        { description: "Dedicated VPC Add-on", quantity: 1, unit_price: 120.0, amount: 120.0 },
      ],
      subtotal: 855.0,
      tax: 64.0,
      discount: 55.0,
      total: 864.0,
      extraction_notes: null,
    },
  },
  {
    id: "pacific-freight",
    title: "Pacific Freight & Drayage · Logistics BOL",
    layoutType: "Freight & Customs Bill",
    category: "valid",
    expectedFlagged: false,
    description: "Zero-tax freight drayage invoice with customs and fuel surcharges.",
    rawText: `PACIFIC FREIGHT & DRAYAGE LLC
Bill of Lading / Freight Invoice: BOL-90431
Issue Date: 22-Sep-2026
Currency: USD

Line 1 | Container Drayage LAX-ONT | 2 trips @ $420.00 | $840.00
Line 2 | Pallet Handling & Shrink Wrap | 14 pallets @ $12.50 | $175.00
Line 3 | Fuel Surcharge | 1 @ $98.40 | $98.40
Line 4 | Customs Clearance Fee | 1 @ $150.00 | $150.00

Tax: $0.00
Total Freight Payable: $1,263.40`,
    groundTruth: {
      vendor: "Pacific Freight & Drayage LLC",
      invoice_number: "BOL-90431",
      date: "2026-09-22",
      raw_date: "22-Sep-2026",
      currency: "USD",
      line_items: [
        { description: "Container Drayage LAX-ONT", quantity: 2, unit_price: 420.0, amount: 840.0 },
        { description: "Pallet Handling & Shrink Wrap", quantity: 14, unit_price: 12.5, amount: 175.0 },
        { description: "Fuel Surcharge", quantity: 1, unit_price: 98.4, amount: 98.4 },
        { description: "Customs Clearance Fee", quantity: 1, unit_price: 150.0, amount: 150.0 },
      ],
      subtotal: null,
      tax: 0.0,
      discount: null,
      total: 1263.4,
      extraction_notes: null,
    },
  },
  {
    id: "bistro-meridian",
    title: "Bistro Meridian · POS Thermal Receipt",
    layoutType: "Thermal Receipt",
    category: "valid",
    expectedFlagged: false,
    description: "Compact restaurant receipt with MM/DD/YYYY date and shorthand lines.",
    rawText: `BISTRO MERIDIAN
418 Market St, San Francisco
Receipt #RCP-4419
11/04/2026  19:42

2 Wood-Fired Flatbread  @18.00    36.00
1 Atlantic Salmon Plate @34.00    34.00
2 Sparkling Water 750ml @ 6.50    13.00

SUBTOTAL                          83.00
TAX 9.0%                           7.47
TOTAL                             90.47
PAID VISA **** 4821`,
    groundTruth: {
      vendor: "Bistro Meridian",
      invoice_number: "RCP-4419",
      date: "2026-11-04",
      raw_date: "11/04/2026",
      currency: "USD",
      line_items: [
        { description: "Wood-Fired Flatbread", quantity: 2, unit_price: 18.0, amount: 36.0 },
        { description: "Atlantic Salmon Plate", quantity: 1, unit_price: 34.0, amount: 34.0 },
        { description: "Sparkling Water 750ml", quantity: 2, unit_price: 6.5, amount: 13.0 },
      ],
      subtotal: 83.0,
      tax: 7.47,
      discount: null,
      total: 90.47,
      extraction_notes: null,
    },
  },
  {
    id: "kestrel-legal",
    title: "Kestrel Legal Partners · Hourly Retainer",
    layoutType: "Professional Services",
    category: "valid",
    expectedFlagged: false,
    description: "Legal services invoice with fractional hours and reimbursable filing fee.",
    rawText: `KESTREL LEGAL PARTNERS LLP
Statement of Account
Reference: KLP-1089
Date Issued: October 15, 2026

Services Rendered:
- MSA Contract Redline (2.5 hrs @ $380.00/hr): $950.00
- IP Assignment Review (1.25 hrs @ $400.00/hr): $500.00
- State Filing Fee Reimbursement (1 @ $75.00): $75.00

Tax: $0.00
Balance Due: $1,525.00 USD`,
    groundTruth: {
      vendor: "Kestrel Legal Partners LLP",
      invoice_number: "KLP-1089",
      date: "2026-10-15",
      raw_date: "October 15, 2026",
      currency: "USD",
      line_items: [
        { description: "MSA Contract Redline", quantity: 2.5, unit_price: 380.0, amount: 950.0 },
        { description: "IP Assignment Review", quantity: 1.25, unit_price: 400.0, amount: 500.0 },
        { description: "State Filing Fee Reimbursement", quantity: 1, unit_price: 75.0, amount: 75.0 },
      ],
      subtotal: null,
      tax: 0.0,
      discount: null,
      total: 1525.0,
      extraction_notes: null,
    },
  },
  {
    id: "vanguard-hardware",
    title: "Vanguard Hardware · Line-Item Error",
    layoutType: "Wholesale SKU Table",
    category: "error",
    expectedFlagged: true,
    description: "Deliberate line-item multiplication error: 6 × $18.50 = $111.00, printed $121.00.",
    rawText: `VANGUARD HARDWARE WHOLESALE
Order Invoice: VH-77310
Invoice Date: 2026-11-09

SKU      ITEM                         QTY    RATE      LINE TOTAL
HW-12    M12 Stainless Bolt Box         6    $18.50       $121.00
TW-04    Torque Wrench 1/2in            2    $64.00       $128.00

Subtotal: $249.00
Sales Tax (8%): $19.92
Invoice Total: $268.92`,
    groundTruth: {
      vendor: "Vanguard Hardware Wholesale",
      invoice_number: "VH-77310",
      date: "2026-11-09",
      raw_date: "2026-11-09",
      currency: "USD",
      line_items: [
        { description: "M12 Stainless Bolt Box", quantity: 6, unit_price: 18.5, amount: 121.0 },
        { description: "Torque Wrench 1/2in", quantity: 2, unit_price: 64.0, amount: 128.0 },
      ],
      subtotal: 249.0,
      tax: 19.92,
      discount: null,
      total: 268.92,
      extraction_notes: null,
    },
  },
  {
    id: "atelier-nord",
    title: "Atelier Nord · European EUR / VAT",
    layoutType: "EU Comma-Decimal Format",
    category: "edge-case",
    expectedFlagged: false,
    description: "European invoice using EUR, DD.MM.YYYY date, and comma decimal formatting.",
    rawText: `Atelier Nord Design Studio GmbH
Rechnungsnummer: AN-2026-04
Datum: 14.10.2026
Währung: EUR

1x Brand System Guidelines          1.250,00 €
4x Print Packaging Templates (à 180,00 €)   720,00 €

Zwischensumme (Netto):              1.970,00 €
MwSt. 19%:                            374,30 €
Gesamtbetrag:                       2.344,30 €`,
    groundTruth: {
      vendor: "Atelier Nord Design Studio GmbH",
      invoice_number: "AN-2026-04",
      date: "2026-10-14",
      raw_date: "14.10.2026",
      currency: "EUR",
      line_items: [
        { description: "Brand System Guidelines", quantity: 1, unit_price: 1250.0, amount: 1250.0 },
        { description: "Print Packaging Templates", quantity: 4, unit_price: 180.0, amount: 720.0 },
      ],
      subtotal: 1970.0,
      tax: 374.3,
      discount: null,
      total: 2344.3,
      extraction_notes: null,
    },
  },
  {
    id: "apex-utilities",
    title: "Apex Utilities · Tiered Energy Statement",
    layoutType: "Utility Statement",
    category: "valid",
    expectedFlagged: false,
    description: "Commercial power bill with high-quantity kWh rates and municipal tax.",
    rawText: `APEX UTILITIES & GRID CORP
Commercial Electricity Statement
Account / Invoice No: UTIL-55902
Statement Date: 2026-10-31

Metered Usage Breakdown:
Peak Commercial kWh      1400 kWh x $0.22     $308.00
Off-Peak kWh             2100 kWh x $0.14     $294.00
Base Meter Service Charge   1 mo  x $45.00     $45.00

Subtotal Charges:                             $647.00
Municipal Utility Tax (5%):                    $32.35
Amount Due:                                   $679.35`,
    groundTruth: {
      vendor: "Apex Utilities & Grid Corp",
      invoice_number: "UTIL-55902",
      date: "2026-10-31",
      raw_date: "2026-10-31",
      currency: "USD",
      line_items: [
        { description: "Peak Commercial kWh", quantity: 1400, unit_price: 0.22, amount: 308.0 },
        { description: "Off-Peak kWh", quantity: 2100, unit_price: 0.14, amount: 294.0 },
        { description: "Base Meter Service Charge", quantity: 1, unit_price: 45.0, amount: 45.0 },
      ],
      subtotal: 647.0,
      tax: 32.35,
      discount: null,
      total: 679.35,
      extraction_notes: null,
    },
  },
  {
    id: "harbor-medical",
    title: "Harbor Medical Supplies · Total Overcharge",
    layoutType: "Medical Supply Order",
    category: "error",
    expectedFlagged: true,
    description: "Deliberate +$10.00 addition error between subtotal + tax and printed total.",
    rawText: `HARBOR MEDICAL SUPPLIES
Invoice Number: HMS-33021
Date: 2026-11-12

Item                           Qty    Unit      Ext. Price
Nitrile Exam Gloves Case        8    $35.00       $280.00
Sterile Gauze Packs            10    $20.00       $200.00

Subtotal: $480.00
Tax (8.0%): $38.40
TOTAL AMOUNT DUE: $528.40`,
    groundTruth: {
      vendor: "Harbor Medical Supplies",
      invoice_number: "HMS-33021",
      date: "2026-11-12",
      raw_date: "2026-11-12",
      currency: "USD",
      line_items: [
        { description: "Nitrile Exam Gloves Case", quantity: 8, unit_price: 35.0, amount: 280.0 },
        { description: "Sterile Gauze Packs", quantity: 10, unit_price: 20.0, amount: 200.0 },
      ],
      subtotal: 480.0,
      tax: 38.4,
      discount: null,
      total: 528.4,
      extraction_notes: null,
    },
  },
  {
    id: "summit-catering",
    title: "Summit Catering Co. · Event Discount",
    layoutType: "Event Catering Invoice",
    category: "valid",
    expectedFlagged: false,
    description: "Corporate catering invoice with multiple lines, corporate discount, and tax.",
    rawText: `Summit Catering Co.
Event Invoice #SC-819
Event Date: 2026-11-02

30 x Executive Lunch Buffet @ $28.00 = $840.00
1  x Espresso & Pastry Bar  @ $165.00 = $165.00
4  x Service & Setup Staff  @ $45.00 = $180.00

Gross Subtotal: $1,185.00
Corporate Partner Discount: -$100.00
Sales Tax: $86.80
Net Balance Due: $1,171.80`,
    groundTruth: {
      vendor: "Summit Catering Co.",
      invoice_number: "SC-819",
      date: "2026-11-02",
      raw_date: "2026-11-02",
      currency: "USD",
      line_items: [
        { description: "Executive Lunch Buffet", quantity: 30, unit_price: 28.0, amount: 840.0 },
        { description: "Espresso & Pastry Bar", quantity: 1, unit_price: 165.0, amount: 165.0 },
        { description: "Service & Setup Staff", quantity: 4, unit_price: 45.0, amount: 180.0 },
      ],
      subtotal: 1185.0,
      tax: 86.8,
      discount: 100.0,
      total: 1171.8,
      extraction_notes: null,
    },
  },
  {
    id: "redwood-construction",
    title: "Redwood Construction · Missing Invoice No.",
    layoutType: "Handwritten / Informal Slip",
    category: "edge-case",
    expectedFlagged: false,
    description: "Delivery slip missing an invoice number and using ordinal text date.",
    rawText: `Redwood Construction Materials
Yard Pickup Ticket
Date: Nov 3rd, 2026

Douglas Fir 2x4x8 Studs   40 pcs @ $5.25   $210.00
Exterior Deck Screws 5lb   3 tubs @ $29.00   $87.00

Subtotal: $297.00
Tax: $23.76
Total Paid: $320.76`,
    groundTruth: {
      vendor: "Redwood Construction Materials",
      invoice_number: null,
      date: "2026-11-03",
      raw_date: "Nov 3rd, 2026",
      currency: "USD",
      line_items: [
        { description: "Douglas Fir 2x4x8 Studs", quantity: 40, unit_price: 5.25, amount: 210.0 },
        { description: "Exterior Deck Screws 5lb", quantity: 3, unit_price: 29.0, amount: 87.0 },
      ],
      subtotal: 297.0,
      tax: 23.76,
      discount: null,
      total: 320.76,
      extraction_notes: null,
    },
  },
  {
    id: "stratos-telemetry",
    title: "Stratos Telemetry · Email Prose Invoice",
    layoutType: "Unstructured Email Text",
    category: "valid",
    expectedFlagged: false,
    description: "Conversational email invoice with no tax line and prose quantities.",
    rawText: `From: billing@stratostelemetry.io
Subject: Invoice STL-9910 for Hardware Batch

Hi AP team,
Please find our invoice STL-9910 dated 2026-11-15 for the November hardware order:
- 2 units of LoRaWAN Gateway Node at $215.00 each ($430.00)
- 2 units of Weatherproof Enclosure at $42.50 each ($85.00)

No sales tax applies (resale certificate on file).
Total due: $515.00 USD.`,
    groundTruth: {
      vendor: "Stratos Telemetry Labs",
      invoice_number: "STL-9910",
      date: "2026-11-15",
      raw_date: "2026-11-15",
      currency: "USD",
      line_items: [
        { description: "LoRaWAN Gateway Node", quantity: 2, unit_price: 215.0, amount: 430.0 },
        { description: "Weatherproof Enclosure", quantity: 2, unit_price: 42.5, amount: 85.0 },
      ],
      subtotal: null,
      tax: 0.0,
      discount: null,
      total: 515.0,
      extraction_notes: null,
    },
  },
  {
    id: "metro-office",
    title: "Metro Office Depot · Retail Coupon",
    layoutType: "Retail Store Receipt",
    category: "valid",
    expectedFlagged: false,
    description: "Office supply receipt with coupon discount and 8% sales tax.",
    rawText: `METRO OFFICE DEPOT - Store #14
Trans ID: MOD-61284
Date: 2026-10-28

A4 Copy Paper Case (5 x $32.00)       160.00
Black Toner Cartridge (2 x $89.50)    179.00
Ergonomic Mouse Pad (4 x $11.25)       45.00

Subtotal                              384.00
Store Coupon -$20.00                  -20.00
Tax                                    29.12
Grand Total                           393.12`,
    groundTruth: {
      vendor: "Metro Office Depot",
      invoice_number: "MOD-61284",
      date: "2026-10-28",
      raw_date: "2026-10-28",
      currency: "USD",
      line_items: [
        { description: "A4 Copy Paper Case", quantity: 5, unit_price: 32.0, amount: 160.0 },
        { description: "Black Toner Cartridge", quantity: 2, unit_price: 89.5, amount: 179.0 },
        { description: "Ergonomic Mouse Pad", quantity: 4, unit_price: 11.25, amount: 45.0 },
      ],
      subtotal: 384.0,
      tax: 29.12,
      discount: 20.0,
      total: 393.12,
      extraction_notes: null,
    },
  },
  {
    id: "bluefin-marine",
    title: "Bluefin Marine · Subtotal Error",
    layoutType: "Maritime Cargo Manifest",
    category: "error",
    expectedFlagged: true,
    description: "Deliberate -$100.00 under-summed subtotal ($2,040 vs $2,140 actual items).",
    rawText: `BLUEFIN MARINE LOGISTICS
Invoice No: BML-2026-119
Date: 2026-11-19

Cargo Charges:
1) Refrigerated Cargo Hold  | Qty 2 | $820.00 ea | $1,640.00
2) Port Terminal Handling   | Qty 1 | $500.00 ea |   $500.00

Stated Subtotal: $2,040.00
Port Tax (8%):     $163.20
Total Due:       $2,203.20`,
    groundTruth: {
      vendor: "Bluefin Marine Logistics",
      invoice_number: "BML-2026-119",
      date: "2026-11-19",
      raw_date: "2026-11-19",
      currency: "USD",
      line_items: [
        { description: "Refrigerated Cargo Hold", quantity: 2, unit_price: 820.0, amount: 1640.0 },
        { description: "Port Terminal Handling", quantity: 1, unit_price: 500.0, amount: 500.0 },
      ],
      subtotal: 2040.0,
      tax: 163.2,
      discount: null,
      total: 2203.2,
      extraction_notes: null,
    },
  },
  {
    id: "solstice-photo",
    title: "Solstice Studio · GBP Freelance Invoice",
    layoutType: "Creative Studio Invoice",
    category: "valid",
    expectedFlagged: false,
    description: "UK freelance photography invoice in GBP with 20% VAT.",
    rawText: `SOLSTICE STUDIO PHOTOGRAPHY LTD
Invoice Ref: SSP-077
Issued: 07/11/2026 (DD/MM/YYYY)
Currency: GBP (£)

Full-Day Architectural Shoot   1 day  @ £950.00   £950.00
Tilt-Shift Lens Rental         1 unit @ £140.00   £140.00
Rail Travel Reimbursement      1      @  £68.50    £68.50

Net Subtotal:                                    £1,158.50
VAT (20%):                                         £231.70
Total Payable:                                   £1,390.20`,
    groundTruth: {
      vendor: "Solstice Studio Photography Ltd",
      invoice_number: "SSP-077",
      date: "2026-11-07",
      raw_date: "07/11/2026",
      currency: "GBP",
      line_items: [
        { description: "Full-Day Architectural Shoot", quantity: 1, unit_price: 950.0, amount: 950.0 },
        { description: "Tilt-Shift Lens Rental", quantity: 1, unit_price: 140.0, amount: 140.0 },
        { description: "Rail Travel Reimbursement", quantity: 1, unit_price: 68.5, amount: 68.5 },
      ],
      subtotal: 1158.5,
      tax: 231.7,
      discount: null,
      total: 1390.2,
      extraction_notes: null,
    },
  },
];
