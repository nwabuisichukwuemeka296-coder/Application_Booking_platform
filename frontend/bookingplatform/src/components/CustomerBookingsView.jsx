import { useEffect, useState } from 'react';
import { appointmentsApi } from '../lib/api.js';
import {
  formatCurrency,
  formatDateDisplay,
  formatTime12h,
} from '../lib/format.js';
import {
  ActivityIcon,
  CalendarIcon,
  ClockIcon,
  XIcon,
} from './Icons.jsx';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export function CustomerBookingsView({ showToast, onExplore }) {
  const [appointments, setAppointments] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
  });
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    let active = true;
    appointmentsApi
      .mine(statusFilter !== 'all' ? { status: statusFilter } : {})
      .then((data) => {
        if (!active) return;
        setAppointments(data.appointments || []);
        if (statusFilter === 'all' && data.summary) {
          setSummary(data.summary);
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
  }, [statusFilter, showToast]);

  async function handleConfirmCancel(e) {
    e.preventDefault();
    if (!cancelTarget) return;
    setUpdatingId(cancelTarget.id);
    try {
      await appointmentsApi.updateStatus(cancelTarget.id, 'cancelled', cancelReason);
      showToast('Appointment cancelled.', 'success');
      setCancelTarget(null);
      setCancelReason('');
      const refreshed = await appointmentsApi.mine(
        statusFilter !== 'all' ? { status: statusFilter } : {}
      );
      setAppointments(refreshed.appointments || []);
      if (statusFilter === 'all' && refreshed.summary) {
        setSummary(refreshed.summary);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div>
      <div className="studio-header">
        <div>
          <h1>My Appointments</h1>
          <p>Track your upcoming sessions, pending requests, and booking history.</p>
        </div>
        <button className="btn btn-primary" onClick={onExplore}>
          + Book Appointment
        </button>
      </div>

      <div className="kpi-grid">
        <div className="card kpi-card kpi-card-blue">
          <span className="kpi-icon-box kpi-icon-blue">
            <CalendarIcon size={18} />
          </span>
          <div>
            <div className="kpi-label">Total Bookings</div>
            <div className="kpi-value">{summary.total}</div>
          </div>
        </div>
        <div className="card kpi-card kpi-card-amber">
          <span className="kpi-icon-box kpi-icon-amber">
            <ClockIcon size={18} />
          </span>
          <div>
            <div className="kpi-label">Pending Approval</div>
            <div className="kpi-value">{summary.pending}</div>
          </div>
        </div>
        <div className="card kpi-card kpi-card-emerald">
          <span className="kpi-icon-box kpi-icon-sage">
            <CalendarIcon size={18} />
          </span>
          <div>
            <div className="kpi-label">Confirmed Upcoming</div>
            <div className="kpi-value">{summary.confirmed}</div>
          </div>
        </div>
        <div className="card kpi-card kpi-card-violet">
          <span className="kpi-icon-box kpi-icon-violet">
            <ActivityIcon size={18} />
          </span>
          <div>
            <div className="kpi-label">Completed</div>
            <div className="kpi-value">{summary.completed}</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <h2 style={{ fontSize: 20 }}>Booking History</h2>
        <div className="segmented-tabs">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={statusFilter === f.key ? 'active' : ''}
              onClick={() => {
                setLoading(true);
                setStatusFilter(f.key);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-card">
        {loading ? (
          <div className="empty-state">Loading your bookings...</div>
        ) : appointments.length === 0 ? (
          <div className="empty-state">
            <h3 style={{ marginBottom: 6 }}>No bookings found</h3>
            <p style={{ marginBottom: 16 }}>
              Explore verified tutors, barbers, photographers, and coaches to schedule a session.
            </p>
            <button className="btn btn-primary" onClick={onExplore}>
              Browse Services
            </button>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Studio & Service</th>
                  <th>Date & Time</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => {
                  const canCancel = ['pending', 'confirmed'].includes(appt.status);
                  return (
                    <tr key={appt.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{appt.service_title}</div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                          {appt.business_name} • {appt.location}
                        </div>
                        {appt.customer_notes && (
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', marginTop: 3 }}>
                            “{appt.customer_notes}”
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{formatDateDisplay(appt.appointment_date)}</div>
                        <span className="time-range-pill">
                          {formatTime12h(appt.start_time)} - {formatTime12h(appt.end_time)}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatCurrency(appt.total_price)}</td>
                      <td>
                        <span className={`badge badge-${appt.status}`}>{appt.status}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {canCancel ? (
                          <button
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => {
                              setCancelTarget(appt);
                              setCancelReason('');
                            }}
                            disabled={updatingId === appt.id}
                          >
                            Cancel
                          </button>
                        ) : (
                          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {cancelTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h2 style={{ fontSize: 20 }}>Cancel Appointment</h2>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setCancelTarget(null)}
                aria-label="Close"
              >
                <XIcon />
              </button>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
              Cancel <strong>{cancelTarget.service_title}</strong> with{' '}
              <strong>{cancelTarget.business_name}</strong> on{' '}
              {formatDateDisplay(cancelTarget.appointment_date)}?
            </p>
            <form onSubmit={handleConfirmCancel} style={{ display: 'grid', gap: 14 }}>
              <div className="field">
                <label>Reason (optional)</label>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="Let the provider know why you are cancelling..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setCancelTarget(null)}
                >
                  Keep Booking
                </button>
                <button
                  type="submit"
                  className="btn btn-danger-outline"
                  disabled={updatingId === cancelTarget.id}
                >
                  Confirm Cancellation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
