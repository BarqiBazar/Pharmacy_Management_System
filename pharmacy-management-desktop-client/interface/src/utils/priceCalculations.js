export const calculateItemPrice = (item) => {
  if (!item) return 0;

  // Ensure all values are numbers
  const packing = Number(item?.product_packing || 1);
  const retailPrice = Number(item?.retailPrice || 0);

  if (item.unitType === "subUnit") {
    const subUnitPrice = retailPrice / packing;
    const quantity = Number(item.quantity || 0);
    return Math.round(subUnitPrice * quantity);
  } else {
    const quantity = Number(item.quantity || 0);
    return Math.round(retailPrice * quantity);
  }
};

/**
 * Price for a single cart line that may contain BOTH whole packs and loose pieces.
 *   line = packQty * retailPrice + looseQty * (retailPrice / packing)
 */
export const calculateLinePrice = (item) => {
  if (!item) return 0;
  const packing = Number(item?.product_packing || 1) || 1;
  const retail = Number(item?.retailPrice || 0);
  const packs = Number(item?.packQty || 0);
  const loose = Number(item?.looseQty || 0);
  const packsTotal = retail * packs;
  const looseTotal = packing > 0 ? (retail / packing) * loose : 0;
  return Math.round(packsTotal + looseTotal);
};

/**
 * Expand pack+loose cart lines into the unit-type line items the backend and
 * receipt expect: a "product" line for whole packs and a "subUnit" line for
 * loose pieces. Lines with zero quantity are dropped.
 */
export const expandCartItems = (items = []) => {
  const out = [];
  for (const it of items || []) {
    const packing = Number(it?.product_packing || 1) || 1;
    const retail = Number(it?.retailPrice || 0);
    const packs = Number(it?.packQty || 0);
    const loose = Number(it?.looseQty || 0);
    const base = {
      stock_id: it.stock_id,
      product_id: it.product_id,
      product_name: it.product_name,
      product_packing: it.product_packing,
      batchNumber: it.batchNumber,
      expiryDate: it.expiryDate,
      strength: it.strength,
      formula: it.formula,
      retailPrice: it.retailPrice,
      purchasePrice: it.purchasePrice,
      totalStock: it.totalStock,
      totalPacking: it.totalPacking,
      shelfNumber: it.shelfNumber,
    };
    if (packs > 0) {
      out.push({
        ...base,
        unitType: "product",
        quantity: packs,
        totalPrice: Math.round(retail * packs),
      });
    }
    if (loose > 0) {
      out.push({
        ...base,
        unitType: "subUnit",
        quantity: loose,
        totalPrice: Math.round((retail / packing) * loose),
      });
    }
  }
  return out;
};

export const calculateTotalPrice = (cartItems) => {
  if (!cartItems?.length) return 0;

  const total = cartItems.reduce((sum, item) => {
    const itemTotal = calculateItemPrice(item);
    return Number(sum) + Number(itemTotal);
  }, 0);

  return Math.round(total);
};