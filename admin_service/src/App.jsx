import React, { useState } from 'react';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import AdminSidebar from './components/AdminSidebar';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminAnalyticsDashboard from './pages/AdminAnalyticsDashboard';
import AdminApplicationsPage from './pages/AdminApplicationsPage';
import AdminWinnersPage from './pages/AdminWinnersPage';
import AdminSponsorsPage from './pages/AdminSponsorsPage';
import AdminAdvertisementsPage from './pages/AdminAdvertisementsPage';
import AdminFacultyPage from './pages/AdminFacultyPage';
import AdminNotificationsPage from './pages/AdminNotificationsPage';
import AdminAwardsPage from './pages/AdminAwardsPage';
import AdminInitiativesPage from './pages/AdminInitiativesPage';
import AdminSupportPage from './pages/AdminSupportPage';
import AdminTeamPage from './pages/AdminTeamPage';

function getDefaultTabForAdmin(admin) {
  if (!admin) return 'analytics';
  if (admin.role === 'SUPPORT') return 'support';
  if (admin.role === 'AD_MANAGER') return 'advertisements';
  return 'analytics';
}

function AdminMainContent() {
  const { admin, loading } = useAdminAuth();
  const [activeTab, setActiveTab] = useState('analytics');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainRef = React.useRef(null);

  React.useEffect(() => {
    if (admin) {
      setActiveTab((prev) => (prev === 'analytics' ? getDefaultTabForAdmin(admin) : prev));
    }
  }, [admin]);

  React.useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [activeTab]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500">
        <div className="w-10 h-10 border-3 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!admin) {
    return <AdminLoginPage />;
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'analytics':
        return <AdminAnalyticsDashboard />;
      case 'support':
        return <AdminSupportPage />;
      case 'team':
        return <AdminTeamPage />;
      case 'applications':
        return <AdminApplicationsPage />;
      case 'winners':
        return <AdminWinnersPage />;
      case 'awards':
        return <AdminAwardsPage />;
      case 'initiatives':
        return <AdminInitiativesPage />;
      case 'advertisements':
        return <AdminAdvertisementsPage />;
      case 'sponsors':
        return <AdminSponsorsPage />;
      case 'faculty':
        return <AdminFacultyPage />;
      case 'notifications':
        return <AdminNotificationsPage />;
      default:
        return <AdminAnalyticsDashboard />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900 selection:bg-brand-500 selection:text-white">
      <div className="lg:hidden flex items-center justify-between bg-white border-b border-slate-200 px-4 h-14 sticky top-0 z-40">
        <span className="font-extrabold text-sm text-slate-900">Pan-African Scholars Admin</span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
        >
          {mobileMenuOpen ? 'Close Menu' : 'Menu'}
        </button>
      </div>
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={(t) => {
          setActiveTab(t);
          setMobileMenuOpen(false);
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <main ref={mainRef} className="flex-1 bg-slate-100/60 min-h-screen overflow-y-auto">
        {renderTab()}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AdminAuthProvider>
      <AdminMainContent />
    </AdminAuthProvider>
  );
}
