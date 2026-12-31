import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Save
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
            {PERMISSION_OPTIONS.map((p) => (
              <label key={p.key} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(permissions[p.key])}
                  onChange={(e) =>
                    setPermissions((prev) => ({ ...prev, [p.key]: e.target.checked }))
                  }
                />
                <span>{p.label}</span>
              </label>
            ))}
          </div>
        </div>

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
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3">
                    {PERMISSION_OPTIONS.map((p) => (
                      <label key={p.key} className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(perms[p.key])}
                          onChange={(e) =>
                            handleUpdate(a, a.role, { ...perms, [p.key]: e.target.checked })
                          }
                        />
                        <span>{p.label}</span>
                      </label>
                    ))}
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
