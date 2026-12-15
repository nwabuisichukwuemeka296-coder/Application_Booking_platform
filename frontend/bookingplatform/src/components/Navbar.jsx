import { getInitials } from '../lib/format.js';
import { CalendarIcon } from './Icons.jsx';

export function Navbar({
  user,
  activeView,
  onNavigate,
  onOpenAuth,
  onLogout,
  dbStatus,
}) {
  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <button className="brand" onClick={() => onNavigate('discover')}>
          <span className="brand-mark">
            <span className="brand-dot" />
          </span>
          <span>
            <span className="brand-name">CraftSlot</span>
            <span className="brand-tag">Appointment Booking Studio</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          <button
            className={`nav-link ${activeView === 'discover' || activeView === 'provider-detail' ? 'active' : ''}`}
            onClick={() => onNavigate('discover')}
          >
            Services & Pros
          </button>

          {user && user.role === 'customer' && (
            <button
              className={`nav-link ${activeView === 'my-bookings' ? 'active' : ''}`}
              onClick={() => onNavigate('my-bookings')}
            >
              My Bookings
            </button>
          )}

          {user && user.role === 'provider' && (
            <button
              className={`nav-link ${activeView === 'provider-studio' ? 'active' : ''}`}
              onClick={() => onNavigate('provider-studio')}
            >
              Studio Admin
            </button>
          )}
        </nav>

        <div className="nav-actions">
          {dbStatus === 'disconnected' && (
            <span className="badge badge-pending" title="Configure MySQL in backend/.env and run db:init">
              DB Offline
            </span>
          )}

          {user ? (
            <>
              <div className="user-pill">
                <span
                  className="avatar-circle"
                  style={{ backgroundColor: user.avatarColor || '#24473b' }}
                >
                  {getInitials(user.fullName)}
                </span>
                <span style={{ fontWeight: 600 }}>{user.fullName.split(' ')[0]}</span>
                <span className="badge badge-soft badge-slate" style={{ textTransform: 'capitalize' }}>
                  {user.role}
                </span>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={onLogout}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => onOpenAuth('login')}>
                Sign in
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => onNavigate('discover')}>
                <CalendarIcon size={14} />
                Book Appointment
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
