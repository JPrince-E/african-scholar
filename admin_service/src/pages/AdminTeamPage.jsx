import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  XCircle
} from 'lucide-react';
import api from '../services/api';
import { useAdminAuth } from '../context/AdminAuthContext';

const PERMISSION_OPTIONS = [
  { key: 'can_manage_support', label: 'User Support & Accounts' },
  { key: 'can_review_applications', label: 'Review Nominations' },
  { key: 'can_declare_winners', label: 'Declare Award Winners' },
  { key: 'can_manage_ads', label: 'Ad Approvals & Ads' },
  { key: 'can_manage_sponsors', label: 'Platform Sponsors' },
  { key: 'can_view_analytics', label: 'Analytics Dashboard' }
];

const CAPABILITIES = [
  { id: 'analytics', label: 'Analytics Dashboard', roles: ['SUPER_ADMIN', 'REVIEWER', 'SUPPORT', 'AD_MANAGER'], permKey: 'can_view_analytics' },
  { id: 'support', label: 'User Support & Accounts', roles: ['SUPER_ADMIN', 'SUPPORT'], permKey: 'can_manage_support' },
  { id: 'inquiries', label: 'Contact & Sponsorship Inquiries', roles: ['SUPER_ADMIN', 'SUPPORT', 'AD_MANAGER'], permKey: 'can_manage_support' },
  { id: 'applications', label: 'Review Nominations', roles: ['SUPER_ADMIN', 'REVIEWER'], permKey: 'can_review_applications' },
  { id: 'winners', label: 'Declare Award Winners', roles: ['SUPER_ADMIN'], permKey: 'can_declare_winners' },
  { id: 'awards', label: 'Award Categories', roles: ['SUPER_ADMIN'], permKey: null },
  { id: 'initiatives', label: 'Available Initiatives', roles: ['SUPER_ADMIN'], permKey: null },
  { id: 'advertisements', label: 'Ad Approvals & Ads', roles: ['SUPER_ADMIN', 'AD_MANAGER'], permKey: 'can_manage_ads' },
  { id: 'sponsors', label: 'Platform Sponsors', roles: ['SUPER_ADMIN', 'AD_MANAGER'], permKey: 'can_manage_sponsors' },
  { id: 'notifications', label: 'Broadcast Notifications', roles: ['SUPER_ADMIN'], permKey: null },
  { id: 'faculty', label: 'Faculty Directory', roles: ['SUPER_ADMIN', 'REVIEWER', 'SUPPORT'], permKey: null },
  { id: 'team', label: 'Team & Role Delegation', roles: ['SUPER_ADMIN'], permKey: null }
];

function getAccessSummary(role, perms = {}) {
  const allowed = [];
  const restricted = [];
  for (const cap of CAPABILITIES) {
    const byRole = cap.roles.includes(role);
    const byPerm = Boolean(cap.permKey && perms?.[cap.permKey]);
    if (byRole || byPerm) {
      allowed.push({ ...cap, source: byRole ? 'Default' : 'Delegated' });
    } else {
      restricted.push(cap);
    }
  }
  return { allowed, restricted };
}

function isPermIncludedInRole(role, permKey) {
  if (role === 'SUPER_ADMIN') return true;
  if (role === 'SUPPORT') return ['can_manage_support', 'can_view_analytics'].includes(permKey);
  if (role === 'REVIEWER') return ['can_review_applications', 'can_view_analytics'].includes(permKey);
  if (role === 'AD_MANAGER') return ['can_manage_ads', 'can_manage_sponsors', 'can_view_analytics'].includes(permKey);
  return false;
}

const ROLE_LABELS = {
  SUPER_ADMIN: 'Super Admin (Full Control)',
  REVIEWER: 'Academic Reviewer / Jury',
  SUPPORT: 'Support Team',
  AD_MANAGER: 'Ads & Sponsors Manager'
};

export default function AdminTeamPage() {
  const { admin: currentAdmin } = useAdminAuth();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('SUPPORT');
  const [permissions, setPermissions] = useState({});

  const fetchAdmins = async () => {
    setLoading(true);
    try {
      const res = await api.get('/support/admins');
      if (res.data?.success) {
        setAdmins(res.data.admins || []);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to load admin team.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const handleCreateOrAssign = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/support/admins', {
        email,
        password: password || undefined,
        role,
        admin_permissions: permissions
      });
      setEmail('');
      setPassword('');
      setPermissions({});
      setFeedback({ type: 'success', text: res.data?.message || 'Admin assigned.' });
      fetchAdmins();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to assign admin.' });
    }
  };

  const handleUpdate = async (target, nextRole, nextPerms) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/support/admins/${target.id}`, {
        role: nextRole,
        admin_permissions: nextPerms
      });
      setFeedback({ type: 'success', text: res.data?.message || 'Role updated.' });
      fetchAdmins();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to update admin.' });
    }
  };

  const handleRemove = async (target) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.delete(`/support/admins/${target.id}`);
      setFeedback({ type: 'success', text: res.data?.message || 'Admin removed.' });
      fetchAdmins();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to remove admin.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-emerald-600" />
          <span>Team &amp; Role Delegation</span>
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Assign admin roles (Support, Reviewer, Ad Manager, Super Admin) and delegate specific portal permissions.
        </p>
      </div>

      {feedback.text && (
        <div
          className={`p-4 rounded-xl text-sm font-semibold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleCreateOrAssign} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
          <UserPlus className="w-4 h-4 text-azure-600" />
          <span>Add or Promote Staff Admin</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Staff Email (existing or new)"
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (required only if new user)"
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white font-semibold"
          >
            {Object.entries(ROLE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
            Extra Delegated Tasks (Optional)
          </span>
          <div className="flex flex-wrap gap-3">
            {PERMISSION_OPTIONS.map((p) => {
              const included = isPermIncludedInRole(role, p.key);
              return (
                <label
                  key={p.key}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                    included ? 'text-emerald-700' : 'text-slate-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={included}
                    checked={included || Boolean(permissions[p.key])}
                    onChange={(e) =>
                      setPermissions((prev) => ({ ...prev, [p.key]: e.target.checked }))
                    }
                  />
                  <span>{p.label}{included ? ' (Included in role)' : ''}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Live Role Access Preview */}
        {(() => {
          const { allowed, restricted } = getAccessSummary(role, permissions);
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Can Access ({allowed.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {allowed.map((c) => (
                    <span
                      key={c.id}
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800 border border-emerald-200"
                    >
                      {c.label}{c.source === 'Delegated' ? ' (Delegated)' : ''}
                    </span>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-700 flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Cannot Access ({restricted.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {restricted.length === 0 ? (
                    <span className="text-[11px] text-slate-500">None — full Super Admin access</span>
                  ) : (
                    restricted.map((c) => (
                      <span
                        key={c.id}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200"
                      >
                        {c.label}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        <button type="submit" className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
          Assign Admin Role
        </button>
      </form>

      <div className="space-y-3">
        {loading ? (
          <p className="text-sm text-slate-500">Loading admin team...</p>
        ) : (
          admins.map((a) => {
            const isSelf = a.id === currentAdmin?.id;
            const perms = a.admin_permissions || {};
            return (
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-extrabold text-slate-900 text-sm">
                      {a.email} {isSelf && <span className="text-xs text-emerald-600">(You)</span>}
                    </div>
                    <div className="text-xs text-slate-500">{ROLE_LABELS[a.role] || a.role}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      disabled={isSelf}
                      value={a.role}
                      onChange={(e) => handleUpdate(a, e.target.value, perms)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-white disabled:opacity-60"
                    >
                      {Object.entries(ROLE_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>{label}</option>
                      ))}
                    </select>
                    {!isSelf && (
                      <button
                        onClick={() => handleRemove(a)}
                        className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove Admin Privileges"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {a.role !== 'SUPER_ADMIN' && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      {PERMISSION_OPTIONS.map((p) => {
                        const included = isPermIncludedInRole(a.role, p.key);
                        return (
                          <label
                            key={p.key}
                            className={`inline-flex items-center gap-1.5 text-xs cursor-pointer ${
                              included ? 'text-emerald-700 font-semibold' : 'text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={included}
                              checked={included || Boolean(perms[p.key])}
                              onChange={(e) =>
                                handleUpdate(a, a.role, { ...perms, [p.key]: e.target.checked })
                              }
                            />
                            <span>{p.label}{included ? ' (Role)' : ''}</span>
                          </label>
                        );
                      })}
                    </div>
                    {(() => {
                      const { allowed, restricted } = getAccessSummary(a.role, perms);
                      return (
                        <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                          <span>
                            <strong className="text-emerald-700">Can access:</strong>{' '}
                            {allowed.map((c) => c.label).join(', ')}
                          </span>
                          {restricted.length > 0 && (
                            <span>
                              <strong className="text-rose-700">Blocked:</strong>{' '}
                              {restricted.map((c) => c.label).join(', ')}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
