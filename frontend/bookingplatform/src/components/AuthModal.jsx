import { useState } from 'react';
import { authApi } from '../lib/api.js';
import { CATEGORIES } from '../lib/format.js';
import { XIcon } from './Icons.jsx';

export function AuthModal({ initialMode = 'login', onClose, onSuccess }) {
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState('customer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('Tutor');
  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('');
  const [serviceMode, setServiceMode] = useState('both');
  const [hourlyRate, setHourlyRate] = useState('40');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fillDemo = (demoEmail) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      let data;
      if (mode === 'login') {
        data = await authApi.login({ email, password });
      } else {
        data = await authApi.register({
          fullName,
          email,
          password,
          role,
          phone,
          ...(role === 'provider'
            ? {
                businessName,
                category,
                headline,
                location: location || 'Remote & Local',
                serviceMode,
                hourlyRate: Number(hourlyRate) || 0,
              }
            : {}),
        });
      }
      onSuccess(data);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: mode === 'register' && role === 'provider' ? 580 : 460 }}>
        <div className="modal-header">
          <div>
            <h2 style={{ fontSize: 20 }}>
              {mode === 'login' ? 'Welcome back to CraftSlot' : 'Create your account'}
            </h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 2 }}>
              {mode === 'login'
                ? 'Sign in to book sessions or manage your studio.'
                : 'Join as a customer or list your services as a professional.'}
            </p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close modal">
            <XIcon />
          </button>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Register
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          {mode === 'register' && (
            <>
              <div className="field full">
                <label>Account Type</label>
                <div className="segmented" style={{ marginBottom: 0 }}>
                  <button
                    type="button"
                    className={role === 'customer' ? 'active' : ''}
                    onClick={() => setRole('customer')}
                  >
                    Customer (Book Pros)
                  </button>
                  <button
                    type="button"
                    className={role === 'provider' ? 'active' : ''}
                    onClick={() => setRole('provider')}
                  >
                    Service Provider
                  </button>
                </div>
              </div>

              <div className="field">
                <label>Full Name</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. Amara Okafor"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Phone (optional)</label>
                <input
                  className="input"
                  placeholder="+234 800 000 0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </>
          )}

          <div className={`field ${mode === 'login' ? 'full' : ''}`}>
            <label>Email Address</label>
            <input
              className="input"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className={`field ${mode === 'login' ? 'full' : ''}`}>
            <label>Password</label>
            <input
              className="input"
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {mode === 'register' && role === 'provider' && (
            <>
              <div className="field">
                <label>Business / Studio Name</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. Crown & Blade Studio"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Category</label>
                <select
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="field full">
                <label>Professional Headline</label>
                <input
                  className="input"
                  placeholder="e.g. Master Barber • Fades & Grooming"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Location</label>
                <input
                  className="input"
                  placeholder="e.g. Lagos • Lekki / Online"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Service Mode</label>
                <select
                  className="select"
                  value={serviceMode}
                  onChange={(e) => setServiceMode(e.target.value)}
                >
                  <option value="both">In-Person & Online</option>
                  <option value="in_person">In-Person Only</option>
                  <option value="online">Online Only</option>
                </select>
              </div>

              <div className="field full">
                <label>Base Hourly Rate (USD)</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="1"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="field full" style={{ marginTop: 4 }}>
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign in to account'
                : 'Create account'}
            </button>
          </div>
        </form>

        {mode === 'login' && (
          <div
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTop: '1px solid var(--border)',
              fontSize: 12.5,
              color: 'var(--text-muted)',
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>
              Sample Accounts:
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo('amara@example.com')}
              >
                Customer
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo('chinedu.tutor@example.com')}
              >
                Tutor
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo('marcus.cuts@example.com')}
              >
                Barber
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
