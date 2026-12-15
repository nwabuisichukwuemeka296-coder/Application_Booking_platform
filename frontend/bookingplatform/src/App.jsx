import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal.jsx';
import { CustomerBookingsView } from './components/CustomerBookingsView.jsx';
import { Navbar } from './components/Navbar.jsx';
import { ProviderDetailView } from './components/ProviderDetailView.jsx';
import { ProviderMarketplace } from './components/ProviderMarketplace.jsx';
import { ProviderStudioView } from './components/ProviderStudioView.jsx';
import {
  authApi,
  getStoredToken,
  healthApi,
  providersApi,
  setStoredToken,
} from './lib/api.js';

export default function App() {
  const [user, setUser] = useState(null);
  const [authModalMode, setAuthModalMode] = useState(null);
  const [activeView, setActiveView] = useState('discover');
  const [selectedBooking, setSelectedBooking] = useState({ providerId: null, serviceId: null });

  const [catalogServices, setCatalogServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modeFilter, setModeFilter] = useState('');

  const [dbStatus, setDbStatus] = useState('unknown');
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    healthApi
      .check()
      .then((res) => setDbStatus(res.database === 'connected' ? 'connected' : 'disconnected'))
      .catch(() => setDbStatus('disconnected'));

    if (getStoredToken()) {
      authApi
        .me()
        .then((res) => setUser(res.user))
        .catch(() => {
          setStoredToken(null);
          setUser(null);
        });
    }
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoadingCatalog(true);
      setCatalogError('');
      const params = {
        search,
        category: category === 'All' ? '' : category,
        mode: modeFilter,
      };
      Promise.all([providersApi.catalogServices(params), providersApi.list(params)])
        .then(([svcRes, provRes]) => {
          if (!active) return;
          setCatalogServices(svcRes.services || []);
          setProviders(provRes.providers || []);
          setDbStatus('connected');
        })
        .catch((err) => {
          if (!active) return;
          setCatalogError(err.message);
          if (err.code === 'DATABASE_UNAVAILABLE') {
            setDbStatus('disconnected');
          }
        })
        .finally(() => {
          if (active) setLoadingCatalog(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, category, modeFilter]);

  function handleAuthSuccess({ token, user: authedUser }) {
    setStoredToken(token);
    setUser(authedUser);
    setAuthModalMode(null);
    showToast(`Welcome, ${authedUser.fullName}!`, 'success');
    if (authedUser.role === 'provider' && activeView === 'discover' && !selectedBooking.providerId) {
      setActiveView('provider-studio');
    }
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setActiveView('discover');
    showToast('Signed out.', 'success');
  }

  function handleNavigate(view) {
    setSelectedBooking({ providerId: null, serviceId: null });
    setActiveView(view);
  }

  const isStudioFullShell = activeView === 'provider-studio' && user?.role === 'provider';

  return (
    <div className="app-shell">
      <Navbar
        user={user}
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
        onLogout={handleLogout}
        dbStatus={dbStatus}
      />

      {isStudioFullShell ? (
        <ProviderStudioView user={user} showToast={showToast} />
      ) : (
        <main className="main-content">
          <div className="container">
            {activeView === 'discover' && (
              <ProviderMarketplace
                catalogServices={catalogServices}
                providers={providers}
                loading={loadingCatalog}
                error={catalogError}
                search={search}
                onSearchChange={setSearch}
                category={category}
                onCategoryChange={setCategory}
                modeFilter={modeFilter}
                onModeFilterChange={setModeFilter}
                onSelectBooking={(providerId, serviceId) => {
                  setSelectedBooking({ providerId, serviceId });
                  setActiveView('provider-detail');
                }}
                onOpenRegisterProvider={!user ? () => setAuthModalMode('register') : null}
              />
            )}

            {activeView === 'provider-detail' && selectedBooking.providerId && (
              <ProviderDetailView
                providerId={selectedBooking.providerId}
                initialServiceId={selectedBooking.serviceId}
                user={user}
                onBack={() => handleNavigate('discover')}
                onRequireAuth={(mode) => setAuthModalMode(mode)}
                onBooked={() => setActiveView('my-bookings')}
                showToast={showToast}
              />
            )}

            {activeView === 'my-bookings' && user && (
              <CustomerBookingsView
                showToast={showToast}
                onExplore={() => handleNavigate('discover')}
              />
            )}
          </div>
        </main>
      )}

      {!isStudioFullShell && (
        <footer className="footer">
          <div
            className="container"
            style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}
          >
            <span>CraftSlot Appointment Booking</span>
            <span>Book tutors, barbers, photographers & coaches</span>
          </div>
        </footer>
      )}

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
