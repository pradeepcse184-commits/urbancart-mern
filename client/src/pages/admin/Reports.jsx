import { useEffect, useState } from 'react';
import { api, formatMoney } from '../../api.js';

function Table({ title, rows, cols }) {
  return (
    <div className="a-panel"><h3>{title}</h3>
      <div className="a-table-wrap"><table className="a-table">
        <thead><tr>{cols.map(([, h]) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map(([k, , fmt]) => <td key={k}>{fmt ? fmt(r[k]) : r[k]}</td>)}</tr>)}
          {rows.length === 0 && <tr><td colSpan={cols.length} className="a-muted">No sales yet.</td></tr>}</tbody>
      </table></div>
    </div>
  );
}

export default function Reports() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/admin/reports', { as: 'admin' }).then(setD).catch(() => {}); }, []);
  if (!d) return <p>Loading…</p>;
  const s = d.summary;
  return (
    <>
      <h1>Sales reports</h1>
      <div className="a-cards">
        {[['Total successful sales', formatMoney(s.sales)], ['Total orders', s.orders], ['Successful orders', s.successful], ['Failed orders', s.failed], ['Cancelled orders', s.cancelled]].map(([k, v]) => <div key={k} className="a-card"><span>{k}</span><b>{v}</b></div>)}
      </div>
      <Table title="Product-wise sales" rows={d.productWise} cols={[['name', 'Product'], ['quantity', 'Units sold'], ['amount', 'Amount (incl. tax)', formatMoney]]} />
      <Table title="Date-wise sales" rows={d.dateWise} cols={[['_id', 'Date'], ['orders', 'Orders'], ['amount', 'Sales', formatMoney]]} />
      <Table title="Monthly sales" rows={d.monthly} cols={[['_id', 'Month'], ['orders', 'Orders'], ['amount', 'Sales', formatMoney]]} />
    </>
  );
}
