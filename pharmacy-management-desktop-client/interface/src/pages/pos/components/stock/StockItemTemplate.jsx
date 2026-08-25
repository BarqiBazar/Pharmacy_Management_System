import StockItem from "./StockItem";

const StockItemTemplate = ({ stockItems, addToCart }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {stockItems?.map((stock, index) => (
        <StockItem
          key={index}
          stock={stock}
          index={index}
          addToCart={addToCart}
        />
      ))}
    </div>
  );
};

export default StockItemTemplate;
