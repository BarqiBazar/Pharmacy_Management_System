import React from "react";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { Button } from "primereact/button";

const CartItem = ({
  item,
  unitOptions,
  updateCartItemQuantity,
  removeFromCart,
}) => {
  // Calculate max quantity based on unit type
  const getMaxQuantity = () => {
    if (!item) return 1;
    // For product units
    if (item.unitType === "product") {
      return item.totalStock || 1;
    }

    // For subunits
    if (item.unitType === "subUnit") {
      const packingSize = item.product_packing > 0 ? item.product_packing : 1;
      return (item.totalStock || 1) * packingSize;
    }

    // Default fallback
    return item.totalStock || 1;
  };

  return (
    <tr key={item?.stock_id} className="cart-row border-b text-sm">
      <td className="py-2 text-wrap break-words">
        {item?.product_name
          ? `${item.shelfNumber} | ${item.product_name}`
          : item?.name}
      </td>

      <td className="py-2">
        <Dropdown
          value={item?.unitType}
          options={unitOptions}
          onChange={(e) =>
            updateCartItemQuantity(item?.stock_id, item?.quantity, e.value)
          }
          placeholder="Select Unit"
          className="p-inputtext-sm w-full"
          disabled={!item || item?.totalStock <= 0}
        />
      </td>
      <td className="py-2">
        <InputNumber
          value={item?.quantity}
          onValueChange={(e) => {
            const value = e.value || 0; // Handle empty values
            updateCartItemQuantity(item?.stock_id, value, item?.unitType);
          }}
          mode="decimal"
          min={1}
          max={getMaxQuantity()}
          id="cart-quantity-input"
          className="p-inputtext-sm w-full"
          disabled={!item || item?.totalStock <= 0}
        />
      </td>
      <td className="py-2">
        {new Intl.NumberFormat("en-PK", {
          style: "currency",
          currency: "PKR",
        }).format(item?.totalPrice)}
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
