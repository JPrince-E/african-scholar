import {
  BarChart3,
  FileCheck,
  Trophy,
  Megaphone,
  Users,
  Bell,
  LogOut,
  ExternalLink,
  Award,
  Building,
  X
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';

export default function AdminSidebar({ activeTab, setActiveTab, mobileOpen = false, onClose }) {
  const { admin, logout } = useAdminAuth();

  const navItems = [
    { id: 'analytics', label: 'Analytics Dashboard', icon: BarChart3 },
    { id: 'applications', label: 'Review Nominations', icon: FileCheck },
    { id: 'winners', label: 'Award Winners Manager', icon: Trophy },
    { id: 'awards', label: 'Award Categories', icon: Award },
    { id: 'advertisements', label: 'Ad Approvals & Ads', icon: Megaphone },
    { id: 'sponsors', label: 'Platform Sponsors', icon: Building },
    { id: 'notifications', label: 'Broadcast Notifications', icon: Bell },
    { id: 'faculty', label: 'Faculty Directory', icon: Users },
  ];

  const handleSelect = (id) => {
    setActiveTab(id);
    if (onClose) onClose();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 lg:w-60 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 transform transition-transform duration-200 ease-out lg:static lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="overflow-y-auto flex-1">
          {/* Brand */}
          <div className="p-5 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white shadow-sm shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="font-extrabold text-sm tracking-tight text-slate-900 block truncate">
                    Pan-African Scholars
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-brand-600 block">
                    Admin Station
                  </span>
                </div>
              </div>

              {onClose && (
                <button
                  onClick={onClose}
                  aria-label="Close navigation"
                  className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="mt-3 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
              <span>Subdomain Node</span>
              <span className="text-emerald-600 font-bold">admin.*</span>
            </div>
          </div>

          {/* Navigation */}
          <div className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Profile & External Links */}
        <div className="p-3 border-t border-slate-100 space-y-2.5 bg-white">
          <a
            href={import.meta.env.VITE_USER_CLIENT_URL || (import.meta.env.PROD ? "https://panafricanscholars.com" : "http://localhost:3000")}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-semibold border border-slate-200 transition"
          >
            <span>View Public Scholar Portal</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </a>

          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full bg-brand-100 border border-brand-200 flex items-center justify-center text-brand-700 font-bold text-xs shrink-0">
                {admin?.email?.[0]?.toUpperCase()}
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-900 block truncate">
                  {admin?.email?.split('@')[0]}
                </span>
                <span className="text-[10px] text-amber-700 font-bold uppercase block">
                  {admin?.role}
                </span>
              </div>
            </div>

            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
