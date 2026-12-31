import { useState } from 'react';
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
  KeyRound,
  X,
  Eye,
  EyeOff,
  Sparkles,
  LifeBuoy,
  ShieldCheck
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import api from '../services/api';

export default function AdminSidebar({ activeTab, setActiveTab, mobileOpen = false, onCloseMobile }) {
  const { admin, logout } = useAdminAuth();
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwFeedback, setPwFeedback] = useState({ type: '', text: '' });

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwFeedback({ type: '', text: '' });
    if (newPassword.length < 6) {
      setPwFeedback({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    setPwSaving(true);
    try {
      const res = await api.post('/auth/change-password', { currentPassword, newPassword });
      if (res.data?.token) {
        localStorage.setItem('as_admin_token', res.data.token);
      }
      setCurrentPassword('');
      setNewPassword('');
      setPwFeedback({ type: 'success', text: res.data?.message || 'Admin password updated.' });
    } catch (err) {
      setPwFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update admin password.'
      });
    } finally {
      setPwSaving(false);
    }
  };

  const canAccess = (roles, permKey) => {
    if (!admin) return false;
    if (admin.role === 'SUPER_ADMIN') return true;
    if (roles.includes(admin.role)) return true;
    if (permKey && admin.admin_permissions?.[permKey] === true) return true;
    return false;
  };

  const navItems = [
    { id: 'analytics', label: 'Analytics Dashboard', icon: BarChart3, show: canAccess(['SUPER_ADMIN', 'REVIEWER', 'SUPPORT', 'AD_MANAGER'], 'can_view_analytics') },
    { id: 'support', label: 'User Support & Accounts', icon: LifeBuoy, show: canAccess(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support') },
    { id: 'applications', label: 'Review Nominations', icon: FileCheck, show: canAccess(['SUPER_ADMIN', 'REVIEWER'], 'can_review_applications') },
    { id: 'winners', label: 'Award Winners Manager', icon: Trophy, show: canAccess(['SUPER_ADMIN'], 'can_declare_winners') },
    { id: 'awards', label: 'Award Categories', icon: Award, show: canAccess(['SUPER_ADMIN']) },
    { id: 'initiatives', label: 'Available Initiatives', icon: Sparkles, show: canAccess(['SUPER_ADMIN']) },
    { id: 'advertisements', label: 'Ad Approvals & Ads', icon: Megaphone, show: canAccess(['SUPER_ADMIN', 'AD_MANAGER'], 'can_manage_ads') },
    { id: 'sponsors', label: 'Platform Sponsors', icon: Building, show: canAccess(['SUPER_ADMIN', 'AD_MANAGER'], 'can_manage_sponsors') },
    { id: 'notifications', label: 'Broadcast Notifications', icon: Bell, show: canAccess(['SUPER_ADMIN']) },
    { id: 'faculty', label: 'Faculty Directory', icon: Users, show: canAccess(['SUPER_ADMIN', 'REVIEWER', 'SUPPORT']) },
    { id: 'team', label: 'Team & Role Delegation', icon: ShieldCheck, show: canAccess(['SUPER_ADMIN']) },
  ].filter((item) => item.show);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`w-64 bg-white border-r border-slate-200 flex-col justify-between shrink-0 min-h-screen ${
          mobileOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden lg:flex'
        }`}
      >
      <div>
        {/* Brand */}
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <img
              src="/logo-mark.svg"
              alt="Pan-African Scholars emblem"
              width="40"
              height="40"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div>
              <span className="font-extrabold text-base tracking-tight text-slate-900 block">
                Pan-African Scholars
              </span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-brand-600 block">
                Admin Station
              </span>
            </div>
          </div>
          <div className="mt-3 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
            <span>Subdomain Node</span>
            <span className="text-emerald-600 font-bold">admin.*</span>
          </div>
        </div>

        {/* Navigation */}
        <div className="p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Profile & External Links */}
      <div className="p-4 border-t border-slate-100 space-y-3">
        <a
          href={import.meta.env.VITE_USER_CLIENT_URL || (import.meta.env.PROD ? "https://www.panafricanscholars.com" : "http://localhost:3000")}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-semibold border border-slate-200 transition"
        >
          <span>View Public Scholar Portal</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </a>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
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

          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => {
                setPwFeedback({ type: '', text: '' });
                setPwModalOpen(true);
              }}
              title="Change Password"
              aria-label="Change Password"
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition"
            >
              <KeyRound className="w-4 h-4" />
            </button>
            <button
              onClick={logout}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {pwModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Change Admin Password</h3>
              <button
                type="button"
                aria-label="Close password modal"
                onClick={() => setPwModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pwFeedback.text && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold ${
                  pwFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {pwFeedback.text}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:border-brand-500"
                  />
                  <button
                    type="button"
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    onClick={() => setShowCurrent((p) => !p)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNew ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:border-brand-500"
                  />
                  <button
                    type="button"
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    onClick={() => setShowNew((p) => !p)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={pwSaving}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50"
              >
                {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}
    </aside>
    </>
  );
}
