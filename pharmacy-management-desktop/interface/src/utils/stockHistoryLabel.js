/**
 * Display label for a stock history row. Pre-sales (sold while the batch had no stock) and the
 * restock that settles them get their own names; everything else keeps its action name.
 */
export const stockActionLabel = (item) => {
  const a = item?.action;
  const ch = item?.changes || {};
  const after = Number(item?.stock_snapshot?.totalStock);
  const before = Number(item?.previous_snapshot?.totalStock);
  if (a === "SALE" && after < 0) return before > 0 ? "SALE + PRE-SELLING" : "PRE-SELLING";
  if (a === "STOCK_ADJUSTMENT" && ch.settled_by_stock_id) return "PRE-SELLING SETTLED";
  if (Number(ch.presale_deducted) > 0) return "RESTOCK";
  return a;
};
