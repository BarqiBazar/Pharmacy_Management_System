// Server-side copy of the POS checks. Returns an error message, or null if the sale is fine.

const num = (v) => Number(v) || 0;

const MAX_OVER_PAYMENT = 5000;

const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const findExpired = (stocks) =>
  stocks.find((s) => s.expiryDate && String(s.expiryDate).split("T")[0] < today());

// lines: [{ stock, packing, unitType, quantity }]
const checkTotals = (lines, sale) => {
  // Same rounding as the cart: packs and loose pieces of one batch form one line.
  const byBatch = new Map();
  for (const { stock, packing, unitType, quantity } of lines) {
    const retail = num(stock.retailPrice);
    const price = unitType === "product" ? retail * quantity : (retail / packing) * quantity;
    byBatch.set(stock._id, (byBatch.get(stock._id) || 0) + price);
  }
  const items = [...byBatch.values()].reduce((sum, price) => sum + Math.round(price), 0);

  const procedureFees = (sale.procedures || []).map((p) => num(p?.fee));
  const amounts = [sale.discount, sale.fee, sale.serviceFee, sale.paidAmount].map(num);
  if ([...amounts, ...procedureFees].some((v) => v < 0)) return "Amounts cannot be negative.";

  const [discount, fee, serviceFee, paid] = amounts;
  const procedures = procedureFees.reduce((a, b) => a + b, 0);
  const extra = fee + serviceFee;
  // The apps cap the discount differently (items only, or items + procedures).
  const lowest = Math.max(items + procedures - discount, 0) + extra;
  const highest = items - Math.min(discount, items) + procedures + extra;
  const total = num(sale.grandTotal);

  if (total < lowest - 1 || total > highest + 1) {
    return `Bill total does not match current prices (expected Rs ${lowest}). Remove the items and add them again.`;
  }
  if (sale.patient_id === "walk-in" && paid < total - 0.01) {
    return "A walk-in sale must be paid in full. Select a customer to sell on credit.";
  }
  if (paid > total + MAX_OVER_PAYMENT) {
    return `Paid amount cannot be more than Rs ${MAX_OVER_PAYMENT} above the bill.`;
  }
  return null;
};

module.exports = { findExpired, checkTotals };
