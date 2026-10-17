/**
 * Parse the text a barcode / QR scanner types for a pharmacy pack.
 *
 * Supported layout (GS1 style, no separators), in any order after the product code:
 *   01 + 14 digits      GTIN (product code)
 *   17 + YYMMDD         expiry date  (day "00" = last day of that month)
 *   15 + YYMMDD         best-before date (used as expiry when 17 is absent)
 *   11 + YYMMDD         production / manufacture date
 *   10 + text           batch / lot number (ends where the next code starts)
 *   240 + text          description - the rest of the string, e.g. "TedaviDDR30mg30CapsRs.870.00"
 * The price is read from the "Rs" part of the description ("Rs.870.00" -> 870, "Rs700" -> 700).
 *
 * Returns { recognized, gtin, expiryDate, productionDate, batch, price, description }.
 * Anything not found is null, so callers only fill what the scan really contained.
 */

const toDate = (yymmdd) => {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  const yy = Number(yymmdd.slice(0, 2));
  const mm = Number(yymmdd.slice(2, 4));
  let dd = Number(yymmdd.slice(4, 6));
  if (mm < 1 || mm > 12) return null;
  const year = 2000 + yy;
  if (dd === 0) dd = new Date(year, mm, 0).getDate(); // GS1: day 00 = end of month
  const d = new Date(year, mm - 1, dd);
  return d.getMonth() === mm - 1 ? d : null;
};

// where a variable-length value (batch) stops: the next date code or the 240 description
const NEXT_CODE = /(?:1[157]\d{6})|240/;

export const parseScan = (input) => {
  const text = String(input ?? "").trim();
  const out = {
    recognized: false,
    gtin: null,
    expiryDate: null,
    productionDate: null,
    batch: null,
    price: null,
    description: null,
  };
  if (!/^01\d{14}/.test(text)) return out;

  let i = 0;
  let bestBefore = null;
  while (i < text.length) {
    const rest = text.slice(i);
    if (/^01\d{14}/.test(rest) && !out.gtin) {
      out.gtin = rest.slice(2, 16);
      i += 16;
    } else if (/^17\d{6}/.test(rest) && !out.expiryDate) {
      out.expiryDate = toDate(rest.slice(2, 8));
      i += 8;
    } else if (/^15\d{6}/.test(rest) && !bestBefore) {
      bestBefore = toDate(rest.slice(2, 8));
      i += 8;
    } else if (/^11\d{6}/.test(rest) && !out.productionDate) {
      out.productionDate = toDate(rest.slice(2, 8));
      i += 8;
    } else if (rest.startsWith("240")) {
      out.description = rest.slice(3).trim();
      break;
    } else if (rest.startsWith("10") && out.batch === null) {
      const body = rest.slice(2);
      const m = body.slice(1).search(NEXT_CODE); // batch has at least one character
      const end = m === -1 ? body.length : m + 1;
      out.batch = body.slice(0, end);
      i += 2 + end;
    } else {
      i += 1; // skip anything unknown
    }
  }

  if (!out.expiryDate) out.expiryDate = bestBefore;

  if (out.description) {
    const p = out.description.match(/Rs\.?\s*([\d,]+(?:\.\d+)?)/i);
    if (p) out.price = Number(p[1].replace(/,/g, ""));
  }

  out.recognized = !!(out.gtin && (out.batch || out.expiryDate || out.price));
  return out;
};
