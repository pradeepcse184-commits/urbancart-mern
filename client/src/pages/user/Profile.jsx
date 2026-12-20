import { useState } from 'react';
import { api } from '../../api.js';
import { useUserAuth } from '../../context/Auth.jsx';
import { useToast } from '../../context/Toast.jsx';

const emptyAddr = { line1: '', line2: '', city: '', state: '', country: 'India', pincode: '' };
const hasAddr = (a) => a && Object.values({ ...a, country: '' }).some(Boolean);

function Addr({ title, value, onChange, errors, prefix }) {
  return (
    <fieldset><legend>{title}</legend>
      <div className="form-grid">
        {[['line1', 'Address line 1', true], ['line2', 'Address line 2', true], ['city', 'City'], ['state', 'State'], ['country', 'Country'], ['pincode', 'PIN code']].map(([k, label, wide]) => (
          <label key={k} className={wide ? 'wide' : ''}>{label}
            <input value={value[k] || ''} onChange={(e) => onChange({ ...value, [k]: e.target.value })} />
            {errors[`${prefix}.${k}`] && <small className="error">{errors[`${prefix}.${k}`]}</small>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function Profile() {
  const { user, setUser } = useUserAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name || '');
  const [mobile, setMobile] = useState(user.mobile || '');
  const [billing, setBilling] = useState({ ...emptyAddr, ...(user.billingAddress || {}) });
  const [shipping, setShipping] = useState({ ...emptyAddr, ...(user.shippingAddress || {}) });
  const [gst, setGst] = useState({ businessName: '', gstin: '', address: '', state: '', ...(user.gst || {}) });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const { user: u } = await api('/user/profile', {
        method: 'PUT', as: 'user',
        body: { name, mobile, billingAddress: hasAddr(billing) ? billing : null, shippingAddress: hasAddr(shipping) ? shipping : null, gst: gst.gstin || gst.businessName ? gst : null },
      });
      setUser(u);
      toast('Profile saved', 'success');
    } catch (err) {
      const map = {};
      (err.details || []).forEach((d) => { map[d.path] = d.message; });
      setErrors(map);
      toast(err.message, 'error');
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="profile-form">
      <h2>Profile</h2>
      <fieldset><legend>Personal details</legend>
        <div className="form-grid">
          <label>Name<input value={name} onChange={(e) => setName(e.target.value)} />{errors.name && <small className="error">{errors.name}</small>}</label>
          <label>Email<input value={user.email} disabled /></label>
          <label>Mobile<input value={mobile} maxLength={10} onChange={(e) => setMobile(e.target.value)} />{errors.mobile && <small className="error">{errors.mobile}</small>}</label>
        </div>
      </fieldset>
      <Addr title="Billing address" value={billing} onChange={setBilling} errors={errors} prefix="billingAddress" />
      <Addr title="Shipping address" value={shipping} onChange={setShipping} errors={errors} prefix="shippingAddress" />
      <fieldset><legend>GST details</legend>
        <div className="form-grid">
          {[['businessName', 'Business name'], ['gstin', 'GSTIN'], ['address', 'Registered address'], ['state', 'State']].map(([k, label]) => (
            <label key={k}>{label}<input value={gst[k] || ''} onChange={(e) => setGst({ ...gst, [k]: e.target.value })} />{errors[`gst.${k}`] && <small className="error">{errors[`gst.${k}`]}</small>}</label>
          ))}
        </div>
      </fieldset>
      <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
    </form>
  );
}
