import React, { useState } from 'react';
import { Lock, Mail, AlertCircle, ArrowRight, KeyRound, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import api from '../services/api';

export default function AdminLoginPage() {
  const { login } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setForgotSuccess('');
    setLoading(true);

    try {
      if (forgotMode) {
        const res = await api.post('/auth/forgot-password', { email });
        setForgotSuccess(res.data?.message || 'If an account exists for that email, a reset link has been sent.');
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Login failed. Invalid administrator credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handlePrefillAdmin = () => {
    setEmail('admin@africanscholar.org');
    setPassword('AdminPass123!');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl p-8 shadow-soft-xl space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <img
            src="/logo-portrait.png"
            alt="Pan-African Scholars"
            width="180"
            height="175"
            className="h-28 w-auto mx-auto object-contain"
          />
          <h1 className="text-base font-bold text-slate-900">Admin Portal</h1>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            Sign in to manage scholar registries, awards, and reviews.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {forgotSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{forgotSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Admin Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@panafricanscholars.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-hidden focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          </div>

          {!forgotMode && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Secure Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setError('');
                    setForgotSuccess('');
                  }}
                  className="text-[11px] font-semibold text-brand-600 hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-hidden focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-3 p-0.5 text-slate-400 hover:text-slate-600 transition"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-700 hover:to-indigo-700 text-white font-bold text-sm shadow-lg shadow-brand-500/20 transition flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <span>
              {loading
                ? (forgotMode ? 'Sending...' : 'Authenticating...')
                : (forgotMode ? 'Send Password Reset Link' : 'Sign In as Administrator')}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {forgotMode && (
            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError('');
                setForgotSuccess('');
              }}
              className="w-full text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Back to Admin Sign In
            </button>
          )}
        </form>

        {/* Demo Fast-Login (local dev only) */}
        {import.meta.env.DEV && (
          <div className="pt-4 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={handlePrefillAdmin}
              className="text-xs font-semibold text-brand-700 hover:text-brand-800 bg-brand-50 border border-brand-200 px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5 text-brand-700" />
              <span>Fill Demo Admin Credentials</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
