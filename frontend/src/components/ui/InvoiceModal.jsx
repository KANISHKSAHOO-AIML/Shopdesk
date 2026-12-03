import React from 'react';
import { Printer, Download, CheckCircle2, Receipt, Building2 } from 'lucide-react';
import Modal from './Modal';

export const InvoiceModal = ({ isOpen, onClose, invoice, type = 'sale' }) => {
  if (!invoice) return null;

  const isSale = type === 'sale';
  const refNumber = isSale
    ? invoice.invoice_number || `INV-${invoice.id}`
    : invoice.purchase_number || `PO-${invoice.id}`;
  const party = isSale ? invoice.customers : invoice.suppliers;
  const lineItems = isSale ? invoice.sale_items || [] : invoice.purchase_items || [];
  const txDate = new Date(
    isSale ? invoice.sale_date || invoice.created_at : invoice.purchase_date || invoice.created_at
  ).toLocaleString();

  const buildPrintableHtml = () => {
    const rowsHtml = lineItems
      .map((item, idx) => {
        const name = item.products?.name || `Item #${item.product_id}`;
        const sku = item.products?.sku || '-';
        const unit = parseFloat(isSale ? item.unit_price : item.unit_cost) || 0;
        const total = parseFloat(isSale ? item.total_price : item.total_cost) || 0;
        return `
          <tr>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;">${idx + 1}</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;"><strong>${name}</strong><br/><small style="color:#64748b;">SKU: ${sku}</small></td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:center;">${item.quantity}</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">$${unit.toFixed(2)}</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;"><strong>$${total.toFixed(2)}</strong></td>
          </tr>
        `;
      })
      .join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>${refNumber}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; margin: 36px; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
          .brand { font-size: 22px; font-weight: 800; letter-spacing: 1px; }
          .meta { text-align: right; font-size: 13px; color: #334155; }
          .party { background: #f8fafc; padding: 14px; border-radius: 8px; margin-bottom: 20px; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th { background: #0f172a; color: #ffffff; text-align: left; padding: 10px; }
          .totals { width: 280px; margin-left: auto; margin-top: 20px; font-size: 13px; }
          .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
          .grand { font-size: 17px; font-weight: 800; border-top: 2px solid #0f172a; padding-top: 8px; margin-top: 6px; }
          .footer { margin-top: 40px; text-align: center; font-size: 11px; color: #64748b; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">NEXUS RETAIL & INVENTORY</div>
            <div style="font-size:12px;color:#475569;margin-top:4px;">${isSale ? 'TAX INVOICE / SALES RECEIPT' : 'PURCHASE ORDER RECEIPT'}</div>
          </div>
          <div class="meta">
            <div><strong>Document #:</strong> ${refNumber}</div>
            <div><strong>Date:</strong> ${txDate}</div>
            <div><strong>Payment:</strong> ${String(invoice.payment_method || 'cash').toUpperCase()} (${String(invoice.payment_status || invoice.status || 'paid').toUpperCase()})</div>
          </div>
        </div>
        <div class="party">
          <strong>${isSale ? 'Billed To (Customer):' : 'Supplied By (Vendor):'}</strong><br/>
          ${party?.name || (isSale ? 'Walk-in Customer' : 'Direct Supplier')}<br/>
          ${party?.phone ? `Phone: ${party.phone} | ` : ''}${party?.email ? `Email: ${party.email}` : ''}<br/>
          ${party?.address ? `${party.address} ${party.city || ''}` : ''}
          ${party?.tax_id ? `<br/>Tax / GST ID: ${party.tax_id}` : ''}
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Product / SKU</th>
              <th style="text-align:center;">Qty</th>
              <th style="text-align:right;">Unit ${isSale ? 'Price' : 'Cost'}</th>
              <th style="text-align:right;">Line Total</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div class="totals">
          <div><span>Subtotal:</span><span>$${Number(invoice.subtotal || 0).toFixed(2)}</span></div>
          <div><span>Discount:</span><span>-$${Number(invoice.discount_amount || 0).toFixed(2)}</span></div>
          <div><span>Tax (${Number(invoice.tax_rate || 0)}%):</span><span>$${Number(invoice.tax_amount || 0).toFixed(2)}</span></div>
          <div class="grand"><span>TOTAL AMOUNT:</span><span>$${Number(invoice.total_amount || 0).toFixed(2)}</span></div>
        </div>
        ${invoice.notes ? `<p style="margin-top:20px;font-size:12px;color:#475569;"><strong>Notes:</strong> ${invoice.notes}</p>` : ''}
        <div class="footer">Generated by NEXUS Digital Inventory & Sales Management System</div>
      </body>
      </html>
    `;
  };

  const handlePrint = () => {
    const printWin = window.open('', '_blank', 'width=840,height=720');
    if (!printWin) return;
    printWin.document.write(buildPrintableHtml());
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 250);
  };

  const handleDownload = () => {
    const html = buildPrintableHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${refNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isSale ? `Invoice ${refNumber}` : `Purchase Order ${refNumber}`}
      subtitle={`Recorded ${txDate}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Status & Actions Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-navy-950/70 border border-cyan-500/20">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-400">
              {isSale ? <Receipt className="w-5 h-5" /> : <Building2 className="w-5 h-5" />}
            </div>
            <div>
              <div className="text-sm font-bold font-mono text-white">{refNumber}</div>
              <div className="text-xs text-emerald-400 font-mono flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isSale ? `Status: ${String(invoice.payment_status || 'paid').toUpperCase()}` : `Status: ${String(invoice.status || 'received').toUpperCase()}`}</span>
                <span className="text-slate-500 mx-1">•</span>
                <span className="text-cyan-300 uppercase">{invoice.payment_method || 'cash'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-mono text-slate-200 flex items-center gap-1.5 transition-all"
            >
              <Download className="w-4 h-4 text-cyan-400" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl cyber-button-primary text-xs font-mono font-bold uppercase flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* Party Details */}
        <div className="p-4 rounded-xl bg-navy-950/50 border border-white/10 text-xs font-mono">
          <div className="text-cyan-400 uppercase font-bold mb-1">
            {isSale ? 'Customer Details' : 'Supplier Details'}
          </div>
          <div className="text-sm font-bold text-white">
            {party?.name || (isSale ? 'Walk-in Customer' : 'Direct Supplier')}
          </div>
          <div className="text-slate-400 mt-0.5 space-x-3">
            {party?.phone && <span>Tel: {party.phone}</span>}
            {party?.email && <span>Email: {party.email}</span>}
            {party?.tax_id && <span>Tax ID: {party.tax_id}</span>}
          </div>
          {party?.address && (
            <div className="text-slate-400 mt-0.5">{party.address} {party.city || ''}</div>
          )}
        </div>

        {/* Line Items */}
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-navy-950/80 text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-3 px-4">Item / SKU</th>
                <th className="py-3 px-4 text-center">Qty</th>
                <th className="py-3 px-4 text-right">Unit {isSale ? 'Price' : 'Cost'}</th>
                <th className="py-3 px-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {lineItems.map((item, idx) => (
                <tr key={item.id || idx}>
                  <td className="py-3 px-4">
                    <div className="font-sans font-bold text-white">{item.products?.name || `Product #${item.product_id}`}</div>
                    <div className="text-[10px] text-cyan-400">{item.products?.sku || ''}</div>
                  </td>
                  <td className="py-3 px-4 text-center font-bold">{item.quantity}</td>
                  <td className="py-3 px-4 text-right">
                    ${Number(isSale ? item.unit_price : item.unit_cost || 0).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-cyan-300">
                    ${Number(isSale ? item.total_price : item.total_cost || 0).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Summary */}
        <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-end">
          <div className="text-xs font-mono text-slate-400 max-w-sm">
            {invoice.notes && (
              <div>
                <span className="text-cyan-400 uppercase block font-bold">Notes:</span>
                <span>{invoice.notes}</span>
              </div>
            )}
          </div>

          <div className="w-full sm:w-64 p-4 rounded-xl bg-navy-950/80 border border-cyan-500/30 space-y-2 text-xs font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Subtotal</span>
              <span>${Number(invoice.subtotal || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Discount</span>
              <span>-${Number(invoice.discount_amount || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Tax ({Number(invoice.tax_rate || 0)}%)</span>
              <span>${Number(invoice.tax_amount || 0).toFixed(2)}</span>
            </div>
            <div className="pt-2 border-t border-white/10 flex justify-between text-base font-extrabold text-emerald-400">
              <span>TOTAL</span>
              <span>${Number(invoice.total_amount || 0).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default InvoiceModal;
