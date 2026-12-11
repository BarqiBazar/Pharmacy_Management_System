import React from "react";
import { ReportHeader } from "@/components/ReportHeader";
import { ReportFooter } from "@/components/ReportFooter";

const money = (v) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(v || 0);

const dateTime = (v) =>
  v
    ? new Date(v).toLocaleString("en-PK", {
        timeZone: "Asia/Karachi",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
    : "Date not available";

// The styles live inside the receipt so the printed copy looks like the screen.
const css = `
  .rc .rc-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 13px; padding: 1px 0; }
  .rc .rc-row > span:last-child { text-align: right; white-space: nowrap; }
  .rc .rc-line { border-top: 1px dashed #000; margin: 6px 0; }
  .rc .rc-title { font-size: 12px; font-weight: 700; text-transform: uppercase; margin-bottom: 2px; }
  .rc .rc-item { padding: 3px 0; }
  .rc .rc-name { font-size: 13px; font-weight: 700; }
  .rc .rc-small { font-size: 11px; }
  .rc .rc-total { font-size: 18px; font-weight: 700; border-top: 2px solid #000; border-bottom: 2px solid #000; margin: 4px 0; padding: 3px 0; }
  .rc .rc-strong { font-size: 15px; font-weight: 700; }
`;

const Row = ({ label, value, className = "" }) => (
  <div className={`rc-row ${className}`}>
    <span>{label}</span>
    <span>{value}</span>
  </div>
);

export const ReceiptBody = ({ sale, customer, items, procedures, paid, due, children }) => {
  const total = Math.ceil(sale?.grandTotal || 0);
  const change = (paid || 0) - total;

  return (
    <div id="recipt-content" className="font-mono">
      <div className="rc">
      <style>{css}</style>
      <ReportHeader />
      <div className="rc-line" />

      <Row label="Receipt No" value={sale?.orderNumber} />
      <Row label="Date" value={dateTime(sale?.createdAt)} />
      <Row label="Customer" value={customer} />
      <div className="rc-line" />

      {items?.length > 0 && (
        <>
          <div className="rc-title">Items</div>
          {items.map((item) => (
            <div className="rc-item" key={item.key}>
              <div className="rc-name">{item.name}</div>
              {item.note && <div className="rc-small">{item.note}</div>}
              <Row label={`${item.qty} x ${money(item.price)}`} value={money(item.total)} />
            </div>
          ))}
          <div className="rc-line" />
        </>
      )}

      {procedures?.length > 0 && (
        <>
          <div className="rc-title">Procedures</div>
          {procedures.map((p, index) => (
            <Row
              key={p.id || index}
              label={p.type ? `${p.name} (${p.type})` : p.name}
              value={money(p.fee)}
            />
          ))}
          <div className="rc-line" />
        </>
      )}

      <Row label="Subtotal" value={money(Math.ceil(sale?.subTotal || 0))} />
      {sale?.serviceFee > 0 && <Row label="Service Fee" value={money(Math.ceil(sale.serviceFee))} />}
      {sale?.fee > 0 && <Row label="Fee" value={money(Math.ceil(sale.fee))} />}
      {sale?.discount > 0 && <Row label="Discount" value={`- ${money(Math.ceil(sale.discount))}`} />}
      <Row label="TOTAL" value={money(total)} className="rc-total" />
      <Row label="Cash Received" value={money(paid)} />
      {change > 0 && <Row label="Change Returned" value={money(change)} className="rc-strong" />}
      {due > 0 && <Row label="Balance Due" value={money(due)} className="rc-strong" />}

      {children}
      <div className="rc-line" />
      <ReportFooter />
      </div>
    </div>
  );
};
