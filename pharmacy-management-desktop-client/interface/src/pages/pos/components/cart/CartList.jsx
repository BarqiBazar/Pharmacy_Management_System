import React from "react";
import CartItemTemplate from "./CartItemTemplate";

const CartList = ({
  items,
  unitOptions,
  updateCartItemQuantity,
  removeFromCart,
}) => {
  return (
    <tbody>
      <CartItemTemplate
        items={items}
        unitOptions={unitOptions}
        updateCartItemQuantity={updateCartItemQuantity}
        removeFromCart={removeFromCart}
      />
    </tbody>
  );
};

export default CartList;
