import { useEffect, useState } from 'react';
import { appointmentsApi, providersApi } from '../lib/api.js';
import {
  DAY_NAMES,
  formatCurrency,
  formatTime12h,
  getCategoryTheme,
  getFutureDateIso,
  getInitials,
  getModeLabel,
} from '../lib/format.js';
import { getCategoryImage, getFallbackSvgDataUrl } from '../lib/media.js';
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckBadgeIcon,
  ClockIcon,
  MapPinIcon,
} from './Icons.jsx';

export function ProviderDetailView({
  providerId,
  initialServiceId = null,
  user,
  onBack,
  onRequireAuth,
  onBooked,
  showToast,
}) {
  const [provider, setProvider] = useState(null);
  const [services, setServices] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const [selectedDate, setSelectedDate] = useState(getFutureDateIso(1));
  const [slots, setSlots] = useState([]);
  const [blockedReason, setBlockedReason] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedStartTime, setSelectedStartTime] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    let active = true;
    providersApi
      .getById(providerId)
      .then((data) => {
        if (!active) return;
        setProvider(data.provider);
        setServices(data.services || []);
        setAvailability(data.availability || []);
        if (initialServiceId && data.services?.some((s) => s.id === initialServiceId)) {
          setSelectedServiceId(initialServiceId);
        } else if (data.services?.length > 0) {
          setSelectedServiceId(data.services[0].id);
        }
      })
      .catch((err) => {
        if (active) showToast(err.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [providerId, initialServiceId, showToast]);

  useEffect(() => {
    if (!providerId || !selectedDate || !selectedServiceId) {
      return;
    }

    let active = true;
    providersApi
      .getSlots(providerId, selectedDate, selectedServiceId)
      .then((data) => {
        if (!active) return;
        setSlots(data.slots || []);
        setBlockedReason(data.blocked ? data.blockedReason || 'Unavailable on this date' : '');
        setBookingError('');
      })
      .catch((err) => {
        if (!active) return;
        setBookingError(err.message);
        setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [providerId, selectedDate, selectedServiceId]);

  const selectedService = services.find((s) => s.id === selectedServiceId) || null;

  async function handleBookSubmit(e) {
    e.preventDefault();
    if (!user) {
      onRequireAuth('login');
      return;
    }
    if (!selectedService || !selectedStartTime) {
      setBookingError('Please select a service and an available time slot.');
      return;
    }

    setSubmitting(true);
    setBookingError('');

    try {
      await appointmentsApi.create({
        providerId,
        serviceId: selectedService.id,
        appointmentDate: selectedDate,
        startTime: selectedStartTime,
        customerNotes: notes,
      });
      showToast('Appointment request submitted!', 'success');
      onBooked();
    } catch (err) {
      setBookingError(err.message);
      providersApi
        .getSlots(providerId, selectedDate, selectedServiceId)
        .then((data) => setSlots(data.slots || []))
        .catch(() => {});
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="card section-card">
        <p style={{ color: 'var(--text-muted)' }}>Loading studio details...</p>
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="card empty-state">
        <h3>Studio not found</h3>
        <button className="btn btn-secondary" style={{ marginTop: 12 }} onClick={onBack}>
          Back to Services
        </button>
      </div>
    );
  }

  const isSelf = user && user.id === provider.user_id;
  const theme = getCategoryTheme(provider.category);

  return (
    <div>
      <button className="btn btn-ghost btn-sm" onClick={onBack} style={{ marginBottom: 16 }}>
        <ArrowLeftIcon size={15} />
        Back to all services & studios
      </button>

      <div className="detail-layout">
        <div>
          <div className="card" style={{ overflow: 'hidden', marginBottom: 20 }}>
            <div style={{ height: 190, position: 'relative', background: 'var(--pine-soft)' }}>
              <img
                src={getCategoryImage(provider.category, provider.id)}
                alt={provider.business_name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => {
                  e.currentTarget.src = getFallbackSvgDataUrl(provider.business_name);
                }}
              />
            </div>
            <div style={{ padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                <span
                  className="avatar-circle avatar-lg"
                  style={{ backgroundColor: provider.avatar_color || '#24473b' }}
                >
                  {getInitials(provider.business_name)}
                </span>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <h1 style={{ fontSize: 25 }}>{provider.business_name}</h1>
                    {Boolean(provider.is_verified) && <CheckBadgeIcon size={18} />}
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
                    {provider.full_name} • {provider.experience_years} years experience
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                <span
                  className="badge badge-soft"
                  style={{ background: theme.bg, color: theme.text }}
                >
                  {provider.category}
                </span>
                <span
                  className="badge badge-soft"
                  style={{ background: '#ecfdf5', color: '#047857' }}
                >
                  {getModeLabel(provider.service_mode)}
                </span>
                <span
                  className="badge badge-soft"
                  style={{ background: '#eff6ff', color: '#1d4ed8' }}
                >
                  <MapPinIcon size={12} /> {provider.location}
                </span>
              </div>

              {provider.headline && (
                <p style={{ fontWeight: 600, marginBottom: 6 }}>{provider.headline}</p>
              )}
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                {provider.bio || 'Dedicated specialist offering conflict-free scheduled sessions.'}
              </p>
            </div>
          </div>

          <div className="card section-card">
            <h2 className="section-title">1. Select Service</h2>
            {services.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>
                This provider has no active services right now.
              </p>
            ) : (
              <div>
                {services.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    className={`service-option ${selectedServiceId === svc.id ? 'selected' : ''}`}
                    onClick={() => {
                      setLoadingSlots(true);
                      setSelectedStartTime('');
                      setSelectedServiceId(svc.id);
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>
                        {svc.title}
                      </div>
                      {svc.description && (
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                          {svc.description}
                        </div>
                      )}
                      <div
                        className="icon-text"
                        style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 6 }}
                      >
                        <ClockIcon size={13} />
                        {svc.duration_minutes} min
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text)' }}>
                      {formatCurrency(svc.price)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card section-card">
            <h2 className="section-title">Studio Hours</h2>
            {availability.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No weekly hours configured yet.</p>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {availability.map((slot) => (
                  <div
                    key={slot.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '9px 14px',
                      borderRadius: 9,
                      background: 'var(--surface-subtle)',
                      fontSize: 13.5,
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{DAY_NAMES[slot.day_of_week]}</span>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {formatTime12h(slot.start_time)} - {formatTime12h(slot.end_time)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="card section-card" style={{ position: 'sticky', top: 90 }}>
          <h2 className="section-title">2. Choose Date & Time</h2>

          {bookingError && <div className="alert alert-error">{bookingError}</div>}

          <form onSubmit={handleBookSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="field">
              <label htmlFor="booking-date">Appointment Date</label>
              <input
                id="booking-date"
                type="date"
                className="input"
                min={getFutureDateIso(0)}
                value={selectedDate}
                onChange={(e) => {
                  setLoadingSlots(true);
                  setSelectedStartTime('');
                  setSelectedDate(e.target.value);
                }}
                required
              />
            </div>

            <div className="field">
              <label>
                Available Times {selectedService && `(${selectedService.duration_minutes} min)`}
              </label>

              {!selectedService ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Select a service first to view open slots.
                </p>
              ) : loadingSlots ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Checking live availability...
                </p>
              ) : blockedReason ? (
                <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                  <CalendarIcon size={16} />
                  <span>Date blocked: {blockedReason}. Please choose another day.</span>
                </div>
              ) : slots.length === 0 ? (
                <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                  <CalendarIcon size={16} />
                  <span>No open hours on this weekday. Please pick another date.</span>
                </div>
              ) : (
                <div className="slot-grid">
                  {slots.map((slot) => (
                    <button
                      key={slot.start_time}
                      type="button"
                      disabled={!slot.available}
                      className={`slot-btn ${selectedStartTime === slot.start_time ? 'selected' : ''}`}
                      onClick={() => setSelectedStartTime(slot.start_time)}
                      title={
                        slot.available
                          ? `${formatTime12h(slot.start_time)} - ${formatTime12h(slot.end_time)}`
                          : slot.reason === 'booked'
                          ? 'Already booked'
                          : 'Time passed'
                      }
                    >
                      {formatTime12h(slot.start_time)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="field">
              <label htmlFor="booking-notes">Notes for {provider.full_name.split(' ')[0]} (optional)</label>
              <textarea
                id="booking-notes"
                rows={3}
                className="textarea"
                placeholder="Share goals, preferences, or context..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {selectedService && (
              <div
                style={{
                  background: 'var(--surface-subtle)',
                  borderRadius: 10,
                  padding: 14,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{selectedService.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {selectedStartTime
                      ? `${selectedDate} at ${formatTime12h(selectedStartTime)}`
                      : 'Select a slot above'}
                  </div>
                </div>
                <div style={{ fontWeight: 700, fontSize: 18 }}>
                  {formatCurrency(selectedService.price)}
                </div>
              </div>
            )}

            {isSelf ? (
              <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                You cannot book your own studio.
              </div>
            ) : (
              <button
                type="submit"
                className="btn btn-primary btn-lg"
                disabled={submitting || !selectedService || !selectedStartTime}
              >
                {!user
                  ? 'Sign in to Request Booking'
                  : submitting
                  ? 'Confirming Slot...'
                  : 'Request Appointment'}
              </button>
            )}
          </form>
        </aside>
      </div>
    </div>
  );
}
