import PDFDocument from 'pdfkit';
import { env } from '../config/env.js';

// Helvetica has no rupee glyph, so amounts are printed as "Rs."
const money = (n) => `Rs. ${Number(n || 0).toFixed(2)}`;
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const addr = (a = {}) => [a.line1, a.line2, a.city, a.state, a.pincode, a.country].filter(Boolean).join(', ');

export function streamInvoice(order, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${order.invoice.number}.pdf"`);
  doc.pipe(res);

  const { company } = env;
  doc.fontSize(20).fillColor('#111827').text('TAX INVOICE', { align: 'right' });
  doc.fontSize(14).text(company.name, 40, 40);
  doc.fontSize(9).fillColor('#4b5563')
    .text(company.address || '', { width: 250 })
    .text(`GSTIN: ${company.gstin || '-'}`)
    .text(`${company.email || ''}  ${company.phone || ''}`);

  doc.moveDown(1.5).fontSize(10).fillColor('#111827');
  const topY = doc.y;
  doc.text(`Invoice No: ${order.invoice.number}`, 40, topY);
  doc.text(`Invoice Date: ${fmtDate(order.invoice.date)}`);
  doc.text(`Order ID: ${order.orderId}`);
  doc.text(`Order Date: ${fmtDate(order.createdAt)}`);

  doc.text('Bill To', 300, topY, { underline: true });
  doc.fontSize(9).text(order.customer.name, 300).text(order.customer.email).text(order.customer.mobile);
  doc.text(addr(order.billingAddress), 300, doc.y, { width: 250 });
  if (order.gst && order.gst.gstin) {
    doc.text(`GST Business: ${order.gst.businessName}`, 300).text(`GSTIN: ${order.gst.gstin}`);
  }

  // Table
  let y = Math.max(doc.y, topY + 90) + 20;
  const cols = [40, 210, 290, 330, 400, 465, 520];
  const heads = ['Product', 'Variant', 'Qty', 'MRP', 'Price', 'Tax'];
  doc.rect(40, y - 4, 515, 18).fill('#f3f4f6').fillColor('#111827').fontSize(9);
  heads.forEach((h, i) => doc.text(h, cols[i] + 2, y, { width: cols[i + 1] - cols[i] - 4 }));
  doc.text('Total', 505, y, { width: 50, align: 'right' });
  y += 20;
  order.items.forEach((it) => {
    if (y > 740) { doc.addPage(); y = 50; }
    const cells = [it.name, `${it.color} / ${it.size}`, String(it.qty), money(it.mrp), money(it.offerPrice), `${it.gstPercent || 0}%`];
    cells.forEach((c, i) => doc.text(c, cols[i] + 2, y, { width: cols[i + 1] - cols[i] - 4, lineBreak: false, ellipsis: true }));
    doc.text(money(it.lineTotal + (it.tax || 0)), 485, y, { width: 70, align: 'right' });
    y += 18;
  });

  y += 10;
  doc.moveTo(300, y).lineTo(555, y).strokeColor('#d1d5db').stroke();
  y += 8;
  const row = (label, value, bold) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9).text(label, 300, y).text(value, 455, y, { width: 100, align: 'right' });
    y += bold ? 20 : 15;
  };
  row('Subtotal', money(order.subtotal));
  row('GST / Tax', money(order.tax));
  row('Shipping', money(order.shipping));
  row('Total', money(order.total), true);

  doc.font('Helvetica').fontSize(8).fillColor('#6b7280').text('This is a computer generated invoice.', 40, 780, { align: 'center', width: 515 });
  doc.end();
}
