import { useState, useEffect, useContext } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";

import { useStock } from "../hooks/useStock";
import { useDistributor } from "@/features/distributor/hooks/useDistributor";
import { useProduct } from "@/features/products/hooks/useProduct";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

/**
 * StockForm component that handles both creation and editing
 */
export const StockForm = ({
  initialData,
  onSuccess,
  onCancel,
  mode = "create", // 'create' or 'edit'
}) => {
  const [formData, setFormData] = useState({
    product_id: initialData?.product_id || null,
    distributor_id: initialData?.distributor_id || null,
    retailPrice: initialData?.retailPrice || null,
    decreaseSalePercent: initialData?.decreaseSalePercent || null,
    tradePrice: initialData?.tradePrice || null,
    stock: initialData?.regularStock || null,
    bonusStock: initialData?.bonusStock || null,
    totalStock: initialData?.totalStock || null,
    stockWarning: initialData?.stockWarning || null,
    withHoldingTax: initialData?.withHoldingTax || null,
    batchNumber: initialData?.batchNumber || "",
    barcode: initialData?.barcode || "",
    qrCode: initialData?.qrCode || "",
    expiryDate: initialData?.expiryDate
      ? new Date(initialData.expiryDate)
      : new Date(),
    purchasePrice: initialData?.purchasePrice || null,
  });

  const { showGlobalToast } = useContext(GlobalToastContext);

  const [products, setProducts] = useState([]);
  const [distributors, setDistributors] = useState([]);

  const { createStock, deleteStock, getAllStock, isLoading, updateStock } =
    useStock();
  const { getAllProducts } = useProduct();
  const { getAllDistributors } = useDistributor();

  const [distributorFilter, setDistributorFilter] = useState(""); // Track the filter input
  const [productFilter, setProductFilter] = useState(""); // Track the filter input

  useEffect(() => {
    loadProducts();
    loadDistributor();
  }, []);
  useEffect(() => {
    // Match the initial product by ID
    if (initialData?.product && products.length) {
      const matchedProduct = products.find(
        (p) => p._id === initialData.product._id
      );
      setFormData((prev) => ({
        ...prev,
        product: matchedProduct || initialData.product,
      }));
    }
  }, [products]);

  useEffect(() => {
    // Match the initial distributor by ID
    if (initialData?.distributor && distributors.length) {
      const matchedDistributor = distributors.find(
        (d) => d._id === initialData.distributor._id
      );
      setFormData((prev) => ({
        ...prev,
        distributor: matchedDistributor || initialData.distributor,
      }));
    }
  }, [distributors]);

  /**
   * Load products
   */
  const loadProducts = async () => {
    try {
      const response = await getAllProducts(0, 3000, "name", 1);
      setProducts(response?.products);
    } catch (error) {
      console.log(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load products",
      });
    }
  };

  const loadProductsLazy = async (e) => {
    try {
      const rows = 3000;
      const filterValue = e.filter || "";

      const response = await getAllProducts(0, rows, "name", 1, filterValue);
      if (response?.products && response.products.length > 0) {
        setProducts(response?.products);
      }
      setProductFilter(filterValue);
    } catch (error) {
      console.error("Failed to load products:", error);
    }
  };

  /**
   * Load Distributors
   */
  const loadDistributor = async () => {
    try {
      const response = await getAllDistributors(0, 3000, "title", 1);
      setDistributors(response?.distributors);
    } catch (error) {
      console.log(error);
      setDistributors([]); // Set empty array on error
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load distributors",
      });
    }
  };

  const loadDistributorsLazy = async (e) => {
    try {
      const rows = 3000;
      const filterValue = e.filter || "";

      const response = await getAllDistributors(
        0,
        rows,
        "title",
        1,
        filterValue
      );
      if (response?.distributors && response.distributors.length > 0) {
        setDistributors(response?.distributors);
      }
      setDistributorFilter(filterValue);
    } catch (error) {
      console.error("Failed to load distributors:", error);
    }
  };

  /**
   * Calculate Trade price
   */
  const calculateTradePrice = () => {
    const {
      retailPrice,
      decreaseSalePercent = 0,
      withHoldingTax = 0,
    } = formData;

    if (retailPrice != null && decreaseSalePercent != null) {
      // Calculate the decrease in price
      const decreasedAmount = (retailPrice * decreaseSalePercent) / 100;
      const newPriceAfterDecrease = retailPrice - decreasedAmount;

      // Apply withholding tax to the decreased price
      const taxAmount = (newPriceAfterDecrease * withHoldingTax) / 100;
      const tradePriceWithTax = newPriceAfterDecrease + taxAmount;

      // Update formData with the calculated trade price
      setFormData((prev) => ({
        ...prev,
        tradePrice: newPriceAfterDecrease.toFixed(2),
      }));
    } else {
      // Set trade price to 0 if values are missing
      setFormData((prev) => ({
        ...prev,
        tradePrice: retailPrice,
      }));
    }
  };

  useEffect(() => {
    calculateTradePrice();
  }, [formData.retailPrice, formData.decreaseSalePercent]);

  /**
   * Calculate Purchase price
   */
  const calculatePurchasePrice = () => {
    const {
      retailPrice,
      decreaseSalePercent = 0,
      stock = 0,
      bonusStock = 0,
      withHoldingTax = 0,
    } = formData;

    if (retailPrice != null && decreaseSalePercent != null && stock > 0) {
      // Trade price (after discount)
      const tradePrice = retailPrice * (1 - decreaseSalePercent / 100);

      // Total amount paid for stock
      const totalPaid = tradePrice * stock;

      // Total quantity (accounting for bonus stock)
      const totalQuantity = stock + bonusStock;

      // Calculate purchase price differently based on whether there's bonus stock
      let purchasePrice = totalPaid / totalQuantity;

      // Apply withholding tax to the decreased price
      const taxAmount = (purchasePrice * withHoldingTax) / 100;
      const purchasePriceWithTax = purchasePrice + taxAmount;

      setFormData((prev) => ({
        ...prev,
        purchasePrice: purchasePriceWithTax.toFixed(2),
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        purchasePrice: 0,
      }));
    }
  };

  useEffect(() => {
    calculatePurchasePrice();
  }, [
    formData.retailPrice,
    formData.decreaseSalePercent,
    formData.stock,
    formData.bonusStock,
    formData.withHoldingTax,
  ]);

  /**
   * Handle Submit
   * @param {*} e event
   */
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (mode === "edit" && initialData?._id) {
        let response = await updateStock(initialData._id, formData);
        showGlobalToast({
          severity: "success",
          summary: "Success",
          detail: `${response?.message}`,
          life: 3000,
        });
      } else {
        let response = await createStock(formData);
        showGlobalToast({
          severity: "success",
          summary: "Success",
          detail: `${response?.message}`,
          life: 3000,
        });
      }
      resetForm();
      onSuccess?.();
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Conflict",
        detail: `${error?.response?.data?.message}`,
        life: 3000,
      });
    }
  };

  const handleInputChange = (e, field) => {
    // Ignore special keys
    const ignoredKeys = [
      "Shift",
      "Control",
      "Alt",
      "Meta",
      "ArrowDown",
      "ArrowUp",
      "ArrowLeft",
      "ArrowRight",
      "PageUp",
      "PageDown",
      "Insert",
      "Delete",
      "Escape",
    ];

    if (ignoredKeys.includes(e.key)) {
      return;
    }

    // Prevent form submission on Enter key (only for input fields)
    if (e.key === "Enter") {
      e.preventDefault();
    }

    setFormData({ ...formData, [field]: e.target.value });
  };

  const handleNumberChange = (e, field) => {
    setFormData({ ...formData, [field]: e.value });
  };

  const resetForm = () => {
    setFormData({
      product_id: null,
      distributor_id: null,
      stock: null,
      bonusStock: null,
      totalStock: null,
      retailPrice: null,
      tradePrice: null,
      stockWarning: null,
      decreaseSalePercent: null,
      withHoldingTax: null,
      batchNumber: "",
      barcode: "",
      qrCode: "",
      expiryDate: null,
      purchasePrice: 0,
    });
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit}>
        <div className="flex items-center justify-center mb-3 gap-4">
          {/* Select Product */}
          <div className="w-full">
            <label
              htmlFor="products"
              className="block text-900 font-medium mb-2"
            >
              Select Product
            </label>
            <Dropdown
              id="products"
              lazy
              filter
              filterBy="name"
              filterValue={productFilter}
              onFilter={(e) => loadProductsLazy(e)}
              value={formData.product_id}
              options={products || []}
              onChange={(e) =>
                setFormData({ ...formData, product_id: e.value })
              }
              optionLabel="name"
              optionValue="_id"
              placeholder="Select a Product"
              className="w-full p-inputtext-sm"
              required={mode === "create"}
              disabled={mode === "edit"}
            />
          </div>
          {/* Select Distributor */}
          <div className="w-full">
            <label
              htmlFor="distributor"
              className="block text-900 font-medium mb-2"
            >
              Select Distributor
            </label>
            <Dropdown
              id="distributor"
              value={formData.distributor_id}
              filter
              filterBy="title"
              filterValue={distributorFilter}
              lazy
              options={distributors || []}
              onFilter={(e) => loadDistributorsLazy(e)}
              onChange={(e) =>
                setFormData({ ...formData, distributor_id: e.value })
              }
              optionLabel="title"
              optionValue="_id"
              placeholder="Select a distributor"
              className="w-full p-inputtext-sm"
              required={mode === "create"}
              disabled={mode === "edit"}
            />
          </div>
          {/* Batch Number */}
          <div className="w-full">
            <label
              htmlFor="batchNumber"
              className="block text-900 font-medium mb-2"
            >
              Batch Number
            </label>
            <InputText
              id="batchNumber"
              type="text"
              placeholder="Batch Number"
              className="w-full p-inputtext-sm"
              value={formData.batchNumber}
              onChange={(e) => handleInputChange(e, "batchNumber")}
              required
              disabled={mode === "edit"}
            />
          </div>
        </div>

        <div className="flex items-center justify-center mb-3 gap-4">
          {/* Stock */}
          <div className="w-full">
            <label
              htmlFor="quantity"
              className="block text-900 font-medium mb-2"
            >
              Stock
            </label>
            <InputNumber
              id="quantity"
              placeholder="Stock"
              className="w-full p-inputtext-sm"
              value={formData.stock}
              onValueChange={(e) => handleNumberChange(e, "stock")}
              min={0}
              minFractionDigits={0}
              maxFractionDigits={0}
              required
              disabled={mode === "edit"}
            />
          </div>
          {/* Bonus Stock */}
          <div className="w-full">
            <label
              htmlFor="bonusStock"
              className="block text-900 font-medium mb-2"
            >
              Bonus Stock
            </label>
            <InputNumber
              id="bonusStock"
              placeholder="Bonus Stock"
              className="w-full p-inputtext-sm"
              value={formData.bonusStock}
              onValueChange={(e) => handleNumberChange(e, "bonusStock")}
              min={0}
              minFractionDigits={0}
              maxFractionDigits={0}
              disabled={mode === "edit"}
            />
          </div>

          {mode !== "create" && (
            //Total Stock for edit
            <div className="w-full">
              <label
                htmlFor="bonusStock"
                className="block text-900 font-medium mb-2"
              >
                Total Stock
              </label>
              <InputNumber
                id="totalStock"
                placeholder="Total Stock"
                className="w-full p-inputtext-sm"
                value={formData.totalStock}
                onValueChange={(e) => handleNumberChange(e, "totalStock")}
                min={0}
                minFractionDigits={0}
                maxFractionDigits={0}
                disabled={mode === "create"}
              />
            </div>
          )}
          {/* Stock Warning */}
          <div className="w-full">
            <label
              htmlFor="stockWarning"
              className="block text-900 font-medium mb-2"
            >
              Stock Warning
            </label>
            <InputNumber
              id="stockWarning"
              placeholder="Stock warning on"
              className="w-full p-inputtext-sm"
              value={formData.stockWarning}
              onValueChange={(e) => handleNumberChange(e, "stockWarning")}
              min={0}
              required
              minFractionDigits={0}
              maxFractionDigits={0}
            />
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 mb-3">
          {/* Retail Price */}
          <div className="w-full">
            <label
              htmlFor="retailPrice"
              className="block text-900 font-medium mb-2"
            >
              Retail Price
            </label>
            <InputNumber
              id="retailPrice"
              placeholder="Retail Price"
              className="w-full p-inputtext-sm"
              value={formData.retailPrice}
              onValueChange={(e) => handleNumberChange(e, "retailPrice")}
              required
              mode="decimal"
              min={0}
              minFractionDigits={2}
              maxFractionDigits={2}
            />
          </div>

          {/* Decrease Sale Percent */}
          <div className="w-full">
            <label
              htmlFor="decreaseSalePercent"
              className="block text-900 font-medium mb-2"
            >
              Decrease Sale Percent
            </label>
            <InputNumber
              id="decreaseSalePercent"
              placeholder="i.e. 5.3%"
              className="w-full p-inputtext-sm"
              value={formData.decreaseSalePercent}
              onValueChange={(e) =>
                handleNumberChange(e, "decreaseSalePercent")
              }
              required
              mode="decimal"
              min={0}
              minFractionDigits={2}
              maxFractionDigits={2}
            />
          </div>
          {/* Trade Price */}
          <div className="w-full">
            <label
              htmlFor="tradePrice"
              className="block text-900 font-medium mb-2"
            >
              Trade Price
            </label>
            <InputNumber
              id="tradePrice"
              name="tradePrice"
              placeholder="Trade Price"
              className="w-full p-inputtext-sm"
              disabled
              min={0}
              value={formData.tradePrice}
              onValueChange={(e) => handleNumberChange(e, "tradePrice")}
              mode="decimal"
            />
          </div>
          {/* With Holding Tax */}
          <div className="w-full">
            <label
              htmlFor="withHoldingTax"
              className="block text-900 font-medium mb-2"
            >
              With Holding Tax
            </label>
            <InputNumber
              id="withHoldingTax"
              placeholder="With holding tax"
              className="w-full p-inputtext-sm"
              value={formData.withHoldingTax}
              onValueChange={(e) => handleNumberChange(e, "withHoldingTax")}
              required
              mode="decimal"
              min={0}
              max={100}
              minFractionDigits={2}
              maxFractionDigits={2}
            />
          </div>
        </div>

        <div className="flex items-center justify-center mb-6 gap-4">
          {/* Expiry Date */}
          <div className="w-full">
            <label
              htmlFor="expiryDate"
              className="block text-900 font-medium mb-2"
            >
              Expiry Date
            </label>
            <Calendar
              id="expiryDate"
              value={formData.expiryDate}
              onChange={(e) =>
                setFormData({ ...formData, expiryDate: e.value })
              }
              dateFormat="yy-mm-dd"
              showIcon
              minDate={new Date()}
              required
              className="p-calender-sm"
            />
          </div>
          {/* Barcode */}
          <div className="w-full">
            <label
              htmlFor="barcode"
              className="block text-900 font-medium mb-2"
            >
              Barcode
            </label>
            <InputText
              id="barcode"
              type="text"
              placeholder="Barcode"
              className="w-full p-inputtext-sm"
              value={formData.barcode}
              onChange={(e) => handleInputChange(e, "barcode")}
              onKeyDown={(e) => handleInputChange(e, "barcode")}
            />
          </div>
          {/* QR Code */}
          <div className="w-full">
            <label htmlFor="qrCode" className="block text-900 font-medium mb-2">
              QR Code
            </label>
            <InputText
              id="qrCode"
              type="text"
              placeholder="QR Code"
              className="w-full p-inputtext-sm"
              value={formData.qrCode}
              onChange={(e) => handleInputChange(e, "qrCode")}
              onKeyDown={(e) => handleInputChange(e, "qrCode")}
            />
          </div>
          {/* Purchase Price */}
          <div className="w-full">
            <label
              htmlFor="purchasePrice"
              className="block text-900 font-medium mb-2"
            >
              Purchase Price
            </label>
            <InputNumber
              id="purchasePrice"
              name="purchasePrice"
              placeholder="Calculated Purchase Price"
              className="w-full p-inputtext-sm"
              value={formData.purchasePrice}
              mode="decimal"
              minFractionDigits={2}
              maxFractionDigits={2}
              disabled
              min={0}
            />
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button
              type="button"
              label="Cancel"
              severity="secondary"
              outlined
              size="small"
              icon="pi pi-times"
              onClick={onCancel}
            />
          )}
          <Button
            type="submit"
            label={mode === "edit" ? "Save Changes" : "Add Stock"}
            icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
            loading={isLoading}
            disabled={isLoading}
            size="small"
          />
        </div>
      </form>
    </div>
  );
};
