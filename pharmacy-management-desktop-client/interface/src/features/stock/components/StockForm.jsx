import { useState, useEffect, useContext, useRef } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";

import { useStock } from "../hooks/useStock";
import { useDistributor } from "@/features/distributor/hooks/useDistributor";
import { useProduct } from "@/features/products/hooks/useProduct";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { parseScan } from "@/utils/scanParser";

/**
 * StockForm component that handles both creation and editing.
 *
 * Pricing fields are fully editable and linked:
 *   - purchasePrice (net cost) is suggested from retailPrice reduced by the sale-decrease %,
 *     diluted across bonus packs, then increased by the withholding tax (empty tax = 0)
 *   - editing retail / decrease % / tax / bonus re-suggests purchasePrice
 *   - typing purchasePrice directly back-computes the effective decrease % off retail
 *
 * Stock is entered as Quantity (full packs) + Sub Quantity (loose pieces). Loose pieces are
 * folded into a fractional pack on the server so the POS pack/loose math stays consistent.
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
    stock: initialData?.regularStock || null,
    subQuantity: initialData?.subQuantity || null,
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
   * Pricing helpers — all fields are editable and kept in sync.
   * An empty value (null / "") is always treated as 0.
   */
  const num = (v) => (v === null || v === undefined || v === "" ? 0 : Number(v) || 0);
  const round2 = (v) => Number(num(v).toFixed(2));

  /**
   * Suggested purchase price (net cost) per pack: retail reduced by the sale-decrease
   * %, diluted across bonus packs, then increased by the withholding tax.
   */
  const suggestPurchase = (retail, decrease, qty, bonus, tax) => {
    const base = num(retail) * (1 - num(decrease) / 100);
    if (base <= 0) return 0;
    const q = num(qty);
    const b = num(bonus);
    const totalPacks = q + b;
    const perPack = totalPacks > 0 && q > 0 ? (base * q) / totalPacks : base;
    return round2(perPack * (1 + num(tax) / 100));
  };

  const handleRetailChange = (value) => {
    setFormData((prev) => {
      let decreaseSalePercent = prev.decreaseSalePercent;
      let purchasePrice = prev.purchasePrice;
      const hasPercent =
        decreaseSalePercent !== null &&
        decreaseSalePercent !== undefined &&
        decreaseSalePercent !== "";
      if (hasPercent) {
        // decrease % anchors the purchase price
        purchasePrice = suggestPurchase(
          value,
          decreaseSalePercent,
          prev.stock,
          prev.bonusStock,
          prev.withHoldingTax
        );
      } else if (num(purchasePrice) > 0 && num(value) > 0) {
        // purchase is known -> derive the effective decrease %
        decreaseSalePercent = round2((1 - num(purchasePrice) / num(value)) * 100);
      }
      return { ...prev, retailPrice: value, decreaseSalePercent, purchasePrice };
    });
  };

  const handleDecreaseChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      decreaseSalePercent: value,
      purchasePrice: suggestPurchase(
        prev.retailPrice,
        value,
        prev.stock,
        prev.bonusStock,
        prev.withHoldingTax
      ),
    }));
  };

  const handleTaxChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      withHoldingTax: value,
      purchasePrice: suggestPurchase(
        prev.retailPrice,
        prev.decreaseSalePercent,
        prev.stock,
        prev.bonusStock,
        value
      ),
    }));
  };

  const handleQuantityChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      stock: value,
      purchasePrice: suggestPurchase(
        prev.retailPrice,
        prev.decreaseSalePercent,
        value,
        prev.bonusStock,
        prev.withHoldingTax
      ),
    }));
  };

  const handleBonusChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      bonusStock: value,
      purchasePrice: suggestPurchase(
        prev.retailPrice,
        prev.decreaseSalePercent,
        prev.stock,
        value,
        prev.withHoldingTax
      ),
    }));
  };

  // Purchase price can be typed directly; back-compute the effective % off retail.
  const handlePurchaseChange = (value) => {
    setFormData((prev) => {
      let decreaseSalePercent = prev.decreaseSalePercent;
      if (num(prev.retailPrice) > 0) {
        decreaseSalePercent = round2((1 - num(value) / num(prev.retailPrice)) * 100);
      }
      return { ...prev, purchasePrice: value, decreaseSalePercent };
    });
  };

  // Total loose pieces this entry represents (for an at-a-glance preview).
  const packing = Number(formData?.product?.packing) || 0;
  const totalPiecesPreview =
    packing > 0
      ? packing * (num(formData.stock) + num(formData.bonusStock)) +
        num(formData.subQuantity)
      : num(formData.stock) + num(formData.bonusStock);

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

  /**
   * Scanner support: a scanned pack code (GS1 text such as
   * "…10<batch>17<YYMMDD>240<name…>Rs.<price>") fills batch number, expiry date and retail
   * price (and picks the product when its barcode matches). Every field stays editable.
   */
  const applyScan = (raw) => {
    const text = String(raw ?? "").trim();
    if (!text) return;
    const scan = parseScan(text);

    // always keep the scanned text in both code fields
    setFormData((prev) => ({ ...prev, barcode: text, qrCode: text }));
    if (!scan.recognized) return;

    setFormData((prev) => {
      const next = { ...prev };
      if (scan.batch) next.batchNumber = scan.batch;
      if (scan.expiryDate) next.expiryDate = scan.expiryDate;
      // pick the product only when none is chosen yet and a product barcode matches
      if (!prev.product_id && mode === "create") {
        const hit = (products || []).find(
          (p) => p.barcode && (text.includes(p.barcode) || (scan.gtin && p.barcode.includes(scan.gtin)))
        );
        if (hit) next.product_id = hit._id;
      }
      return next;
    });
    if (scan.price !== null) handleRetailChange(scan.price);

    const filled = [
      scan.batch && `Batch ${scan.batch}`,
      scan.expiryDate && `Expiry ${scan.expiryDate.toLocaleDateString("en-CA")}`,
      scan.price !== null && `Price Rs ${scan.price}`,
    ].filter(Boolean);
    showGlobalToast({
      severity: "success",
      summary: "Scan read",
      detail: filled.join(" · "),
      life: 3000,
    });
    if (!scan.expiryDate) {
      showGlobalToast({
        severity: "warn",
        summary: "Expiry date missing",
        detail: "The scan has no expiry date - please enter it.",
        life: 4000,
      });
    } else if (scan.expiryDate < new Date(new Date().setHours(0, 0, 0, 0))) {
      showGlobalToast({
        severity: "warn",
        summary: "Expired product",
        detail: "The scanned expiry date is in the past.",
        life: 4000,
      });
    }
  };

  // Always call the latest applyScan from the window-level listener below
  const applyScanRef = useRef(applyScan);
  applyScanRef.current = applyScan;

  /**
   * Scan without focusing a field: a scanner "types" very fast (a few ms per key) and ends
   * with Enter. Anywhere on this page, such a burst is captured, kept out of whatever field
   * has focus, and handed to applyScan. Normal (slow) typing is never touched.
   */
  useEffect(() => {
    if (mode !== "create") return undefined;
    const GAP_MS = 50; // gap between keys that still counts as scanner speed
    let buf = "";
    let lastT = 0;
    let burst = false;
    let firstEl = null;
    let firstPrev = "";
    const isCodeField = (el) => el && (el.id === "barcode" || el.id === "qrCode");
    const isTextEl = (el) =>
      el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA") && el.type !== "checkbox";
    const revert = (el, value) => {
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const reset = () => {
      buf = "";
      burst = false;
      firstEl = null;
    };

    const onKeyDown = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const target = document.activeElement;
      // the Barcode / QR fields already handle their own scans
      if (isCodeField(target)) {
        reset();
        return;
      }
      if (e.key === "Enter") {
        if (buf.length >= 16 && /^01\d{14}/.test(buf)) {
          e.preventDefault();
          e.stopPropagation();
          applyScanRef.current(buf);
        }
        reset();
        return;
      }
      if (e.key.length !== 1) return; // Shift, F8 and other non-character keys

      const now = performance.now();
      const fast = now - lastT < GAP_MS && buf.length > 0;
      lastT = now;
      if (!fast) {
        // first key of a possible scan: let it through, remember what it will change
        buf = e.key;
        burst = false;
        firstEl = isTextEl(target) ? target : null;
        firstPrev = firstEl ? firstEl.value : "";
        return;
      }
      buf += e.key;
      if (!burst) {
        // second key arrived at scanner speed -> this is a scan: undo the first key
        burst = true;
        if (firstEl) revert(firstEl, firstPrev);
      }
      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [mode]);

  const onCodeKeyDown = (e, field) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyScan(e.target.value);
      return;
    }
    handleInputChange(e, field);
  };

  const onCodePaste = (e) => {
    const pasted = e.clipboardData?.getData("text");
    if (pasted && /^01\d{14}/.test(pasted.trim())) {
      e.preventDefault();
      applyScan(pasted);
    }
  };

  const handleNumberChange = (e, field) => {
    setFormData({ ...formData, [field]: e.value });
  };

  const resetForm = () => {
    setFormData({
      product_id: null,
      distributor_id: null,
      stock: null,
      subQuantity: null,
      bonusStock: null,
      totalStock: null,
      retailPrice: null,
      stockWarning: null,
      decreaseSalePercent: null,
      withHoldingTax: null,
      batchNumber: "",
      barcode: "",
      qrCode: "",
      expiryDate: null,
      purchasePrice: null,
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
          {/* Quantity (full packs) */}
          <div className="w-full">
            <label
              htmlFor="quantity"
              className="block text-900 font-medium mb-2"
            >
              Quantity (Packs)
            </label>
            <InputNumber
              id="quantity"
              placeholder="No. of packs"
              className="w-full p-inputtext-sm"
              value={formData.stock}
              onValueChange={(e) => handleQuantityChange(e.value)}
              min={0}
              minFractionDigits={0}
              maxFractionDigits={0}
              required
              disabled={mode === "edit"}
            />
          </div>

          {/* Sub Quantity (loose pieces) — only when adding stock */}
          {mode === "create" && (
            <div className="w-full">
              <label
                htmlFor="subQuantity"
                className="block text-900 font-medium mb-2"
              >
                Sub Quantity (Loose)
              </label>
              <InputNumber
                id="subQuantity"
                placeholder="Loose pieces"
                className="w-full p-inputtext-sm"
                value={formData.subQuantity}
                onValueChange={(e) => handleNumberChange(e, "subQuantity")}
                min={0}
                minFractionDigits={0}
                maxFractionDigits={0}
              />
            </div>
          )}

          {/* Bonus Stock (optional) */}
          <div className="w-full">
            <label
              htmlFor="bonusStock"
              className="block text-900 font-medium mb-2"
            >
              Bonus Stock
            </label>
            <InputNumber
              id="bonusStock"
              placeholder="Bonus packs (optional)"
              className="w-full p-inputtext-sm"
              value={formData.bonusStock}
              onValueChange={(e) => handleBonusChange(e.value)}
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
                htmlFor="totalStock"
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
                maxFractionDigits={2}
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
              minFractionDigits={0}
              maxFractionDigits={0}
            />
          </div>
        </div>

        {mode === "create" && packing > 0 && (
          <p className="text-sm text-600 mb-3 -mt-1">
            Total pieces added:{" "}
            <span className="font-semibold text-900">{totalPiecesPreview}</span>{" "}
            <span className="text-500">
              ({num(formData.stock) + num(formData.bonusStock)} pack(s) × {packing}
              {num(formData.subQuantity) > 0
                ? ` + ${num(formData.subQuantity)} loose`
                : ""}
              )
            </span>
          </p>
        )}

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
              onValueChange={(e) => handleRetailChange(e.value)}
              required
              mode="decimal"
              min={0}
              minFractionDigits={2}
              maxFractionDigits={2}
            />
          </div>

          {/* Decrease Sale Percent (optional) */}
          <div className="w-full">
            <label
              htmlFor="decreaseSalePercent"
              className="block text-900 font-medium mb-2"
            >
              Decrease Sale Percent
            </label>
            <InputNumber
              id="decreaseSalePercent"
              placeholder="Optional, e.g. 5.3%"
              className="w-full p-inputtext-sm"
              value={formData.decreaseSalePercent}
              onValueChange={(e) => handleDecreaseChange(e.value)}
              mode="decimal"
              min={0}
              minFractionDigits={2}
              maxFractionDigits={2}
            />
          </div>
          {/* With Holding Tax (optional) */}
          <div className="w-full">
            <label
              htmlFor="withHoldingTax"
              className="block text-900 font-medium mb-2"
            >
              With Holding Tax
            </label>
            <InputNumber
              id="withHoldingTax"
              placeholder="Optional, empty = 0%"
              className="w-full p-inputtext-sm"
              value={formData.withHoldingTax}
              onValueChange={(e) => handleTaxChange(e.value)}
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
              placeholder="Click here and scan the pack"
              className="w-full p-inputtext-sm"
              value={formData.barcode}
              onChange={(e) => handleInputChange(e, "barcode")}
              onKeyDown={(e) => onCodeKeyDown(e, "barcode")}
              onPaste={onCodePaste}
              autoFocus={mode === "create"}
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
              onKeyDown={(e) => onCodeKeyDown(e, "qrCode")}
              onPaste={onCodePaste}
            />
          </div>
          {/* Purchase Price (editable + suggested) */}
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
              placeholder="Purchase Price"
              className="w-full p-inputtext-sm"
              value={formData.purchasePrice}
              onValueChange={(e) => handlePurchaseChange(e.value)}
              mode="decimal"
              minFractionDigits={2}
              maxFractionDigits={2}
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
