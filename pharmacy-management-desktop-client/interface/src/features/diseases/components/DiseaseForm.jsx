// src/features/diseases/components/DiseaseForm.jsx
import { useState, useContext, useEffect, useMemo, useRef } from "react";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { RadioButton } from "primereact/radiobutton";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { Badge } from "primereact/badge";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { Divider } from "primereact/divider";

import { useDisease } from "../hooks/useDisease";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { apiClient } from "@/utils/api/apiClient";

/**
 * Disease Create/Edit
 * Payload produced:
 * {
 *   diseaseName: string,
 *   products: [{ product: {...snapshot...}, quantity: number, unit: "piece"|"product" }]
 * }
 */
export const DiseaseForm = ({
  initialData,
  onSuccess,
  onCancel,
  mode = "create",
}) => {
  // ----- Top-level fields -----
  const [diseaseName, setDiseaseName] = useState(initialData?.name || initialData?.diseaseName || "");

  // Selected cart rows (default unit => product; min qty => 1)
  const [selectedProducts, setSelectedProducts] = useState(
    Array.isArray(initialData?.products)
      ? initialData.products.map((p) => ({
        product: p.product || p,
        quantity: Math.max(1, Number(p.quantity) || 1),
        unit: p.unit === "piece" || p.unit === "product" ? p.unit : "product",
      }))
      : []
  );

  // ----- Stock search/list state (left pane) -----
  const [stockRows, setStockRows] = useState([]);
  const [stockTotal, setStockTotal] = useState(0);
  const [pageIndex, setPageIndex] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [sortField, setSortField] = useState("product.name");
  const [sortOrder, setSortOrder] = useState(1);
  const [filter, setFilter] = useState("");
  const [barcode, setBarcode] = useState("");

  const [loadingStock, setLoadingStock] = useState(false);

  const { createDisease, updateDisease, isLoading } = useDisease();
  const { showGlobalToast } = useContext(GlobalToastContext);

  // Debounce for filter
  const filterTimer = useRef(null);
  const triggerSearch = (value) => {
    if (filterTimer.current) clearTimeout(filterTimer.current);
    filterTimer.current = setTimeout(() => {
      setPageIndex(0);
      loadStock(0, rowsPerPage, sortField, sortOrder, value);
    }, 350);
  };

  const loadStock = async (
    page = 0,
    rows = 10,
    sort = "product.name",
    order = 1,
    q = ""
  ) => {
    try {
      setLoadingStock(true);
      const res = await apiClient.get(
        `stock?page=${page}&rows=${rows}&sortField=${encodeURIComponent(
          sort
        )}&sortOrder=${order}&filter=${encodeURIComponent(q)}`
      );
      setStockRows(res?.data?.stock || []);
      setStockTotal(res?.data?.stockCount || 0);
    } catch (err) {
      console.error(err);
      setStockRows([]);
      setStockTotal(0);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load stock",
      });
    } finally {
      setLoadingStock(false);
    }
  };

  useEffect(() => {
    loadStock(pageIndex, rowsPerPage, sortField, sortOrder, filter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- Utilities -----
  const keyFor = (row) =>
    `${row?.product?._id || row?.product_id || ""}__${row?.batchNumber || ""}`;

  // Set of already-selected product+batch keys
  const selectedKeys = useMemo(() => {
    const set = new Set();
    selectedProducts.forEach((p) => {
      const pid = p?.product?._id || "";
      const batch = p?.product?.batchNumber || "";
      set.add(`${pid}__${batch}`);
    });
    return set;
  }, [selectedProducts]);

  // --- pricing helpers ---
  const unitPrice = (row) => {
    const rp = Number(row?.product?.retailPrice ?? 0);
    const pack = Math.max(1, Number(row?.product?.packing ?? 1));
    return row.unit === "piece" ? rp / pack : rp; // per piece vs per product(pack)
  };
  const rowTotal = (row) => unitPrice(row) * Math.max(1, Number(row.quantity || 1));

  // --- caps based on stock ---
  const maxQtyFor = (row) => {
    const pack = Math.max(1, Number(row?.product?.packing ?? 1));
    const cs = Math.max(0, Number(row?.product?.totalStock ?? 0)); // packs
    const tpRaw = row?.product?.totalPacking;
    const tp = typeof tpRaw === "number" ? tpRaw : Number.isFinite(parseFloat(tpRaw)) ? Number(tpRaw) : NaN;

    if (row.unit === "piece") {
      // prefer totalPacking; fallback to totalStock * packing
      const maxPieces = !Number.isNaN(tp) ? tp : cs * pack;
      return Math.max(0, Math.floor(maxPieces));
    }
    // unit = product => max packs
    return Math.max(0, Math.floor(cs));
  };

  // Add from left stock table
  const addFromRow = (row) => {
    // do not add if out of stock
    const cs = Number(row?.totalStock ?? 0);
    if (cs <= 0) {
      showGlobalToast({
        severity: "warn",
        summary: "Out of stock",
        detail: row?.product?.name || "This batch has no stock",
        life: 2200,
      });
      return;
    }

    const snapshot = {
      _id: row?.product?._id || row?.product_id,
      stockId: row?._id,
      name: row?.product?.name || "Unknown Product",
      category: row?.product?.category || null,
      packing: row?.product?.packing ?? 1,
      formula: row?.product?.formula || "",
      company: row?.product?.company || "",
      batchNumber: row?.batchNumber || "",
      expiryDate: row?.expiryDate || "",
      retailPrice: row?.retailPrice ?? 0,
      barcode: row?.barcode || "",
      distributor: row?.distributor?.title ? { title: row.distributor.title, _id: row.distributor._id } : undefined,

      // stock limits embedded in product snapshot
      totalStock: Number(row?.totalStock ?? 0),   // packs available
      totalPacking: Number(row?.totalPacking ?? 0),   // pieces available (optional)
    };

    const k = `${snapshot._id || ""}__${snapshot.batchNumber || ""}`;
    if (selectedKeys.has(k)) {
      showGlobalToast({
        severity: "info",
        summary: "Already added",
        detail: snapshot.name,
        life: 2200,
      });
      return;
    }

    setSelectedProducts((prev) => [
      ...prev,
      { product: snapshot, quantity: 1, unit: "product" }, // default unit = product
    ]);

    showGlobalToast({
      severity: "success",
      summary: "Added",
      detail: snapshot.name,
      life: 1600,
    });
  };

  const onEnterAddTop = async (e) => {
    if (e.key !== "Enter") return;
    const top = stockRows?.[0];
    if (top) addFromRow(top);
  };

  const changeQty = (idx, val) => {
    const copy = [...selectedProducts];
    const row = copy[idx];
    const max = maxQtyFor(row);
    const next = Math.max(1, Math.floor(Number(val || 1)));
    if (next > max) {
      copy[idx].quantity = max || 1;
      setSelectedProducts(copy);
      showGlobalToast({
        severity: "warn",
        summary: "Not enough stock",
        detail: `Max available: ${max} ${row.unit === "piece" ? "pieces" : "products"}`,
        life: 2200,
      });
      return;
    }
    copy[idx].quantity = next;
    setSelectedProducts(copy);
  };

  const changeUnit = (idx, unit) => {
    const copy = [...selectedProducts];
    const row = copy[idx];
    const packing = Math.max(1, Number(row?.product?.packing ?? 1));

    // disallow "piece" when packing <= 1
    if (unit === "piece" && packing <= 1) {
      showGlobalToast({
        severity: "info",
        summary: "Piece not available",
        detail: "This product can’t be split into pieces.",
        life: 2000,
      });
      return; // keep previous unit
    }

    copy[idx].unit = unit;

    // clamp qty under new unit caps
    const max = maxQtyFor(copy[idx]);
    if (Number(copy[idx].quantity) > max) {
      copy[idx].quantity = Math.max(1, max);
      showGlobalToast({
        severity: "info",
        summary: "Adjusted quantity",
        detail: `Clamped to max ${max} for ${unit === "piece" ? "pieces" : "products"}.`,
        life: 1800,
      });
    }

    setSelectedProducts(copy);
  };

  const removeRow = (idx) => {
    const copy = [...selectedProducts];
    copy.splice(idx, 1);
    setSelectedProducts(copy);
  };

  // quick add via barcode/QR
  const handleBarcodeAdd = async () => {
    const code = String(barcode || "").trim();
    if (!code) return;
    try {
      const res = await apiClient.get(
        `stock?page=0&rows=1&sortField=${encodeURIComponent(
          sortField
        )}&sortOrder=${sortOrder}&filter=${encodeURIComponent(
          ""
        )}&barcode=${encodeURIComponent(code)}`
      );
      const match = res?.data?.stock?.[0];
      if (!match) {
        showGlobalToast({
          severity: "warn",
          summary: "Not found",
          detail: "No stock matches this barcode/QR",
          life: 2200,
        });
        return;
      }
      addFromRow(match);
      setBarcode("");
    } catch (e) {
      console.error(e);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to resolve barcode",
      });
    }
  };

  // Totals
  const totalItems = selectedProducts.length;
  const estValue = selectedProducts.reduce((sum, r) => sum + rowTotal(r), 0);

  // Submit
  const isValid =
    Boolean(diseaseName?.trim()) &&
    selectedProducts.length > 0 &&
    selectedProducts.every((p) => Number(p.quantity) >= 1);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      diseaseName: diseaseName?.trim(),
      products: selectedProducts.map((p) => ({
        product: p.product,
        quantity: Math.max(1, Number(p.quantity) || 1),
        unit: p.unit || "product",
      })),
    };

    if (!isValid) {
      showGlobalToast({
        severity: "warn",
        summary: "Incomplete",
        detail: "Enter a disease name and add at least one product (qty ≥ 1).",
        life: 2200,
      });
      return;
    }

    try {
      let response;
      if (mode === "edit" && initialData?._id) {
        response = await updateDisease(initialData._id, payload);
      } else {
        response = await createDisease(payload);
      }

      showGlobalToast({
        severity: "success",
        summary: "Saved",
        detail: response?.message || "Disease saved",
        life: 2500,
      });

      setDiseaseName("");
      setSelectedProducts([]);
      onSuccess?.();
    } catch (error) {
      console.error(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: error?.response?.data?.message || "Failed to save disease",
      });
    }
  };

  // Table helpers
  const dot = (obj, path) =>
    path.split(".").reduce((o, k) => (o && o[k] !== undefined ? o[k] : ""), obj || {});

  const renderCell = (row, field) => {
    if (field === "retailPrice") {
      return <span>Rs {(Number(row?.retailPrice ?? 0)).toFixed(2)}</span>;
    }
    return <span>{String(dot(row, field) || row[field] || "")}</span>;
  };

  // Left-side "Add" button shows Added / Out
  const addActionBody = (row) => {
    const added = selectedKeys.has(keyFor(row));
    const cs = Number(row?.totalStock ?? 0);

    if (added) return <Tag value="Added" severity="success" rounded />;
    if (cs <= 0) return <Tag value="Out" severity="danger" rounded />;

    return (
      <Button
        type="button"
        label="Add"
        icon="pi pi-plus"
        size="small"
        onClick={() => addFromRow(row)}
      />
    );
  };

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex-1">
          <label htmlFor="diseasename" className="block text-900 font-medium mb-2">
            Enter disease name
          </label>
          <InputText
            id="diseasename"
            type="text"
            placeholder="Disease Name"
            className="w-full"
            value={diseaseName}
            onChange={(e) => setDiseaseName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
            required
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="text-sm text-muted-color">Selected</div>
          <Badge value={totalItems} severity="info" />
          <Tag value={`Est. Rs ${estValue.toFixed(2)}`} severity="info" />
        </div>
      </div>

      <Divider className="my-4" />

      {/* Content grid */}
      <div className="grid grid-cols-12 gap-4">
        {/* Left: Stock search & list */}
        <div className="col-span-12 lg:col-span-7">
          <div className="flex flex-col gap-3">
            <div className="flex gap-2 items-center">
              <IconField className="flex-1" iconPosition="left">
                <InputIcon className="pi pi-search" />
                <InputText
                  value={filter}
                  placeholder="Search stock (name, formula, distributor, batch…)"
                  onChange={(e) => {
                    setFilter(e.target.value);
                    triggerSearch(e.target.value);
                  }}
                  onKeyDown={onEnterAddTop}
                />
              </IconField>

              <IconField className="" iconPosition="left">
                <InputIcon className="pi pi-barcode" />
                <InputText
                  value={barcode}
                  placeholder="Scan/Paste Barcode or QR"
                  onChange={(e) => setBarcode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleBarcodeAdd();
                    }
                  }}
                />
              </IconField>

              <Button
                type="button"
                icon="pi pi-plus"
                label="Add top"
                outlined
                onClick={() => {
                  const top = stockRows?.[0];
                  if (top) addFromRow(top);
                }}
              />
            </div>

            <DataTable
              value={stockRows}
              loading={loadingStock}
              lazy
              paginator
              rows={rowsPerPage}
              totalRecords={stockTotal}
              first={pageIndex * rowsPerPage}
              scrollable
              scrollHeight="55vh"
              sortField={sortField}
              sortOrder={sortOrder}
              onPage={(e) => {
                const p = e.first / e.rows;
                setPageIndex(p);
                setRowsPerPage(e.rows);
                loadStock(p, e.rows, sortField, sortOrder, filter);
              }}
              onSort={(e) => {
                setSortField(e.sortField);
                setSortOrder(e.sortOrder);
                loadStock(pageIndex, rowsPerPage, e.sortField, e.sortOrder, filter);
              }}
              removableSort
              size="small"
              emptyMessage="No stock found."
            >
              <Column
                header="#"
                body={(_, idx) => <span>{pageIndex * rowsPerPage + idx.rowIndex + 1}</span>}
                style={{ width: 60 }}
                frozen
              />
              <Column
                header="Product"
                sortable
                field="product.name"
                body={(row) => renderCell(row, "product.name")}
                frozen
              />
              <Column
                header="Distributor"
                field="distributor.title"
                sortable
                body={(row) => renderCell(row, "distributor.title")}
              />
              <Column header="Formula" field="product.formula" sortable body={(row) => renderCell(row, "product.formula")} />
              <Column header="Batch" field="batchNumber" sortable body={(row) => renderCell(row, "batchNumber")} />
              <Column header="Expiry" field="expiryDate" sortable body={(row) => (row?.expiryDate ? String(row.expiryDate).slice(0, 10) : "-")} />
              <Column header="Retail" field="retailPrice" sortable body={(row) => renderCell(row, "retailPrice")} />
              <Column header="In Stock" field="totalStock" sortable />
              <Column header="" body={addActionBody} style={{ width: 120 }} frozen alignFrozen="right" />
            </DataTable>
          </div>
        </div>

        {/* Right: Selected “cart” */}
        <div className="col-span-12 lg:col-span-5">
          <div className="p-3 border rounded surface-card">
            <div className="flex items-center justify-between mb-2">
              <div className="font-medium">Disease Template</div>
              <Badge value={totalItems} />
            </div>

            {selectedProducts.length === 0 ? (
              <div className="p-3 border-round text-sm text-muted-color">
                Start typing to search stock and press Enter to add the first result, or click “Add” on a row.
              </div>
            ) : (
              <div className="space-y-2">
                {selectedProducts.map((row, idx) => {
                  const pack = Math.max(1, Number(row?.product?.packing ?? 1));
                  const uPrice = unitPrice(row);
                  const tPrice = rowTotal(row);
                  const maxQty = maxQtyFor(row);
                  return (
                    <div key={`${row?.product?._id || idx}-${row?.product?.batchNumber || ""}`} className="p-3 border rounded flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[220px]">
                        <div className="font-medium">{row?.product?.name}</div>
                        <div className="text-xs text-muted-color">
                          Batch: {row?.product?.batchNumber || "-"} &middot; Exp: {row?.product?.expiryDate?.slice(0, 10) || "-"}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-sm">Qty</span>
                        <InputNumber
                          value={row.quantity}
                          min={1}
                          max={maxQty}
                          onValueChange={(e) => changeQty(idx, e.value)}
                          inputClassName="w-20"
                          showButtons
                          buttonLayout="horizontal"
                          decrementButtonClassName="p-button-text"
                          incrementButtonClassName="p-button-text"
                          incrementButtonIcon="pi pi-plus"
                          decrementButtonIcon="pi pi-minus"
                        />
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          <RadioButton
                            inputId={`unit-piece-${idx}`}
                            name={`unit-${idx}`}
                            value="piece"
                            onChange={(e) => changeUnit(idx, e.value)}
                            checked={row.unit === "piece"}
                            disabled={pack <= 1} // disable pieces if packing<=1
                          />
                          <label htmlFor={`unit-piece-${idx}`} className="text-sm">Piece</label>
                        </div>
                        <div className="flex items-center gap-1">
                          <RadioButton
                            inputId={`unit-product-${idx}`}
                            name={`unit-${idx}`}
                            value="product"
                            onChange={(e) => changeUnit(idx, e.value)}
                            checked={row.unit === "product"}
                          />
                          <label htmlFor={`unit-product-${idx}`} className="text-sm">Product</label>
                        </div>
                      </div>

                      <div className="ml-auto flex items-center gap-2">
                        <Tag value={`Unit: Rs ${uPrice.toFixed(2)}`} />
                        <Tag value={`Total: Rs ${tPrice.toFixed(2)}`} severity="info" />
                        <Button
                          type="button"
                          icon="pi pi-trash"
                          severity="danger"
                          outlined
                          rounded
                          size="small"
                          onClick={() => removeRow(idx)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <Divider className="my-4" />
      <div className="flex items-center justify-end gap-2 sticky bottom-0 bg-transparent py-2">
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
          label={mode === "edit" ? "Save Changes" : "Create Disease"}
          icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
          loading={isLoading}
          disabled={isLoading || !isValid}
          size="small"
          onClick={handleSubmit}
        />
      </div>
    </div>
  );
};
