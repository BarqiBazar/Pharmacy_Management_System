import React from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { ReportHeader } from "@/components/ReportHeader";
import { ReportFooter } from "@/components/ReportFooter";

const ReceiptDialog = ({
  transactionDialog,
  setTransactionDialog,
  receiptRef,
  transactionDetails,
  allPatients,
  procedures,
  calculateItemPrice,
  printRecipt,
}) => {

  return (
    <Dialog
      header="Transaction Summary"
      visible={transactionDialog}
      style={{ width: "320px" }}
      modal
      onHide={() => {
        setTransactionDialog(false);
      }}
      className="animate-top"
      draggable={false}
    >
      {transactionDetails && (
        <div ref={receiptRef} className="receipt m-0 p-0 w-full">
          <div id="recipt-content" className="font-mono ">
            <ReportHeader />

            <hr className="m-0 p-0" />

            <table className="w-full">
              <colgroup>
                <col width="70%" />
                <col width="30%" />
              </colgroup>
              <thead>
                <tr className="text-start m-0">
                  <th className="uppercase text-start text-sm font-semibold m-0 p-0">
                    Date
                  </th>
                  <th className="uppercase text-end text-sm font-semibold m-0 p-0">
                    Ref No.
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="text-xs m-0 p-0">
                    {transactionDetails?.createdAt
                      ? new Date(transactionDetails.createdAt).toLocaleString(
                        "en-PK",
                        {
                          timeZone: "Asia/Karachi",
                          day: "numeric",
                          month: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "numeric",
                          hour12: true,
                        }
                      )
                      : "Date not available"}
                  </td>

                  <td className="text-end text-xs m-0 p-0">
                    {transactionDetails?.orderNumber}
                  </td>
                </tr>
              </tbody>
            </table>

            <hr className="m-0 p-0" />

            <p className="text-xs m-0 p-0">
              Patient:{" "}
              {transactionDetails.patient_id === "walk-in"
                ? "Walk-In"
                : allPatients?.find((p) => p._id === transactionDetails.patient_id)?.name || "Unknown"}
              {transactionDetails.patient_id !== "walk-in" && (() => {
                const foundPatient = allPatients?.find(
                  (p) => p._id === transactionDetails.patient_id
                );
                return foundPatient?.patient_id
                  ? (
                    <span className="ml-2 text-gray-500">
                      (ID: {foundPatient.patient_id})
                    </span>
                  )
                  : null;
              })()}
            </p>

            <hr className="m-0 p-0" />

            <fieldset className="p-2 border rounded-sm">
              <legend className="text-sm font-semibold">
                PURCHASED ITEMS
              </legend>
              <table className="w-full border-collapse">
                <colgroup>
                  <col width="50%" />
                  <col width="15%" />
                  <col width="15%" />
                  <col width="20%" />
                </colgroup>
                <thead>
                  <tr className="text-start m-0">
                    <th className="uppercase text-start text-sm font-semibold m-0 p-0 border border-gray-300">
                      Item
                    </th>
                    <th className="uppercase text-start text-sm font-semibold m-0 p-0 border border-gray-300">
                      Price
                    </th>
                    <th className="uppercase text-end text-sm font-semibold m-0 p-0 border border-gray-300">
                      Qty
                    </th>
                    <th className="uppercase text-end text-sm font-semibold m-0 p-0 border border-gray-300">
                      Amount
                    </th>
                  </tr>
                </thead>
                {transactionDetails?.items?.length > 0 && transactionDetails?.items?.map((item) => {
                  const itemTotal = calculateItemPrice(item);
                  return (

                    <tbody className="" key={item._id}>
                      <tr key={item._id}>
                        <td className="text-xs m-0 p-0 border border-gray-300">
                          <div>
                            {item?.product_name}
                            {item?.strength ? ` ${item.strength}` : ""}
                          </div>
                          {(item?.batchNumber || item?.expiryDate) && (
                            <div className="text-[10px] leading-tight text-gray-600">
                              {item?.batchNumber ? `Batch: ${item.batchNumber}` : ""}
                              {item?.batchNumber && item?.expiryDate ? " · " : ""}
                              {item?.expiryDate
                                ? `Exp: ${String(item.expiryDate).split("T")[0]}`
                                : ""}
                            </div>
                          )}
                        </td>
                        <td className="text-xs m-0 p-0 border border-gray-300">
                          {item?.unitType === "subUnit"
                            ? `${new Intl.NumberFormat("en-PK", {
                              style: "currency",
                              currency: "PKR",
                            }).format(
                              item?.retailPrice / item?.product_packing
                            )}/PIECE`
                            : `${new Intl.NumberFormat("en-PK", {
                              style: "currency",
                              currency: "PKR",
                            }).format(item?.retailPrice)}`}
                        </td>
                        <td className="text-xs text-center m-0 p-0 border border-gray-300">
                          {item?.quantity}
                        </td>
                        <td className="text-xs text-end m-0 p-0 border border-gray-300">
                          {new Intl.NumberFormat("en-PK", {
                            style: "currency",
                            currency: "PKR",
                          }).format(Math.round(itemTotal))}
                        </td>
                      </tr>
                    </tbody>

                  );
                })}
              </table>
            </fieldset>

            <hr />
            {procedures && procedures?.length > 0 && (
              <>
                <fieldset className="p-2 border rounded-sm">
                  <legend className="text-sm font-semibold">PROCEDURES</legend>

                  <table className="w-full">
                    <colgroup>
                      <col width="40%" />
                      <col width="40%" />
                      <col width="20%" />
                    </colgroup>
                    <thead>
                      <tr className="text-start m-0">
                        <th className="uppercase text-start text-sm font-semibold m-0 p-0 border border-gray-300">
                          Name
                        </th>
                        <th className="uppercase text-start text-sm font-semibold m-0 p-0 border border-gray-300">
                          Type
                        </th>
                        <th className="uppercase text-end text-sm font-semibold m-0 p-0 border border-gray-300">
                          Fee
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {procedures.map((procedure, index) => (
                        <tr key={procedure.id || index}>
                          {/* Procedure Name */}
                          <td className="text-xs m-0 p-2 border border-gray-300">
                            {procedure?.name}
                          </td>
                          {/* Procedure Type */}
                          <td className="text-xs m-0 p-2 border border-gray-300">
                            {procedure?.type}
                          </td>
                          {/* Procedure Fee */}
                          <td className="text-xs text-end m-0 p-2 border border-gray-300">
                            {new Intl.NumberFormat("en-PK", {
                              style: "currency",
                              currency: "PKR",
                            }).format(procedure?.fee || 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </fieldset>
                <hr />
              </>
            )}

            {/* Transaction Summary */}
            <fieldset className="px-2 border rounded-sm w-full">
              <legend className="text-sm font-semibold">
                TRANSACTION SUMMARY
              </legend>

              <table className="w-full mb-2">
                <colgroup>
                  <col width="70%" />
                  <col width="30%" />
                </colgroup>
                <tbody>
                  <tr>
                    <td className="text-sm m-0 border border-gray-300 font-semibold">
                      SUBTOTAL
                    </td>
                    <td className="text-sm text-end m-0 border border-gray-300 font-semibold">
                      {new Intl.NumberFormat("en-PK", {
                        style: "currency",
                        currency: "PKR",
                      }).format(Math.ceil(transactionDetails?.subTotal || 0))}
                    </td>
                  </tr>
                  {/* service fee */}
                  {transactionDetails?.serviceFee > 0 && (
                    <tr>
                      <td className="text-sm m-0 border border-gray-300 font-semibold">
                        SERVICE FEE
                      </td>
                      <td className="text-sm text-end m-0 border border-gray-300 font-semibold">
                        {new Intl.NumberFormat("en-PK", {
                          style: "currency",
                          currency: "PKR",
                        }).format(
                          Math.ceil(transactionDetails?.serviceFee || 0)
                        )}
                      </td>
                    </tr>
                  )}

                  {/* Fee */}

                  {transactionDetails?.fee > 0 && (
                    <tr>
                      <td className="text-sm m-0 p-0 border border-gray-300 font-semibold">
                        FEE
                      </td>
                      <td className="text-sm text-end m-0 p-0 border border-gray-300 font-semibold">
                        {new Intl.NumberFormat("en-PK", {
                          style: "currency",
                          currency: "PKR",
                        }).format(Math.ceil(transactionDetails?.fee || 0))}
                      </td>
                    </tr>
                  )}

                  {/* Discount */}

                  {transactionDetails?.discount > 0 && (
                    <tr>
                      <td className="text-sm m-0 border border-gray-300 font-semibold">
                        DISCOUNT
                      </td>
                      <td className="text-sm text-end m-0 border border-gray-300 font-semibold">
                        {new Intl.NumberFormat("en-PK", {
                          style: "currency",
                          currency: "PKR",
                        }).format(Math.ceil(transactionDetails?.discount || 0))}
                      </td>
                    </tr>
                  )}

                  {/* Grand Total */}

                  <tr>
                    <td className="text-sm m-0 border border-gray-300 font-semibold">
                      GRAND TOTAL:
                    </td>
                    <td className="text-sm text-end m-0 border border-gray-300 font-semibold">
                      {new Intl.NumberFormat("en-PK", {
                        style: "currency",
                        currency: "PKR",
                      }).format(Math.ceil(transactionDetails?.grandTotal || 0))}
                    </td>
                  </tr>

                  {/* paid amount */}

                  <tr>
                    <td className="text-sm m-0 border border-gray-300 font-semibold">
                      PAID AMOUNT:
                    </td>
                    <td className="text-sm text-end m-0 border border-gray-300 font-semibold">
                      {new Intl.NumberFormat("en-PK", {
                        style: "currency",
                        currency: "PKR",
                      }).format(transactionDetails?.paidAmount || 0)}
                    </td>
                  </tr>

                  {/* change */}

                  {transactionDetails?.paidAmount -
                    Math.ceil(transactionDetails?.grandTotal)?.toFixed(0) >
                    0 && (
                      <tr>
                        <td className="text-sm m-0 border border-gray-300 font-semibold">
                          CHANGE:
                        </td>
                        <td className="text-sm text-end m-0 border border-gray-300 font-semibold">
                          {new Intl.NumberFormat("en-PK", {
                            style: "currency",
                            currency: "PKR",
                          }).format(
                            (transactionDetails?.paidAmount || 0) -
                            Math.ceil(transactionDetails?.grandTotal || 0)
                          )}
                        </td>
                      </tr>
                    )}
                </tbody>
              </table>
            </fieldset>

            <hr className="m-0 p-0" />

            <ReportFooter />
          </div>

          <Button
            label="Print Receipt"
            className="w-full"
            size="small"
            onClick={printRecipt}
          />
        </div>
      )}
    </Dialog>
  );
};

export default ReceiptDialog;
