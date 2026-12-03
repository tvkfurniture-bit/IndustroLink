import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Factory, LockKeyhole, Shield } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { useAuth } from '../context/AuthContext';
import { getPortalHomeForRole } from '../services/apiClient';
import { Vertical } from '../types';
import { PublicLayout } from '../components/layout/SiteLayout';
import { AlertBanner } from '../components/ui/CommonUI';

export const LoginPage: React.FC = () => {
  const { login, showToast } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await login(email, password, false);
      showToast(`Welcome back, ${res.user.fullName}.`, 'success');
      navigate(getPortalHomeForRole(res.user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <section className="section">
        <div className="container" style={{ maxWidth: 460 }}>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <LockKeyhole size={20} color="var(--brand-primary)" />
              <h1 style={{ fontSize: '1.5rem', margin: 0 }}>Sign In to IndustroLink™</h1>
            </div>
            <p className="text-sm text-muted" style={{ marginBottom: 18 }}>
              Access your Industrial Buyer RFQ workspace or OEM Factory portal.
            </p>

            {error && <AlertBanner type="error">{error}</AlertBanner>}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="login-email">Work Email</label>
                <input
                  id="login-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  className="input"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
                {busy ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
              <Link to="/register">Create free account</Link>
              <Link to="/admin-login">Admin Console</Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};

export const AdminLoginPage: React.FC = () => {
  const { login, showToast } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password, true);
      showToast('Administrator session authenticated.', 'success');
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <section className="section">
        <div className="container" style={{ maxWidth: 460 }}>
          <div className="card" style={{ borderTop: '4px solid var(--bg-dark)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <Shield size={20} color="var(--brand-primary)" />
              <h1 style={{ fontSize: '1.45rem', margin: 0 }}>Administrator Login</h1>
            </div>
            <p className="text-xs text-muted" style={{ marginBottom: 16 }}>
              Restricted to platform verification officers & system administrators. All login
              attempts are written to the immutable Security Audit Log.
            </p>

            {error && <AlertBanner type="error">{error}</AlertBanner>}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="adm-email">Administrator Email</label>
                <input
                  id="adm-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="adm-pw">Password</label>
                <input
                  id="adm-pw"
                  type="password"
                  className="input"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-secondary" style={{ width: '100%' }} disabled={busy}>
                {busy ? 'Authenticating...' : 'Sign In to Admin Centre'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { register, showToast } = useAuth();
  const navigate = useNavigate();

  const initialRole = searchParams.get('role')?.toUpperCase() === 'SUPPLIER' ? 'SUPPLIER' : 'BUYER';
  const [role, setRole] = useState<'BUYER' | 'SUPPLIER'>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgName, setOrgName] = useState('');
  const [industryVertical, setIndustryVertical] = useState<Vertical>('MACHINERY');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [taxRegNo, setTaxRegNo] = useState('');
  const [website, setWebsite] = useState('');
  const [factoryCapacityDesc, setFactoryCapacityDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  let capturedRef = '';
  try {
    capturedRef = window.sessionStorage.getItem('IND_REF_CODE') || '';
  } catch {
    capturedRef = '';
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await register({
        role,
        email,
        password,
        fullName,
        orgName,
        industryVertical,
        country,
        city,
        taxRegNo,
        website,
        factoryCapacityDesc: role === 'SUPPLIER' ? factoryCapacityDesc : undefined
      });
      showToast('Account created! Welcome to IndustroLink™.', 'success');
      navigate(getPortalHomeForRole(res.user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <section className="section">
        <div className="container" style={{ maxWidth: 640 }}>
          <div className="card">
            <h1>Create Your IndustroLink™ Account</h1>
            <p className="text-sm text-muted" style={{ marginBottom: 18 }}>
              Select your role to activate direct OEM sourcing or factory catalog management.
            </p>

            {capturedRef && (
              <AlertBanner type="info">
                Partner Referral Attribution Active: <strong className="mono">{capturedRef}</strong>
              </AlertBanner>
            )}
            {error && <AlertBanner type="error">{error}</AlertBanner>}

            {/* Role Toggle */}
            <div className="grid-2" style={{ gap: 12, marginBottom: 18 }}>
              <button
                type="button"
                className={`card ${role === 'BUYER' ? '' : ''}`}
                onClick={() => setRole('BUYER')}
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderWidth: 2,
                  borderColor: role === 'BUYER' ? 'var(--brand-primary)' : 'var(--border-light)',
                  background: role === 'BUYER' ? 'var(--brand-soft)' : 'var(--bg-surface)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                  <Building2 size={18} color="var(--brand-primary)" /> Industrial Buyer
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                  Issue multi-vendor Bulk RFQs and compare sealed OEM quotes.
                </div>
              </button>

              <button
                type="button"
                className="card"
                onClick={() => setRole('SUPPLIER')}
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderWidth: 2,
                  borderColor: role === 'SUPPLIER' ? 'var(--brand-primary)' : 'var(--border-light)',
                  background: role === 'SUPPLIER' ? 'var(--brand-soft)' : 'var(--bg-surface)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                  <Factory size={18} color="var(--success)" /> OEM Factory / Supplier
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                  List parametric parts, MOQ tiers, and bid on enterprise RFQs.
                </div>
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-name">Your Full Name</label>
                  <input
                    id="reg-name"
                    className="input"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-email">Work Email</label>
                  <input
                    id="reg-email"
                    type="email"
                    className="input"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-org">
                    {role === 'SUPPLIER' ? 'Factory / Legal Entity Name' : 'Company Name'}
                  </label>
                  <input
                    id="reg-org"
                    className="input"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-vert">Primary Industry Vertical</label>
                  <select
                    id="reg-vert"
                    className="select"
                    value={industryVertical}
                    onChange={(e) => setIndustryVertical(e.target.value as Vertical)}
                  >
                    {SITE_CONFIG.verticals.map((v) => (
                      <option key={v.code} value={v.code}>{v.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-country">Country</label>
                  <input
                    id="reg-country"
                    className="input"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-city">City (Optional)</label>
                  <input
                    id="reg-city"
                    className="input"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-tax">Tax / Registration No. (Optional)</label>
                  <input
                    id="reg-tax"
                    className="input"
                    value={taxRegNo}
                    onChange={(e) => setTaxRegNo(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-web">Company Website (Optional)</label>
                  <input
                    id="reg-web"
                    className="input"
                    placeholder="https://"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>
              </div>

              {role === 'SUPPLIER' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-cap">Factory Capabilities & Machinery Summary</label>
                  <textarea
                    id="reg-cap"
                    className="textarea"
                    placeholder="e.g. 5-axis CNC machining, cold forging, ISO 9001 facility..."
                    value={factoryCapacityDesc}
                    onChange={(e) => setFactoryCapacityDesc(e.target.value)}
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="reg-pw">Password</label>
                <input
                  id="reg-pw"
                  type="password"
                  className="input"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <span className="text-xs text-muted">
                  Minimum 8 characters with uppercase, lowercase, and at least one number.
                </span>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
                {busy ? 'Creating Account...' : `Register as ${role === 'SUPPLIER' ? 'OEM Factory' : 'Industrial Buyer'}`}
              </button>
            </form>

            <p className="text-xs text-muted" style={{ marginTop: 14, textAlign: 'center', marginBottom: 0 }}>
              Already registered? <Link to="/login">Sign in here</Link>
            </p>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
