import { formatDate, formatMoney } from '../api.js';

export function Badge({ value }) {
  const cls = String(value).toLowerCase().replace(/\s+/g, '-');
  return <span className={`status status-${cls}`}>{value}</span>;
}

export function Pagination({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="pagination">
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹ Prev</button>
      <span>Page {page} of {pages}</span>
      <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next ›</button>
    </div>
  );
}

export function AddressBlock({ title, a }) {
  if (!a) return null;
  return (
    <div className="info-block">
      <h4>{title}</h4>
      <p>{[a.line1, a.line2].filter(Boolean).join(', ')}<br />{a.city}, {a.state} {a.pincode}<br />{a.country}</p>
    </div>
  );
}

/** Read-only order view shared by the user dashboard and the admin dashboard. */
export function OrderSummary({ order }) {
  return (
    <>
      <div className="info-grid">
        <div className="info-block"><h4>Order</h4>
          <p><b>{order.orderId}</b><br />{formatDate(order.createdAt)}<br />Payment: <Badge value={order.paymentStatus} /><br />Status: <Badge value={order.orderStatus} /></p>
        </div>
        <div className="info-block"><h4>Customer</h4><p>{order.customer?.name}<br />{order.customer?.email}<br />{order.customer?.mobile}</p></div>
        <AddressBlock title="Shipping address" a={order.shippingAddress} />
        <AddressBlock title="Billing address" a={order.billingAddress} />
        {order.gst?.gstin && (
          <div className="info-block"><h4>GST details</h4><p>{order.gst.businessName}<br />GSTIN: {order.gst.gstin}<br />{order.gst.address}, {order.gst.state}</p></div>
        )}
        {order.shipment?.trackingId && (
          <div className="info-block"><h4>Shipment</h4>
            <p>Tracking ID: <b>{order.shipment.trackingId}</b><br /><a href={order.shipment.trackingLink} target="_blank" rel="noreferrer">Track shipment</a><br />
              Shipped: {formatDate(order.shipment.shippedAt)}
              {order.shipment.deliveredAt ? <><br />Delivered: {formatDate(order.shipment.deliveredAt)}</> : null}</p>
          </div>
        )}
      </div>
      <table className="table">
        <thead><tr><th>Product</th><th>Variant</th><th>Qty</th><th>MRP</th><th>Offer price</th><th>Total</th></tr></thead>
        <tbody>
          {order.items.map((i, idx) => (
            <tr key={idx}>
              <td>{i.name}</td><td>{i.color} / {i.size}</td><td>{i.qty}</td>
              <td><s>{formatMoney(i.mrp)}</s></td><td>{formatMoney(i.offerPrice)}</td><td>{formatMoney(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="totals">
        <div><span>Subtotal</span><b>{formatMoney(order.subtotal)}</b></div>
        <div><span>GST / tax</span><b>{formatMoney(order.tax)}</b></div>
        <div><span>Shipping</span><b>{formatMoney(order.shipping)}</b></div>
        <div className="grand"><span>Total</span><b>{formatMoney(order.total)}</b></div>
      </div>
    </>
  );
}
