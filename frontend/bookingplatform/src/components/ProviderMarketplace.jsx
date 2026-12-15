import { useState } from 'react';
import {
  CATEGORIES,
  formatCurrency,
  getCategoryTheme,
  getInitials,
  getModeLabel,
} from '../lib/format.js';
import { getCategoryImage, getFallbackSvgDataUrl } from '../lib/media.js';
import {
  ArrowRightIcon,
  CheckBadgeIcon,
  ClockIcon,
  MapPinIcon,
  SearchIcon,
} from './Icons.jsx';

export function ProviderMarketplace({
  catalogServices,
  providers,
  loading,
  error,
  search,
  onSearchChange,
  category,
  onCategoryChange,
  modeFilter,
  onModeFilterChange,
  onSelectBooking,
  onOpenRegisterProvider,
}) {
  const [browseTab, setBrowseTab] = useState('services');

  return (
    <div>
      <section className="hero-banner">
        <div className="hero-inner">
          <div>
            <div className="hero-badge">
              Tutors • Barbers • Photographers • Coaches
            </div>
            <h1 className="hero-title">Book Services & Professionals</h1>
            <p className="hero-subtitle">
              Browse service menus, compare prices, and book available time slots online or in
              person.
            </p>
          </div>

          <div className="segmented-tabs" role="tablist" aria-label="Browse view">
            <button
              type="button"
              className={browseTab === 'services' ? 'active' : ''}
              onClick={() => setBrowseTab('services')}
            >
              Services ({catalogServices.length})
            </button>
            <button
              type="button"
              className={browseTab === 'providers' ? 'active' : ''}
              onClick={() => setBrowseTab('providers')}
            >
              Studios ({providers.length})
            </button>
          </div>
        </div>
      </section>

      <div className="toolbar-card">
        <div className="search-input-wrap">
          <SearchIcon size={17} />
          <input
            type="text"
            placeholder="Search treatments, tutoring, fades, headshots, or studio names..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={modeFilter}
          onChange={(e) => onModeFilterChange(e.target.value)}
          aria-label="Filter by service mode"
        >
          <option value="">All Modes</option>
          <option value="in_person">In-Person</option>
          <option value="online">Online</option>
        </select>

        {onOpenRegisterProvider && (
          <button className="btn btn-primary btn-sm" onClick={onOpenRegisterProvider}>
            List Your Studio
          </button>
        )}
      </div>

      <div className="filter-row">
        <div className="chips" role="tablist" aria-label="Service categories">
          {CATEGORIES.map((cat) => {
            const isActive = category === cat;
            const theme = cat === 'All' ? null : getCategoryTheme(cat);
            return (
              <button
                key={cat}
                className={`chip ${isActive ? 'active' : ''}`}
                style={
                  isActive
                    ? {
                        background: theme ? theme.solid : 'var(--brand-gradient)',
                        color: '#fff',
                        borderColor: 'transparent',
                      }
                    : theme
                    ? { background: theme.bg, color: theme.text, borderColor: theme.border }
                    : {}
                }
                onClick={() => onCategoryChange(cat)}
              >
                {cat}
              </button>
            );
          })}
        </div>
        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)' }}>
          {loading
            ? 'Loading catalog...'
            : browseTab === 'services'
            ? `${catalogServices.length} bookable service${catalogServices.length === 1 ? '' : 's'}`
            : `${providers.length} studio${providers.length === 1 ? '' : 's'} available`}
        </span>
      </div>

      {error && (
        <div className="alert alert-warning">
          <div>
            <strong>Database connection needed:</strong> {error}
            <div style={{ marginTop: 4, fontSize: 12.5 }}>
              Configure your MySQL password in <code>backend/.env</code>, then run{' '}
              <code>npm run db:init</code> and <code>npm run db:seed</code>.
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="catalog-grid">
          {[1, 2, 3].map((n) => (
            <div key={n} className="card" style={{ height: 320, opacity: 0.55 }} />
          ))}
        </div>
      ) : browseTab === 'services' ? (
        catalogServices.length === 0 ? (
          <div className="card empty-state">
            <h3 style={{ marginBottom: 6 }}>No services match your filters</h3>
            <p>Try clearing your search or switching category chips.</p>
          </div>
        ) : (
          <div className="catalog-grid">
            {catalogServices.map((svc, idx) => {
              const theme = getCategoryTheme(svc.category);
              return (
                <article
                  key={svc.id}
                  className="service-photo-card"
                  onClick={() => onSelectBooking(svc.provider_id, svc.id)}
                >
                  <div className="card-media">
                    <img
                      src={getCategoryImage(svc.category, idx)}
                      alt={svc.title}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = getFallbackSvgDataUrl(svc.category);
                      }}
                    />
                    <span className="price-float-pill" style={{ color: theme.text }}>
                      {formatCurrency(svc.price)}
                    </span>
                    <span
                      className="category-float-pill"
                      style={{ background: theme.solid, color: '#fff' }}
                    >
                      {svc.category}
                    </span>
                  </div>

                  <div className="card-body">
                    <h3>{svc.title}</h3>
                    <p className="card-desc">
                      {svc.description || `Personalized ${svc.category.toLowerCase()} appointment.`}
                    </p>
                    <div className="card-provider-line">
                      <span>{svc.business_name}</span>
                      {Boolean(svc.is_verified) && <CheckBadgeIcon size={14} />}
                    </div>
                    <div className="card-footer-line">
                      <span
                        className="duration-pill"
                        style={{ background: theme.bg, color: theme.text }}
                      >
                        <ClockIcon size={13} />
                        {svc.duration_minutes} min
                      </span>
                      <span className="select-link" style={{ color: theme.text }}>
                        Select <ArrowRightIcon size={14} />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : providers.length === 0 ? (
        <div className="card empty-state">
          <h3 style={{ marginBottom: 6 }}>No matching studios found</h3>
          <p>Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div className="catalog-grid">
          {providers.map((p, idx) => {
            const theme = getCategoryTheme(p.category);
            return (
              <article
                key={p.id}
                className="service-photo-card"
                onClick={() => onSelectBooking(p.id, null)}
              >
                <div className="card-media">
                  <img
                    src={getCategoryImage(p.category, idx)}
                    alt={p.business_name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = getFallbackSvgDataUrl(p.business_name);
                    }}
                  />
                  <span className="price-float-pill" style={{ color: theme.text }}>
                    From {formatCurrency(p.starting_price)}
                  </span>
                  <span
                    className="category-float-pill"
                    style={{ background: theme.solid, color: '#fff' }}
                  >
                    {getModeLabel(p.service_mode)}
                  </span>
                </div>

                <div className="card-body">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <span
                      className="avatar-circle"
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 11,
                        backgroundColor: p.avatar_color || theme.solid,
                      }}
                    >
                      {getInitials(p.business_name)}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <h3 style={{ fontSize: 17, margin: 0 }}>{p.business_name}</h3>
                        {Boolean(p.is_verified) && <CheckBadgeIcon size={15} />}
                      </div>
                      <div style={{ fontSize: 12.5, color: theme.text, fontWeight: 600 }}>
                        {p.full_name} • {p.category}
                      </div>
                    </div>
                  </div>

                  <p className="card-desc">
                    {p.headline || p.bio || 'Verified studio offering scheduled sessions.'}
                  </p>

                  <div className="card-footer-line">
                    <span
                      className="duration-pill"
                      style={{ background: theme.bg, color: theme.text }}
                    >
                      <MapPinIcon size={12} />
                      {p.location.split('•')[0].trim()}
                    </span>
                    <span className="select-link" style={{ color: theme.text }}>
                      Book Studio <ArrowRightIcon size={14} />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
