import { useState, useEffect } from 'react';
import {
  LifeBuoy,
  Search,
  Mail,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  Edit3,
  CreditCard,
  History,
  AlertCircle,
  X
} from 'lucide-react';
import api from '../services/api';

export default function AdminSupportPage() {
  const [tab, setTab] = useState('users'); // 'users' | 'inquiries' | 'audit'
  const [users, setUsers] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState('ALL');
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('ALL');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [emailModalUser, setEmailModalUser] = useState(null);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [sendVerifyOnEmailChange, setSendVerifyOnEmailChange] = useState(true);

  const [profileModalUser, setProfileModalUser] = useState(null);
  const [profileForm, setProfileForm] = useState({
    university_name: '',
    country: '',
    discipline: '',
    phone: ''
  });

  const [paymentsModalUser, setPaymentsModalUser] = useState(null);
  const [paymentsData, setPaymentsData] = useState({ applications: [], advertisements: [] });

  const [replyInquiry, setReplyInquiry] = useState(null);
  const [replyForm, setReplyForm] = useState({ subject: '', message: '', markResolved: true });

  const [refereeModalApp, setRefereeModalApp] = useState(null);
  const [refereeForm, setRefereeForm] = useState({
    refereeName: '',
    refereeEmail: '',
    refereeInstitution: '',
    refereeTitle: 'Academic Referee'
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (verifiedFilter !== 'ALL') params.set('verified', verifiedFilter);
      const res = await api.get(`/support/users?${params.toString()}`);
      if (res.data?.success) {
        setUsers(res.data.users || []);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to load users.' });
    } finally {
      setLoading(false);
    }
  };

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/support/audit-logs');
      if (res.data?.success) {
        setAuditLogs(res.data.logs || []);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to load audit logs.' });
    } finally {
      setLoading(false);
    }
  };

  const fetchInquiries = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/support/inquiries?status=${encodeURIComponent(inquiryStatusFilter)}`);
      if (res.data?.success) {
        setInquiries(res.data.inquiries || []);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to load inquiries.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'users') {
      fetchUsers();
    } else if (tab === 'inquiries') {
      fetchInquiries();
    } else {
      fetchAuditLogs();
    }
  }, [tab, verifiedFilter, inquiryStatusFilter]);

  const handleAction = async (fn, successFallback) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await fn();
      setFeedback({ type: 'success', text: res.data?.message || successFallback });
      fetchUsers();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Action failed.' });
    }
  };

  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    if (!emailModalUser) return;
    await handleAction(
      () =>
        api.put(`/support/users/${emailModalUser.id}/email`, {
          newEmail: newEmailInput,
          sendVerification: sendVerifyOnEmailChange
        }),
      'Email updated.'
    );
    setEmailModalUser(null);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileModalUser) return;
    await handleAction(
      () => api.put(`/support/users/${profileModalUser.id}/profile`, profileForm),
      'Profile updated.'
    );
    setProfileModalUser(null);
  };

  const openPayments = async (u) => {
    setPaymentsModalUser(u);
    try {
      const res = await api.get(`/support/users/${u.id}/payments`);
      if (res.data?.success) {
        setPaymentsData({
          applications: res.data.applications || [],
          advertisements: res.data.advertisements || []
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to load payments.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-azure-600" />
            <span>User Support &amp; Accounts</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Assist scholars &amp; partners with email typos, verification links, password resets, profile fixes, and payment checks.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 text-xs font-bold">
          <button
            onClick={() => setTab('users')}
            className={`px-3.5 py-2 rounded-lg cursor-pointer ${tab === 'users' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            Users Lookup
          </button>
          <button
            onClick={() => setTab('inquiries')}
            className={`px-3.5 py-2 rounded-lg cursor-pointer inline-flex items-center gap-1.5 ${tab === 'inquiries' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Inquiries</span>
          </button>
          <button
            onClick={() => setTab('audit')}
            className={`px-3.5 py-2 rounded-lg cursor-pointer inline-flex items-center gap-1.5 ${tab === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Audit Log</span>
          </button>
        </div>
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

      {tab === 'users' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchUsers();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, email, phone, university, or country..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <select
              value={verifiedFilter}
              onChange={(e) => setVerifiedFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white font-semibold"
            >
              <option value="ALL">All Verification States</option>
              <option value="false">Unverified Only</option>
              <option value="true">Verified Only</option>
            </select>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer"
            >
              Search
            </button>
          </form>

          {loading ? (
            <p className="text-sm text-slate-500 py-8 text-center">Loading user accounts...</p>
          ) : users.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No matching users found.</p>
          ) : (
            <div className="space-y-3">
              {users.map((u) => {
                const p = u.profile;
                return (
                  <div
                    key={u.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-slate-900 text-sm">
                          {p ? `${p.title} ${p.first_name} ${p.surname}` : u.email}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                          {u.role}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                            u.is_verified ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {u.is_verified ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          {u.is_verified ? 'Verified' : 'Unverified'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        <span className="font-semibold">{u.email}</span>
                        {p && (
                          <span>
                            {' · '}
                            {p.university_name} ({p.country})
                            {p.phone ? ` · ${p.phone}` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {!u.is_verified && (
                        <>
                          <button
                            onClick={() =>
                              handleAction(
                                () => api.post(`/support/users/${u.id}/resend-verification`),
                                'Verification resent.'
                              )
                            }
                            className="px-3 py-1.5 rounded-xl bg-azure-600 hover:bg-azure-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" /> Resend Link
                          </button>
                          <button
                            onClick={() =>
                              handleAction(
                                () => api.put(`/support/users/${u.id}/verify-email`, { reason: 'Support manual verify' }),
                                'Marked verified.'
                              )
                            }
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify Email
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => {
                          setEmailModalUser(u);
                          setNewEmailInput(u.email);
                          setSendVerifyOnEmailChange(true);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Fix Email
                      </button>
                      <button
                        onClick={() =>
                          handleAction(
                            () => api.post(`/support/users/${u.id}/reset-password`),
                            'Password reset email sent.'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Reset PW
                      </button>
                      <button
                        onClick={() =>
                          handleAction(
                            () => api.post(`/support/users/${u.id}/revoke-sessions`),
                            'Sessions revoked.'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out All
                      </button>
                      {p && (
                        <button
                          onClick={() => {
                            setProfileModalUser(u);
                            setProfileForm({
                              university_name: p.university_name || '',
                              country: p.country || '',
                              discipline: p.discipline || '',
                              phone: p.phone || ''
                            });
                          }}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Edit Profile
                        </button>
                      )}
                      <button
                        onClick={() => openPayments(u)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Payments
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'inquiries' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">Contact &amp; Sponsorship Inquiries</h3>
            <select
              value={inquiryStatusFilter}
              onChange={(e) => setInquiryStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="RESOLVED">Resolved</option>
            </select>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500 py-8 text-center">Loading inquiries...</p>
          ) : inquiries.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No inquiries found.</p>
          ) : (
            <div className="space-y-3">
              {inquiries.map((inq) => (
                <div key={inq.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900">{inq.name}</span>
                      <span className="text-slate-500">({inq.email})</span>
                      <span className="px-2 py-0.5 rounded-full bg-azure-100 text-azure-800 font-bold text-[10px]">
                        {inq.type}
                      </span>
                    </div>
                    <select
                      value={inq.status}
                      onChange={async (e) => {
                        const nextStatus = e.target.value;
                        try {
                          const res = await api.put(`/support/inquiries/${inq.id}`, { status: nextStatus });
                          setInquiries((prev) => prev.map((row) => (row.id === inq.id ? res.data.inquiry : row)));
                          setFeedback({ type: 'success', text: `Inquiry #${inq.id} marked ${nextStatus}.` });
                        } catch (err) {
                          setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to update inquiry.' });
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-[11px]"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="RESOLVED">RESOLVED</option>
                    </select>
                  </div>
                  {inq.subject && <div className="font-bold text-slate-800">{inq.subject}</div>}
                  <p className="text-slate-600 leading-relaxed">{inq.message}</p>
                  {inq.admin_notes && (
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px] text-slate-500 whitespace-pre-line">
                      {inq.admin_notes}
                    </div>
                  )}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyInquiry(inq);
                        setReplyForm({
                          subject: `Re: ${inq.subject || 'Your Pan-African Scholars Inquiry'}`,
                          message: '',
                          markResolved: true
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-azure-600 hover:bg-azure-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Mail className="w-3 h-3" /> Reply by Email
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          {loading ? (
            <p className="text-sm text-slate-500 py-8 text-center">Loading audit logs...</p>
          ) : auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No support actions logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 pr-4">Staff</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Target</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-4 text-slate-500 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-slate-800">{log.admin_email}</td>
                      <td className="py-2.5 pr-4 font-bold text-azure-700">{log.action}</td>
                      <td className="py-2.5 pr-4 text-slate-700">{log.target_email || '—'}</td>
                      <td className="py-2.5 text-slate-600">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {emailModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleUpdateEmail} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Fix / Update User Email</h3>
              <button type="button" onClick={() => setEmailModalUser(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">Current: {emailModalUser.email}</p>
            <input
              type="email"
              required
              value={newEmailInput}
              onChange={(e) => setNewEmailInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sendVerifyOnEmailChange}
                onChange={(e) => setSendVerifyOnEmailChange(e.target.checked)}
              />
              <span>Require user to verify new email (sends link)</span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEmailModalUser(null)} className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                Save Email
              </button>
            </div>
          </form>
        </div>
      )}

      {profileModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Edit Scholar Profile</h3>
              <button type="button" onClick={() => setProfileModalUser(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={profileForm.university_name}
              onChange={(e) => setProfileForm((f) => ({ ...f, university_name: e.target.value }))}
              placeholder="University"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={profileForm.country}
              onChange={(e) => setProfileForm((f) => ({ ...f, country: e.target.value }))}
              placeholder="University Country"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={profileForm.discipline}
              onChange={(e) => setProfileForm((f) => ({ ...f, discipline: e.target.value }))}
              placeholder="Discipline"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={profileForm.phone}
              onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="Phone"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setProfileModalUser(null)} className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">
                Save Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {paymentsModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Payments &amp; Nominations — {paymentsModalUser.email}</h3>
              <button type="button" onClick={() => setPaymentsModalUser(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase text-slate-500">Award Nominations ({paymentsData.applications.length})</h4>
              {paymentsData.applications.length === 0 ? (
                <p className="text-xs text-slate-500">No award applications.</p>
              ) : (
                paymentsData.applications.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl border border-slate-200 text-xs space-y-2">
                    <div className="flex justify-between gap-2">
                      <div>
                        <div className="font-bold">{a.award?.title}</div>
                        <div className="text-slate-500">Status: {a.status} · Ref: {a.payment_reference || 'N/A'}</div>
                      </div>
                      <span className="font-bold">{a.payment_status}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleAction(
                            () => api.post(`/support/applications/${a.id}/resend-referee`),
                            'Referee invitations resent.'
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
                      >
                        Resend Referee Invite
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRefereeModalApp(a);
                          setRefereeForm({
                            refereeName: '',
                            refereeEmail: '',
                            refereeInstitution: '',
                            refereeTitle: 'Academic Referee'
                          });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-azure-50 hover:bg-azure-100 text-azure-800 border border-azure-200 font-bold text-[11px] cursor-pointer"
                      >
                        Add / Replace Referee
                      </button>
                      {a.payment_status !== 'PAID' && a.payment_status !== 'FREE_FIRST_YEAR' && a.payment_reference && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => api.post('/support/payments/reverify', { type: 'AWARD', id: a.id, reference: a.payment_reference }),
                              'Payment re-verified.'
                            ).then(() => openPayments(paymentsModalUser))
                          }
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] cursor-pointer"
                        >
                          Re-verify Paystack
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase text-slate-500">Advertisements ({paymentsData.advertisements.length})</h4>
              {paymentsData.advertisements.length === 0 ? (
                <p className="text-xs text-slate-500">No ad campaigns.</p>
              ) : (
                paymentsData.advertisements.map((ad) => (
                  <div key={ad.id} className="p-3 rounded-xl border border-slate-200 text-xs space-y-2">
                    <div className="flex justify-between gap-2">
                      <div>
                        <div className="font-bold">{ad.business_name}</div>
                        <div className="text-slate-500">Status: {ad.status} · Ref: {ad.payment_reference || 'N/A'}</div>
                      </div>
                      <span className="font-bold">{ad.payment_status}</span>
                    </div>
                    {ad.payment_status !== 'PAID' && ad.payment_reference && (
                      <button
                        type="button"
                        onClick={() =>
                          handleAction(
                            () => api.post('/support/payments/reverify', { type: 'AD', id: ad.id, reference: ad.payment_reference }),
                            'Ad payment re-verified.'
                          ).then(() => openPayments(paymentsModalUser))
                        }
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] cursor-pointer"
                      >
                        Re-verify Paystack
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {replyInquiry && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await api.post(`/support/inquiries/${replyInquiry.id}/reply`, replyForm);
                setInquiries((prev) => prev.map((row) => (row.id === replyInquiry.id ? res.data.inquiry : row)));
                setFeedback({ type: 'success', text: res.data?.message || 'Reply sent.' });
                setReplyInquiry(null);
              } catch (err) {
                setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to send reply.' });
              }
            }}
            className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Reply to {replyInquiry.name}</h3>
              <button type="button" onClick={() => setReplyInquiry(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">To: {replyInquiry.email}</p>
            <input
              type="text"
              required
              value={replyForm.subject}
              onChange={(e) => setReplyForm((f) => ({ ...f, subject: e.target.value }))}
              placeholder="Subject"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <textarea
              rows={4}
              required
              value={replyForm.message}
              onChange={(e) => setReplyForm((f) => ({ ...f, message: e.target.value }))}
              placeholder="Write your reply..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={replyForm.markResolved}
                onChange={(e) => setReplyForm((f) => ({ ...f, markResolved: e.target.checked }))}
              />
              <span>Mark inquiry as RESOLVED after sending</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReplyInquiry(null)} className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-azure-600 text-white text-xs font-bold cursor-pointer">
                Send Email Reply
              </button>
            </div>
          </form>
        </div>
      )}

      {refereeModalApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await handleAction(
                () => api.post(`/support/applications/${refereeModalApp.id}/replace-referee`, refereeForm),
                'Referee invited.'
              );
              setRefereeModalApp(null);
            }}
            className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Add / Replace Referee</h3>
              <button type="button" onClick={() => setRefereeModalApp(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">{refereeModalApp.award?.title}</p>
            <input
              type="text"
              required
              value={refereeForm.refereeName}
              onChange={(e) => setRefereeForm((f) => ({ ...f, refereeName: e.target.value }))}
              placeholder="Referee Full Name"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="email"
              required
              value={refereeForm.refereeEmail}
              onChange={(e) => setRefereeForm((f) => ({ ...f, refereeEmail: e.target.value }))}
              placeholder="Referee Email"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={refereeForm.refereeInstitution}
              onChange={(e) => setRefereeForm((f) => ({ ...f, refereeInstitution: e.target.value }))}
              placeholder="Institution"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRefereeModalApp(null)} className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                Send Referee Invite
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
