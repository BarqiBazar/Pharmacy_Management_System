import StockItemTemplate from "./StockItemTemplate";

const StockList = ({ stock, addToCart }) => {
  return <StockItemTemplate stockItems={stock} addToCart={addToCart} />;
};

export default StockList;
