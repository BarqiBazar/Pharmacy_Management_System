import React from "react";
import CartItem from "./CartItem";

const CartItemTemplate = ({ items, updateCartLine, removeFromCart }) => {
  const safeItems = Array.isArray(items) ? items : [];
  return (
    <>
      {safeItems?.map((item) => (
        <CartItem
          key={item?.stock_id}
          item={item}
          updateCartLine={updateCartLine}
          removeFromCart={removeFromCart}
        />
      ))}
    </>
  );
};

export default CartItemTemplate;
