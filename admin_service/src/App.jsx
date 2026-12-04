import React, { useState } from 'react';
import { Menu, Award } from 'lucide-react';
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

function AdminMainContent() {
  const { admin, loading } = useAdminAuth();
  const [activeTab, setActiveTab] = useState('analytics');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mainRef = React.useRef(null);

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
      case 'applications':
        return <AdminApplicationsPage />;
      case 'winners':
        return <AdminWinnersPage />;
      case 'awards':
        return <AdminAwardsPage />;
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
      {/* Mobile Admin App Bar */}
      <div className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between">
        <div className="flex items-center space-x-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
            className="p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white shrink-0">
            <Award className="w-4 h-4" />
          </div>
          <span className="font-extrabold text-sm text-slate-900 truncate">
            Pan-African Scholars Admin
          </span>
        </div>
        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
          {activeTab}
        </span>
      </div>

      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
      />
      <main ref={mainRef} className="flex-1 bg-slate-100/60 min-h-screen overflow-y-auto min-w-0">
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
