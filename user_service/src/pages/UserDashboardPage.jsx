import React, { useState, useEffect } from 'react';
import { Award, CheckCircle2, Clock, AlertCircle, Send, Check, ShieldCheck, Lock, Eye, EyeOff } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import BannerCarousel from '../components/BannerCarousel';
import ScholarEmbedBadge from '../components/ScholarEmbedBadge';
import LaureateCertificateModal from '../components/LaureateCertificateModal';
import ApplicationTimelineStepper from '../components/ApplicationTimelineStepper';
import NominationDossierModal from '../components/NominationDossierModal';
import ProFormaInvoiceModal from '../components/ProFormaInvoiceModal';
import { ensurePaystackLoaded } from '../utils/paystack';

const getCampaignDisplayStatus = (campaign) => {
  if (campaign.currently_serving) return { label: 'Live Now', cls: 'bg-emerald-100 text-emerald-800' };
  if (campaign.status === 'REJECTED') return { label: 'Rejected', cls: 'bg-rose-100 text-rose-800' };
  if (campaign.status === 'PENDING_REVIEW') return { label: 'Pending Review', cls: 'bg-amber-100 text-amber-800' };
  if (campaign.expires_at && new Date(campaign.expires_at) <= new Date()) {
    return { label: 'Completed', cls: 'bg-slate-200 text-slate-700' };
  }
  if (campaign.status === 'APPROVED' && campaign.is_active) {
    return { label: 'Scheduled', cls: 'bg-blue-100 text-blue-800' };
  }
  return { label: 'Paused', cls: 'bg-slate-200 text-slate-700' };
};

export default function UserDashboardPage({ setActiveTab }) {
  const { user, loading: authLoading } = useAuth();
  const [myApplications, setMyApplications] = useState([]);
  const [myAds, setMyAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [certModalWinner, setCertModalWinner] = useState(null);
  const [selectedDossierApp, setSelectedDossierApp] = useState(null);
  const [remindedReferees, setRemindedReferees] = useState({});
  const [payingAdId, setPayingAdId] = useState(null);
  const [invoiceAd, setInvoiceAd] = useState(null);
  const [adActionMessage, setAdActionMessage] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState({ type: '', text: '' });
  const [newEmail, setNewEmail] = useState('');
  const [emailChangePassword, setEmailChangePassword] = useState('');
  const [changingEmail, setChangingEmail] = useState(false);
  const [emailChangeFeedback, setEmailChangeFeedback] = useState({ type: '', text: '' });

  const handleRequestEmailChange = async (e) => {
    e.preventDefault();
    setEmailChangeFeedback({ type: '', text: '' });
    setChangingEmail(true);
    try {
      const res = await api.post('/auth/change-email-request', {
        currentPassword: emailChangePassword,
        newEmail
      });
      setNewEmail('');
      setEmailChangePassword('');
      setEmailChangeFeedback({
        type: 'success',
        text: res.data?.message || 'Confirmation link sent to your new email.'
      });
    } catch (err) {
      setEmailChangeFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to request email change.'
      });
    } finally {
      setChangingEmail(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordFeedback({ type: '', text: '' });
    if (newPassword.length < 6) {
      setPasswordFeedback({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    setChangingPassword(true);
    try {
      const res = await api.post('/auth/change-password', { currentPassword, newPassword });
      if (res.data?.token) {
        localStorage.setItem('as_token', res.data.token);
      }
      setCurrentPassword('');
      setNewPassword('');
      setPasswordFeedback({ type: 'success', text: res.data?.message || 'Password updated successfully.' });
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update password.'
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handlePayCampaign = async (campaign) => {
    setPayingAdId(campaign.id);
    setAdActionMessage('');
    try {
      const initRes = await api.post('/payments/initialize', {
        email: user.email,
        amount: campaign.amount_usd,
        currency: 'USD',
        purpose: 'ADVERTISEMENT',
        metadata: {
          advertisement_id: campaign.id,
          campaign_code: campaign.campaign_code
        }
      });
      if (!initRes.data?.success) {
        throw new Error(initRes.data?.message || 'Unable to initialize payment');
      }
      const { reference, publicKey, authorization_url, amount_ngn } = initRes.data;
      await ensurePaystackLoaded();

      if (window.PaystackPop && publicKey) {
        const handler = window.PaystackPop.setup({
          key: publicKey,
          email: user.email,
          amount: Math.round((amount_ngn || campaign.amount_usd * 1500) * 100),
          currency: 'NGN',
          ref: reference,
          callback: async (response) => {
            try {
              const verifyRes = await api.post(`/advertisements/${campaign.id}/verify-payment`, {
                payment_reference: response?.reference || reference
              });
              if (verifyRes.data?.verified) {
                setMyAds((prev) =>
                  prev.map((c) => (c.id === campaign.id ? { ...c, payment_status: 'PAID' } : c))
                );
                setAdActionMessage(`Payment confirmed for ${campaign.campaign_code}.`);
              }
            } catch (err) {
              setAdActionMessage(err.response?.data?.message || 'Payment verification pending.');
            } finally {
              setPayingAdId(null);
            }
          },
          onClose: () => {
            setPayingAdId(null);
          }
        });
        handler.openIframe();
      } else if (authorization_url) {
        window.open(authorization_url, '_blank', 'noopener,noreferrer');
        setAdActionMessage(`Complete checkout in the opened tab, then refresh to verify ${campaign.campaign_code}.`);
        setPayingAdId(null);
      } else {
        setAdActionMessage('Paystack checkout is unavailable right now. Use Invoice instead.');
        setPayingAdId(null);
      }
    } catch (err) {
      setAdActionMessage(err.message || 'Unable to initialize Paystack checkout.');
      setPayingAdId(null);
    }
  };

  const handleSendReminder = async (applicationId, refEmail, refName) => {
    const key = `${applicationId}:${refEmail}`;
    setRemindedReferees((prev) => ({ ...prev, [key]: 'sending' }));
    try {
      await api.post(`/referees/application/${applicationId}/remind`, {
        refereeEmail: refEmail,
        refereeName: refName
      });
      setRemindedReferees((prev) => ({ ...prev, [key]: 'sent' }));
    } catch (err) {
      console.error('Failed to send referee reminder:', err);
      setRemindedReferees((prev) => ({ ...prev, [key]: 'error' }));
    }
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const isPartner = user.role === 'PARTNER';
        const [appRes, adRes] = await Promise.allSettled([
          isPartner ? Promise.resolve({ data: { success: true, applications: [] } }) : api.get('/awards/user/my-applications'),
          api.get('/advertisements/mine')
        ]);
        if (appRes.status === 'fulfilled' && appRes.value.data?.success) {
          setMyApplications(appRes.value.data.applications || []);
        }
        if (adRes.status === 'fulfilled' && adRes.value.data?.success) {
          setMyAds(adRes.value.data.campaigns || []);
        }
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  if (authLoading) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-3xl border border-slate-200 shadow-soft-xl text-center space-y-3">
        <div className="w-8 h-8 border-3 border-coral-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs font-semibold text-slate-500">Verifying scholar credentials...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-3xl border border-slate-200 shadow-soft-xl text-center">
        <p className="text-sm font-semibold text-slate-600">Please log in to view your dashboard.</p>
      </div>
    );
  }

  const profile = user.profile;
  const isPartner = user.role === 'PARTNER';

  const goToAdPlacements = () => {
    setActiveTab('landing');
    setTimeout(() => {
      document.getElementById('advertisements-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 150);
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'SUBMITTED':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
            <Clock className="w-3 h-3 mr-1" /> Submitted
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
            <Clock className="w-3 h-3 mr-1" /> Under Review
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3 h-3 mr-1" /> Verified & Approved
          </span>
        );
      case 'AWARDED':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
            Awarded
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
            <AlertCircle className="w-3 h-3 mr-1" /> Benchmark Incomplete
          </span>
        );
      default:
        return status;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header Profile Bar */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-soft-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-start space-x-5">
          <img
            src={user.avatar_url || '/default-avatar.svg'}
            alt="avatar"
            className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shadow-sm bg-slate-100"
          />
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-600">
              {isPartner
                ? 'Partner / Advertiser'
                : profile
                ? `${profile.title} (${profile.highest_degree})`
                : 'Scholar'}{' '}
              · <span className="text-emerald-700">{isPartner ? 'Campaign Account' : 'Verified Faculty'}</span>
            </p>
            <h1 className="text-2xl font-black text-slate-900">
              {profile ? `${profile.first_name} ${profile.surname}` : user.email}
            </h1>
            <p className="text-xs text-slate-500">
              {isPartner
                ? 'Manage your advertisement placements, payments, and performance'
                : profile
                ? `${profile.university_name}, ${profile.country}`
                : 'University not yet configured'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isPartner ? (
            <button
              onClick={goToAdPlacements}
              className="px-5 py-2.5 rounded-xl btn-coral font-bold text-xs shadow-md transition flex items-center space-x-1.5"
            >
              <span>Book New Campaign</span>
            </button>
          ) : (
            <>
              <button
                onClick={() => setActiveTab('register_scholar')}
                className="px-5 py-2.5 rounded-xl bg-azure-50 hover:bg-azure-100 text-azure-700 font-bold text-xs border border-azure-200/80 transition"
              >
                Edit Profile
              </button>
              <button
                onClick={() => setActiveTab('awards')}
                className="px-5 py-2.5 rounded-xl btn-coral font-bold text-xs shadow-md transition flex items-center space-x-1.5"
              >
                <Award className="w-4 h-4" />
                <span>Apply For Award</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 1-Year Free Trial Status & Expiry Countdown Banner */}
      {profile && (
        <div className="bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-800 shadow-xl text-white">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Free Trial Active · Annual fee waived for year one</span>
              </div>

              <div>
                <h3 className="text-xl font-black text-white">
                  Trial Countdown
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mt-1">
                  Your complimentary 1-year free trial started at registration on{' '}
                  <strong className="text-white">
                    {new Date(profile.trial_started_at || profile.created_at || Date.now()).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                  </strong>{' '}
                  and remains active until{' '}
                  <strong className="text-emerald-300">
                    {new Date(profile.trial_expires_at || (new Date(profile.trial_started_at || profile.created_at || Date.now()).getTime() + 365*24*60*60*1000)).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                  </strong>
                  .
                </p>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between text-[11px] font-bold text-slate-400">
                  <span>Registration Day</span>
                  <span className="text-emerald-400 font-extrabold">
                    {profile.trial_percentage_elapsed || 0}% Year Elapsed
                  </span>
                  <span>Day 365 Expiry</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden border border-slate-700/60 p-0.5">
                  <div
                    className="bg-gradient-to-r from-emerald-500 via-teal-400 to-coral-500 h-full rounded-full transition-all duration-1000"
                    style={{ width: `${Math.min(100, Math.max(3, profile.trial_percentage_elapsed || 3))}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Countdown Stat Block */}
            <div className="bg-slate-800/80 backdrop-blur-md rounded-2xl p-5 border border-slate-700 text-center sm:text-right shrink-0 w-full lg:w-auto min-w-[240px] shadow-lg">
              <span className="text-[11px] uppercase font-bold text-slate-400 block tracking-wider">
                Time Remaining Until Expiry
              </span>
              <div className="text-3xl sm:text-4xl font-black text-emerald-400 tracking-tight mt-1">
                {profile.trial_days_remaining != null ? profile.trial_days_remaining : 365}
                <span className="text-sm font-semibold text-slate-400 ml-1.5">days</span>
              </div>
              <div className="text-xs font-bold text-slate-300 mt-1 flex items-center justify-center sm:justify-end gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{profile.trial_time_remaining || `${profile.trial_days_remaining || 365} days remaining`}</span>
              </div>
              <span className="inline-block mt-2.5 text-[10px] text-slate-400 border-t border-slate-700/60 pt-2 w-full">
                Full directory & awards nominations unlocked
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Profile Completeness Prompt */}
      {profile && (profile.publications_count || 0) === 0 && (profile.citations_count || 0) === 0 && (profile.google_h_index || 0) === 0 && (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-amber-950">Complete Your Academic Metrics</h3>
            <p className="text-xs text-amber-800">
              Your scholar profile is verified, but your publications, citations, and Google h-index are still 0. Update them so you appear accurately in the Scholars Directory and qualify for awards.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('register_scholar')}
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            Update Metrics Now
          </button>
        </div>
      )}

      {/* Metrics Row */}
      {profile && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft-xl text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Citations</span>
              <span className="text-2xl font-black text-slate-900 mt-1 block">
                {profile.citations_count?.toLocaleString()}
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft-xl text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Publications</span>
              <span className="text-2xl font-black text-slate-900 mt-1 block">
                {profile.publications_count}
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft-xl text-center">
              <span className="text-[10px] uppercase font-bold text-azure-600 block">Google H-Index</span>
              <span className="text-2xl font-black text-azure-800 mt-1 block">
                {profile.google_h_index}
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft-xl text-center">
              <span className="text-[10px] font-bold text-amber-600 block tracking-wide">Supervised Ph.D.s</span>
              <span className="text-2xl font-black text-amber-700 mt-1 block">
                {profile.phd_count}
              </span>
            </div>
          </div>

          <ScholarEmbedBadge
            scholar={profile}
            onOpenPublicProfile={(slug) => setActiveTab('scholar', slug)}
          />
        </div>
      )}

      {/* Sponsored Initiatives & Partner Announcements Carousel */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-coral-500 animate-pulse"></span>
            <span>Sponsored Academic Opportunities & Research Grants</span>
          </span>
          <span className="text-[11px] text-slate-400 font-medium">Pan-African Partner Initiatives</span>
        </div>
        <BannerCarousel />
      </div>

      {/* Submitted Applications History (Scholars only) */}
      {!isPartner && (
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-soft-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              My Award Nominations &amp; Review Status
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review status, committee feedback, and evaluation progress for submitted awards.
            </p>
          </div>

          <span className="text-xs font-semibold text-slate-500">
            Entries are private &amp; audit-locked
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading submitted applications...</div>
        ) : myApplications.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <Award className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="text-base font-bold text-slate-700">No Award Nominations Submitted Yet</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Explore the 2027 Academic Award categories and nominate your research achievements for national and continental honours.
            </p>
            <button
              onClick={() => setActiveTab('awards')}
              className="px-5 py-2.5 rounded-xl btn-coral text-white font-bold text-xs shadow-xs"
            >
              Browse 2027 Awards
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {myApplications.map((app) => (
              <div
                key={app.id}
                className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white transition space-y-4 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-md bg-slate-200 text-slate-800">
                        {app.award?.tier}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm">{app.award?.title}</h4>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Submitted on: {new Date(app.submitted_at).toLocaleDateString()}
                    </span>
                  </div>

                  <div>{getStatusBadge(app.status)}</div>
                </div>

                {/* 5-Stage Nomination Lifecycle Progress Stepper */}
                <ApplicationTimelineStepper
                  status={app.status}
                  refereeCount={app.supporting_evidence?.referees?.length || 0}
                />

                {/* Live Referee Tracking Breakdown */}
                <div className="bg-slate-100/70 p-4 rounded-2xl border border-slate-200/80 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <ShieldCheck className="w-4 h-4 text-azure-600" />
                      <h5 className="text-xs font-bold text-slate-800">
                        Independent Referee Tracking & Endorsements
                      </h5>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Standard peer evaluation verification
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {(() => {
                      const evidenceRefs = Array.isArray(app.supporting_evidence?.referees) ? app.supporting_evidence.referees : [];
                      const dbRefs = Array.isArray(app.referees) ? app.referees : [];
                      const merged = new Map();
                      evidenceRefs.forEach((r, i) => {
                        const key = (r.email || '').trim().toLowerCase() || `sub-${i}`;
                        merged.set(key, { name: r.name, email: r.email, status: r.status || 'INVITED' });
                      });
                      dbRefs.forEach((r) => {
                        const key = (r.referee_email || '').trim().toLowerCase() || `db-${r.id}`;
                        const existing = merged.get(key) || {};
                        merged.set(key, {
                          name: r.referee_name || existing.name,
                          email: r.referee_email || existing.email,
                          status: r.status || existing.status || 'INVITED'
                        });
                      });
                      const list = Array.from(merged.values());
                      if (list.length === 0) {
                        return (
                          <p className="col-span-full text-xs text-slate-500 italic py-2">
                            No independent referees recorded on this nomination.
                          </p>
                        );
                      }
                      return list.map((ref, idx) => {
                        const reminderState = remindedReferees[`${app.id}:${ref.email}`];
                        const isSent = reminderState === 'sent';
                        const isSending = reminderState === 'sending';
                        const isEndorsed = ref.status === 'Endorsed' || ref.status === 'SUBMITTED';
                        const statusLabel =
                          ref.status === 'SUBMITTED' || ref.status === 'Endorsed'
                            ? 'Endorsed'
                            : ref.status === 'INVITED'
                            ? 'Invitation Sent'
                            : ref.status || 'Pending';
                        return (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-2 text-xs shadow-2xs"
                          >
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-bold text-slate-400">Referee #{idx + 1}</span>
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  isEndorsed
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {statusLabel}
                                </span>
                              </div>
                              <p className="font-bold text-slate-800 truncate">{ref.name}</p>
                              <p className="text-[11px] text-slate-500 truncate font-mono">{ref.email}</p>
                            </div>

                            {!isEndorsed && ref.email && (
                              <button
                                type="button"
                                onClick={() => handleSendReminder(app.id, ref.email, ref.name)}
                                disabled={isSent || isSending}
                                className={`w-full py-1.5 px-2 rounded-lg text-[10px] font-bold transition flex items-center justify-center space-x-1 ${
                                  isSent
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : reminderState === 'error'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-azure-50 hover:bg-azure-100 text-azure-700 border border-azure-200'
                                }`}
                              >
                                {isSent ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    <span>Reminder Sent</span>
                                  </>
                                ) : isSending ? (
                                  <span>Sending...</span>
                                ) : (
                                  <>
                                    <Send className="w-3 h-3" />
                                    <span>{reminderState === 'error' ? 'Retry Reminder' : 'Send Reminder'}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>

                {/* Admin Feedback Comments if any */}
                {app.admin_comments && (
                  <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-blue-900 space-y-1">
                    <span className="font-bold block">
                      Review Committee Commentary
                    </span>
                    <p className="text-blue-800 leading-relaxed">{app.admin_comments}</p>
                  </div>
                )}

                {/* Action Buttons Row */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                  <button
                    onClick={() => setSelectedDossierApp(app)}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition shadow-xs"
                  >
                    Export Dossier
                  </button>

                  {/* Laureate Certificate Actions if approved */}
                  {(app.status === 'APPROVED' || app.status === 'AWARDED') && (
                    <button
                      onClick={() => setCertModalWinner({
                        ...app,
                        applicant: {
                          email: user.email,
                          profile: user.profile
                        }
                      })}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 transition"
                    >
                      Export Certificate
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Advertiser Campaign Analytics (always shown for Partner accounts, or when Scholar has campaigns) */}
      {(isPartner || myAds.length > 0) && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-soft-xl space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-black text-slate-900">My Ad Campaigns</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review status, scheduled window, impressions, clicks, and CTR for your booked campaigns.
            </p>
            {adActionMessage && (
              <p className="mt-2 text-xs font-semibold text-brand-700">{adActionMessage}</p>
            )}
          </div>

          {myAds.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-sm font-bold text-slate-700">No Campaigns Booked Yet</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Promote your university, grant, conference, or product across the Pan-African Scholars network.
              </p>
              <button
                onClick={goToAdPlacements}
                className="px-5 py-2.5 rounded-xl btn-coral font-bold text-xs shadow-md transition"
              >
                Explore Ad Placements
              </button>
            </div>
          ) : (
          <div className="space-y-3">
            {myAds.map((campaign) => {
              const statusBadge = getCampaignDisplayStatus(campaign);
              return (
                <div
                  key={campaign.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-500">{campaign.campaign_code}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          campaign.payment_status === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {campaign.payment_status === 'PAID' ? 'Paid' : `Pending ($${campaign.amount_usd})`}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {campaign.placement} · {campaign.pricing_tier} (x{campaign.duration_units})
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-sm">{campaign.headline}</h4>
                    {campaign.expires_at && (
                      <p className="text-[11px] text-slate-500">
                        {campaign.pricing_tier === 'HOURLY' &&
                        campaign.daily_start_hour !== null &&
                        campaign.daily_end_hour !== null
                          ? `Window: ${String(campaign.daily_start_hour).padStart(2, '0')}:00–${String(campaign.daily_end_hour).padStart(2, '0')} UTC · `
                          : ''}
                        Active until {new Date(campaign.expires_at).toLocaleDateString('en-GB')}
                      </p>
                    )}
                    {campaign.payment_status !== 'PAID' && campaign.status !== 'REJECTED' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1.5">
                        <button
                          type="button"
                          disabled={payingAdId === campaign.id}
                          onClick={() => handlePayCampaign(campaign)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition disabled:opacity-50"
                        >
                          {payingAdId === campaign.id ? 'Opening Checkout...' : `Pay $${campaign.amount_usd} Online`}
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvoiceAd(campaign)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-[11px] transition"
                        >
                          Pro-Forma Invoice
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-center">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Impressions</span>
                      <span className="font-black text-slate-900">{campaign.impressions_count.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Clicks</span>
                      <span className="font-black text-slate-900">{campaign.clicks_count.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">CTR</span>
                      <span className="font-black text-brand-700">{campaign.ctr_percent}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* Account Security & Password */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-soft-xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center space-x-2.5">
            <Lock className="w-5 h-5 text-slate-700" />
            <div>
              <h2 className="text-lg font-black text-slate-900">Account Security</h2>
              <p className="text-xs text-slate-500">Update your password to invalidate all older active sessions.</p>
            </div>
          </div>
        </div>

        {passwordFeedback.text && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold ${
              passwordFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {passwordFeedback.text}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showCurrentPassword ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500"
              />
              <button
                type="button"
                aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              New Password
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 6 characters"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500"
              />
              <button
                type="button"
                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                onClick={() => setShowNewPassword((prev) => !prev)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={changingPassword}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition disabled:opacity-50"
          >
            {changingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <hr className="border-slate-100 my-4" />

        <form onSubmit={handleRequestEmailChange} className="space-y-4 max-w-md">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Change Sign-In Email</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Current email: <strong>{user.email}</strong>. Your current email stays active until you click the link sent to your new address.
            </p>
          </div>
          {emailChangeFeedback.text && (
            <div className={`p-3 rounded-xl text-xs font-semibold ${
              emailChangeFeedback.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border border-rose-200 text-rose-700'
            }`}>
              {emailChangeFeedback.text}
            </div>
          )}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              New Sign-In Email
            </label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new.email@university.edu"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              Confirm Current Password
            </label>
            <input
              type="password"
              required
              value={emailChangePassword}
              onChange={(e) => setEmailChangePassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500"
            />
          </div>
          <button
            type="submit"
            disabled={changingEmail}
            className="px-5 py-2.5 rounded-xl bg-azure-600 hover:bg-azure-700 text-white font-bold text-xs transition disabled:opacity-50"
          >
            {changingEmail ? 'Sending Confirmation...' : 'Send Email Change Link'}
          </button>
        </form>
      </div>

      {certModalWinner && (
        <LaureateCertificateModal
          winner={certModalWinner}
          onClose={() => setCertModalWinner(null)}
        />
      )}

      {selectedDossierApp && (
        <NominationDossierModal
          app={selectedDossierApp}
          profile={user.profile}
          userEmail={user.email}
          onClose={() => setSelectedDossierApp(null)}
        />
      )}

      {invoiceAd && (
        <ProFormaInvoiceModal
          onClose={() => setInvoiceAd(null)}
          initialTier={invoiceAd.pricing_tier}
          initialUnits={invoiceAd.duration_units}
          initialCompany={invoiceAd.business_name}
          initialContact={user.profile ? `${user.profile.first_name} ${user.profile.surname}` : user.email}
          initialEmail={user.email}
          initialInvoiceNo={invoiceAd.campaign_code ? `INV-${invoiceAd.campaign_code}` : undefined}
        />
      )}
    </div>
  );
}
