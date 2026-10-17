import { Tag } from "primereact/tag";

const StockItem = ({ stock, index, addToCart }) => {
  return (
    <div
      className="border p-3 rounded cursor-pointer hover:bg-green-50 hover:border-green-400 dark:hover:bg-green-900/40 dark:hover:border-green-500 transition duration-200 hover:-translate-y-1 hover:shadow-md active:-translate-y-0 active:shadow-none"
      key={index}
      onClick={() => addToCart(stock)}
    >
      <div className="border-1 surface-border surface-card border-round">
        <div className="">
          <span title="Category" className="flex items-center gap-2 mb-2">
            <i className="pi pi-tag"></i>
            <span>{stock?.product?.category?.name}</span>
          </span>
          <div className="mb-3">
            <h5 className="text-center uppercase font-semibold">
              {stock?.product?.name}
            </h5>
          </div>
        </div>

        <div className="w-full flex items-center justify-between">
          <div className="text-lg font-semibold">
            {new Intl.NumberFormat("en-PK", {
              style: "currency",
              currency: "PKR",
            }).format(stock?.retailPrice)}
          </div>
          <div>
            <strong>Shelf</strong> {stock?.product?.shelfNumber?.toUpperCase()}
          </div>
        </div>
        {Number(stock?.totalStock) <= 0 && (
          <div className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">
            {Number(stock?.totalStock) < 0
              ? `Pre-sold ${Math.abs(Number(stock.totalStock)).toFixed(2).replace(/\.00$/, "")} pack(s) - can still be sold`
              : "No stock - pre-sale open"}
          </div>
        )}
        <div className="flex mt-3 items-center justify-between">
          <Tag
            className="text-xs font-normal"
            value={
              Number(stock?.totalStock) <= 0
                ? `OUT OF STOCK | ${Number(stock?.totalStock || 0).toFixed(1)}`
                : parseInt(stock?.totalStock) <= parseInt(stock?.stockWarning)
                ? `LOW STOCK | ${stock?.totalStock?.toFixed(1)}`
                : `IN STOCK | ${stock?.totalStock?.toFixed(1)}`
            }
            severity={
              Number(stock?.totalStock) <= 0
                ? "danger"
                : parseInt(stock?.totalStock) <= parseInt(stock?.stockWarning)
                ? "warning"
                : "success"
            }
          />
          {stock?.product?.packing > 0 && (
            <Tag
              className="text-xs font-normal"
              value={`PACKING | ${stock?.totalPacking?.toFixed(1)}`}
              severity={
                parseInt(stock?.totalStock) <= parseInt(stock?.stockWarning)
                  ? "warning"
                  : "success"
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default StockItem;
