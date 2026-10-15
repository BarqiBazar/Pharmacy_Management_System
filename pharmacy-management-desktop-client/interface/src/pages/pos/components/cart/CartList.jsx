import React from "react";
import CartItemTemplate from "./CartItemTemplate";

const CartList = ({ items, updateCartLine, removeFromCart }) => {
  return (
    <tbody>
      <CartItemTemplate
        items={items}
        updateCartLine={updateCartLine}
        removeFromCart={removeFromCart}
      />
    </tbody>
  );
};

export default CartList;
