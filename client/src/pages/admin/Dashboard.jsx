import { useCallback, useEffect, useState } from 'react';
import { api, formatMoney } from '../../api.js';
import { usePolling } from '../../hooks.js';

export default function Dashboard() {
  const [d, setD] = useState(null);
  const load = useCallback(() => api('/admin/dashboard', { as: 'admin' }).then(setD).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  usePolling(load, 5000);
  if (!d) return <p>Loading…</p>;
  const cards = [
    ['Total orders', d.total], ['Successful orders', d.successful], ['Failed orders', d.failed], ['Cancelled', d.cancelled],
    ['On process', d.onProcess], ['Shipped', d.shipped], ['Delivered', d.delivered], ['Total sales', formatMoney(d.totalSales)],
    ['Total customers', d.customers], ['Total products', d.products],
  ];
  return (
    <>
      <h1>Dashboard</h1>
      <div className="a-cards">{cards.map(([k, v]) => <div key={k} className="a-card"><span>{k}</span><b>{v}</b></div>)}</div>
      <p className="a-muted">Total sales include only successful payments (failed orders later approved as Success are included; cancelled orders are not).</p>
    </>
  );
}
