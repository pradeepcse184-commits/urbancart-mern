import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useUserAuth } from '../../context/Auth.jsx';
import { useToast } from '../../context/Toast.jsx';

export default function UserLogin() {
  const { user, login } = useUserAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/user';
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (user) return <Navigate to={next} replace />;

  const sendOtp = async (e) => {
    e?.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address');
    setBusy(true);
    try {
      const r = await api('/auth/request-otp', { method: 'POST', body: { email } });
      toast(r.message, 'success');
      setStep('otp'); setOtp(''); setCooldown(30);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const verify = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { token, user: u } = await api('/auth/verify-otp', { method: 'POST', body: { email, otp } });
      login(token, u);
      navigate(next, { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="auth-card">
      <h2>Login / Sign up</h2>
      <p className="muted">No password needed — we’ll email you a one-time code.</p>
      {step === 'email' ? (
        <form onSubmit={sendOtp}>
          <label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoFocus /></label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary block" disabled={busy}>{busy ? 'Sending…' : 'Send OTP'}</button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p>OTP sent to <b>{email}</b></p>
          <label>Enter 6 digit OTP<input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoFocus className="otp-input" /></label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary block" disabled={busy || otp.length !== 6}>{busy ? 'Verifying…' : 'Verify & login'}</button>
          <div className="auth-links">
            <button type="button" className="link" disabled={cooldown > 0 || busy} onClick={sendOtp}>{cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}</button>
            <button type="button" className="link" onClick={() => { setStep('email'); setError(''); }}>Change email</button>
          </div>
        </form>
      )}
    </div>
  );
}
