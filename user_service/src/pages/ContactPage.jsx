import React, { useState } from 'react';
import { Mail, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../utils/analytics';

const CATEGORIES = [
  'General Inquiry',
  'Scholar Profile Verification',
  'Award Nomination Support',
  'Sponsorship & Advertising',
  'Technical Support'
];

export default function ContactPage() {
  const { user } = useAuth();
  const initialName = user?.profile
    ? `${user.profile.title || ''} ${user.profile.first_name || ''} ${user.profile.surname || ''}`.trim()
    : '';

  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const res = await api.post('/contact', {
        name,
        email,
        category,
        subject,
        message,
        website
      });
      if (res.data?.success) {
        trackEvent('contact_form_submit', { category });
        setSuccess(res.data.message || 'Your message has been sent.');
        setSubject('');
        setMessage('');
      } else {
        setError(res.data?.message || 'Unable to send message.');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to send message right now. Please email support@panafricanscholars.com.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Contact &amp; Support
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Reach our editorial, verification, and partnerships team directly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-slate-900 font-bold text-sm">
            <Mail className="w-4 h-4 text-coral-600 shrink-0" />
            <span>Direct Email</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Prefer your own email app? Write to us directly and our team will reply to your address.
          </p>
          <div className="space-y-3 pt-1">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                General &amp; Partnerships
              </span>
              <a
                href="mailto:info@panafricanscholars.com"
                className="inline-block text-sm font-bold text-azure-700 hover:underline break-all"
              >
                info@panafricanscholars.com
              </a>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Scholar &amp; Technical Support
              </span>
              <a
                href="mailto:support@panafricanscholars.com"
                className="inline-block text-sm font-bold text-azure-700 hover:underline break-all"
              >
                support@panafricanscholars.com
              </a>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="md:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-soft-xl"
        >
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          {/* Honeypot */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-2 focus:ring-azure-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                maxLength={200}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@institution.edu"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-2 focus:ring-azure-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Topic</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-hidden focus:border-azure-500 focus:ring-2 focus:ring-azure-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                maxLength={160}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief subject"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-2 focus:ring-azure-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message *</label>
            <textarea
              rows={5}
              required
              minLength={10}
              maxLength={5000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help?"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-azure-500 focus:ring-2 focus:ring-azure-100"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl btn-coral text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Sending...' : 'Send Message'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
