import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  Lock,
  AlertCircle,
  ArrowRight,
  User,
  Building2,
  MapPin,
  BookOpen,
  Phone,
  CheckCircle2,
  Eye,
  EyeOff
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  AFRICAN_COUNTRIES,
  DIASPORA_COUNTRIES,
  isAfricanCountry,
  fetchUniversitiesByCountry
} from '../utils/africanData';
import { trackEvent } from '../utils/analytics';

const INITIAL_REGISTER_STATE = {
  title: 'Dr',
  highest_degree: 'PhD',
  gender: 'Male',
  first_name: '',
  surname: '',
  nationality: 'Nigeria',
  residence_country: 'Nigeria',
  country: 'Nigeria',
  city: '',
  university_name: '',
  discipline: '',
  phone: ''
};

export default function AuthModal({ setActiveTab }) {
  const { authModalOpen, authMode, closeAuth, login, register, openAuth } = useAuth();
  const [accountType, setAccountType] = useState('SCHOLAR');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileFields, setProfileFields] = useState(INITIAL_REGISTER_STATE);
  const [universities, setUniversities] = useState([]);
  const [loadingUniversities, setLoadingUniversities] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [verificationPendingEmail, setVerificationPendingEmail] = useState('');
  const [verificationMsg, setVerificationMsg] = useState('');
  const [fixEmailMode, setFixEmailMode] = useState(false);
  const [fixLookupBy, setFixLookupBy] = useState('old_email'); // 'old_email' | 'identity'
  const [fixOldEmail, setFixOldEmail] = useState('');
  const [fixFirstName, setFixFirstName] = useState('');
  const [fixSurname, setFixSurname] = useState('');
  const [fixUniversity, setFixUniversity] = useState('');
  const [fixPhone, setFixPhone] = useState('');
  const [fixPassword, setFixPassword] = useState('');
  const [fixNewEmail, setFixNewEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Close modal when Escape key is pressed
  useEffect(() => {
    if (!authModalOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeAuth();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authModalOpen, closeAuth]);

  // Reset transient errors when switching between login and register
  useEffect(() => {
    setError('');
    setForgotMode(false);
    setForgotSuccess('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setAccountType('SCHOLAR');
  }, [authMode, authModalOpen]);

  // Fetch university suggestions when country changes in register mode
  useEffect(() => {
    if (!authModalOpen || authMode !== 'register' || accountType !== 'SCHOLAR' || !profileFields.country) return;
    let isMounted = true;
    setLoadingUniversities(true);
    fetchUniversitiesByCountry(profileFields.country)
      .then((list) => {
        if (isMounted) {
          setUniversities(list || []);
          setLoadingUniversities(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoadingUniversities(false);
      });
    return () => {
      isMounted = false;
    };
  }, [authModalOpen, authMode, accountType, profileFields.country]);

  if (!authModalOpen) return null;

  const isRegister = authMode === 'register';

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setProfileFields((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setAccountType('SCHOLAR');
    setOrganizationName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setProfileFields(INITIAL_REGISTER_STATE);
    setError('');
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setForgotSuccess('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setForgotSuccess(
        res.data?.message || 'If an account exists for that email address, a password reset link has been sent.'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to process request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isRegister) {
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please verify and try again.');
        return;
      }
    }

    setLoading(true);

    try {
      if (!isRegister) {
        await login(email, password);
        trackEvent('login', { method: 'email' });
        closeAuth();
        resetForm();
      } else {
        const payload = accountType === 'PARTNER'
          ? { email, password, account_type: 'PARTNER', organization_name: organizationName }
          : { email, password, account_type: 'SCHOLAR', ...profileFields };
        const regRes = await register(payload);
        trackEvent('sign_up', { method: 'email', account_type: accountType });
        if (regRes?.requires_verification) {
          setVerificationPendingEmail(regRes.email || email);
          setFixOldEmail(regRes.email || email);
          setVerificationMsg(regRes.message || `We sent a verification link to ${regRes.email || email}.`);
          setFixEmailMode(false);
        } else {
          closeAuth();
          resetForm();
          if (setActiveTab) {
            setActiveTab(accountType === 'PARTNER' ? 'dashboard' : 'register_scholar');
          }
        }
      }
    } catch (err) {
      if (err.requiresVerification) {
        setVerificationPendingEmail(err.verificationEmail || email || 'unverified');
        setFixOldEmail(err.verificationEmail || email || '');
        setVerificationMsg(err.message);
        setError('');
      } else {
        setError(err.message || 'Authentication failed. Please check credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    const targetEmail = verificationPendingEmail && verificationPendingEmail !== 'unverified'
      ? verificationPendingEmail
      : email;
    if (!targetEmail) {
      setError('Enter your registered email address first.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/resend-verification', { email: targetEmail });
      setVerificationMsg(res.data?.message || 'Verification link resent.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to resend verification email.');
    } finally {
      setLoading(false);
    }
  };

  const handleFixUnverifiedEmail = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = {
        password: fixPassword,
        new_email: fixNewEmail,
        ...(fixLookupBy === 'old_email'
          ? { old_email: fixOldEmail }
          : {
              first_name: fixFirstName,
              surname: fixSurname,
              university_name: fixUniversity,
              phone: fixPhone
            })
      };
      const res = await api.post('/auth/fix-unverified-email', payload);
      if (res.data?.success) {
        setVerificationPendingEmail(res.data.email);
        setFixOldEmail(res.data.email);
        setEmail(res.data.email);
        setFixNewEmail('');
        setFixPassword('');
        setFixEmailMode(false);
        setVerificationMsg(res.data.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update email. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const handlePrefillScholar = () => {
    setEmail('prof.adebayo@ui.edu.ng');
    setPassword('ScholarPass123!');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div
        className={`relative w-full ${
          isRegister && accountType === 'SCHOLAR' ? 'max-w-2xl' : 'max-w-md'
        } max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-100 my-auto transition-all`}
      >
        {/* Header decoration */}
        <div className="hero-solid-bg bg-dot-pattern p-6 text-white text-center relative">
          <button
            type="button"
            aria-label="Close authentication modal"
            onClick={closeAuth}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src="/logo-mark-white.svg"
            alt="Pan-African Scholars emblem"
            width="56"
            height="56"
            className="w-14 h-14 mx-auto mb-3 object-contain"
          />
          <h3 className="text-xl font-bold">
            {forgotMode
              ? 'Reset Password'
              : isRegister
              ? 'Join Pan-African Scholars'
              : 'Scholar Portal Login'}
          </h3>
          <p className="text-xs text-coral-200 mt-1">
            {forgotMode
              ? 'Enter your email address to receive a password reset link'
              : isRegister
              ? accountType === 'PARTNER'
                ? 'Create a Partner account to book and manage advertisement campaigns'
                : 'Create your verified faculty account, then complete your research & citation metrics'
              : 'Access your academic profile, nominations, or partner campaigns'}
          </p>
        </div>

        {/* Form Body */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {forgotSuccess && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start space-x-2 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{forgotSuccess}</span>
            </div>
          )}

          {verificationPendingEmail ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-azure-50 border border-azure-200 text-xs text-azure-950 space-y-2">
                <div className="font-extrabold text-sm flex items-center gap-2 text-azure-900">
                  <Mail className="w-4 h-4 text-azure-600" />
                  <span>Verify Your Email Address</span>
                </div>
                <p className="leading-relaxed">
                  {verificationMsg || `Please check ${verificationPendingEmail} and click the verification link before signing in.`}
                </p>
              </div>

              {!fixEmailMode ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleResendVerification}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    {loading ? 'Sending...' : 'Resend Verification Email'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFixEmailMode(true);
                      setError('');
                    }}
                    className="w-full py-2.5 px-4 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition"
                  >
                    Entered Wrong Email? Fix It Here
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVerificationPendingEmail('');
                      setVerificationMsg('');
                      openAuth('login');
                    }}
                    className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Back to Sign In
                  </button>
                </div>
              ) : (
                <form onSubmit={handleFixUnverifiedEmail} className="space-y-3 border border-slate-200 rounded-2xl p-4 bg-slate-50/70">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800">Correct Registration Email</span>
                    <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setFixLookupBy('old_email')}
                        className={`px-2 py-1 rounded-md ${fixLookupBy === 'old_email' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                      >
                        I know old email
                      </button>
                      <button
                        type="button"
                        onClick={() => setFixLookupBy('identity')}
                        className={`px-2 py-1 rounded-md ${fixLookupBy === 'identity' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                      >
                        Forgot old email
                      </button>
                    </div>
                  </div>

                  {fixLookupBy === 'old_email' ? (
                    <input
                      type="email"
                      required
                      value={fixOldEmail}
                      onChange={(e) => setFixOldEmail(e.target.value)}
                      placeholder="Wrong email entered during registration"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={fixPhone}
                        onChange={(e) => setFixPhone(e.target.value)}
                        placeholder="Phone number (or leave blank and fill Name + University)"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={fixFirstName}
                          onChange={(e) => setFixFirstName(e.target.value)}
                          placeholder="First name"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={fixSurname}
                          onChange={(e) => setFixSurname(e.target.value)}
                          placeholder="Surname"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={fixUniversity}
                        onChange={(e) => setFixUniversity(e.target.value)}
                        placeholder="University name"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  )}

                  <input
                    type="password"
                    required
                    value={fixPassword}
                    onChange={(e) => setFixPassword(e.target.value)}
                    placeholder="Password you used during registration"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={fixNewEmail}
                    onChange={(e) => setFixNewEmail(e.target.value)}
                    placeholder="Your correct email address"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  />

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                    >
                      {loading ? 'Updating...' : 'Update & Send Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFixEmailMode(false)}
                      className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : forgotMode ? (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Account Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. prof.name@university.edu"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl btn-coral font-semibold text-sm shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setError('');
                    setForgotSuccess('');
                  }}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setAccountType('SCHOLAR');
                    setError('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition ${
                    accountType === 'SCHOLAR'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Scholar / Faculty
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountType('PARTNER');
                    setError('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition ${
                    accountType === 'PARTNER'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Partner / Advertiser
                </button>
              </div>
            )}
            {isRegister && accountType === 'PARTNER' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Organization / Brand Name (Optional)
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="e.g. Horizon Grants / University Press"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                  />
                </div>
              </div>
            )}
            {isRegister && accountType === 'SCHOLAR' && (
              <>
                {/* Academic Identity */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Academic Title *
                    </label>
                    <select
                      name="title"
                      required
                      value={profileFields.title}
                      onChange={handleFieldChange}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                    >
                      <option value="Dr">Dr.</option>
                      <option value="Associate Prof">Reader / Assoc. Prof.</option>
                      <option value="Full Prof">Professor</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Highest Degree *
                    </label>
                    <select
                      name="highest_degree"
                      required
                      value={profileFields.highest_degree}
                      onChange={handleFieldChange}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                    >
                      <option value="PhD">PhD</option>
                      <option value="DSc">DSc</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Gender *
                    </label>
                    <select
                      name="gender"
                      required
                      value={profileFields.gender}
                      onChange={handleFieldChange}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      First Name *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        name="first_name"
                        required
                        value={profileFields.first_name}
                        onChange={handleFieldChange}
                        placeholder="e.g. Babajide"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Surname *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        name="surname"
                        required
                        value={profileFields.surname}
                        onChange={handleFieldChange}
                        placeholder="e.g. Adebayo"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Institution & Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Country of Origin / Native Country *
                    </label>
                    <select
                      name="nationality"
                      required
                      value={profileFields.nationality}
                      onChange={handleFieldChange}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                    >
                      {AFRICAN_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Country of Residence *
                    </label>
                    <select
                      name="residence_country"
                      required
                      value={profileFields.residence_country}
                      onChange={handleFieldChange}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                    >
                      <optgroup label="African Countries">
                        {AFRICAN_COUNTRIES.map((c) => (
                          <option key={`res-af-${c}`} value={c}>{c}</option>
                        ))}
                      </optgroup>
                      <optgroup label="Diaspora / Global Countries">
                        {DIASPORA_COUNTRIES.map((c) => (
                          <option key={`res-gl-${c}`} value={c}>{c}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      University Country *
                    </label>
                    <select
                      name="country"
                      required
                      value={profileFields.country}
                      onChange={handleFieldChange}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                    >
                      <optgroup label="African Countries">
                        {AFRICAN_COUNTRIES.map((c) => (
                          <option key={`uni-af-${c}`} value={c}>{c}</option>
                        ))}
                      </optgroup>
                      <optgroup label="Diaspora / Non-African Universities">
                        {DIASPORA_COUNTRIES.map((c) => (
                          <option key={`uni-gl-${c}`} value={c}>{c}</option>
                        ))}
                      </optgroup>
                    </select>
                    {!isAfricanCountry(profileFields.country) && (
                      <p className="text-[11px] text-amber-700 font-semibold mt-1">
                        Non-African university scholars are only qualified for Global Awards.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      City *
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        name="city"
                        required
                        value={profileFields.city}
                        onChange={handleFieldChange}
                        placeholder="e.g. Ibadan / Nairobi / Accra"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                      University / Affiliated Institution *
                    </label>
                    {loadingUniversities && (
                      <span className="text-[10px] text-azure-600 font-semibold animate-pulse">
                        Loading universities...
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      list="auth-universities-list"
                      type="text"
                      name="university_name"
                      required
                      value={profileFields.university_name}
                      onChange={handleFieldChange}
                      placeholder={`Select or type university in ${profileFields.country}...`}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                    />
                    <datalist id="auth-universities-list">
                      {universities.map((u, idx) => (
                        <option key={idx} value={u} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Academic Discipline / Faculty *
                    </label>
                    <div className="relative">
                      <BookOpen className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        name="discipline"
                        required
                        value={profileFields.discipline}
                        onChange={handleFieldChange}
                        placeholder="e.g. Mechanical Engineering"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Phone Number (Optional)
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="tel"
                        name="phone"
                        value={profileFields.phone}
                        onChange={handleFieldChange}
                        placeholder="e.g. +234 800 000 0000"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Account Email */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Official Institutional Email {isRegister ? '*' : ''}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. prof.name@university.edu"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                />
              </div>
            </div>

            {/* Password & Confirm Password */}
            <div className={`grid grid-cols-1 ${isRegister ? 'sm:grid-cols-2' : ''} gap-3`}>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                    Password {isRegister ? '*' : ''}
                  </label>
                  {!isRegister && (
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setForgotSuccess('');
                        setForgotMode(true);
                      }}
                      className="text-[11px] font-semibold text-azure-600 hover:text-azure-700 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={isRegister ? 6 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isRegister ? 'Min. 6 characters' : '••••••••'}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 transition"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isRegister && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-3 focus:ring-azure-100 transition"
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 transition"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl btn-coral font-semibold text-sm shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>
                {loading
                  ? 'Processing...'
                  : isRegister
                  ? accountType === 'PARTNER'
                    ? 'Create Partner Account'
                    : 'Create Scholar Account & Continue'
                  : 'Sign In'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
          )}

          {/* Legal Note */}
          <p className="mt-3 text-[11px] text-center text-slate-500 leading-snug">
            By continuing, you agree to Pan-African Scholars’{' '}
            <button
              type="button"
              onClick={() => {
                closeAuth();
                if (setActiveTab) setActiveTab('terms');
              }}
              className="text-slate-700 underline hover:text-coral-600 font-semibold"
            >
              Terms & Conditions
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => {
                closeAuth();
                if (setActiveTab) setActiveTab('privacy');
              }}
              className="text-slate-700 underline hover:text-azure-600 font-semibold"
            >
              Privacy Policy
            </button>
            .
          </p>

          {/* Mode Switcher */}
          <div className="mt-4 text-center text-xs text-slate-500">
            {!isRegister ? (
              <p>
                Not registered yet?{' '}
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="font-bold text-azure-600 hover:text-azure-700 underline"
                >
                  Create an account
                </button>
              </p>
            ) : (
              <p>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="font-bold text-azure-600 hover:text-azure-700 underline"
                >
                  Sign in here
                </button>
              </p>
            )}
          </div>

          {/* Quick Demo Pre-fill for local dev testing only */}
          {import.meta.env.DEV && !isRegister && (
            <div className="mt-4 pt-4 border-t border-slate-100 text-center">
              <button
                type="button"
                onClick={handlePrefillScholar}
                className="text-[11px] font-medium text-slate-500 hover:text-azure-600 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 transition inline-flex items-center"
              >
                <span>Prefill Sample Scholar (Prof. Adebayo)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
