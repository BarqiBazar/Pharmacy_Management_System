import { useEffect, useRef, useState, useContext } from "react";
import { Button } from "primereact/button";
import { DataView } from "primereact/dataview";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { IconField } from "primereact/iconfield";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputIcon } from "primereact/inputicon";
import ViewAppointments from "../appointments";
import printJs from "print-js";

import { calculateItemPrice, calculateLinePrice, expandCartItems } from "@/utils/priceCalculations";
import { useCategory } from "@/features/categories/hooks/useCategory";
import { useStock } from "@/features/stock/hooks/useStock";
import { usePatient } from "@/features/patients/hooks/usePatient";
import { useTransaction } from "@/features/transaction/hooks/useTransaction";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useSettings } from "@/hooks/useSettings";
import { useDebounce } from "@/hooks/useDebounce";
import StockList from "./components/stock/StockList";
import CartList from "./components/cart/CartList";
import ReceiptDialog from "./components/ReceiptDialog";
import ProcessPaymentDialog, { MAX_OVER_PAYMENT } from "./components/ProcessPaymentDialog";
import PendingTransactionsDialog from "./components/PendingTransactionsDialog";

function Pos() {
  const { showGlobalToast } = useContext(GlobalToastContext);

  const receiptRef = useRef();
  const [visible, setVisible] = useState(false);
  const [categories, setCategories] = useState([]);
  const [stock, setStock] = useState([]);
  const [stockCount, setStockCount] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState("*");
  const [allPatients, setAllPatients] = useState([]);
  const [patientsFilter, setPatientFilter] = useState("");
  const [procedures, setProcedures] = useState([]);
  const [transactionDialog, setTransactionDialog] = useState(false);
  const [preTransactionDialog, setPreTransactionDialog] = useState(false);
  const [transactionRefNo, setTransactionRefNo] = useState("");
  const [pendingTransactions, setPendingTransactions] = useState([]);
  const [pendingTransactionsCount, setPendingTransactionsCount] = useState([]);
  const [pendingDialogVisible, setPendingDialogVisible] = useState(false);
  const [barcode, setBarcode] = useState("");
  const barcodeBufferRef = useRef("");
  const typingTimerRef = useRef(null);
  const TYPING_TIMEOUT = 50;
  const debounceTimeoutRef = useRef(null); // For loading patients
  const debounceTimeout = useRef(null); // for searching stock on pos

  const [selectedPatient, setSelectedPatient] = useState("walk-in");
  const [transactionDetails, setTransactionDetails] = useState({
    patient_id: selectedPatient,
    items: [],
    procedures: [],
    serviceFee: 0,
    fee: 0,
    subTotal: 0,
    discount: 0,
    grandTotal: 0,
    paidAmount: 0,
    change: 0,
    orderNumber: null,
  });
  const [receiptDetails, setReceiptDetails] = useState([]);
  const [discountPercent, setDiscountPercent] = useState(null); // active quick-% (null = manual)
  const posContainerRef = useRef(null);
  const isResizingRef = useRef(false);
  const [saleWidth, setSaleWidth] = useState(() => {
    const saved = Number(localStorage.getItem("posSaleWidth"));
    return saved >= 20 && saved <= 60 ? saved : 32; // sale panel width (% of the row)
  });
  useEffect(() => {
    setTransactionDetails((prevTransactionDetails) => ({
      ...prevTransactionDetails,
      patient_id: selectedPatient,
    }));
  }, [selectedPatient]);

  const { getAllStock, isLoading } = useStock();
  const { getAllCategories } = useCategory();
  const { getAllPatients } = usePatient();

  const { createTransaction, getPendingTransactions, removePendingTransaction } = useTransaction();

  const { settings } = useSettings();

  const [first, setFirst] = useState(0); // Track current page index
  const [rows, setRows] = useState(18); // Rows per page
  const [sortField, setSortField] = useState(""); // Default sort field
  const [sortOrder, setSortOrder] = useState(1); // 1 for ascending, -1 for descending
  const [globalFilterValue, setGlobalFilterValue] = useState(""); // Current search input

  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

  useEffect(() => {
    loadStock(
      0,
      rows,
      sortField,
      sortOrder,
      debouncedFilterValue,
      selectedCategory
    );
  }, [rows, sortField, sortOrder, debouncedFilterValue, selectedCategory]);

  const loadStock = async (
    page = 0,
    rowsPerPage = rows,
    sortField = "",
    sortOrder = 1,
    filter = "",
    category = "",
    barcode = ""
  ) => {
    try {
      // pos=true: the server keeps zero-stock products in this list (they show as out of stock)
      const response = await getAllStock(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter,
        category,
        barcode,
        true
      );

      const filteredStock = response?.stock || [];

      setStock(filteredStock);
      setStockCount(filteredStock.length); // Adjust stockCount to reflect the filtered items
    } catch (error) {
      console.error("Failed to load stock:", error);
      setStock([]);
      setStockCount(0);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Handle Pagination
   */
  const onPageChange = (event) => {
    const pageIndex = event.first / event.rows;
    setFirst(event.first);
    setRows(event.rows);
    loadStock(
      pageIndex,
      event.rows,
      sortField,
      sortOrder,
      debouncedFilterValue
    );
  };

  /**
   * Handle Global Filter Change
   */
  const onGlobalFilterChange = (e) => {
    const searchValue = e.target.value;
    setGlobalFilterValue(searchValue);
    setFirst(0);

    clearTimeout(debounceTimeout.current);

    debounceTimeout.current = setTimeout(async () => {
      if (searchValue === "") {
        await loadStock(0, rows, sortField, sortOrder, "");
      } else {
        await loadStock(0, rows, sortField, sortOrder, searchValue);
      }
    }, 300);
  };

  useEffect(() => {
    const handleKeydown = async (event) => {
      const key = event.key;

      // Ignore special function keys
      if (
        key === "Shift" ||
        key === "Control" ||
        key === "Alt" ||
        key === "Meta" ||
        key === "ArrowDown" ||
        key === "ArrowUp" ||
        key === "ArrowLeft" ||
        key === "ArrowRight" ||
        key === "PageUp" ||
        key === "PageDown" ||
        key === "Insert" ||
        key === "Delete" ||
        key === "Escape"
      ) {
        return;
      }

      // Ignore every other non-character key (F1-F12, Tab, Backspace, ...). Some scanners emit
      // an F-key mid-scan; appending its name (e.g. "F8") corrupted the scanned code.
      if (key !== "Enter" && key.length > 1) {
        return;
      }

      if (!typingTimerRef.current) {
        barcodeBufferRef.current = "";
      }

      clearTimeout(typingTimerRef.current);

      // Handle Enter key (end of scan)
      if (key === "Enter" && barcodeBufferRef.current) {
        let scannedBarcode = barcodeBufferRef.current.trim();

        try {
          const { stock, withAlgo } = await getAllStock(
            0,
            1,
            "",
            1,
            "",
            "",
            scannedBarcode
          );

          const product = stock[0];

          if (product) {
            addToCart(product);
            if (withAlgo === true) {
              showGlobalToast({
                severity: "info",
                summary: "Info",
                detail: `Stock is find via matching algorithm. Please have a look at it to confirm.`,
                life: 5000,
              });
            }
          } else {
            showGlobalToast({
              severity: "error",
              summary: "Error",
              detail: `Product with barcode/qrcode ${scannedBarcode} not found.`,
              life: 3000,
            });
          }
        } catch (error) {
          console.error("Error fetching product by barcode:", error);
          showGlobalToast({
            severity: "error",
            summary: "Error",
            detail: `Failed to fetch product: ${error.message}`,
            life: 3000,
          });
        } finally {
          barcodeBufferRef.current = "";
        }

        return;
      }

      barcodeBufferRef.current += key;

      // Reset buffer after timeout
      typingTimerRef.current = setTimeout(() => {
        barcodeBufferRef.current = "";
      }, TYPING_TIMEOUT);
    };

    window.addEventListener("keydown", handleKeydown);

    return () => {
      window.removeEventListener("keydown", handleKeydown);
      clearTimeout(typingTimerRef.current);
    };
  }, [transactionDetails?.items]);

  const addPendingTransactionToCart = async (transaction) => {
    setTransactionDetails((prevTransactionDetails) => ({
      ...prevTransactionDetails,
      orderNumber: transaction?.orderNumber,
    }));

    // Ensure the patient is loaded in allPatients if not already present
    if (transaction.patient_id !== "walk-in") {
      const patientExists = allPatients.some(patient => patient._id === transaction.patient_id);

      if (!patientExists) {
        // Load the specific patient if not in the current allPatients array
        try {
          const response = await getAllPatients(0, 50, "patient_id", 1, "");
          setAllPatients(response?.patients || []);
        } catch (error) {
          console.error("Failed to load patients:", error);
        }
      }
    }

    setSelectedPatient(transaction.patient_id);

    // Pending transactions store unit-type line items; fold them back into
    // pack+loose cart lines.
    const itemsToAdd = transaction?.items?.map((item) => {
      const packing = Number(item?.product_packing || 1) || 1;
      const isLoose = item?.unitType === "subUnit";
      const qty = Number(item?.quantity || 0);
      const packQty = isLoose ? 0 : qty;
      const looseQty = isLoose ? qty : 0;

      const availablePieces = Number(
        item?.totalPacking || Number(item?.totalStock || 0) * packing
      );
      if (packQty * packing + looseQty > availablePieces) {
        showGlobalToast({
          severity: "warn",
          summary: "Stock Limit Exceeded",
          detail: `Not enough stock for ${item.product_name} (Batch: ${item.batchNumber}).`,
        });
        return null; // Skip this item
      }

      const line = {
        stock_id: item.stock_id,
        product_id: item.product_id,
        product_name: item.product_name,
        product_packing: item.product_packing,
        batchNumber: item.batchNumber,
        expiryDate: item.expiryDate,
        strength: item.strength,
        formula: item.formula,
        retailPrice: item.retailPrice,
        purchasePrice: item.purchasePrice,
        packQty,
        looseQty,
        totalStock: item?.totalStock,
        totalPacking: item?.totalPacking ?? availablePieces,
        shelfNumber: item?.shelfNumber,
      };
      line.totalPrice = calculateLinePrice(line);
      return line;
    });

    const validItems = itemsToAdd.filter((item) => item !== null); // Exclude invalid items

    setProcedures(transaction?.procedures || []);
    setTransactionDetails((prevTransactionDetails) => ({
      ...prevTransactionDetails,
      procedures: transaction?.procedures,
      items: [...prevTransactionDetails.items, ...validItems],
    }));
    setPendingDialogVisible(false);

    showGlobalToast({
      severity: "success",
      summary: "Success",
      detail: `Transaction added to cart successfully.`,
      life: 3000,
    });
  };

  const loadCategories = async () => {
    try {
      const response = await getAllCategories(0, 50, "name", 1, "");
      setCategories(response?.categories);
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const filterStock = (category) => {
    setSelectedCategory(category);
  };

  const loadPendingTransactions = async () => {
    try {
      const response = await getPendingTransactions();

      setPendingTransactions(response?.pendingTransactions);
      setPendingTransactionsCount(response?.pendingTransactionsCount);
    } catch (error) {
      console.error(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  const removePendingTransactionFromPending = async (id) => {
    try {
      await removePendingTransaction(id);

      await loadPendingTransactions()
    } catch (error) {
      console.error(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  useEffect(() => {
    loadPendingTransactions();
  }, []);

  // Update either the pack quantity or the loose (sub) quantity on a cart line.
  // Both are optional; the combined pieces can't exceed what's in stock.
  const updateCartLine = (stockId, field, value) => {
    setTransactionDetails((prevTransactionDetails) => {
      const updatedItems = prevTransactionDetails.items.map((item) => {
        if (item?.stock_id !== stockId) return item;

        const packing = Number(item?.product_packing || 1) || 1;
        const next = { ...item, [field]: Math.max(0, Number(value) || 0) };

        const soldPieces =
          Number(next.packQty || 0) * packing + Number(next.looseQty || 0);
        const availablePieces = Math.floor(
          Number(item?.totalPacking || Number(item?.totalStock || 0) * packing)
        );

        if (soldPieces > availablePieces) {
          showGlobalToast({
            severity: "warn",
            summary: "Stock limit exceeded",
            detail: `Only ${availablePieces} piece(s) (${Math.floor(
              Number(item?.totalStock || 0)
            )} pack[s]) of ${item?.product_name} are available.`,
            life: 3000,
          });
          return item; // reject the change
        }

        next.totalPrice = calculateLinePrice(next);
        return next;
      });

      return { ...prevTransactionDetails, items: updatedItems };
    });
  };

  const addToCart = (stock) => {
    // Phase 3: expiry guard — warn (not block) on expired / near-expiry batches at checkout.
    if (stock?.expiryDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const expStr = String(stock.expiryDate).split("T")[0];
      const exp = new Date(expStr);
      const days = Math.round((exp - today) / (1000 * 60 * 60 * 24));
      if (days < 0) {
        const policy = settings?.expiryPolicy || "warn";
        showGlobalToast({
          severity: "error",
          summary: policy === "block" ? "Blocked: expired batch" : "Expired batch",
          detail: `${stock?.product?.name} (Batch ${stock?.batchNumber}) expired ${Math.abs(days)} day(s) ago on ${expStr}.${policy === "block" ? " Sale blocked by settings." : ""}`,
          life: 6000,
        });
        if (policy === "block") return; // do not add expired stock to the cart
      } else if (days <= 30) {
        showGlobalToast({
          severity: "warn",
          summary: "Near expiry",
          detail: `${stock?.product?.name} (Batch ${stock?.batchNumber}) expires in ${days} day(s) on ${expStr}.`,
          life: 5000,
        });
      }
    }

    const existingItem = transactionDetails?.items.find(
      (item) => item.stock_id === stock._id
    );

    if (existingItem) {
      // Clicking/scanning an item already in the cart adds one more whole pack.
      const packing = Number(existingItem?.product_packing || 1) || 1;
      const nextPackQty = Number(existingItem.packQty || 0) + 1;
      const soldPieces =
        nextPackQty * packing + Number(existingItem.looseQty || 0);
      const availablePieces = Math.floor(
        Number(
          existingItem?.totalPacking ||
            Number(existingItem?.totalStock || 0) * packing
        )
      );

      if (soldPieces > availablePieces) {
        showGlobalToast({
          severity: "warn",
          summary: "Stock Limit Exceeded",
          detail: `You cannot add more of ${stock?.product?.name} (Batch: ${stock?.batchNumber}).`,
        });
        return;
      }

      setTransactionDetails((prevTransactionDetails) => ({
        ...prevTransactionDetails,
        items: prevTransactionDetails.items.map((item) => {
          if (item.stock_id !== stock._id) return item;
          const updated = { ...item, packQty: nextPackQty };
          updated.totalPrice = calculateLinePrice(updated);
          return updated;
        }),
      }));
    } else {
      // Add new item to cart (defaults to 1 pack, 0 loose). Products with no stock stay visible in
      // the list but cannot be sold.
      if (Number(stock?.totalStock) > 0) {
        const line = {
          product_name: stock.product?.name,
          stock_id: stock._id,
          batchNumber: stock.batchNumber,
          expiryDate: stock.expiryDate,
          strength: stock.product?.strength,
          formula: stock.product?.formula,
          product_packing: stock.product?.packing,
          totalStock: stock?.totalStock,
          totalPacking: stock?.totalPacking,
          retailPrice: stock.retailPrice,
          purchasePrice: stock.purchasePrice,
          packQty: 1,
          looseQty: 0,
          shelfNumber: stock.product?.shelfNumber,
        };
        line.totalPrice = calculateLinePrice(line);
        setTransactionDetails((prevTransactionDetails) => ({
          ...prevTransactionDetails,
          items: [...prevTransactionDetails.items, line],
        }));
      } else {
        showGlobalToast({
          severity: "error",
          summary: "Out of stock",
          detail: `${stock?.product?.name} (Batch ${stock?.batchNumber}) is out of stock and cannot be sold.`,
          life: 4000,
        });
      }
    }
  };

  const removeFromCart = (stockId) => {
    setTransactionDetails((prevTransactionDetails) => ({
      ...prevTransactionDetails,
      items: prevTransactionDetails.items.filter(
        (item) => !(item.stock_id === stockId)
      ),
    }));
  };

  useEffect(() => {
    const total = transactionDetails.items.reduce(
      (sum, item) => sum + calculateLinePrice(item),
      0
    );
    setTransactionDetails((prevTransactionDetails) => ({
      ...prevTransactionDetails,
      subTotal: Math.round(total),
    }));
  }, [transactionDetails.items]);

  const loadPatients = async () => {
    try {
      const response = await getAllPatients();
      setAllPatients(response?.patients);
    } catch (error) {
      console.error(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load distributors",
      });
    }
  };

  const loadPatientsLazy = async (e) => {
    const filterValue = e.filter || "";

    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }

    debounceTimeoutRef.current = setTimeout(async () => {
      try {
        const rows = 10;
        const response = await getAllPatients(
          0,
          rows,
          "patient_id",
          1,
          filterValue
        );
        if (response?.patients && response.patients.length > 0) {
          setAllPatients(response?.patients);
        } else {
          console.log("No Patient Found");
        }
        setPatientFilter(filterValue);
      } catch (error) {
        console.error("Failed to load procedures:", error);
      }
    }, 500); // Debounce delay
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const handleDiscountChange = (e) => {
    const discount = e.value;
    const subTotal = transactionDetails?.subTotal;
    const grandTotal = Math.max(subTotal - discount, 0); // Ensure grandTotal doesn't go below 0

    setTransactionDetails((prevDetails) => ({
      ...prevDetails,
      discount,
      grandTotal,
    }));
  };

  // Combined base the discount applies to (medicines + procedures).
  const procedureTotal = (procedures || []).reduce(
    (t, p) => t + (Number(p?.fee) || 0),
    0
  );

  // Quick-percentage discount (5/10/15/20%). Sets a flat amount off the current
  // medicines + procedures subtotal. Passing 0 clears the discount.
  const applyDiscountPercent = (pct) => {
    const base = (Number(transactionDetails?.subTotal) || 0) + procedureTotal;
    const amount = Math.round((base * pct) / 100);
    setDiscountPercent(pct || null);
    setTransactionDetails((prev) => ({ ...prev, discount: amount }));
  };

  // Manual discount typed by the operator — clears any active quick-% selection.
  const onManualDiscount = (e) => {
    setDiscountPercent(null);
    handleDiscountChange(e);
  };

  // Keep a quick-% discount in sync as the cart / procedures change.
  useEffect(() => {
    if (!discountPercent) return;
    const base = (Number(transactionDetails?.subTotal) || 0) + procedureTotal;
    const amount = Math.round((base * discountPercent) / 100);
    setTransactionDetails((prev) =>
      prev.discount === amount ? prev : { ...prev, discount: amount }
    );
  }, [transactionDetails?.subTotal, procedureTotal, discountPercent]);

  // ----- Resizable sale panel: drag the divider to rebalance widths -----
  const startResize = (e) => {
    e.preventDefault();
    isResizingRef.current = true;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  };

  useEffect(() => {
    const onMove = (e) => {
      if (!isResizingRef.current || !posContainerRef.current) return;
      const rect = posContainerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rightPct = ((rect.right - e.clientX) / rect.width) * 100;
      setSaleWidth(Math.min(60, Math.max(20, rightPct)));
    };
    const onUp = () => {
      if (!isResizingRef.current) return;
      isResizingRef.current = false;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("posSaleWidth", String(Math.round(saleWidth)));
    } catch {
      /* ignore */
    }
  }, [saleWidth]);

  const handleServiceFeeChange = (e) => {
    const serviceFee = e.value;
    const subTotal = transactionDetails?.subTotal;
    const grandTotal = Math.max(subTotal + serviceFee, 0); // Add service fee to subtotal

    setTransactionDetails((prevDetails) => ({
      ...prevDetails,
      serviceFee,
      grandTotal,
    }));
  };

  const handleFeeChange = (e) => {
    const fee = e.value;
    const subTotal = transactionDetails?.subTotal;
    const grandTotal = Math.max(subTotal + fee, 0); // Add service fee to subtotal

    setTransactionDetails((prevDetails) => ({
      ...prevDetails,
      fee,
      grandTotal,
    }));
  };

  const handlePaidAmountChange = (e) => {
    const paidAmount = e.value;
    const change = paidAmount - transactionDetails?.grandTotal || 0;

    setTransactionDetails((prevDetails) => ({
      ...prevDetails,
      paidAmount,
      change: Math.max(change, 0),
    }));
  };

  // Customer may hand over up to Rs 5,000 more than the bill; the extra is change.
  useEffect(() => {
    const { paidAmount, grandTotal, change } = transactionDetails;
    const paid = Math.min(paidAmount || 0, (grandTotal || 0) + MAX_OVER_PAYMENT);
    const due = Math.max(+(paid - (grandTotal || 0)).toFixed(2), 0);
    if (paid !== (paidAmount || 0) || due !== (change || 0)) {
      setTransactionDetails((prev) => ({ ...prev, paidAmount: paid, change: due }));
    }
  }, [transactionDetails]);

  const handleProcessPayment = () => {
    if (
      transactionDetails?.items?.length ||
      transactionDetails?.procedures?.length
    ) {
      // grandTotal is already kept up to date by the effect below
      // (subTotal - discount + fee + serviceFee + procedures) — just open the
      // dialog. Do NOT recompute it here or the discount gets dropped.
      setPreTransactionDialog(true);
    } else {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Your cart is empty",
      });
    }
  };

  const processTransaction = async () => {
    try {
      // Expand pack+loose cart lines into the unit-type items the backend/receipt expect.
      const expandedItems = expandCartItems(transactionDetails.items);
      const response = await createTransaction({
        ...transactionDetails,
        items: expandedItems,
      });
      const receiptDetails = {
        ...transactionDetails,
        items: expandedItems,
        orderNumber: response?.orderNumber,
        createdAt: response?.createdAt,
      };

      setReceiptDetails(receiptDetails);

      setTransactionDetails({
        patient_id: "walk-in",
        items: [],
        serviceFee: 0,
        fee: 0,
        subTotal: 0,
        discount: 0,
        grandTotal: 0,
        paidAmount: 0,
        change: 0,
        procedures: [],
      });

      // Post-transaction cleanup and UI updates
      setTransactionDialog(true);
      setSelectedPatient("walk-in");
      setBarcode("");
      await loadStock();

      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: "Transaction completed successfully",
      });
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail:
          error?.response?.data?.message || "Failed to process the transaction",
      });
    } finally {
      setPreTransactionDialog(false);
    }
  };

  const printRecipt = () => {
    printJs({
      printable: "recipt-content",
      type: "html",
      scanStyles: false,
      style: `

        #recipt-content {
          width: 100%;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
          padding: 6px;
          margin:0;
          font-size: 14px; 
          line-height: 1.2; 
        }
          header, article{
          margin: 0;
          padding: 0;
          }
        hr {
          border: none;
          border-top: 1px dashed #000;
          margin: 5px 0;
        }
        p, h6 {
          margin: 0;
          padding: 0;
          font-size: 14px;
        }
        table {
          width: 100%;
          padding: 2px;
          border-collapse: collapse;
        }
        th, td {
          font-size: 14px; /* Reduced font size for better fit */
          padding: 2px 0;
          text-align: left;
        }
        th {
          font-weight: bold;
        }
        .text-center {
          text-align: center;
        }
        .total{
          font-size: 18px;
        }
        img{
        height:6rem;
        width:6rem;
        margin: 0;
        border-radius: 50%;
        object-fit:cover;
        }
        .flex{
          display: flex;
        }
          
        .justify-between{
        justify-content: space-between;
          }
        .items-center{align-items: center;}
        .text-end {
            text-align: end;
        }
            .uppercase {
    text-transform: uppercase;
}

.border {
    border-width: 1px;
}
      `,
    });
  };

  useEffect(() => {
    let updatedTotal = transactionDetails.subTotal;

    // Ensure discount doesn't exceed subTotal
    const discount = Math.min(
      transactionDetails?.discount || 0,
      transactionDetails.subTotal
    );
    updatedTotal -= discount;

    updatedTotal +=
      (transactionDetails?.fee || 0) + (transactionDetails?.serviceFee || 0);

    // Calculate total procedure fee if available
    const totalProcedureFee = procedures
      ? procedures.reduce((total, procedure) => total + procedure.fee, 0)
      : 0;

    updatedTotal += totalProcedureFee;

    // Ensure total doesn't go below zero
    const finalTotal = Math.max(updatedTotal, 0);

    // Update total in transactionDetails
    setTransactionDetails((prevTransactionDetails) => ({
      ...prevTransactionDetails,
      grandTotal: finalTotal,
    }));
  }, [
    transactionDetails.discount,
    transactionDetails.fee,
    transactionDetails.serviceFee,
    transactionDetails.subTotal,
    procedures,
  ]);

  useEffect(() => {
    return () => {
      setStock([]); // Clear stock state on unmount
      setGlobalFilterValue(""); // Clear search input value
    };
  }, []);

  return (
    <>
      <div
        ref={posContainerRef}
        className="flex bg-white w-full justify-start gap-1"
        style={{ minHeight: "calc(100vh - 115px)" }}
      >
        <div
          className="rounded flex-1 min-w-0 flex flex-col overflow-hidden"
          style={{ height: "calc(100vh - 115px)" }}
        >
        <div className="flex justify-between items-center gap-2 p-2 flex-shrink-0">
          <div className="flex items-center gap-4 rounded p-2 overflow-x-auto scrollbar">
            <Button
              size="small"
              data-filter="*"
              label="All"
              className="min-w-max"
              onClick={() => filterStock("*")}
              severity={selectedCategory === "*" ? "primary" : "secondary"}
            />

            {categories?.map(
              (category) =>
                category?.productCount > 0 && (
                  <Button
                    size="small"
                    data-filter={category?._id}
                    label={category?.name}
                    key={category?._id}
                    className="min-w-max"
                    onClick={() => filterStock(category?.name)}
                    severity={
                      selectedCategory === category?.name
                        ? "primary"
                        : "secondary"
                    }
                  />
                )
            )}
          </div>
          <div className="shadow">
            <IconField iconPosition="left">
              <InputIcon className="pi pi-search" />
              <InputText
                value={globalFilterValue}
                onChange={onGlobalFilterChange}
                placeholder="Search"
                className="p-inputtext-sm"
              />
            </IconField>
          </div>
        </div>

        <div className="p-2 pos-products flex-1 min-h-0 flex flex-col">
          <DataView
            value={stock || []}
            layout="grid"
            listTemplate={(stockItems) => (
              <StockList stock={stockItems} addToCart={addToCart} />
            )}
            paginator
            rows={rows}
            rowsPerPageOptions={[18, 24, 36]}
            totalRecords={stockCount}
            first={first}
            lazy
            onPage={onPageChange}
            emptyMessage="No Stock Found..."
          />
        </div>
        </div>

        {/* Drag divider — resize the sale panel */}
        <div
          onMouseDown={startResize}
          className="w-2 flex-shrink-0 cursor-col-resize flex items-center justify-center hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded transition-colors"
          title="Drag to resize the sale panel"
        >
          <div className="w-1 h-12 bg-gray-300 rounded-full" />
        </div>

        <div
          className="border rounded flex-shrink-0 flex flex-col overflow-hidden"
          style={{
            width: `${saleWidth}%`,
            height: "calc(100vh - 115px)",
          }}
        >
        <div className="p-field flex-shrink-0">
          <div className="flex flex-col gap-2">
            <Button
              label="Show Pending Transactions"
              size="small"
              onClick={() => {
                loadPendingTransactions();
                setPendingDialogVisible(true);
              }}
              badge={pendingTransactionsCount}
              badgeClassName="p-badge-warning"
            />

            <Dropdown
              id="patientId"
              name="patientId"
              value={selectedPatient}
              options={[
                { label: "Walk In", value: "walk-in" },
                ...(allPatients || []).map((p) => ({
                  label: `${p.patient_id} - ${p.name}`,
                  value: p._id,
                })),
              ]}
              lazy
              filter
              filterBy="label"
              onFilter={(e) => loadPatientsLazy(e)}
              onChange={(e) => setSelectedPatient(e.value)}
              placeholder="Select Patient"
              required
            />

            <div className="flex items-center gap-2">
              <InputText
                id="barcode"
                name="barcode"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Scan Barcode"
                required
                className="w-full .p-inputtext-sm"
                ref={barcodeBufferRef}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="p-2 border rounded flex-1 min-h-0 flex flex-col">
              <table className="table-auto w-full border-collapse">
                <colgroup>
                  <col style={{ width: "34%" }} />
                  <col style={{ width: "18%" }} />
                  <col style={{ width: "18%" }} />
                  <col style={{ width: "18%" }} />
                  <col style={{ width: "12%" }} />
                </colgroup>
                <thead className="border-b">
                  <tr>
                    <th className="py-2 text-start font-medium uppercase">
                      Medicine
                    </th>
                    <th className="py-2 text-start font-medium uppercase">
                      Packs
                    </th>
                    <th className="py-2 text-start font-medium uppercase">
                      Loose
                    </th>
                    <th className="py-2 text-start font-medium uppercase">
                      Price
                    </th>
                    <th className="py-2 text-end font-medium text-red-600">
                      <Button
                        icon="pi pi-times"
                        severity="danger"
                        size="small"
                        tooltip="Clear Cart"
                        tooltipOptions={{ position: "left" }}
                        onClick={() =>
                          setTransactionDetails((prevTransactionDetails) => ({
                            ...prevTransactionDetails,
                            items: [],
                          }))
                        }
                      />
                    </th>
                  </tr>
                </thead>
              </table>
              <div className="flex-1 min-h-0 overflow-y-auto">
                <table
                  className="table-auto w-full border-collapse divide-y divide-gray-200"
                  style={{ tableLayout: "fixed" }}
                >
                  <colgroup>
                    <col style={{ width: "34%" }} />
                    <col style={{ width: "18%" }} />
                    <col style={{ width: "18%" }} />
                    <col style={{ width: "18%" }} />
                    <col style={{ width: "12%" }} />
                  </colgroup>
                  <CartList
                    items={transactionDetails?.items || []}
                    updateCartLine={updateCartLine}
                    removeFromCart={removeFromCart}
                  />
                </table>
              </div>
            </div>
          </div>

          <div className="w-full border-t flex-shrink-0">
            <div className="p-3">
              {/* Discount — manual amount + quick percentages */}
              <div className="mb-3">
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="posDiscount" className="text-sm font-medium">
                    Discount
                  </label>
                  <div className="flex items-center gap-1">
                    {[5, 10, 15, 20].map((pct) => (
                      <Button
                        key={pct}
                        label={`${pct}%`}
                        size="small"
                        text
                        severity={discountPercent === pct ? "primary" : "secondary"}
                        className="p-1 text-xs"
                        onClick={() => applyDiscountPercent(pct)}
                      />
                    ))}
                    <Button
                      icon="pi pi-times"
                      size="small"
                      text
                      severity="danger"
                      className="p-1"
                      tooltip="Clear discount"
                      tooltipOptions={{ position: "left" }}
                      onClick={() => applyDiscountPercent(0)}
                    />
                  </div>
                </div>
                <InputNumber
                  id="posDiscount"
                  value={transactionDetails?.discount}
                  onValueChange={onManualDiscount}
                  className="w-full p-inputtext-sm"
                  min={0}
                  placeholder="Manual discount amount"
                />
              </div>
              <div className="my-4 flex items-center justify-between">
                {/* Items Total */}
                <p className="text-lg">Items Total</p>
                <p className="text-lg font-semibold">
                  {new Intl.NumberFormat("en-PK", {
                    style: "currency",
                    currency: "PKR",
                  }).format(transactionDetails?.subTotal)}
                </p>
              </div>
              {/* Procedures total */}
              <div className="my-4 flex items-center justify-between">
                <p className="text-lg">Procedures Total</p>
                <p className="text-lg font-semibold">
                  {new Intl.NumberFormat("en-PK", {
                    style: "currency",
                    currency: "PKR",
                  }).format(
                    procedures
                      ? procedures.reduce(
                        (total, procedure) => total + procedure.fee,
                        0
                      )
                      : 0
                  )}
                </p>
              </div>

              {/* Discount applied */}
              {Number(transactionDetails?.discount) > 0 && (
                <div className="my-2 flex items-center justify-between text-red-600">
                  <p className="text-lg">Discount</p>
                  <p className="text-lg font-semibold">
                    -
                    {new Intl.NumberFormat("en-PK", {
                      style: "currency",
                      currency: "PKR",
                    }).format(transactionDetails?.discount || 0)}
                  </p>
                </div>
              )}
              {/* Grand Total */}
              <div className="my-2 flex items-center justify-between border-t pt-2">
                <p className="text-lg font-semibold">Grand Total</p>
                <p className="text-xl font-bold">
                  {new Intl.NumberFormat("en-PK", {
                    style: "currency",
                    currency: "PKR",
                  }).format(transactionDetails?.grandTotal || 0)}
                </p>
              </div>

              <div className="gap-8 flex items-center">
                <Button
                  size="small"
                  label="Patient Detail"
                  icon="pi pi-user"
                  // onClick={handleProcessPayment}
                  className="mx-auto "
                  onClick={() => setVisible(true)}
                  severity="secondary"


                />
                <Button
                  size="small"
                  label="Process Payment"
                  icon="pi pi-money-bill"
                  onClick={handleProcessPayment}
                  className="mx-auto"
                  disabled={
                    !transactionDetails?.items?.length &&
                    !transactionDetails?.procedures?.length
                  }
                />
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>

      <ReceiptDialog
        transactionDialog={transactionDialog}
        setTransactionDialog={setTransactionDialog}
        receiptRef={receiptRef}
        transactionDetails={receiptDetails}
        settings={settings}
        allPatients={allPatients}
        procedures={procedures}
        calculateItemPrice={calculateItemPrice}
        printRecipt={printRecipt}
      />

      <PendingTransactionsDialog
        pendingDialogVisible={pendingDialogVisible}
        setPendingDialogVisible={setPendingDialogVisible}
        pendingTransactions={pendingTransactions}
        addPendingTransactionToCart={addPendingTransactionToCart}
        removePendingTransactionFromPending={removePendingTransactionFromPending}
      />

      <ProcessPaymentDialog
        preTransactionDialog={preTransactionDialog}
        setPreTransactionDialog={setPreTransactionDialog}
        transactionDetails={transactionDetails}
        handleDiscountChange={handleDiscountChange}
        handleServiceFeeChange={handleServiceFeeChange}
        handleFeeChange={handleFeeChange}
        handlePaidAmountChange={handlePaidAmountChange}
        procedures={procedures}
        processTransaction={processTransaction}
      />
      <Dialog
        visible={visible}
        modal
        onHide={() => setVisible(false)}
        position="top"
        draggable={false}
      >
        <ViewAppointments />
      </Dialog>
    </>
  );
}

export default Pos;
