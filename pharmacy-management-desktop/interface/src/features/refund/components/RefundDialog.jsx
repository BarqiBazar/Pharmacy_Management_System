import { useState, useContext, useEffect } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { RadioButton } from "primereact/radiobutton";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Divider } from "primereact/divider";
import { useRefund } from "../hooks/useRefund";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

export const RefundDialog = ({ visible, transaction, onHide, onSuccess }) => {
    const { createRefund } = useRefund();
    const { showGlobalToast } = useContext(GlobalToastContext);

    // State management
    const [refundItems, setRefundItems] = useState([]);
    const [reason, setReason] = useState("");
    const [notes, setNotes] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [selectedRefundTypes, setSelectedRefundTypes] = useState({});

    // Reset state when dialog opens/closes
    useEffect(() => {
        if (visible && transaction) {
            setRefundItems([]);
            setReason("");
            setNotes("");
            setSelectedRefundTypes({});
        }
    }, [visible, transaction]);

    // Calculate available quantity for refund
    // Calculate available quantity for refund
    const getAvailableQuantity = (item, refundUnitType) => {
        if (!item) return 0;
        try {
            const packing = Number(item.product_packing || 1);
            const purchasedAsProduct = item.unitType === "product";
            const refundedProduct = Number(item.refunded?.productQty || 0);
            const refundedPieces = Number(item.refunded?.subUnitQty || 0);

            if (purchasedAsProduct) {
                // Item was originally purchased as packs
                const totalPurchasedPacks = Number(item.quantity || 0);
                const totalPurchasedPiecesEquivalent = totalPurchasedPacks * packing;

                if (refundUnitType === "product") {
                    // We are trying to refund FULL PACKS
                    // Remaining available packs should be total purchased minus explicitly refunded packs
                    // AND accounting for pieces already refunded (which could "break" a pack).
                    // The simplest reliable model: remaining packs = (total purchased pieces - total refunded pieces) / packing
                    const totalRefundedPiecesIncludingPacks = (refundedProduct * packing) + refundedPieces;
                    const remainingPieces = totalPurchasedPiecesEquivalent - totalRefundedPiecesIncludingPacks;

                    return Math.max(0, Math.floor(remainingPieces / packing));

                } else {
                    // We are trying to refund INDIVIDUAL PIECES from a pack
                    // Total pieces initially available from packs
                    // Total pieces equivalent already refunded (from packs and directly as pieces)
                    const totalRefundedPiecesEquivalent = (refundedProduct * packing) + refundedPieces;
                    return Math.max(0, totalPurchasedPiecesEquivalent - totalRefundedPiecesEquivalent);
                }
            } else {
                // Item was purchased as pieces
                const totalPurchasedPieces = Number(item.subUnitCount ?? item.quantity ?? 0);

                if (refundUnitType === "subUnit") {
                    return Math.max(0, totalPurchasedPieces - refundedPieces);
                } else {
                    // Cannot refund as packs if purchased as pieces
                    return 0;
                }
            }
        } catch {
            return 0;
        }
    };

    // Handle quantity change for refund items
    const handleQuantityChange = (item, value, refundUnitType) => {
        if (!item || !item.stock_id) return;
        try {
            const numValue = Number(value) || 0;
            const maxAvailable = getAvailableQuantity(item, refundUnitType);
            const clampedValue = Math.min(Math.max(0, numValue), maxAvailable);

            setRefundItems((prevItems) => {
                const key = `${item.stock_id}::${item.batchNumber || ""}::${refundUnitType}`;
                const existingIndex = prevItems.findIndex(
                    (x) => `${x.stock_id}::${x.batchNumber || ""}::${x.unitType}` === key
                );

                const newItem = {
                    stock_id: item.stock_id,
                    batchNumber: item.batchNumber || "",
                    unitType: refundUnitType,
                    originalUnitType: item.unitType, // Track original purchase type
                    ...(refundUnitType === "product"
                        ? { refundQty: clampedValue }
                        : { refundSubUnits: clampedValue }),
                };

                if (existingIndex >= 0) {
                    if (clampedValue === 0) {
                        return prevItems.filter((_, idx) => idx !== existingIndex);
                    }
                    const updated = [...prevItems];
                    updated[existingIndex] = newItem;
                    return updated;
                } else if (clampedValue > 0) {
                    return [...prevItems, newItem];
                }
                return prevItems;
            });
        } catch {
            showGlobalToast({
                severity: "error",
                summary: "Error",
                detail: "Failed to update refund quantity",
            });
        }
    };

    // Get current refund quantity for an item
    const getCurrentRefundQuantity = (item, refundUnitType) => {
        const key = `${item.stock_id}::${item.batchNumber || ""}::${refundUnitType}`;
        const refundItem = refundItems.find(
            (x) => `${x.stock_id}::${x.batchNumber || ""}::${x.unitType}` === key
        );
        if (!refundItem) return 0;
        return refundUnitType === "product"
            ? Number(refundItem.refundQty || 0)
            : Number(refundItem.refundSubUnits || 0);
    };
    // Calculate refund total
    const calculateRefundTotal = () => {
        if (!transaction?.items || !Array.isArray(transaction.items)) return 0;

        // Get order-level discount
        const orderDiscount = Number(transaction.discount || 0);
        const orderSubTotal = Number(transaction.subTotal || 0);

        try {
            return refundItems.reduce((total, refundItem) => {
                const originalItem = transaction.items.find(
                    (item) =>
                        item.stock_id === refundItem.stock_id &&
                        item.batchNumber === refundItem.batchNumber
                );
                if (!originalItem) return total;

                const packing = Number(originalItem.product_packing || 1);
                const purchasedAsProduct = originalItem.unitType === "product";

                // Get this item's contribution to subtotal
                const itemTotalPrice = Number(originalItem.totalPrice || 0);

                // Calculate this item's share of the order discount
                const itemDiscountShare = orderSubTotal > 0
                    ? (itemTotalPrice / orderSubTotal) * orderDiscount
                    : 0;

                // Actual price paid for this item after pro-rated discount
                const actualItemPrice = itemTotalPrice - itemDiscountShare;

                const quantityPurchased = purchasedAsProduct
                    ? Number(originalItem.quantity || 1)
                    : Number(originalItem.subUnitCount ?? originalItem.quantity ?? 1);

                // Price per unit that was actually purchased (after pro-rated discount)
                const pricePerPurchasedUnit = quantityPurchased > 0
                    ? actualItemPrice / quantityPurchased
                    : 0;

                // Calculate refund amount based on refund type
                if (refundItem.unitType === "product") {
                    if (purchasedAsProduct) {
                        return total + pricePerPurchasedUnit * Number(refundItem.refundQty || 0);
                    } else {
                        const pricePerPack = pricePerPurchasedUnit * packing;
                        return total + pricePerPack * Number(refundItem.refundQty || 0);
                    }
                } else {
                    if (purchasedAsProduct) {
                        const pricePerPiece = packing > 0 ? pricePerPurchasedUnit / packing : 0;
                        return total + pricePerPiece * Number(refundItem.refundSubUnits || 0);
                    } else {
                        return total + pricePerPurchasedUnit * Number(refundItem.refundSubUnits || 0);
                    }
                }
            }, 0);
        } catch (error) {
            console.error("Error calculating refund total:", error);
            return 0;
        }
    };

    // Submit refund
    const handleSubmitRefund = async () => {
        try {
            // Validation
            if (
                !refundItems.length ||
                refundItems.every(
                    (it) =>
                        Number(it.refundQty || 0) === 0 &&
                        Number(it.refundSubUnits || 0) === 0
                )
            ) {
                showGlobalToast({
                    severity: "warn",
                    summary: "No Items Selected",
                    detail: "Please select at least one item to refund.",
                });
                return;
            }

            if (!reason.trim()) {
                showGlobalToast({
                    severity: "warn",
                    summary: "Reason Required",
                    detail: "Please provide a reason for the refund.",
                });
                return;
            }

            setIsLoading(true);

            const refundData = {
                items: refundItems.filter(
                    (item) =>
                        Number(item.refundQty || 0) > 0 ||
                        Number(item.refundSubUnits || 0) > 0
                ),
                reason: reason.trim(),
                notes: notes.trim(),
            };

            const result = await createRefund(transaction._id, refundData);
            const { dueReduced = 0, cashBack = 0 } = result?.refund || result?.data?.refund || {};

            showGlobalToast({
                severity: "success",
                summary: "Refund Processed",
                detail: `Refund of ${formatCurrency(calculateRefundTotal())} processed successfully.${
                    dueReduced > 0
                        ? ` ${formatCurrency(dueReduced)} taken off the customer's balance. Cash to return: ${formatCurrency(cashBack)}.`
                        : ""
                }`,
            });

            onSuccess?.();
            onHide();
        } catch (error) {
            showGlobalToast({
                severity: "error",
                summary: "Refund Failed",
                detail: error.message || "Failed to process refund. Please try again.",
            });
        } finally {
            setIsLoading(false);
        }
    };

    // Format currency
    const formatCurrency = (amount) =>
        new Intl.NumberFormat("en-PK", {
            style: "currency",
            currency: "PKR",
        }).format(Number(amount) || 0);

    if (!transaction) return null;

    const refundTotal = calculateRefundTotal();
    const hasRefundableItems = transaction.items?.some((item) =>
        getAvailableQuantity(item, "product") > 0 || getAvailableQuantity(item, "subUnit") > 0
    );

    return (
        <Dialog
            header={
                <div className="flex items-center gap-2">
                    <i className="pi pi-undo text-orange-500"></i>
                    <span>Process Refund - Order #{transaction.orderNumber}</span>
                </div>
            }
            visible={visible}
            onHide={onHide}
            style={{ width: "1200px", maxWidth: "95vw" }}
            modal
            closeOnEscape={!isLoading}
            draggable={false}
            position="top"
        >
            <div className="space-y-4">
                {/* Transaction Info */}
                <div className="p-3 bg-gray-50 rounded-lg border">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <span className="font-medium text-gray-600">Patient:</span>
                            <div>{transaction.patient_name || "Walk-in"}</div>
                        </div>
                        <div>
                            <span className="font-medium text-gray-600">Original Total:</span>
                            <div className="font-semibold text-green-600">
                                {formatCurrency(transaction.grandTotal)}
                            </div>
                        </div>
                        <div>
                            <span className="font-medium text-gray-600">Already Refunded:</span>
                            <div className="font-medium text-red-600">
                                {formatCurrency(transaction.refundedTotal || 0)}
                            </div>
                        </div>
                        <div>
                            <span className="font-medium text-gray-600">Net Amount:</span>
                            <div className="font-semibold text-blue-600">
                                {formatCurrency(
                                    (transaction.grandTotal || 0) -
                                    (transaction.refundedTotal || 0)
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {!hasRefundableItems ? (
                    <div className="text-center py-8">
                        <i className="pi pi-info-circle text-4xl text-gray-400 mb-3"></i>
                        <h3 className="text-lg font-medium text-gray-700 mb-2">
                            No Refundable Items
                        </h3>
                        <p className="text-gray-500">
                            All items in this transaction have already been fully refunded.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Items Table */}
                        <div className="border rounded-lg overflow-hidden">
                            <div className="bg-gray-50 px-4 py-2 border-b">
                                <div className="text-base font-medium text-gray-800">Select Items to Refund</div>
                                <p className="text-xs text-gray-600 mt-1">
                                    <i className="pi pi-info-circle mr-1"></i>
                                    For packs purchased as full packs, you can refund either full packs or individual pieces
                                </p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 border-b">
                                        <tr>
                                            <th className="p-3 text-left font-medium text-gray-600">Product</th>
                                            <th className="p-3 text-center font-medium text-gray-600">Purchased As</th>
                                            <th className="p-3 text-center font-medium text-gray-600">Purchased</th>
                                            <th className="p-3 text-center font-medium text-gray-600">Refunded</th>
                                            <th className="p-3 text-center font-medium text-gray-600">Refund Type</th>
                                            <th className="p-3 text-center font-medium text-gray-600">Available</th>
                                            <th className="p-3 text-center font-medium text-gray-600">Refund Qty</th>
                                            <th className="p-3 text-center font-medium text-gray-600">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {transaction.items?.map((item, index) => {
                                            const packing = Number(item.product_packing || 1);
                                            const purchasedAsProduct = item.unitType === "product";

                                            // Determine active refund type for this item
                                            const itemKey = `${item.stock_id}::${item.batchNumber}`;
                                            const activeRefundType = selectedRefundTypes[itemKey] || (purchasedAsProduct ? "product" : "subUnit");

                                            const availablePacks = getAvailableQuantity(item, "product");
                                            const availablePieces = getAvailableQuantity(item, "subUnit");
                                            const currentRefund = getCurrentRefundQuantity(item, activeRefundType);

                                            const purchased = purchasedAsProduct
                                                ? Number(item.quantity || 0)
                                                : Number(item.subUnitCount ?? item.quantity ?? 0);

                                            const alreadyRefundedPacks = Number(item.refunded?.productQty || 0);
                                            const alreadyRefundedPieces = Number(item.refunded?.subUnitQty || 0);

                                            // Use actual price paid (totalPrice) instead of retail price to account for discounts
                                            const actualPricePaid = Number(item.totalPrice || 0);
                                            const quantityPurchased = purchasedAsProduct
                                                ? Number(item.quantity || 1)
                                                : Number(item.subUnitCount ?? item.quantity ?? 1);

                                            // Get order-level discount info
                                            const orderDiscount = Number(transaction.discount || 0);
                                            const orderSubTotal = Number(transaction.subTotal || 0);

                                            // Calculate this item's share of the order discount
                                            const itemTotalPrice = Number(item.totalPrice || 0);
                                            const itemDiscountShare = orderSubTotal > 0
                                                ? (itemTotalPrice / orderSubTotal) * orderDiscount
                                                : 0;

                                            // Actual price paid for this item after pro-rated discount
                                            const actualItemPrice = itemTotalPrice - itemDiscountShare;

                                            // Calculate per-unit price based on what was actually paid (after pro-rated discount)
                                            const pricePerPurchasedUnit = quantityPurchased > 0
                                                ? actualItemPrice / quantityPurchased
                                                : 0;
                                            // Now calculate refund price based on refund type
                                            let unitPrice;
                                            if (activeRefundType === "product") {
                                                // Refunding as packs
                                                if (purchasedAsProduct) {
                                                    // Purchased as pack, refunding as pack
                                                    unitPrice = pricePerPurchasedUnit;
                                                } else {
                                                    // Purchased as pieces, but refunding as pack
                                                    unitPrice = pricePerPurchasedUnit * packing;
                                                }
                                            } else {
                                                // Refunding as pieces
                                                if (purchasedAsProduct) {
                                                    // Purchased as pack, refunding as pieces
                                                    unitPrice = packing > 0 ? pricePerPurchasedUnit / packing : 0;
                                                } else {
                                                    // Purchased as pieces, refunding as pieces
                                                    unitPrice = pricePerPurchasedUnit;
                                                }
                                            }
                                            const lineAmount = unitPrice * currentRefund;
                                            // Check if any refund options are available
                                            const hasRefundOptions = availablePacks > 0 || availablePieces > 0;

                                            return (
                                                <tr
                                                    key={`${item.stock_id}-${item.batchNumber}-${index}`}
                                                    className="border-b hover:bg-gray-50"
                                                >
                                                    <td className="p-3">
                                                        <div className="font-medium text-gray-900">
                                                            {item.product_name || "Unknown Product"}
                                                        </div>
                                                        {item.batchNumber && (
                                                            <div className="text-xs text-gray-500">
                                                                Batch: {item.batchNumber}
                                                            </div>
                                                        )}
                                                        <div className="text-xs text-gray-500">
                                                            Packing: {packing} pieces/pack
                                                        </div>
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        <span
                                                            className={`px-2 py-1 rounded text-xs font-medium ${purchasedAsProduct
                                                                ? "bg-blue-100 text-blue-700"
                                                                : "bg-green-100 text-green-700"
                                                                }`}
                                                        >
                                                            {purchasedAsProduct ? "Pack" : "Piece"}
                                                        </span>
                                                    </td>
                                                    <td className="p-3 text-center font-medium">
                                                        {purchased} {purchasedAsProduct ? "pack(s)" : "piece(s)"}
                                                    </td>
                                                    <td className="p-3 text-center text-red-600">
                                                        {alreadyRefundedPacks > 0 && (
                                                            <div>{alreadyRefundedPacks} pack(s)</div>
                                                        )}
                                                        {alreadyRefundedPieces > 0 && (
                                                            <div>{alreadyRefundedPieces} piece(s)</div>
                                                        )}
                                                        {alreadyRefundedPacks === 0 && alreadyRefundedPieces === 0 && (
                                                            <div>None</div>
                                                        )}
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        {hasRefundOptions && purchasedAsProduct ? (
                                                            <div className="flex flex-col gap-2">
                                                                <div className="flex items-center justify-center gap-2">
                                                                    <RadioButton
                                                                        inputId={`${item.stock_id}-${index}-pack`}
                                                                        name={`refund-type-${item.stock_id}-${item.batchNumber}`}
                                                                        value="product"
                                                                        onChange={(e) => {
                                                                            const itemKey = `${item.stock_id}::${item.batchNumber}`;
                                                                            // Update the selected refund type
                                                                            setSelectedRefundTypes(prev => ({
                                                                                ...prev,
                                                                                [itemKey]: "product"
                                                                            }));
                                                                            // Clear current refund quantities for this item when switching type
                                                                            setRefundItems(prev =>
                                                                                prev.filter(ri =>
                                                                                    !(ri.stock_id === item.stock_id &&
                                                                                        ri.batchNumber === item.batchNumber)
                                                                                )
                                                                            );
                                                                        }}
                                                                        checked={activeRefundType === "product"}
                                                                        disabled={availablePacks === 0}
                                                                    />
                                                                    <label
                                                                        htmlFor={`${item.stock_id}-${index}-pack`}
                                                                        className="text-xs cursor-pointer"
                                                                    >
                                                                        Full Pack
                                                                    </label>
                                                                </div>
                                                                <div className="flex items-center justify-center gap-2">
                                                                    <RadioButton
                                                                        inputId={`${item.stock_id}-${index}-piece`}
                                                                        name={`refund-type-${item.stock_id}-${item.batchNumber}`}
                                                                        value="subUnit"
                                                                        onChange={(e) => {
                                                                            const itemKey = `${item.stock_id}::${item.batchNumber}`;
                                                                            // Update the selected refund type
                                                                            setSelectedRefundTypes(prev => ({
                                                                                ...prev,
                                                                                [itemKey]: "subUnit"
                                                                            }));
                                                                            // Clear current refund quantities for this item when switching type
                                                                            setRefundItems(prev =>
                                                                                prev.filter(ri =>
                                                                                    !(ri.stock_id === item.stock_id &&
                                                                                        ri.batchNumber === item.batchNumber)
                                                                                )
                                                                            );
                                                                        }}
                                                                        checked={activeRefundType === "subUnit"}
                                                                        disabled={availablePieces === 0}
                                                                    />
                                                                    <label
                                                                        htmlFor={`${item.stock_id}-${index}-piece`}
                                                                        className="text-xs cursor-pointer"
                                                                    >
                                                                        Individual Pieces
                                                                    </label>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs px-2 py-1 rounded bg-green-100 text-green-700">
                                                                Pieces Only
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        <span
                                                            className={`font-semibold ${(activeRefundType === "product" ? availablePacks : availablePieces) > 0
                                                                ? "text-green-600"
                                                                : "text-gray-400"
                                                                }`}
                                                        >
                                                            {activeRefundType === "product" ? availablePacks : availablePieces}
                                                            <span className="text-xs ml-1">
                                                                {activeRefundType === "product" ? "pack(s)" : "piece(s)"}
                                                            </span>
                                                        </span>
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        <InputNumber
                                                            value={currentRefund}
                                                            onValueChange={(e) =>
                                                                handleQuantityChange(item, e.value, activeRefundType)
                                                            }
                                                            min={0}
                                                            max={activeRefundType === "product" ? availablePacks : availablePieces}
                                                            disabled={
                                                                (activeRefundType === "product" ? availablePacks : availablePieces) === 0
                                                            }
                                                            size="small"
                                                            className="p-inputtext-sm w-24"
                                                            inputClassName="w-full text-center"
                                                        />
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        <span
                                                            className={`font-medium ${lineAmount > 0
                                                                ? "text-green-600"
                                                                : "text-gray-400"
                                                                }`}
                                                        >
                                                            {formatCurrency(lineAmount)}
                                                        </span>
                                                        {currentRefund > 0 && (
                                                            <div className="text-xs text-gray-500 mt-1">
                                                                @ {formatCurrency(unitPrice)}/{activeRefundType === "product" ? "pack" : "piece"}
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Refund Details Form */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Reason for Refund <span className="text-red-500">*</span>
                                </label>
                                <InputTextarea
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="Enter reason for refund..."
                                    rows={3}
                                    className="w-full"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Additional Notes
                                </label>
                                <InputTextarea
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Optional notes..."
                                    rows={3}
                                    className="w-full"
                                />
                            </div>
                        </div>

                        <Divider />

                        {/* Refund Summary */}
                        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                            <div className="flex justify-between items-center">
                                <span className="text-lg font-medium text-gray-800">
                                    Total Refund Amount:
                                </span>
                                <span className="text-2xl font-bold text-orange-600">
                                    {formatCurrency(refundTotal)}
                                </span>
                            </div>
                            {refundTotal > 0 && (
                                <div className="text-sm text-gray-600 mt-2">
                                    {refundItems.length} item{refundItems.length !== 1 ? "s" : ""} selected for refund
                                </div>
                            )}
                        </div>

                        {/* Action Buttons */}
                        <div className="pt-4">
                            <div className="flex justify-end gap-3">
                                <Button
                                    label="Cancel"
                                    onClick={onHide}
                                    outlined
                                    disabled={isLoading}
                                    className="px-6"
                                />
                                <Button
                                    label={isLoading ? "Processing..." : "Process Refund"}
                                    onClick={handleSubmitRefund}
                                    severity="warning"
                                    disabled={isLoading || refundTotal === 0}
                                    loading={isLoading}
                                    icon="pi pi-undo"
                                    className="px-6"
                                />
                            </div>
                        </div>
                    </>
                )}

                {/* Refund History */}
                {transaction?.refunds && transaction?.refunds?.length > 0 && (
                    <div className="mt-6">
                        <h3 className="font-medium text-gray-800 mb-2">Refund History</h3>
                        <div className="border rounded overflow-hidden">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="p-2 text-left">Refund No</th>
                                        <th className="p-2 text-left">Date</th>
                                        <th className="p-2 text-left">Reason</th>
                                        <th className="p-2 text-left">Items</th>
                                        <th className="p-2 text-right">Amount</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {transaction.refunds.map((rf, idx) => (
                                        <tr key={idx} className="border-t">
                                            <td className="p-2 font-medium text-blue-600">{rf.refundNumber}</td>
                                            <td className="p-2">
                                                {new Intl.DateTimeFormat("en-GB", {
                                                    year: "numeric",
                                                    month: "short",
                                                    day: "2-digit",
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                }).format(new Date(rf.createdAt))}
                                            </td>
                                            <td className="p-2">{rf.reason || "-"}</td>
                                            <td className="p-2">
                                                <ul className="list-disc list-inside">
                                                    {rf.items.map((it, i) => (
                                                        <li key={i}>
                                                            {it.product_name} –{" "}
                                                            {it.unitType === "product"
                                                                ? `${it.refundQty} pack(s)`
                                                                : `${it.refundSubUnits} piece(s)`}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </td>
                                            <td className="p-2 text-right font-medium text-green-600">
                                                {formatCurrency(rf.refundTotal)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </Dialog>
    );
};