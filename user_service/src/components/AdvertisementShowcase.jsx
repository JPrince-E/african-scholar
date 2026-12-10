import React, { useState, useEffect } from 'react';
import {
  Megaphone,
  CheckCircle2,
  ArrowRight,
  X,
  CreditCard,
  Eye,
  AlertCircle,
  Lock,
  Upload,
  Search,
  BarChart3,
  Clock,
  FileText
} from 'lucide-react';
import api from '../services/api';
import ProFormaInvoiceModal from './ProFormaInvoiceModal';
import { ensurePaystackLoaded } from '../utils/paystack';
import { trackEvent } from '../utils/analytics';
import { compressAvatarFile, optimizeUnsplashUrl } from '../utils/avatar';
import { trackAdImpressionOnce, trackAdClick } from '../utils/adTracking';

const AD_PRICING_PLANS = [
  {
    tier: 'HOURLY',
    name: 'Hourly Spotlight',
    price: '$2',
    priceNumber: 2,
    unit: '/ hour',
    unitLabel: 'hour',
    maxUnits: 24,
    subtitle: 'Run during your exact target UTC hours each day',
    bestFor: 'Webinars, keynote sessions & timed deadlines',
    popular: false,
    features: [
      'Pick daily UTC start & end hours (1–24 hrs)',
      'Choose Hero Billboard, Sidebar, or Directory Feed',
      'Custom banner upload or direct image URL',
      'Live impressions, clicks & CTR tracking code'
    ]
  },
  {
    tier: 'DAILY',
    name: 'Daily Showcase',
    price: '$15',
    priceNumber: 15,
    unit: '/ 24 hrs',
    unitLabel: 'day',
    maxUnits: 30,
    subtitle: 'Full 24-hour continuous multi-day display',
    bestFor: 'Conferences, calls for papers & workshops',
    popular: false,
    features: [
      'Book 1 to 30 continuous 24-hour cycles',
      'Eligible for Hero, Directory Sidebar, or Feed',
      'Automatic start & expiration schedule on approval',
      'Live impressions, clicks & CTR tracking code'
    ]
  },
  {
    tier: 'WEEKLY',
    name: 'Weekly Campaign',
    price: '$80',
    priceNumber: 80,
    unit: '/ 7 days',
    unitLabel: 'week',
    maxUnits: 12,
    subtitle: '7 days continuous placement across selected slot',
    bestFor: 'Grant calls, academic books & fellowship announcements',
    popular: false,
    features: [
      'Book 1 to 12 consecutive 7-day weeks',
      'Featured in Hero, Directory Sidebar, or Feed slot',
      'Pro-Forma Invoice & Paystack instant settlement',
      'Live impressions, clicks & CTR tracking code'
    ]
  },
  {
    tier: 'MONTHLY',
    name: 'Monthly Premium',
    price: '$250',
    priceNumber: 250,
    unit: '/ 30 days',
    unitLabel: 'month',
    maxUnits: 12,
    subtitle: '30 days flagship rotation + priority review queue',
    bestFor: 'EdTech platforms, publishers & research institutions',
    popular: true,
    features: [
      'Book 1 to 12 consecutive 30-day cycles',
      'Priority position in the Admin Editorial Review queue',
      'High-res banner upload + direct destination link',
      'Real-time impressions, clicks & CTR analytics'
    ]
  },
  {
    tier: 'YEARLY',
    name: 'Annual Partner',
    price: '$2,400',
    priceNumber: 2400,
    unit: '/ 365 days',
    unitLabel: 'year',
    maxUnits: 5,
    subtitle: '365 days uninterrupted continental visibility',
    bestFor: 'Universities, research councils & corporate partners',
    popular: false,
    features: [
      'Book 1 to 5 continuous 365-day annual terms',
      'Priority Admin Review queue & Pro-Forma invoicing',
      'Hero Billboard, Directory Sidebar, or Feed placement',
      'Year-round live impressions, clicks & CTR reporting'
    ]
  }
];

const PLACEMENT_LABELS = {
  HERO_BANNER: 'Hero Billboard Banner',
  SIDEBAR: 'Directory Sticky Sidebar',
  DIRECTORY_FEED: 'Scholar Directory Feed'
};

const SAMPLE_BANNERS = [
  'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=720&auto=format&fit=crop&q=70&fm=webp',
  'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=720&auto=format&fit=crop&q=70&fm=webp',
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=720&auto=format&fit=crop&q=70&fm=webp',
  'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=720&auto=format&fit=crop&q=70&fm=webp'
];

const formatHourUtc = (h) => `${String(h).padStart(2, '0')}:00 UTC`;

export default function AdvertisementShowcase() {
  const [activeAds, setActiveAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [modalStep, setModalStep] = useState('FORM'); // 'FORM' | 'PAYMENT' | 'SUCCESS'
  const [errorMsg, setErrorMsg] = useState('');
  const [paystackConfig, setPaystackConfig] = useState(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  // Campaign tracker state
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [trackerCode, setTrackerCode] = useState('');
  const [trackerLoading, setTrackerLoading] = useState(false);
  const [trackerError, setTrackerError] = useState('');
  const [trackedCampaign, setTrackedCampaign] = useState(null);

  const [formData, setFormData] = useState({
    business_name: '',
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    headline: '',
    description: '',
    banner_image_url: SAMPLE_BANNERS[0],
    target_url: '',
    placement: 'HERO_BANNER',
    pricing_tier: 'MONTHLY',
    duration_units: 1,
    daily_start_hour: 9,
    daily_end_hour: 15
  });

  const [submittedAd, setSubmittedAd] = useState(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (modalOpen) setModalOpen(false);
        if (invoiceModalOpen) setInvoiceModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, invoiceModalOpen]);

  const fetchActiveAds = async () => {
    try {
      const res = await api.get('/advertisements/active');
      if (res.data?.success && Array.isArray(res.data.advertisements)) {
        setActiveAds(res.data.advertisements);
      }
    } catch (err) {
      console.warn('Could not fetch active ads:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveAds();
    api
      .get('/payments/config')
      .then((res) => {
        if (res.data?.success) setPaystackConfig(res.data);
      })
      .catch(() => {});
  }, []);

  // Track real views when approved active campaigns are visible here
  useEffect(() => {
    activeAds.forEach((ad) => {
      if (ad?.id) trackAdImpressionOnce(ad.id);
    });
  }, [activeAds]);

  const selectedPlanObj = AD_PRICING_PLANS.find((p) => p.tier === formData.pricing_tier) || AD_PRICING_PLANS[3];
  const exchangeRate = paystackConfig?.exchange_rate || 1500;

  const effectiveUnits =
    formData.pricing_tier === 'HOURLY'
      ? Math.max(1, (Number(formData.daily_end_hour) || 15) - (Number(formData.daily_start_hour) || 9))
      : Math.min(selectedPlanObj.maxUnits, Math.max(1, Number(formData.duration_units) || 1));

  const calculatedTotalUsd = Number((selectedPlanObj.priceNumber * effectiveUnits).toFixed(2));
  const calculatedTotalNgn = Math.round(calculatedTotalUsd * exchangeRate);

  const handleOpenModal = (tier = 'MONTHLY') => {
    const plan = AD_PRICING_PLANS.find((p) => p.tier === tier) || AD_PRICING_PLANS[3];
    setFormData((prev) => ({
      ...prev,
      pricing_tier: plan.tier,
      duration_units: plan.tier === 'HOURLY' ? Math.max(1, prev.daily_end_hour - prev.daily_start_hour) : 1
    }));
    setErrorMsg('');
    setModalStep('FORM');
    setSubmittedAd(null);
    setModalOpen(true);
  };

  const handleBannerUpload = async (e) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploadingBanner(true);
    setErrorMsg('');
    try {
      const { file: optimizedFile } = await compressAvatarFile(rawFile, { maxSize: 1200, quality: 0.84 });
      const payload = new FormData();
      payload.append('file', optimizedFile);
      const res = await api.post('/advertisements/upload-banner', payload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data?.success && res.data.file_url) {
        setFormData((prev) => ({ ...prev, banner_image_url: res.data.file_url }));
      } else {
        setErrorMsg(res.data?.message || 'Banner upload failed. You can paste a direct image URL instead.');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Banner upload failed. Please use JPG, PNG, or WebP under 10 MB.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleProceedToPayment = (e) => {
    e.preventDefault();
    if (!formData.business_name || !formData.contact_email || !formData.headline || !formData.banner_image_url) {
      setErrorMsg('Please fill in all required fields (Business Name, Email, Headline, Banner Image).');
      return;
    }
    if (formData.pricing_tier === 'HOURLY' && formData.daily_end_hour <= formData.daily_start_hour) {
      setErrorMsg('End hour must be later than Start hour for Hourly Spotlight bookings.');
      return;
    }
    setErrorMsg('');
    setModalStep('PAYMENT');
  };

  const completeAdSubmission = async (paymentRef = '') => {
    setSubmitting(true);
    try {
      const res = await api.post('/advertisements/apply', {
        ...formData,
        duration_units: effectiveUnits,
        daily_start_hour: formData.pricing_tier === 'HOURLY' ? formData.daily_start_hour : null,
        daily_end_hour: formData.pricing_tier === 'HOURLY' ? formData.daily_end_hour : null,
        payment_reference: paymentRef || `INVOICE_${Date.now()}`
      });

      if (res.data?.success) {
        trackEvent('ad_booking_submit', {
          tier: formData.pricing_tier,
          placement: formData.placement,
          units: effectiveUnits,
          value: calculatedTotalUsd
        });
        setSubmittedAd(res.data.advertisement);
        setModalStep('SUCCESS');
      } else {
        throw new Error(res.data?.message || 'Failed to submit advertisement application');
      }
    } catch (err) {
      console.error('Submission failed:', err);
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to submit advertisement application.');
    } finally {
      setSubmitting(false);
      setProcessingPayment(false);
    }
  };

  const handlePayWithPaystack = async () => {
    setProcessingPayment(true);
    setErrorMsg('');
    trackEvent('begin_checkout', {
      currency: 'USD',
      value: calculatedTotalUsd,
      item_name: `${formData.pricing_tier} (${effectiveUnits}x)`
    });

    try {
      const initRes = await api.post('/payments/initialize', {
        email: formData.contact_email,
        amount: calculatedTotalUsd,
        currency: 'USD',
        purpose: 'ADVERTISEMENT',
        metadata: {
          business_name: formData.business_name,
          pricing_tier: formData.pricing_tier,
          duration_units: effectiveUnits,
          placement: formData.placement
        }
      });

      if (!initRes.data?.success) {
        throw new Error(initRes.data?.message || 'Payment initialization failed');
      }

      const { reference, publicKey, authorization_url, amount_ngn } = initRes.data;
      await ensurePaystackLoaded();

      if (window.PaystackPop && publicKey) {
        const handler = window.PaystackPop.setup({
          key: publicKey,
          email: formData.contact_email,
          amount: Math.round((amount_ngn || calculatedTotalNgn) * 100),
          currency: 'NGN',
          ref: reference,
          metadata: {
            custom_fields: [
              { display_name: 'Business', variable_name: 'business', value: formData.business_name },
              { display_name: 'Plan', variable_name: 'tier', value: `${formData.pricing_tier} x${effectiveUnits}` },
              { display_name: 'USD Amount', variable_name: 'usd', value: `$${calculatedTotalUsd}` }
            ]
          },
          callback: function (response) {
            const paidRef = response?.reference || reference;
            completeAdSubmission(paidRef);
          },
          onClose: function () {
            setProcessingPayment(false);
          }
        });
        handler.openIframe();
      } else if (authorization_url) {
        window.open(authorization_url, '_blank', 'noopener,noreferrer');
        await completeAdSubmission(reference);
      } else {
        setErrorMsg('Paystack checkout is unavailable right now. Please submit with a Pro-Forma Invoice below.');
        setProcessingPayment(false);
      }
    } catch (err) {
      console.error('Payment error:', err);
      setErrorMsg(err.response?.data?.message || err.message || 'Payment processing failed. Please retry or use Pro-Forma Invoice.');
      setProcessingPayment(false);
    }
  };

  const handleTrackCampaign = async (e, explicitCode = null) => {
    if (e) e.preventDefault();
    const lookupCode = (explicitCode || trackerCode).trim().toUpperCase();
    if (!lookupCode) {
      setTrackerError('Enter your Campaign Code (for example, PAS-AD-0001).');
      return;
    }

    setTrackerLoading(true);
    setTrackerError('');
    setTrackedCampaign(null);
    try {
      const res = await api.get(`/advertisements/track?code=${encodeURIComponent(lookupCode)}`);
      if (res.data?.success && res.data.campaign) {
        setTrackedCampaign(res.data.campaign);
      } else {
        setTrackerError(res.data?.message || 'Campaign not found.');
      }
    } catch (err) {
      setTrackerError(err.response?.data?.message || `No campaign found with code "${lookupCode}".`);
    } finally {
      setTrackerLoading(false);
    }
  };

  return (
    <section className="space-y-10 pt-2 pb-10" id="advertisements-section">
      {/* Section Header + Quick Action Tools */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          Promote Your Business, Products &amp; Grants
        </h2>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          Reach university professors, doctoral researchers, and academic institutions across Africa in the Hero Billboard, Directory Sidebar, or Directory Feed.
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setTrackerOpen((prev) => !prev)}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5"
          >
            <BarChart3 className="w-3.5 h-3.5 text-brand-600" />
            <span>{trackerOpen ? 'Hide Campaign Tracker' : 'Track Existing Campaign'}</span>
          </button>

          <button
            type="button"
            onClick={() => setInvoiceModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-coral-600" />
            <span>Generate Pro-Forma Invoice</span>
          </button>
        </div>
      </div>

      {/* Live Campaign Status & Analytics Tracker */}
      {trackerOpen && (
        <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 p-6 shadow-soft-xl space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Campaign Status &amp; Analytics Tracker</h3>
              <p className="text-xs text-slate-500">
                Check approval status, active schedule window, impressions, clicks, and CTR using your Campaign Code.
              </p>
            </div>
          </div>

          <form onSubmit={handleTrackCampaign} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={trackerCode}
                onChange={(e) => setTrackerCode(e.target.value)}
                placeholder="Enter Campaign Code (e.g. PAS-AD-0001)"
                className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono uppercase text-slate-900 focus:outline-hidden focus:border-brand-500"
              />
            </div>
            <button
              type="submit"
              disabled={trackerLoading}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shrink-0 disabled:opacity-60"
            >
              {trackerLoading ? 'Checking...' : 'Check Status'}
            </button>
          </form>

          {trackerError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{trackerError}</span>
            </div>
          )}

          {trackedCampaign && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <span className="font-mono text-[11px] font-bold text-slate-500 block">
                    {trackedCampaign.campaign_code} • {PLACEMENT_LABELS[trackedCampaign.placement] || trackedCampaign.placement}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 mt-0.5">{trackedCampaign.headline}</h4>
                  <p className="text-[11px] text-slate-600">{trackedCampaign.business_name}</p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    trackedCampaign.currently_serving
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : trackedCampaign.status === 'PENDING_REVIEW'
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {trackedCampaign.currently_serving
                    ? 'Live Now'
                    : trackedCampaign.status === 'PENDING_REVIEW'
                    ? 'Pending Admin Review'
                    : trackedCampaign.status}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-white rounded-xl p-3 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Impressions</span>
                  <span className="text-lg font-black text-slate-900">{trackedCampaign.impressions_count.toLocaleString()}</span>
                </div>
                <div className="bg-white rounded-xl p-3 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Clicks</span>
                  <span className="text-lg font-black text-slate-900">{trackedCampaign.clicks_count.toLocaleString()}</span>
                </div>
                <div className="bg-white rounded-xl p-3 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">CTR</span>
                  <span className="text-lg font-black text-brand-700">{trackedCampaign.ctr_percent}%</span>
                </div>
                <div className="bg-white rounded-xl p-3 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Payment</span>
                  <span className="text-sm font-black text-slate-900 mt-1 block">
                    ${trackedCampaign.amount_usd} ({trackedCampaign.payment_status})
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 pt-1">
                <span>
                  Plan: <strong>{trackedCampaign.pricing_tier}</strong> (x{trackedCampaign.duration_units})
                  {trackedCampaign.daily_start_hour !== null && trackedCampaign.daily_end_hour !== null
                    ? ` · Daily window ${formatHourUtc(trackedCampaign.daily_start_hour)} – ${formatHourUtc(trackedCampaign.daily_end_hour)}`
                    : ''}
                </span>
                {trackedCampaign.expires_at && (
                  <span>
                    Active until <strong>{new Date(trackedCampaign.expires_at).toLocaleDateString('en-GB')}</strong>
                  </span>
                )}
              </div>

              {trackedCampaign.admin_notes && (
                <p className="text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200">
                  <strong>Editorial Note:</strong> {trackedCampaign.admin_notes}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Pricing Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
        {AD_PRICING_PLANS.map((plan) => (
          <div
            key={plan.tier}
            className={`rounded-3xl p-6 border-2 transition-all duration-200 flex flex-col justify-between relative ${
              plan.popular
                ? 'bg-gradient-to-b from-brand-50/90 to-white border-brand-500 shadow-xl'
                : 'bg-white border-slate-200/90 hover:border-slate-300 shadow-md hover:shadow-lg'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {plan.tier} Plan
                </span>
                {plan.popular && (
                  <span className="text-[11px] font-bold text-brand-700">Popular</span>
                )}
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 leading-snug">{plan.name}</h3>
                <p className="text-[11px] text-slate-500 mt-1">{plan.subtitle}</p>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-baseline space-x-1">
                  <span className="text-3xl font-black text-slate-900">{plan.price}</span>
                  <span className="text-xs font-bold text-slate-500">{plan.unit}</span>
                </div>
                <span className="text-[10px] text-brand-700 font-semibold block mt-1">
                  Best for: {plan.bestFor}
                </span>
              </div>

              <ul className="space-y-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                {plan.features.map((feat, i) => (
                  <li key={i} className="flex items-start space-x-2 text-[11px] leading-tight">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleOpenModal(plan.tier)}
                className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition flex items-center justify-center space-x-1.5 ${
                  plan.popular
                    ? 'bg-brand-600 hover:bg-brand-500 text-white shadow-md shadow-brand-500/20'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                <span>Book {plan.tier}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Live Approved Business Advertisements */}
      <div className="rounded-3xl bg-slate-900 text-white p-6 sm:p-10 shadow-2xl space-y-6 border border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center space-x-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
              <Megaphone className="w-4 h-4" />
              <span>Live Approved Campaigns</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              Currently Running on Pan-African Scholars
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              All campaigns shown here have passed editorial review and are within their active booking window.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleOpenModal('MONTHLY')}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-md flex items-center space-x-2 shrink-0"
          >
            <Megaphone className="w-4 h-4" />
            <span>Launch a Campaign</span>
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-slate-400 text-xs">Loading live campaigns...</div>
        ) : activeAds.length === 0 ? (
          <div className="py-10 text-center text-slate-300 text-xs space-y-2">
            <Megaphone className="w-9 h-9 text-slate-500 mx-auto" />
            <p className="text-sm font-semibold text-white">No third-party campaigns are currently active in this slot.</p>
            <p className="max-w-md mx-auto text-slate-400">
              Book a campaign above to feature your university event, academic journal, grant, or research tool.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {activeAds.map((ad) => (
              <div
                key={ad.id}
                className="rounded-2xl bg-slate-800/80 border border-slate-700/80 overflow-hidden flex flex-col justify-between hover:border-amber-400/50 transition group"
              >
                <div>
                  <div className="h-44 w-full relative overflow-hidden bg-slate-950">
                    <img
                      src={optimizeUnsplashUrl(ad.banner_image_url)}
                      alt={ad.headline || ad.business_name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-2.5 right-2.5 flex items-center space-x-1.5">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-md text-amber-300 border border-amber-500/30">
                        {ad.pricing_tier || 'AD'}
                      </span>
                    </div>
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-amber-400 font-semibold">
                      <span className="truncate pr-2">{ad.business_name}</span>
                      <span className="text-slate-400 text-[10px] uppercase shrink-0">
                        {PLACEMENT_LABELS[ad.placement] || ad.placement || 'BANNER'}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white group-hover:text-amber-300 transition">
                      {ad.headline}
                    </h4>
                    {ad.description && (
                      <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                        {ad.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-4 pt-0 flex items-center justify-between gap-2">
                  {ad.target_url ? (
                    <a
                      href={ad.target_url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => trackAdClick(ad.id)}
                      className="inline-flex items-center text-xs font-bold text-amber-400 hover:text-amber-300 transition underline underline-offset-2"
                    >
                      <span>Visit Advertiser</span>
                    </a>
                  ) : (
                    <span />
                  )}
                  {ad.expires_at && (
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Until {new Date(ad.expires_at).toLocaleDateString('en-GB')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AD BOOKING & PAYMENT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl my-auto">
            <div className="flex justify-between items-center border-b border-slate-200 pb-4">
              <div>
                <span className="text-[10px] font-black uppercase text-brand-600 tracking-wider">
                  Pan-African Scholars Advertising Desk
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  {modalStep === 'FORM' && '1. Campaign Creative & Schedule'}
                  {modalStep === 'PAYMENT' && '2. Settlement & Submission'}
                  {modalStep === 'SUCCESS' && 'Campaign Logged for Review'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close campaign booking modal"
                onClick={() => setModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-xl transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* STEP 1: FORM DETAILS */}
            {modalStep === 'FORM' && (
              <form onSubmit={handleProceedToPayment} className="mt-4 space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Business / Institution Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.business_name}
                    onChange={(e) => setFormData({ ...formData, business_name: e.target.value })}
                    placeholder="e.g. Pan-African Genomics Consortium"
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:border-brand-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Contact Name
                    </label>
                    <input
                      type="text"
                      value={formData.contact_name}
                      onChange={(e) => setFormData({ ...formData, contact_name: e.target.value })}
                      placeholder="e.g. Dr. Kwame Mensah"
                      className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Business Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.contact_email}
                      onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                      placeholder="partnerships@institution.org"
                      className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:border-brand-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Contact Phone / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={formData.contact_phone}
                      onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                      placeholder="+234 800 000 0000"
                      className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Placement Slot
                    </label>
                    <select
                      aria-label="Campaign placement slot"
                      value={formData.placement}
                      onChange={(e) => setFormData({ ...formData, placement: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden"
                    >
                      <option value="HERO_BANNER">Hero Billboard Banner (Top)</option>
                      <option value="SIDEBAR">Directory Sticky Sidebar</option>
                      <option value="DIRECTORY_FEED">Scholar Directory Feed Card</option>
                    </select>
                  </div>
                </div>

                {/* Plan & Duration / Schedule Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Selected Plan *
                    </label>
                    <select
                      aria-label="Selected advertising plan"
                      value={formData.pricing_tier}
                      onChange={(e) => {
                        const nextTier = e.target.value;
                        setFormData({
                          ...formData,
                          pricing_tier: nextTier,
                          duration_units:
                            nextTier === 'HOURLY'
                              ? Math.max(1, formData.daily_end_hour - formData.daily_start_hour)
                              : 1
                        });
                      }}
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-bold focus:outline-hidden"
                    >
                      {AD_PRICING_PLANS.map((p) => (
                        <option key={p.tier} value={p.tier}>
                          {p.tier} — {p.price} {p.unit}
                        </option>
                      ))}
                    </select>
                  </div>

                  {formData.pricing_tier === 'HOURLY' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                          Start (UTC)
                        </label>
                        <select
                          aria-label="Daily start hour UTC"
                          value={formData.daily_start_hour}
                          onChange={(e) => {
                            const start = Number(e.target.value);
                            const end = formData.daily_end_hour <= start ? Math.min(24, start + 1) : formData.daily_end_hour;
                            setFormData({
                              ...formData,
                              daily_start_hour: start,
                              daily_end_hour: end,
                              duration_units: end - start
                            });
                          }}
                          className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-semibold"
                        >
                          {Array.from({ length: 24 }, (_, h) => (
                            <option key={h} value={h}>
                              {formatHourUtc(h)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                          End (UTC)
                        </label>
                        <select
                          aria-label="Daily end hour UTC"
                          value={formData.daily_end_hour}
                          onChange={(e) => {
                            const end = Number(e.target.value);
                            setFormData({
                              ...formData,
                              daily_end_hour: end,
                              duration_units: Math.max(1, end - formData.daily_start_hour)
                            });
                          }}
                          className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-semibold"
                        >
                          {Array.from({ length: 24 }, (_, idx) => idx + 1)
                            .filter((h) => h > formData.daily_start_hour)
                            .map((h) => (
                              <option key={h} value={h}>
                                {formatHourUtc(h)}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Duration ({selectedPlanObj.unitLabel}s)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={selectedPlanObj.maxUnits}
                        value={formData.duration_units}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            duration_units: Math.min(selectedPlanObj.maxUnits, Math.max(1, parseInt(e.target.value, 10) || 1))
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-bold focus:outline-hidden"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Ad Headline / Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.headline}
                    onChange={(e) => setFormData({ ...formData, headline: e.target.value })}
                    placeholder="e.g. Call for Papers: 2027 Pan-African Genomics Symposium"
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Description &amp; Promotional Copy
                  </label>
                  <textarea
                    rows={2}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Brief description of your offer, symposium, or grant details..."
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Destination / Website Link
                  </label>
                  <input
                    type="url"
                    value={formData.target_url}
                    onChange={(e) => setFormData({ ...formData, target_url: e.target.value })}
                    placeholder="https://yourbrand.com/symposium"
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:border-brand-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-700 uppercase tracking-wider">
                      Banner Creative (Upload or URL) *
                    </label>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold cursor-pointer transition">
                      <Upload className="w-3 h-3" />
                      <span>{uploadingBanner ? 'Uploading...' : 'Upload Banner Image'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleBannerUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="url"
                    required
                    value={formData.banner_image_url}
                    onChange={(e) => setFormData({ ...formData, banner_image_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:border-brand-500"
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[10px] text-slate-500 font-medium">Sample Presets:</span>
                    {SAMPLE_BANNERS.map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`Select banner preset ${i + 1}`}
                        onClick={() => setFormData({ ...formData, banner_image_url: s })}
                        className={`w-7 h-7 rounded-md overflow-hidden border-2 transition ${
                          formData.banner_image_url === s ? 'border-brand-600 scale-105' : 'border-slate-200 opacity-70'
                        }`}
                      >
                        <img src={s} alt={`Preset ${i + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>

                {formData.banner_image_url && (
                  <div className="p-3 bg-slate-100 rounded-2xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                      <span className="flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-brand-600" />
                        Creative Live Preview
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {PLACEMENT_LABELS[formData.placement] || formData.placement}
                      </span>
                    </div>
                    <div className="h-28 w-full rounded-xl overflow-hidden relative bg-slate-900">
                      <img
                        src={optimizeUnsplashUrl(formData.banner_image_url)}
                        alt="preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.target.src = SAMPLE_BANNERS[0];
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end p-2.5">
                        <span className="text-white text-xs font-bold truncate">
                          {formData.headline || 'Your Headline Here'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingBanner}
                    className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold transition flex items-center space-x-2 shadow-md shadow-brand-500/20"
                  >
                    <span>Continue (${calculatedTotalUsd.toLocaleString()})</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2: PAYMENT WITH PAYSTACK OR PRO-FORMA INVOICE */}
            {modalStep === 'PAYMENT' && (
              <div className="mt-4 space-y-5 text-xs">
                <div className="p-4 rounded-2xl bg-brand-50/60 border border-brand-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-brand-900 text-sm">Campaign Order Summary</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-brand-600 text-white font-black text-[10px]">
                      {formData.pricing_tier} ({effectiveUnits} {selectedPlanObj.unitLabel}{effectiveUnits > 1 ? 's' : ''})
                    </span>
                  </div>

                  <div className="space-y-1 text-slate-700">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Business / Brand:</span>
                      <span className="font-bold text-slate-900">{formData.business_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Ad Headline:</span>
                      <span className="font-semibold text-slate-800 truncate max-w-[260px]">{formData.headline}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Placement:</span>
                      <span className="font-semibold text-slate-800">{PLACEMENT_LABELS[formData.placement]}</span>
                    </div>
                    {formData.pricing_tier === 'HOURLY' && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Daily Active Window:</span>
                        <span className="font-semibold text-slate-800">
                          {formatHourUtc(formData.daily_start_hour)} – {formatHourUtc(formData.daily_end_hour)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-brand-200 flex justify-between items-baseline">
                    <span className="font-black text-slate-900 text-sm">Total Fee:</span>
                    <div className="text-right">
                      <div className="flex items-baseline justify-end gap-2">
                        <span className="text-2xl font-black text-brand-700">${calculatedTotalUsd.toLocaleString()} USD</span>
                        <span className="text-xs font-bold text-slate-500">(~₦{calculatedTotalNgn.toLocaleString()} NGN)</span>
                      </div>
                      <span className="text-[10px] text-slate-500 block">Pay online via Paystack or reserve with a Pro-Forma Invoice</span>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <strong className="block font-bold">Editorial Review Required:</strong>
                    Submissions go to the <strong>Admin Review Queue</strong> before appearing live. Upon approval, your start &amp; expiration window begins automatically and you receive a live Campaign Code for impressions/clicks tracking.
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalStep('FORM')}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition text-center"
                  >
                    &larr; Edit
                  </button>

                  <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center gap-2">
                    <button
                      type="button"
                      disabled={processingPayment || submitting}
                      onClick={() => completeAdSubmission(`INVOICE_${Date.now()}`)}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold transition flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-4 h-4 text-slate-600" />
                      <span>Submit with Invoice</span>
                    </button>

                    <button
                      type="button"
                      disabled={processingPayment || submitting}
                      onClick={handlePayWithPaystack}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20"
                    >
                      <Lock className="w-4 h-4" />
                      <span>
                        {processingPayment || submitting
                          ? 'Processing...'
                          : `Pay $${calculatedTotalUsd.toLocaleString()} (Paystack)`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: CONFIRMATION */}
            {modalStep === 'SUCCESS' && (
              <div className="mt-4 p-6 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-center space-y-4">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>

                <div>
                  <h4 className="text-lg font-black text-emerald-950">Campaign Application Logged</h4>
                  <p className="text-xs text-emerald-800 mt-1 max-w-md mx-auto leading-relaxed">
                    Your booking for <strong>{formData.business_name}</strong> is in the review queue. Keep your Campaign Code to check review status and live analytics anytime.
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-emerald-200/80 text-left space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Campaign Code:</span>
                    <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                      {submittedAd?.campaign_code || `PAS-AD-${submittedAd?.id || ''}`}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Payment Status:</span>
                    <span className="font-bold text-slate-900">
                      {submittedAd?.payment_status || 'PENDING'} (${submittedAd?.amount_usd || calculatedTotalUsd})
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Placement:</span>
                    <span className="font-semibold text-slate-900">{PLACEMENT_LABELS[formData.placement]}</span>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setInvoiceModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-xs hover:bg-slate-50 transition inline-flex items-center gap-1.5"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Open Pro-Forma Invoice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const code = submittedAd?.campaign_code;
                      setModalOpen(false);
                      fetchActiveAds();
                      if (code) {
                        setTrackerOpen(true);
                        setTrackerCode(code);
                        handleTrackCampaign(null, code);
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-500 transition shadow-md"
                  >
                    Done &amp; Track Campaign
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {invoiceModalOpen && (
        <ProFormaInvoiceModal
          onClose={() => setInvoiceModalOpen(false)}
          initialTier={formData.pricing_tier}
          initialUnits={effectiveUnits}
          initialCompany={formData.business_name || 'Partner Institution / Corporate Sponsor'}
          initialContact={formData.contact_name || 'Corporate Partnerships Officer'}
          initialEmail={formData.contact_email || 'support@panafricanscholars.com'}
        />
      )}
    </section>
  );
}
