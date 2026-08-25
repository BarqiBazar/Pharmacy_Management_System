import { useEffect, useRef, useState, useContext } from "react";
import { Button } from "primereact/button";
import { DataView } from "primereact/dataview";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { IconField } from "primereact/iconfield";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputIcon } from "primereact/inputicon";
import ViewAppointments from "../appointments";
import printJs from "print-js";

import { calculateItemPrice } from "@/utils/priceCalculations";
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
import ProcessPaymentDialog from "./components/ProcessPaymentDialog";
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
      const response = await getAllStock(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter,
        category,
        barcode
      );

      // Filter stock items where totalStock > 0
      const filteredStock = (response?.stock || []).filter(
        (item) => item.totalStock > 0
      );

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

    const itemsToAdd = transaction?.items?.map((item) => {
      let totalPrice = 0;
      if (item?.unitType === "subUnit") {
        const subUnitPrice = item?.retailPrice / item?.product_packing;
        const quantity = Number(item.quantity || 0);
        totalPrice = Math.round(subUnitPrice * quantity);
      } else {
        totalPrice = Number(item.retailPrice) * Number(item.quantity);
      }

      // Validate stock availability
      if (item.unitType === "subUnit") {
        // For subUnit, check against totalPacking instead of totalStock
        if (item.quantity > item.totalPacking) {
          showGlobalToast({
            severity: "warn",
            summary: "Stock Limit Exceeded",
            detail: `Cannot add more than ${item.totalPacking} subunits of ${item.product_name} (Batch: ${item.batchNumber}).`,
          });
          return null; // Skip this item
        }
      } else {
        // For regular product units, keep the original check
        if (item.quantity > item.totalStock) {
          showGlobalToast({
            severity: "warn",
            summary: "Stock Limit Exceeded",
            detail: `Cannot add more than ${item.totalStock} items of ${item.product_name} (Batch: ${item.batchNumber}).`,
          });
          return null; // Skip this item
        }
      }

      return {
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
        quantity: item.quantity,
        unitType: item.unitType,
        totalStock: item?.totalStock,
        totalPrice,
        shelfNumber: item?.shelfNumber
      };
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

  // Phase 4: pack vs loose selling. Labels only — values ("product"=whole pack,
  // "subUnit"=loose unit) drive the stock math and must not change.
  const unitOptions = [
    { label: "Pack", value: "product" },
    { label: "Loose", value: "subUnit" },
  ];

  const updateCartItemQuantity = (stockId, newQuantity, unitType) => {
    setTransactionDetails((prevTransactionDetails) => {
      const updatedItems = prevTransactionDetails.items.map((item) => {
        if (item?.stock_id === stockId) {
          const itemPacking = Number(item?.product_packing || 1);
          const mainUnitQuantity =
            unitType === "subUnit"
              ? Math.ceil(Number(newQuantity) / itemPacking)
              : Number(newQuantity);

          // Calculate totalPacking for subUnit
          const totalPacking = Number(item?.totalStock) * itemPacking;

          // Stock limit check
          if (
            (unitType === "product" &&
              mainUnitQuantity > Number(item?.totalStock)) ||
            (unitType === "subUnit" && Number(newQuantity) > totalPacking)
          ) {
            showGlobalToast({
              severity: "warn",
              summary: "Stock limit exceeded",
              detail: `You cannot add more than ${unitType === "product"
                ? item?.totalStock?.toFixed(0)
                : totalPacking
                } ${unitType === "product" ? "products" : "sub-units"} of ${item?.product_name
                }`,
              life: 3000,
            });
            return item; // Return original item
          }

          // Create the updated item with the new unit type FIRST
          const updatedItem = {
            ...item,
            quantity: Number(newQuantity),
            unitType: unitType, // Make sure this is explicitly set
          };

          const totalPrice = calculateItemPrice(updatedItem);

          return {
            ...updatedItem,
            totalPrice,
          };
        }
        return item;
      });

      return {
        ...prevTransactionDetails,
        items: updatedItems,
      };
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
      // If the item already exists in the cart, update its quantity
      // but MAINTAIN the existing unit type
      const newQuantity = Number(existingItem.quantity) + 1;

      // Use the existing unit type from the cart item
      const currentUnitType = existingItem.unitType;

      // Check against the appropriate stock value based on current unit type
      const stockLimit =
        currentUnitType === "subUnit"
          ? Number(stock?.totalPacking)
          : Number(stock?.totalStock);

      if (newQuantity > stockLimit) {
        const limitType = currentUnitType === "subUnit" ? "subunits" : "items";
        showGlobalToast({
          severity: "warn",
          summary: "Stock Limit Exceeded",
          detail: `You cannot add more than ${stockLimit.toFixed(
            0
          )} ${limitType} of ${stock?.product_name} (Batch: ${stock?.batchNumber
            })`,
        });
        return;
      }

      // Create updated item with existing unit type
      const updatedItem = {
        ...existingItem,
        quantity: newQuantity,
        unitType: currentUnitType, // Keep the existing unit type
      };

      // Calculate the price based on the existing unit type
      const totalPrice = calculateItemPrice(updatedItem);

      setTransactionDetails((prevTransactionDetails) => ({
        ...prevTransactionDetails,
        items: prevTransactionDetails.items.map((item) =>
          item.stock_id === stock._id
            ? {
              ...updatedItem,
              totalPrice,
            }
            : item
        ),
      }));
    } else {
      // Add new item to cart
      if (Number(stock?.totalStock) > 0) {
        setTransactionDetails((prevTransactionDetails) => ({
          ...prevTransactionDetails,
          items: [
            ...prevTransactionDetails.items,
            {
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
              quantity: 1,
              unitType: "product", // Default for new items
              totalPrice: Number(stock?.retailPrice),
              shelfNumber: stock.product?.shelfNumber
            },
          ],
        }));
      } else {
        showGlobalToast({
          severity: "warn",
          summary: "Out of Stock",
          detail: `The product ${stock?.product_name} (Batch: ${stock?.batchNumber}) is out of stock.`,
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
    const calculateSubtotal = () => {
      const total = transactionDetails.items.reduce((sum, item) => {
        const itemPrice =
          item.unitType === "subUnit"
            ? Number(item.quantity || 0) *
            (Number(item.retailPrice || 0) /
              Number(item.product_packing || 1))
            : Number(item.quantity || 0) * Number(item.retailPrice || 0);

        return sum + itemPrice;
      }, 0);

      setTransactionDetails((prevTransactionDetails) => ({
        ...prevTransactionDetails,
        subTotal: Math.round(total),
      }));
    };

    calculateSubtotal();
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

  const handleProcessPayment = () => {
    if (
      transactionDetails?.items?.length ||
      transactionDetails?.procedures?.length
    ) {
      // Calculate total fee from procedures if available
      const totalProcedureFee = procedures
        ? procedures.reduce((total, procedure) => total + procedure.fee, 0)
        : 0;

      // Set the total bill as subTotal from transactionDetails + totalProcedureFee
      const newTotal = transactionDetails.subTotal + totalProcedureFee;

      setTransactionDetails((prevTransactionDetails) => ({
        ...prevTransactionDetails,
        grandTotal: newTotal,
      }));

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
      const response = await createTransaction(transactionDetails);
      const receiptDetails = {
        ...transactionDetails,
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
    <div className="flex flex-col md:flex-row gap-4 bg-white w-full justify-start">
      <div
        className="borderw-full md:w-[70%] rounded"
        style={{ minHeight: "calc(100vh - 150px)" }}
      >
        <div className="flex justify-between items-center gap-2 p-2 ">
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

        <div className="p-2">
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

      <div
        className="border w-full md:w-[30%] rounded relative"
        style={{ minHeight: "calc(100vh - 100px)" }}
      >
        <div className="p-field">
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

        <div className="mt-4 flex flex-col">
          <div className="overflow-x-auto">
            <div className="p-2 border rounded">
              <table className="table-auto w-full border-collapse">
                <colgroup>
                  <col style={{ width: "30%" }} />
                  <col style={{ width: "30%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "10%" }} />
                </colgroup>
                <thead className="border-b">
                  <tr>
                    <th className="py-2 text-start font-medium uppercase">
                      Medicine
                    </th>
                    <th className="py-2 text-start font-medium uppercase">
                      Unit Type
                    </th>
                    <th className="py-2 text-start font-medium uppercase">
                      Qty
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
              <div className="max-h-[350px] overflow-y-auto">
                <table
                  className="table-auto w-full border-collapse divide-y divide-gray-200"
                  style={{ tableLayout: "fixed" }}
                >
                  <colgroup>
                    <col style={{ width: "30%" }} />
                    <col style={{ width: "30%" }} />
                    <col style={{ width: "15%" }} />
                    <col style={{ width: "15%" }} />
                    <col style={{ width: "10%" }} />
                  </colgroup>
                  <CartList
                    items={transactionDetails?.items || []}
                    unitOptions={unitOptions}
                    updateCartItemQuantity={updateCartItemQuantity}
                    removeFromCart={removeFromCart}
                  />
                </table>
              </div>
            </div>
          </div>

          <div className="absolute bottom-0 mt-4 w-full border-t">
            <div className="p-3">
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

    </div>
  );
}

export default Pos;
