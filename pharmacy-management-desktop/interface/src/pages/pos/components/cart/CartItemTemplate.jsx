import React from "react";
import CartItem from "./CartItem";

const CartItemTemplate = ({
  items,
  unitOptions,
  updateCartItemQuantity,
  removeFromCart,
}) => {
  const safeItems = Array.isArray(items) ? items : [];
  return (
    <>
      {safeItems?.map((item) => (
        <CartItem
          key={item?.stock_id}
          item={item}
          unitOptions={unitOptions}
          updateCartItemQuantity={updateCartItemQuantity}
          removeFromCart={removeFromCart}
        />
      ))}
    </>
  );
};

export default CartItemTemplate;
