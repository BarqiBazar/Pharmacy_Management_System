import React from "react";
import { InputNumber } from "primereact/inputnumber";
import { Button } from "primereact/button";

/**
 * A cart line supports buying whole packs (Quantity) AND loose pieces (Sub Qty)
 * in a single row — both optional. There is no unit-type dropdown anymore.
 */
const CartItem = ({ item, updateCartLine, removeFromCart }) => {
  const packing = Number(item?.product_packing || 1) || 1;
  const outOfStock = !item || (Number(item?.totalStock) <= 0 && !item?.backorder);

  // Max whole packs available.
  const maxPacks = Math.floor(Number(item?.totalStock || 0));
  // Loose pieces still available after the packs already chosen on this line.
  const remainingPieces = Math.max(
    0,
    Math.floor(Number(item?.totalPacking || 0)) -
      Number(item?.packQty || 0) * packing
  );

  return (
    <tr key={item?.stock_id} className="cart-row border-b text-sm">
      <td className="py-2 text-wrap break-words">
        {item?.product_name
          ? `${item.shelfNumber} | ${item.product_name}`
          : item?.name}
        {item?.backorder && (
          <div className="text-xs font-semibold text-red-600">Out of stock - sold on order</div>
        )}
      </td>

      {/* Packs (Quantity) — optional */}
      <td className="py-2 px-1">
        <InputNumber
          value={item?.packQty}
          onValueChange={(e) =>
            updateCartLine(item?.stock_id, "packQty", e.value || 0)
          }
          min={0}
          max={item?.backorder ? undefined : maxPacks}
          minFractionDigits={0}
          maxFractionDigits={0}
          placeholder="0"
          inputClassName="w-full text-center"
          className="p-inputtext-sm w-full"
          disabled={outOfStock}
        />
      </td>

      {/* Loose pieces (Sub Qty) — optional */}
      <td className="py-2 px-1">
        <InputNumber
          value={item?.looseQty}
          onValueChange={(e) =>
            updateCartLine(item?.stock_id, "looseQty", e.value || 0)
          }
          min={0}
          max={item?.backorder ? undefined : remainingPieces}
          minFractionDigits={0}
          maxFractionDigits={0}
          placeholder="0"
          inputClassName="w-full text-center"
          className="p-inputtext-sm w-full"
          disabled={outOfStock || packing <= 1}
          tooltip={
            packing <= 1
              ? "This product has no pack size, so it can't be split into loose pieces."
              : undefined
          }
        />
      </td>

      <td className="py-2">
        {new Intl.NumberFormat("en-PK", {
          style: "currency",
          currency: "PKR",
        }).format(item?.totalPrice || 0)}
      </td>

      <td className="text-center py-2">
        <Button
          icon="pi pi-times"
          severity="danger"
          size="small"
          tooltip="Remove item"
          tooltipOptions={{ position: "left" }}
          onClick={() => removeFromCart(item?.stock_id)}
        />
      </td>
    </tr>
  );
};

export default CartItem;
