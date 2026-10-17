/**
 * Shared report export / print utility.
 *
 * A single "report model" drives both outputs so PDF and print stay identical:
 *
 *   {
 *     store:  { name, location, contact, secondContact, license },
 *     title:  "Inventory Report",
 *     meta:   ["Date range: ...", "Generated: ..."],   // centered lines under the title
 *     kpis:   [{ label, value }],                        // optional dashboard cards
 *     tables: [{
 *       title:   "Stock Valuation",
 *       columns: [{ header, align }],                    // align: "left" | "right" | "center"
 *       rows:    [[cell, cell, ...]],
 *       foot:    [cell, cell, ...],                      // optional totals row
 *     }],
 *     orientation: "portrait" | "landscape",
 *   }
 *
 * PDF  -> jsPDF + jspdf-autotable (branded header, page numbers, footer).
 * Print -> a hidden same-origin iframe (avoids window.open, which the Electron
 *          shell denies), printed via contentWindow.print().
 */

import jsPDF from "jspdf";
import "jspdf-autotable";

const BRAND = [37, 99, 235]; // blue-600
const FOOTER_TEXT = "Powered by DoonKhav Technologies";

/** Currency helper (PKR). */
export const pkr = (n) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(
    Number(n) || 0
  );

/** Plain number helper. */
export const num = (n) =>
  new Intl.NumberFormat("en-PK").format(Number(n) || 0);

/** Build a store object from the settings doc. */
export const storeFromSettings = (settings) => ({
  name: settings?.clinicName || "Pharmacy",
  location: settings?.clinicLocation || "",
  contact: settings?.clinicContactNumber || "",
  secondContact: settings?.clinicSecondContactNumber || "",
  license: settings?.licenseNumber || "",
});

const escapeHtml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

const drawHeader = (doc, model) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const cx = pageWidth / 2;
  let y = 42;

  const store = model.store || {};
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(17, 24, 39);
  doc.text(store.name || "Pharmacy", cx, y, { align: "center" });
  y += 14;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  const sub = [
    store.location,
    [store.contact, store.secondContact].filter(Boolean).join("  •  "),
    store.license ? `Drug Lic. #: ${store.license}` : "",
  ].filter(Boolean);
  sub.forEach((line) => {
    doc.text(line, cx, y, { align: "center" });
    y += 12;
  });

  // Title
  y += 6;
  doc.setDrawColor(...BRAND);
  doc.setLineWidth(1);
  doc.line(40, y - 2, pageWidth - 40, y - 2);
  y += 12;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...BRAND);
  doc.text(model.title || "Report", cx, y, { align: "center" });
  y += 14;

  // Meta lines
  if (Array.isArray(model.meta) && model.meta.length) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    model.meta.filter(Boolean).forEach((line) => {
      doc.text(line, cx, y, { align: "center" });
      y += 11;
    });
  }
  doc.setTextColor(0, 0, 0);
  return y + 8;
};

const drawKpis = (doc, kpis, startY) => {
  if (!kpis || !kpis.length) return startY;
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const gap = 8;
  const perRow = Math.min(4, kpis.length);
  const boxW = (pageWidth - marginX * 2 - gap * (perRow - 1)) / perRow;
  const boxH = 42;

  let x = marginX;
  let y = startY;
  kpis.forEach((k, i) => {
    // accent boxes (e.g. closing stock) get a blue tint so they stand out
    if (k.accent) {
      doc.setDrawColor(147, 197, 253);
      doc.setFillColor(239, 246, 255);
    } else {
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(248, 250, 252);
    }
    doc.roundedRect(x, y, boxW, boxH, 4, 4, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(String(k.label ?? ""), x + 8, y + 15, { maxWidth: boxW - 16 });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 39);
    doc.text(String(k.value ?? ""), x + 8, y + 32, { maxWidth: boxW - 16 });

    if ((i + 1) % perRow === 0) {
      x = marginX;
      y += boxH + gap;
    } else {
      x += boxW + gap;
    }
  });
  const rowsUsed = Math.ceil(kpis.length / perRow);
  doc.setTextColor(0, 0, 0);
  return startY + rowsUsed * (boxH + gap) + 4;
};

const drawTable = (doc, table, startY) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY;

  if (table.title) {
    if (y > pageHeight - 90) {
      doc.addPage();
      y = 50;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39);
    doc.text(table.title, 40, y);
    y += 6;
  }

  const columns = table.columns || [];
  const columnStyles = {};
  columns.forEach((c, i) => {
    columnStyles[i] = { halign: c.align || "left" };
    if (c.width) columnStyles[i].cellWidth = c.width;
  });

  doc.autoTable({
    head: [columns.map((c) => c.header)],
    body: table.rows || [],
    foot: table.foot ? [table.foot] : undefined,
    startY: y,
    margin: { left: 40, right: 40 },
    tableWidth: "auto",
    styles: {
      fontSize: table.compact ? 9 : 8,
      cellPadding: table.compact ? 3 : 4,
      overflow: "linebreak",
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: BRAND,
      textColor: 255,
      fontStyle: "bold",
      halign: "left",
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [17, 24, 39],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    columnStyles,
    theme: "grid",
  });

  return doc.lastAutoTable.finalY + (table.compact ? 12 : 16);
};

const drawFooter = (doc) => {
  const pageCount = doc.internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(FOOTER_TEXT, 40, pageHeight - 18);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 40, pageHeight - 18, {
      align: "right",
    });
  }
  doc.setTextColor(0, 0, 0);
};

/** Build a jsPDF document from a report model. */
export const buildReportDoc = (model) => {
  const doc = new jsPDF({
    orientation: model.orientation || "portrait",
    unit: "pt",
    format: "a4",
  });

  let y = drawHeader(doc, model);
  y = drawKpis(doc, model.kpis, y);
  (model.tables || []).forEach((t) => {
    y = drawTable(doc, t, y);
  });
  drawFooter(doc);
  return doc;
};

/** Export the report model as a downloaded PDF. */
export const exportReportToPdf = (model, filename = "report.pdf") => {
  const doc = buildReportDoc(model);
  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
};

// ---------------------------------------------------------------------------
// Print (hidden iframe — no window.open)
// ---------------------------------------------------------------------------

const buildReportHtml = (model) => {
  const store = model.store || {};
  const sub = [
    store.location,
    [store.contact, store.secondContact].filter(Boolean).join(" &bull; "),
    store.license ? `Drug Lic. #: ${escapeHtml(store.license)}` : "",
  ].filter(Boolean);

  const kpiHtml =
    model.kpis && model.kpis.length
      ? `<div class="kpis">${model.kpis
          .map(
            (k) =>
              `<div class="kpi"><div class="kpi-label">${escapeHtml(
                k.label
              )}</div><div class="kpi-value">${escapeHtml(k.value)}</div></div>`
          )
          .join("")}</div>`
      : "";

  const tablesHtml = (model.tables || [])
    .map((t) => {
      const cols = t.columns || [];
      const head = `<tr>${cols
        .map(
          (c) =>
            `<th style="text-align:${c.align || "left"}">${escapeHtml(
              c.header
            )}</th>`
        )
        .join("")}</tr>`;
      const body = (t.rows || [])
        .map(
          (r) =>
            `<tr>${r
              .map(
                (cell, i) =>
                  `<td style="text-align:${
                    cols[i]?.align || "left"
                  }">${escapeHtml(cell)}</td>`
              )
              .join("")}</tr>`
        )
        .join("");
      const foot = t.foot
        ? `<tfoot><tr>${t.foot
            .map(
              (cell, i) =>
                `<td style="text-align:${
                  cols[i]?.align || "left"
                }">${escapeHtml(cell)}</td>`
            )
            .join("")}</tr></tfoot>`
        : "";
      return `
        ${t.title ? `<h3 class="table-title">${escapeHtml(t.title)}</h3>` : ""}
        <table>
          <thead>${head}</thead>
          <tbody>${body || `<tr><td colspan="${cols.length}" class="empty">No data</td></tr>`}</tbody>
          ${foot}
        </table>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(model.title || "Report")}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111827; margin: 0; padding: 16px; }
  .store-name { text-align: center; font-size: 20px; font-weight: 700; margin: 0; }
  .store-sub { text-align: center; font-size: 11px; color: #555; margin: 2px 0; }
  .rule { border: none; border-top: 2px solid ${`rgb(${BRAND.join(",")})`}; margin: 10px 0 6px; }
  .title { text-align: center; font-size: 15px; font-weight: 700; color: ${`rgb(${BRAND.join(",")})`}; margin: 4px 0; }
  .meta { text-align: center; font-size: 11px; color: #555; margin: 1px 0; }
  .kpis { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0; }
  .kpi { flex: 1 1 140px; border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 6px; padding: 8px 10px; }
  .kpi-label { font-size: 10px; color: #64748b; }
  .kpi-value { font-size: 15px; font-weight: 700; color: #111827; margin-top: 2px; }
  .table-title { font-size: 13px; font-weight: 700; margin: 16px 0 6px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 11px; }
  th, td { border: 1px solid #e2e8f0; padding: 5px 7px; }
  thead th { background: ${`rgb(${BRAND.join(",")})`}; color: #fff; font-weight: 700; }
  tbody tr:nth-child(even) { background: #f9fafb; }
  tfoot td { background: #f1f5f9; font-weight: 700; }
  .empty { text-align: center; color: #94a3b8; font-style: italic; }
  .foot { margin-top: 18px; display: flex; justify-content: space-between; font-size: 10px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 6px; }
  @page { size: ${model.orientation === "landscape" ? "A4 landscape" : "A4"}; margin: 12mm; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <h1 class="store-name">${escapeHtml(store.name || "Pharmacy")}</h1>
  ${sub.map((s) => `<div class="store-sub">${s}</div>`).join("")}
  <hr class="rule" />
  <div class="title">${escapeHtml(model.title || "Report")}</div>
  ${(model.meta || []).filter(Boolean).map((m) => `<div class="meta">${escapeHtml(m)}</div>`).join("")}
  ${kpiHtml}
  ${tablesHtml}
  <div class="foot"><span>${FOOTER_TEXT}</span><span>${escapeHtml(
    new Date().toLocaleString()
  )}</span></div>
</body>
</html>`;
};

/** Print the report model using a hidden, same-origin iframe. */
export const printReport = (model) => {
  const html = buildReportHtml(model);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  Object.assign(iframe.style, {
    position: "fixed",
    right: "0",
    bottom: "0",
    width: "0",
    height: "0",
    border: "0",
  });
  document.body.appendChild(iframe);

  const cw = iframe.contentWindow;
  const cd = cw.document;
  cd.open();
  cd.write(html);
  cd.close();

  const cleanup = () => {
    try {
      document.body.removeChild(iframe);
    } catch (_) {}
  };

  // Give the iframe a moment to lay out before printing. Do not rely on
  // window.open (denied by the Electron shell).
  setTimeout(() => {
    try {
      cw.focus();
      cw.print();
    } catch (e) {
      console.error("Print failed:", e);
    }
    setTimeout(cleanup, 1500);
  }, 350);
};
