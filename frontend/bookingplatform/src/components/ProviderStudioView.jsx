import { useCallback, useEffect, useState } from 'react';
import {
  appointmentsApi,
  authApi,
  availabilityApi,
  providersApi,
  servicesApi,
} from '../lib/api.js';
import {
  CATEGORIES,
  DAY_NAMES,
  formatCurrency,
  formatDateDisplay,
  formatTime12h,
} from '../lib/format.js';
import {
  ActivityIcon,
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarIcon,
  CalendarOffIcon,
  ClockIcon,
  EditIcon,
  GridIcon,
  PlusIcon,
  PowerIcon,
  SettingsIcon,
  ShieldIcon,
  TrashIcon,
  UsersIcon,
} from './Icons.jsx';

export function ProviderStudioView({ user, showToast }) {
  const [tab, setTab] = useState('overview');

  const [appointments, setAppointments] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
  });
  const [apptFilter, setApptFilter] = useState('pending');

  const [services, setServices] = useState([]);
  const [servicePanelMode, setServicePanelMode] = useState('idle'); // 'idle' | 'create' | 'edit'
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [svcForm, setSvcForm] = useState({
    title: '',
    description: '',
    durationMinutes: '60',
    price: '50',
  });

  const [availability, setAvailability] = useState([]);
  const [slotForm, setSlotForm] = useState({
    dayOfWeek: '1',
    startTime: '09:00',
    endTime: '17:00',
  });

  const [blockedDates, setBlockedDates] = useState([]);
  const [blockForm, setBlockForm] = useState({
    blockedDate: '',
    reason: '',
  });

  const [profileForm, setProfileForm] = useState({
    businessName: '',
    category: 'Tutor',
    headline: '',
    bio: '',
    location: '',
    serviceMode: 'both',
    experienceYears: '1',
    hourlyRate: '0',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const applyStudioData = useCallback(([apptData, svcData, availData, blockedData, meData]) => {
    setAppointments(apptData.appointments || []);
    setSummary(apptData.summary || {});
    setServices(svcData.services || []);
    setAvailability(availData.slots || []);
    setBlockedDates(blockedData.blockedDates || []);

    if (meData.providerProfile) {
      const p = meData.providerProfile;
      setProfileForm({
        businessName: p.business_name || '',
        category: p.category || 'Other',
        headline: p.headline || '',
        bio: p.bio || '',
        location: p.location || '',
        serviceMode: p.service_mode || 'both',
        experienceYears: String(p.experience_years ?? 1),
        hourlyRate: String(p.hourly_rate ?? 0),
      });
    }
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const results = await Promise.all([
        appointmentsApi.mine(),
        servicesApi.mine(),
        availabilityApi.mine(),
        availabilityApi.blockedDates(),
        authApi.me(),
      ]);
      applyStudioData(results);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [applyStudioData, showToast]);

  useEffect(() => {
    let active = true;
    Promise.all([
      appointmentsApi.mine(),
      servicesApi.mine(),
      availabilityApi.mine(),
      availabilityApi.blockedDates(),
      authApi.me(),
    ])
      .then((results) => {
        if (active) applyStudioData(results);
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
  }, [applyStudioData, showToast]);

  async function handleStatusAction(id, status) {
    try {
      await appointmentsApi.updateStatus(id, status);
      showToast(`Appointment marked as ${status}.`, 'success');
      refreshAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleSaveService(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: svcForm.title,
        description: svcForm.description,
        durationMinutes: Number(svcForm.durationMinutes),
        price: Number(svcForm.price),
      };
      if (servicePanelMode === 'edit' && editingServiceId) {
        await servicesApi.update(editingServiceId, payload);
        showToast('Service updated.', 'success');
      } else {
        await servicesApi.create(payload);
        showToast('New service created.', 'success');
      }
      setServicePanelMode('idle');
      setEditingServiceId(null);
      setSvcForm({ title: '', description: '', durationMinutes: '60', price: '50' });
      const svcData = await servicesApi.mine();
      setServices(svcData.services || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleService(svc) {
    try {
      await servicesApi.update(svc.id, { isActive: !svc.is_active });
      showToast(svc.is_active ? 'Service deactivated.' : 'Service activated.', 'success');
      const svcData = await servicesApi.mine();
      setServices(svcData.services || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleAddAvailability(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await availabilityApi.create({
        dayOfWeek: Number(slotForm.dayOfWeek),
        startTime: slotForm.startTime,
        endTime: slotForm.endTime,
      });
      showToast('Working hours added.', 'success');
      const availData = await availabilityApi.mine();
      setAvailability(availData.slots || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAvailability(id) {
    try {
      await availabilityApi.toggle(id);
      const availData = await availabilityApi.mine();
      setAvailability(availData.slots || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDeleteAvailability(id) {
    try {
      await availabilityApi.remove(id);
      showToast('Availability slot removed.', 'success');
      const availData = await availabilityApi.mine();
      setAvailability(availData.slots || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleAddBlockedDate(e) {
    e.preventDefault();
    if (!blockForm.blockedDate) return;
    setSaving(true);
    try {
      await availabilityApi.addBlockedDate(blockForm);
      showToast('Blocked date added.', 'success');
      setBlockForm({ blockedDate: '', reason: '' });
      const data = await availabilityApi.blockedDates();
      setBlockedDates(data.blockedDates || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteBlockedDate(id) {
    try {
      await availabilityApi.removeBlockedDate(id);
      showToast('Blocked date removed.', 'success');
      const data = await availabilityApi.blockedDates();
      setBlockedDates(data.blockedDates || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await providersApi.updateMyProfile({
        ...profileForm,
        experienceYears: Number(profileForm.experienceYears),
        hourlyRate: Number(profileForm.hourlyRate),
      });
      showToast('Studio settings saved.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const pendingAppointments = appointments.filter((a) => a.status === 'pending');
  const filteredAppointments =
    apptFilter === 'all' ? appointments : appointments.filter((a) => a.status === apptFilter);
  const uniqueClientsCount = new Set(appointments.map((a) => a.customer_id)).size;

  const navItems = [
    { key: 'overview', label: 'Overview', icon: GridIcon },
    {
      key: 'appointments',
      label: 'Appointments',
      icon: CalendarIcon,
      badge: summary.pending > 0 ? summary.pending : null,
    },
    { key: 'services', label: 'Services', icon: BriefcaseIcon },
    { key: 'hours', label: 'Hours', icon: ClockIcon },
    { key: 'blocked', label: 'Blocked Dates', icon: CalendarOffIcon },
    { key: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <div>
          <div className="studio-sidebar-header">
            <span className="brand-mark">
              <span className="brand-dot" />
            </span>
            <span className="studio-sidebar-title">
              {profileForm.businessName || 'Studio Admin'}
            </span>
          </div>

          <nav className="studio-nav" aria-label="Studio navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  className={`studio-nav-item ${tab === item.key ? 'active' : ''}`}
                  onClick={() => setTab(item.key)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {item.badge && <span className="studio-nav-badge">{item.badge}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="studio-sidebar-footer">
          <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Signed in as
          </div>
          <div style={{ fontWeight: 600, color: 'var(--text)', marginTop: 2 }}>
            {user?.fullName}
          </div>
          <div style={{ fontSize: 11.5 }}>{user?.email}</div>
        </div>
      </aside>

      <div className="studio-main">
        {loading ? (
          <div className="card empty-state">Loading your studio workspace...</div>
        ) : tab === 'overview' ? (
          <div>
            <div className="studio-header">
              <div>
                <h1>Overview</h1>
                <p>Welcome back. Here is what&apos;s happening at your studio today.</p>
              </div>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setServicePanelMode('create');
                  setEditingServiceId(null);
                  setSvcForm({ title: '', description: '', durationMinutes: '60', price: '50' });
                  setTab('services');
                }}
              >
                <PlusIcon size={15} />
                New Service
              </button>
            </div>

            <div className="kpi-grid">
              <div className="card kpi-card kpi-card-amber">
                <span className="kpi-icon-box kpi-icon-amber">
                  <CalendarIcon size={18} />
                </span>
                <div>
                  <div className="kpi-label">Pending Requests</div>
                  <div className="kpi-value">{summary.pending || 0}</div>
                </div>
              </div>
              <div className="card kpi-card kpi-card-emerald">
                <span className="kpi-icon-box kpi-icon-sage">
                  <CalendarIcon size={18} />
                </span>
                <div>
                  <div className="kpi-label">Confirmed Upcoming</div>
                  <div className="kpi-value">{summary.confirmed || 0}</div>
                </div>
              </div>
              <div className="card kpi-card kpi-card-blue">
                <span className="kpi-icon-box kpi-icon-blue">
                  <ActivityIcon size={18} />
                </span>
                <div>
                  <div className="kpi-label">Active Services</div>
                  <div className="kpi-value">{services.filter((s) => s.is_active).length}</div>
                </div>
              </div>
              <div className="card kpi-card kpi-card-violet">
                <span className="kpi-icon-box kpi-icon-violet">
                  <UsersIcon size={18} />
                </span>
                <div>
                  <div className="kpi-label">Total Clients</div>
                  <div className="kpi-value">{uniqueClientsCount || '-'}</div>
                </div>
              </div>
            </div>

            <div className="panel-card">
              <div className="panel-card-header">
                <h2>Requires Action</h2>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setApptFilter('pending');
                    setTab('appointments');
                  }}
                >
                  View All <ArrowRightIcon size={14} />
                </button>
              </div>
              {pendingAppointments.length === 0 ? (
                <div className="empty-state" style={{ padding: '32px 20px' }}>
                  No pending appointment requests right now.
                </div>
              ) : (
                <div>
                  {pendingAppointments.slice(0, 5).map((appt) => (
                    <div
                      key={appt.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '16px 22px',
                        borderBottom: '1px solid var(--border)',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{appt.customer_name}</div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          {formatDateDisplay(appt.appointment_date)} • {formatTime12h(appt.start_time)}{' '}
                          • {appt.service_title}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="badge badge-pending">Pending</span>
                        <button
                          className="btn btn-blue btn-sm"
                          onClick={() => handleStatusAction(appt.id, 'confirmed')}
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : tab === 'appointments' ? (
          <div>
            <div className="studio-header">
              <div>
                <h1>Appointments</h1>
                <p>Manage client bookings and schedule.</p>
              </div>
              <div className="segmented-tabs">
                {['pending', 'confirmed', 'all', 'completed', 'cancelled'].map((st) => (
                  <button
                    key={st}
                    style={{ textTransform: 'capitalize' }}
                    className={apptFilter === st ? 'active' : ''}
                    onClick={() => setApptFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel-card">
              {filteredAppointments.length === 0 ? (
                <div className="empty-state">
                  No {apptFilter === 'all' ? '' : apptFilter} appointments found.
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Client</th>
                        <th>Date & Time</th>
                        <th>Service</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAppointments.map((appt) => (
                        <tr key={appt.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{appt.customer_name}</div>
                            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                              {appt.customer_email}
                            </div>
                            {appt.customer_phone && (
                              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {appt.customer_phone}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>
                              {formatDateDisplay(appt.appointment_date)}
                            </div>
                            <span className="time-range-pill">
                              {formatTime12h(appt.start_time)} - {formatTime12h(appt.end_time)}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{appt.service_title}</div>
                            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                              {formatCurrency(appt.total_price)}
                            </div>
                            {appt.customer_notes && (
                              <div
                                style={{
                                  fontSize: 12,
                                  color: 'var(--text-muted)',
                                  fontStyle: 'italic',
                                  marginTop: 2,
                                }}
                              >
                                “{appt.customer_notes}”
                              </div>
                            )}
                          </td>
                          <td>
                            <span className={`badge badge-${appt.status}`}>{appt.status}</span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: 8 }}>
                              {appt.status === 'pending' && (
                                <>
                                  <button
                                    className="btn btn-blue btn-sm"
                                    onClick={() => handleStatusAction(appt.id, 'confirmed')}
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => handleStatusAction(appt.id, 'declined')}
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                              {appt.status === 'confirmed' && (
                                <>
                                  <button
                                    className="btn btn-primary btn-sm"
                                    onClick={() => handleStatusAction(appt.id, 'completed')}
                                  >
                                    Complete
                                  </button>
                                  <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => handleStatusAction(appt.id, 'cancelled')}
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                              {!['pending', 'confirmed'].includes(appt.status) && (
                                <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>-</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : tab === 'services' ? (
          <div>
            <div className="studio-header">
              <div>
                <h1>Services</h1>
                <p>Manage available offerings and pricing.</p>
              </div>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setServicePanelMode('create');
                  setEditingServiceId(null);
                  setSvcForm({ title: '', description: '', durationMinutes: '60', price: '50' });
                }}
              >
                <PlusIcon size={15} />
                New Service
              </button>
            </div>

            <div className="services-studio-layout">
              <div>
                {services.length === 0 ? (
                  <div className="card empty-state">
                    <h3>No services yet</h3>
                    <p>Click &ldquo;+ New Service&rdquo; to publish your first offering.</p>
                  </div>
                ) : (
                  services.map((svc, idx) => {
                    const iconClasses = ['kpi-icon-blue', 'kpi-icon-violet', 'kpi-icon-sage', 'kpi-icon-amber', 'kpi-icon-rose'];
                    const iconClass = iconClasses[idx % iconClasses.length];
                    return (
                    <div
                      key={svc.id}
                      className="card service-row-card"
                      style={{ opacity: svc.is_active ? 1 : 0.65 }}
                    >
                      <div className="service-row-left">
                        <span className={`kpi-icon-box ${iconClass}`} style={{ flexShrink: 0 }}>
                          <BriefcaseIcon size={17} />
                        </span>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <h3 style={{ fontSize: 17 }}>{svc.title}</h3>
                            {!svc.is_active && (
                              <span className="badge badge-slate">Inactive</span>
                            )}
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)', marginTop: 2 }}>
                            {formatCurrency(svc.price)} • {svc.duration_minutes} min
                          </div>
                          {svc.description && (
                            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
                              {svc.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="service-row-actions">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setServicePanelMode('edit');
                            setEditingServiceId(svc.id);
                            setSvcForm({
                              title: svc.title,
                              description: svc.description || '',
                              durationMinutes: String(svc.duration_minutes),
                              price: String(svc.price),
                            });
                          }}
                        >
                          <EditIcon />
                          Edit
                        </button>
                        <button
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => handleToggleService(svc)}
                        >
                          <PowerIcon />
                          {svc.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  );
                  })
                )}
              </div>

              <div className="card section-card" style={{ position: 'sticky', top: 24 }}>
                {servicePanelMode === 'idle' ? (
                  <div className="empty-state" style={{ padding: '28px 16px' }}>
                    <div
                      className="kpi-icon-box kpi-icon-violet"
                      style={{ margin: '0 auto 14px', width: 46, height: 46 }}
                    >
                      <ShieldIcon size={20} />
                    </div>
                    <h3 style={{ fontSize: 17, marginBottom: 6 }}>Service Management</h3>
                    <p style={{ fontSize: 13.5 }}>
                      Select a service to edit or click &ldquo;+ New Service&rdquo; to update your
                      studio offerings.
                    </p>
                  </div>
                ) : (
                  <div>
                    <h2 className="section-title">
                      {servicePanelMode === 'edit' ? 'Edit Service' : 'Create New Service'}
                    </h2>
                    <form onSubmit={handleSaveService} style={{ display: 'grid', gap: 14 }}>
                      <div className="field">
                        <label>Service Title</label>
                        <input
                          className="input"
                          required
                          placeholder="e.g. Executive Fade & Beard Sculpt"
                          value={svcForm.title}
                          onChange={(e) => setSvcForm({ ...svcForm, title: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>Description</label>
                        <textarea
                          className="textarea"
                          rows={3}
                          placeholder="Describe what clients receive..."
                          value={svcForm.description}
                          onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })}
                        />
                      </div>
                      <div className="form-grid">
                        <div className="field">
                          <label>Duration</label>
                          <select
                            className="select"
                            value={svcForm.durationMinutes}
                            onChange={(e) =>
                              setSvcForm({ ...svcForm, durationMinutes: e.target.value })
                            }
                          >
                            {[15, 30, 45, 60, 90, 120].map((m) => (
                              <option key={m} value={m}>
                                {m} min
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label>Price (USD)</label>
                          <input
                            className="input"
                            type="number"
                            min="0"
                            step="0.5"
                            required
                            value={svcForm.price}
                            onChange={(e) => setSvcForm({ ...svcForm, price: e.target.value })}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                          {servicePanelMode === 'edit' ? 'Save Changes' : 'Create Service'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setServicePanelMode('idle')}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : tab === 'hours' ? (
          <div>
            <div className="studio-header">
              <div>
                <h1>Hours</h1>
                <p>Configure your recurring weekly availability windows.</p>
              </div>
            </div>

            <div className="services-studio-layout">
              <div className="card section-card">
                <h2 className="section-title">Weekly Schedule</h2>
                {availability.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>
                    No hours configured yet. Add a time window on the right.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {availability.map((slot) => (
                      <div
                        key={slot.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '12px 16px',
                          borderRadius: 10,
                          border: '1px solid var(--border)',
                          opacity: slot.is_active ? 1 : 0.6,
                        }}
                      >
                        <div>
                          <strong>{DAY_NAMES[slot.day_of_week]}</strong>
                          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                            {formatTime12h(slot.start_time)} - {formatTime12h(slot.end_time)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleToggleAvailability(slot.id)}
                          >
                            {slot.is_active ? 'Active' : 'Paused'}
                          </button>
                          <button
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => handleDeleteAvailability(slot.id)}
                            aria-label="Delete slot"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card section-card">
                <h2 className="section-title">Add Working Window</h2>
                <form onSubmit={handleAddAvailability} style={{ display: 'grid', gap: 14 }}>
                  <div className="field">
                    <label>Day of Week</label>
                    <select
                      className="select"
                      value={slotForm.dayOfWeek}
                      onChange={(e) => setSlotForm({ ...slotForm, dayOfWeek: e.target.value })}
                    >
                      {DAY_NAMES.map((day, idx) => (
                        <option key={day} value={idx}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-grid">
                    <div className="field">
                      <label>Opens At</label>
                      <input
                        className="input"
                        type="time"
                        required
                        value={slotForm.startTime}
                        onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Closes At</label>
                      <input
                        className="input"
                        type="time"
                        required
                        value={slotForm.endTime}
                        onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    <PlusIcon size={15} />
                    Add Hours
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : tab === 'blocked' ? (
          <div>
            <div className="studio-header">
              <div>
                <h1>Blocked Dates</h1>
                <p>Block holidays or personal days off so customers cannot book on those dates.</p>
              </div>
            </div>

            <div className="services-studio-layout">
              <div className="card section-card">
                <h2 className="section-title">Upcoming Blocked Dates</h2>
                {blockedDates.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>No dates blocked right now.</p>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {blockedDates.map((bd) => (
                      <div
                        key={bd.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '12px 16px',
                          borderRadius: 10,
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div>
                          <strong>{formatDateDisplay(bd.blocked_date)}</strong>
                          {bd.reason && (
                            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                              {bd.reason}
                            </div>
                          )}
                        </div>
                        <button
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => handleDeleteBlockedDate(bd.id)}
                          aria-label="Remove blocked date"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card section-card">
                <h2 className="section-title">Block a Date</h2>
                <form onSubmit={handleAddBlockedDate} style={{ display: 'grid', gap: 14 }}>
                  <div className="field">
                    <label>Date</label>
                    <input
                      type="date"
                      className="input"
                      required
                      value={blockForm.blockedDate}
                      onChange={(e) => setBlockForm({ ...blockForm, blockedDate: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Reason (optional)</label>
                    <input
                      className="input"
                      placeholder="e.g. Public Holiday / Studio Maintenance"
                      value={blockForm.reason}
                      onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    <PlusIcon size={15} />
                    Block Date
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div className="studio-header">
              <div>
                <h1>Settings</h1>
                <p>Update your studio details, bio, location, and rates.</p>
              </div>
            </div>

            <div className="card section-card" style={{ maxWidth: 740 }}>
              <form onSubmit={handleSaveProfile} className="form-grid">
                <div className="field">
                  <label>Business / Studio Name</label>
                  <input
                    className="input"
                    required
                    value={profileForm.businessName}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, businessName: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label>Category</label>
                  <select
                    className="select"
                    value={profileForm.category}
                    onChange={(e) => setProfileForm({ ...profileForm, category: e.target.value })}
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
                  <label>Headline</label>
                  <input
                    className="input"
                    value={profileForm.headline}
                    onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })}
                  />
                </div>
                <div className="field full">
                  <label>About Your Studio</label>
                  <textarea
                    className="textarea"
                    rows={4}
                    value={profileForm.bio}
                    onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Location</label>
                  <input
                    className="input"
                    value={profileForm.location}
                    onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Service Mode</label>
                  <select
                    className="select"
                    value={profileForm.serviceMode}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, serviceMode: e.target.value })
                    }
                  >
                    <option value="both">In-Person & Online</option>
                    <option value="in_person">In-Person Only</option>
                    <option value="online">Online Only</option>
                  </select>
                </div>
                <div className="field">
                  <label>Years of Experience</label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    value={profileForm.experienceYears}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, experienceYears: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label>Base Hourly Rate (USD)</label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="1"
                    value={profileForm.hourlyRate}
                    onChange={(e) => setProfileForm({ ...profileForm, hourlyRate: e.target.value })}
                  />
                </div>
                <div className="field full">
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Studio Settings'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
