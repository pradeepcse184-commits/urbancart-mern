import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useToast } from '../../context/Toast.jsx';

const fields = [
  ['maxOtpAttempts', 'Maximum invalid OTP attempts', 1],
  ['lockoutMinutes', 'Login lockout duration (minutes)', 1],
  ['otpExpiryMinutes', 'OTP expiry duration (minutes)', 1],
  ['autoDeliveryDuration', 'Automatic delivery duration', 1],
  ['shippingCharge', 'Shipping charge (₹)', 0],
  ['freeShippingAbove', 'Free shipping above (₹, 0 = never free)', 0],
];

export default function Settings() {
  const toast = useToast();
  const [s, setS] = useState(null);
  const [errors, setErrors] = useState({});
  useEffect(() => { api('/admin/settings', { as: 'admin' }).then((d) => setS(d.settings)).catch(() => {}); }, []);
  if (!s) return <p>Loading…</p>;

  const save = async (e) => {
    e.preventDefault();
    setErrors({});
    const body = { autoDeliveryUnit: s.autoDeliveryUnit };
    fields.forEach(([k]) => { body[k] = Number(s[k]); });
    try { const d = await api('/admin/settings', { method: 'PUT', as: 'admin', body }); setS(d.settings); toast('Configuration saved', 'success'); }
    catch (err) {
      const m = {};
      (err.details || []).forEach((x) => { m[x.path] = x.message; });
      setErrors(m); toast(err.message, 'error');
    }
  };

  return (
    <form onSubmit={save} className="a-form">
      <h1>Configuration</h1>
      <div className="a-panel a-grid">
        {fields.map(([k, label, min]) => (
          <label key={k} className="a-field"><span>{label}</span>
            <input type="number" min={min} step="any" value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} />
            {errors[k] && <small className="a-error">{errors[k]}</small>}
          </label>
        ))}
        <label className="a-field"><span>Automatic delivery time unit</span>
          <select value={s.autoDeliveryUnit} onChange={(e) => setS({ ...s, autoDeliveryUnit: e.target.value })}>{['Seconds', 'Minutes', 'Hours', 'Days'].map((u) => <option key={u}>{u}</option>)}</select>
        </label>
      </div>
      <p className="a-muted">New values apply immediately. The delivery duration is applied when an order is marked as Shipped.</p>
      <button className="a-btn primary">Save configuration</button>
    </form>
  );
}
