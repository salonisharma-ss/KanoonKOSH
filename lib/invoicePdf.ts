/**
 * Generates a print-ready GST Tax Invoice PDF for KanoonKOSH SaaS subscriptions
 * using the browser's Print-to-PDF dialog with complete SAC / CGST / SGST / IGST breakdown.
 */

export interface PrintableBillingInvoice {
  invoiceNumber: string;
  planName: string;
  interval: string;
  customerName: string;
  customerEmail: string;
  customerGstin?: string;
  customerAddress?: string;
  sellerName: string;
  sellerGstin: string;
  sellerAddress: string;
  sacCode: string;
  taxRatePercent: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  currency: string;
  status: string;
  periodStart: number;
  periodEnd: number;
  issuedAt: number;
}

function esc(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function exportGstInvoicePdf(invoice: PrintableBillingInvoice) {
  if (typeof window === "undefined") return;
  const win = window.open("", "_blank", "width=920,height=760");
  if (!win) {
    window.print();
    return;
  }

  const issuedDate = new Date(invoice.issuedAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const periodRange = `${new Date(invoice.periodStart).toLocaleDateString("en-IN")} – ${new Date(
    invoice.periodEnd,
  ).toLocaleDateString("en-IN")}`;

  const taxRows =
    invoice.igstPaise > 0
      ? `<tr><td>IGST (${invoice.taxRatePercent}%) — Inter-State Supply</td><td class="num">${formatInr(
          invoice.igstPaise,
        )}</td></tr>`
      : `<tr><td>CGST (${invoice.taxRatePercent / 2}%) — Intra-State Supply</td><td class="num">${formatInr(
          invoice.cgstPaise,
        )}</td></tr>
         <tr><td>SGST (${invoice.taxRatePercent / 2}%) — Intra-State Supply</td><td class="num">${formatInr(
          invoice.sgstPaise,
        )}</td></tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${esc(invoice.invoiceNumber)} — KanoonKOSH</title>
  <style>
    @page { margin: 18mm; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #162032; margin: 0; font-size: 13px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f2544; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { font-size: 20px; font-weight: 800; letter-spacing: 0.4px; color: #0f2544; }
    .subbrand { font-size: 11px; color: #526177; margin-top: 2px; }
    .inv-badge { text-align: right; }
    .inv-badge .tag { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: #e8f5ee; color: #136c3e; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 20px; }
    .box { border: 1px solid #d5dce6; border-radius: 8px; padding: 12px 14px; background: #fafbfd; }
    .box h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #5a6a85; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0 18px; }
    th, td { border: 1px solid #d5dce6; padding: 9px 11px; text-align: left; }
    th { background: #0f2544; color: #ffffff; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .total-row td { font-weight: 800; font-size: 14px; background: #f1f5fa; }
    .foot { margin-top: 24px; font-size: 11px; color: #5a6a85; border-top: 1px solid #e1e7f0; padding-top: 10px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">KanoonKOSH</div>
      <div class="subbrand">Indian Legal Intelligence & Practice Management SaaS</div>
    </div>
    <div class="inv-badge">
      <div class="tag">TAX INVOICE (${esc(invoice.status)})</div>
      <div style="margin-top:6px;font-weight:700;">${esc(invoice.invoiceNumber)}</div>
      <div style="font-size:11px;color:#526177;">Issued: ${esc(issuedDate)}</div>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <h4>Supplier Details</h4>
      <div><strong>${esc(invoice.sellerName)}</strong></div>
      <div>GSTIN: ${esc(invoice.sellerGstin)}</div>
      <div>SAC: ${esc(invoice.sacCode)}</div>
      <div>${esc(invoice.sellerAddress)}</div>
    </div>
    <div class="box">
      <h4>Billed To</h4>
      <div><strong>${esc(invoice.customerName)}</strong></div>
      <div>Email: ${esc(invoice.customerEmail)}</div>
      ${invoice.customerGstin ? `<div>Customer GSTIN: ${esc(invoice.customerGstin)}</div>` : ""}
      ${invoice.customerAddress ? `<div>${esc(invoice.customerAddress)}</div>` : ""}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Description (SAC ${esc(invoice.sacCode)})</th>
        <th class="num">Amount (${esc(invoice.currency)})</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <strong>KanoonKOSH — ${esc(invoice.planName)} (${esc(invoice.interval)})</strong><br/>
          <span style="font-size:11px;color:#5a6a85;">Subscription Period: ${esc(periodRange)}</span>
        </td>
        <td class="num">${formatInr(invoice.taxablePaise)}</td>
      </tr>
      ${invoice.taxRatePercent > 0 ? taxRows : ""}
      <tr class="total-row">
        <td>Total Paid (${esc(invoice.currency)})</td>
        <td class="num">${formatInr(invoice.totalPaise)}</td>
      </tr>
    </tbody>
  </table>

  <div class="foot">
    <p>This is a computer-generated GST tax invoice for KanoonKOSH SaaS subscription services.
    Note: Tax rates, entity GSTIN, and plan tariff amounts reflect configured billing settings and are verifiable against authorized Razorpay receipts.</p>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
