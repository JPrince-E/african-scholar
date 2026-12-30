import React, { useState, useEffect } from 'react';
import {
  Award,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowRight,
  Layers,
  FileText,
  Building2,
  Globe2,
  BookOpen,
  Users,
  X,
  Upload,
  Trash2
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PROFESSORIAL_AWARDS, DOCTORAL_AWARDS } from '../utils/awardsData';
import { isAfricanCountry } from '../utils/africanData';
import { ensurePaystackLoaded } from '../utils/paystack';
import { trackEvent } from '../utils/analytics';

const parseJsonArray = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const parseJsonObject = (val) => {
  if (!val) return {};
  if (typeof val === 'object' && val !== null) return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return {};
    }
  }
  return {};
};

export default function ApplyAwardPage({ selectedAwardId, setActiveTab }) {
  const { user, openAuth } = useAuth();
  const [awards, setAwards] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('PROFESSORIAL'); // 'PROFESSORIAL' | 'DOCTORAL'
  const [currentAwardId, setCurrentAwardId] = useState(selectedAwardId || null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const [eligibility, setEligibility] = useState(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentReference, setPaymentReference] = useState('');
  const [paying, setPaying] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  const [serviceAwardForm, setServiceAwardForm] = useState({
    service_status: 'Serving',
    full_names: '',
    university_affiliation: '',
    department: '',
    faculty: '',
    country: '',
    phone: '',
    alt_phone: '',
    email: '',
    alt_email: '',
    years_of_service: '10',
    vc_at_promotion: '',
    registrar_at_promotion: '',
    dean_at_promotion: '',
    hod_at_promotion: '',
    contact_person_name: '',
    contact_person_email: '',
    contact_person_phone: '',
    attachments: []
  });

  useEffect(() => {
    if (!user?.profile) return;
    const p = user.profile;
    setServiceAwardForm((prev) => ({
      ...prev,
      full_names: prev.full_names || [p.title, p.first_name, p.surname].filter(Boolean).join(' '),
      university_affiliation: prev.university_affiliation || p.university_name || '',
      department: prev.department || p.discipline || '',
      country: prev.country || p.country || '',
      phone: prev.phone || p.phone || '',
      email: prev.email || p.official_email || user.email || '',
      alt_email: prev.alt_email || p.secondary_email || ''
    }));
  }, [user]);

  // Close payment modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && paymentModalOpen) {
        setPaymentModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paymentModalOpen]);

  // Evidence inputs
  const [evidence, setEvidence] = useState({
    conferences_list: '',
    regional_citations_spread: '',
    q1_q2_publications: '',
    high_impact_publications: '',
    grants_and_collaborations: '',
    supervision_graduates: '',
    supporting_urls: ''
  });

  // Crossref DOI Lookup state
  const [doiInput, setDoiInput] = useState('');
  const [doiLoading, setDoiLoading] = useState(false);
  const [doiResult, setDoiResult] = useState(null);
  const [doiError, setDoiError] = useState('');

  // Live ORCID iD Sync state
  const [orcidInput, setOrcidInput] = useState('');
  const [orcidLoading, setOrcidLoading] = useState(false);
  const [orcidResult, setOrcidResult] = useState(null);
  const [orcidError, setOrcidError] = useState('');

  // Confidential Academic Referees state
  const [referees, setReferees] = useState([
    { name: '', email: '', institution: '', title: 'Dean / Senior Professor' },
    { name: '', email: '', institution: '', title: 'International Research Collaborator' }
  ]);

  useEffect(() => {
    if (user) {
      api.get('/awards/eligibility/check')
        .then(res => {
          if (res.data.success) {
            setEligibility(res.data);
          }
        })
        .catch(() => {
          const regDate = new Date(user.createdAt || user.created_at || (user.profile && user.profile.created_at) || Date.now());
          const isFirstYear = (Date.now() - regDate.getTime()) < (365.25 * 24 * 60 * 60 * 1000);
          setEligibility({
            is_first_year: isFirstYear,
            fee_amount_usd: isFirstYear ? 0.00 : 1.00
          });
        });
    }
  }, [user]);

  const handleSimulatePayment = async () => {
    setPaying(true);
    trackEvent('begin_checkout', {
      currency: 'USD',
      value: 1.0,
      item_name: selectedAward?.title || 'Award Application'
    });
    try {
      const email = user?.email;
      if (!email) {
        throw new Error('Please sign in with a valid email before paying.');
      }

      const initRes = await api.post('/payments/initialize', {
        email,
        amount: 1.00,
        currency: 'USD',
        purpose: 'AWARD_APP',
        metadata: {
          award_id: selectedAward?.id,
          award_title: selectedAward?.title
        }
      });

      if (!initRes.data?.success) {
        throw new Error(initRes.data?.message || 'Unable to initialize Paystack checkout.');
      }

      await ensurePaystackLoaded();

      const { reference, publicKey, amount_ngn, authorization_url } = initRes.data;

      if (window.PaystackPop && publicKey) {
        const handler = window.PaystackPop.setup({
          key: publicKey,
          email,
          amount: Math.round((amount_ngn || 1500) * 100),
          currency: 'NGN',
          ref: reference,
          callback: function(response) {
            const finalRef = (response && response.reference) ? response.reference : reference;
            setPaymentReference(finalRef);
            setPaying(false);
            setPaymentModalOpen(false);
          },
          onClose: function() {
            setPaying(false);
          }
        });
        handler.openIframe();
        return;
      }

      if (authorization_url) {
        window.open(authorization_url, '_blank', 'noopener,noreferrer');
        setError('Complete your payment in the opened Paystack window, then return here.');
        setPaying(false);
        return;
      }

      throw new Error('Paystack checkout could not be opened. Please disable any script blocker and retry.');
    } catch (err) {
      console.error('Paystack initialization failed:', err);
      setError(err.response?.data?.message || err.message || 'Unable to initialize Paystack checkout. Please try again.');
      setPaying(false);
      setPaymentModalOpen(false);
    }
  };

  const handleVerifyDoi = async () => {
    if (!doiInput.trim()) return;
    setDoiLoading(true);
    setDoiError('');
    setDoiResult(null);

    try {
      const res = await api.get(`/publications/lookup-doi?doi=${encodeURIComponent(doiInput.trim())}`);
      if (res.data.success) {
        setDoiResult(res.data.publication);
      } else {
        setDoiError(res.data.message || 'Could not resolve DOI');
      }
    } catch (err) {
      setDoiError(err.response?.data?.message || 'DOI verification failed. Please check DOI string.');
    } finally {
      setDoiLoading(false);
    }
  };

  const handleInsertDoiCitation = () => {
    if (!doiResult) return;
    const citation = `${doiResult.journal} (${doiResult.quartile || 'Q1'}, ${doiResult.year}) — "${doiResult.title}" by ${doiResult.authors}. Citations: ${doiResult.citations_count || 0}. DOI: ${doiResult.doi}`;
    
    setEvidence(prev => {
      const existing = typeof prev?.q1_q2_publications === 'string' ? prev.q1_q2_publications.trim() : '';
      if (existing.includes(doiResult.doi)) {
        return prev;
      }
      return {
        ...prev,
        q1_q2_publications: existing ? `${existing}\n${citation}` : citation
      };
    });

    // Provide visual focus on Section 3 (Q1/Q2 Publications)
    setTimeout(() => {
      const el = document.getElementById('q1_q2_publications_field');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const ta = el.querySelector('textarea');
        if (ta) {
          ta.focus();
          ta.classList.add('ring-2', 'ring-emerald-500');
          setTimeout(() => ta.classList.remove('ring-2', 'ring-emerald-500'), 1800);
        }
      }
    }, 120);
  };

  const handleRemoveDoiCitation = () => {
    if (!doiResult) return;
    setEvidence(prev => {
      const existing = typeof prev?.q1_q2_publications === 'string' ? prev.q1_q2_publications : '';
      const lines = existing.split('\n');
      const filtered = lines.filter(l => !l.includes(doiResult.doi));
      return {
        ...prev,
        q1_q2_publications: filtered.join('\n').trim()
      };
    });
  };

  const handleVerifyOrcid = async () => {
    if (!orcidInput.trim()) return;
    setOrcidLoading(true);
    setOrcidError('');
    setOrcidResult(null);

    try {
      const res = await api.get(`/publications/lookup-orcid?orcid=${encodeURIComponent(orcidInput.trim())}`);
      if (res.data.success && res.data.profile) {
        setOrcidResult(res.data.profile);
      } else {
        setOrcidError(res.data.message || 'ORCID iD could not be resolved');
      }
    } catch (err) {
      setOrcidError(err.response?.data?.message || 'Failed to query ORCID registry. Please check format (e.g. 0000-0002-1825-0097).');
    } finally {
      setOrcidLoading(false);
    }
  };

  const handleInsertOrcidWorks = () => {
    if (!orcidResult) return;
    const works = orcidResult.recentPublications || [];
    if (works.length === 0) return;

    const worksText = works
      .map(w => `${w.journal ? w.journal + ' — ' : ''}${w.title} (${w.year}) ${w.doi ? '— DOI: ' + w.doi : ''}`)
      .join('\n');

    setEvidence(prev => {
      const existingPubs = typeof prev?.q1_q2_publications === 'string' ? prev.q1_q2_publications.trim() : '';
      const existingUrls = typeof prev?.supporting_urls === 'string' ? prev.supporting_urls.trim() : '';
      const orcidUrl = `https://orcid.org/${orcidResult.orcid}`;

      const newPubs = existingPubs ? `${existingPubs}\n${worksText}` : worksText;
      const newUrls = existingUrls.includes(orcidResult.orcid) 
        ? existingUrls 
        : (existingUrls ? `${existingUrls}\n${orcidUrl}` : orcidUrl);

      return {
        ...prev,
        q1_q2_publications: newPubs,
        supporting_urls: newUrls
      };
    });

    setTimeout(() => {
      const el = document.getElementById('q1_q2_publications_field');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const ta = el.querySelector('textarea');
        if (ta) {
          ta.focus();
          ta.classList.add('ring-2', 'ring-emerald-500');
          setTimeout(() => ta.classList.remove('ring-2', 'ring-emerald-500'), 1800);
        }
      }
    }, 120);
  };

  const handleRefereeChange = (index, field, value) => {
    setReferees(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const fallbackAwards = [...PROFESSORIAL_AWARDS, ...DOCTORAL_AWARDS];
  const allAwards = awards.length > 0 ? awards : fallbackAwards;

  useEffect(() => {
    const fetchAwards = async () => {
      try {
        const res = await api.get('/awards');
        if (res.data.success && res.data.awards && res.data.awards.length > 0) {
          setAwards(res.data.awards);
        }
      } catch (err) {
        console.error('Failed to load awards, using defaults:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAwards();
  }, []);

  useEffect(() => {
    if (selectedAwardId && allAwards.length > 0) {
      const found = allAwards.find(a => a.id === parseInt(selectedAwardId));
      if (found) {
        setCurrentAwardId(found.id);
        if (found.category) {
          setCategoryFilter(found.category);
        }
      }
    } else if (!currentAwardId && allAwards.length > 0) {
      setCurrentAwardId(allAwards[0].id);
    }
  }, [selectedAwardId, awards]);

  const selectedAward = allAwards.find((a) => a.id === parseInt(currentAwardId)) || allAwards[0];
  const filteredAwards = allAwards.filter(a => (a.category || 'PROFESSORIAL') === categoryFilter);
  const scholarCountry = user?.profile?.country || '';
  const isDiasporaScholar = Boolean(user?.profile && scholarCountry && !isAfricanCountry(scholarCountry));
  const isServiceAward = Boolean(
    selectedAward?.title && selectedAward.title.toLowerCase().includes('professorial service award')
  );
  const isDisqualifiedByDiaspora = isDiasporaScholar && selectedAward?.tier !== 'GLOBAL';

  const handleServiceFieldChange = (e) => {
    const { name, value } = e.target;
    setServiceAwardForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleServiceAttachmentUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAttachment(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data?.success && res.data?.url) {
        setServiceAwardForm((prev) => ({
          ...prev,
          attachments: [...(prev.attachments || []), { label: file.name, url: res.data.url }]
        }));
      } else {
        setError('Failed to upload supporting letter.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Document upload failed. Allowed formats: PDF, JPG, PNG, WEBP.');
    } finally {
      setUploadingAttachment(false);
      e.target.value = '';
    }
  };

  const handleRemoveServiceAttachment = (idx) => {
    setServiceAwardForm((prev) => ({
      ...prev,
      attachments: (prev.attachments || []).filter((_, i) => i !== idx)
    }));
  };

  const handleEvidenceChange = (e) => {
    const { name, value } = e.target;
    setEvidence(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      openAuth('login');
      return;
    }

    if (!user.profile) {
      setError('Please complete your Academic Metrics Profile (Ph.D. / Professor) before submitting an award application.');
      return;
    }

    if (isDisqualifiedByDiaspora) {
      setError('Scholars affiliated with non-African universities are only qualified for Global Awards.');
      return;
    }

    if (isServiceAward) {
      if (Number(serviceAwardForm.years_of_service) < 10) {
        setError('Years of service on full professorship must be 10 years and above (>= 10 years).');
        return;
      }
      if (!serviceAwardForm.attachments || serviceAwardForm.attachments.length === 0) {
        setError('Please attach at least one supporting letter (Promotion, Notification, Confirmation, VC-signed, or Dean-signed letter).');
        return;
      }
    }

    // Requirement 15: If beyond 1 year of registration and fee not yet authorized, prompt payment modal
    if (eligibility && !eligibility.is_first_year && !paymentReference) {
      setPaymentModalOpen(true);
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const validReferees = isServiceAward ? [] : referees.filter(r => r.name.trim() && r.email.trim());

      const payload = {
        award_id: selectedAward.id,
        payment_reference: paymentReference || (eligibility?.is_first_year ? 'FREE_FIRST_YEAR_WAIVER' : null),
        supporting_evidence: isServiceAward
          ? {
              ...serviceAwardForm,
              years_of_service: Number(serviceAwardForm.years_of_service)
            }
          : {
              conferences_list: (evidence.conferences_list || '').split('\n').filter(Boolean),
              regional_citations_spread: evidence.regional_citations_spread || '',
              q1_q2_publications: (evidence.q1_q2_publications || '').split('\n').filter(Boolean),
              high_impact_publications: (evidence.high_impact_publications || '').split('\n').filter(Boolean),
              grants_and_collaborations: (evidence.grants_and_collaborations || '').split('\n').filter(Boolean),
              supervision_graduates: evidence.supervision_graduates || '',
              supporting_urls: (evidence.supporting_urls || '').split('\n').filter(Boolean),
              referees: validReferees
            }
      };

      const res = await api.post('/awards/apply', payload);
      if (res.data.success) {
        const appId = res.data.application?.id;
        // Dispatch referee invitations via SMTP
        if (appId && validReferees.length > 0) {
          for (const ref of validReferees) {
            api.post(`/referees/application/${appId}/invite`, {
              refereeName: ref.name,
              refereeEmail: ref.email,
              refereeInstitution: ref.institution,
              refereeTitle: ref.title
            }).catch(e => console.error('Referee auto-invite error:', e));
          }
        }

        trackEvent('award_application_submit', {
          award_title: selectedAward?.title || 'Award',
          tier: selectedAward?.tier || 'NATIONAL'
        });
        setSuccess(true);
        setTimeout(() => {
          setActiveTab('dashboard');
        }, 2000);
      }
    } catch (err) {
      if (err.response?.status === 402) {
        setPaymentModalOpen(true);
      }
      setError(err.response?.data?.message || err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-3xl border border-slate-200 shadow-soft-xl text-center space-y-4">
        <Award className="w-12 h-12 text-brand-600 mx-auto" />
        <h3 className="text-xl font-bold text-slate-900">Sign in to Submit Nomination</h3>
        <p className="text-xs text-slate-500">
          Nomination submissions require an authenticated scholar account linked to your academic institution.
        </p>
        <button
          onClick={() => openAuth('login')}
          className="px-6 py-2.5 rounded-xl bg-brand-600 text-white font-bold text-xs"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (user.role === 'PARTNER') {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-3xl border border-slate-200 shadow-soft-xl text-center space-y-4">
        <Award className="w-12 h-12 text-amber-500 mx-auto" />
        <h3 className="text-xl font-bold text-slate-900">Scholar Account Required</h3>
        <p className="text-xs text-slate-500">
          Partner / Advertiser accounts are for managing campaigns and sponsorships. Please sign in with a Scholar account to submit an Academic Award nomination.
        </p>
        <button
          onClick={() => setActiveTab('dashboard')}
          className="px-6 py-2.5 rounded-xl btn-coral text-white font-bold text-xs"
        >
          Go to Partner Campaigns
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Award Nomination Application
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Submit supporting evidence matching the criteria for your chosen award tier.
        </p>
      </div>

      {/* Requirement 15: Payment Eligibility Notification Banner */}
      {eligibility && (
        <div className={`p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${
          eligibility.is_first_year
            ? 'bg-gradient-to-r from-emerald-50 to-teal-50/70 border-emerald-200 text-emerald-950'
            : 'bg-gradient-to-r from-amber-50 to-orange-50/70 border-amber-300 text-amber-950'
        }`}>
          <div className="flex items-start space-x-3.5">
            {eligibility.is_first_year ? (
              <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-md">
                <AlertCircle className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="flex items-center space-x-2">
                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                  eligibility.is_first_year ? 'bg-emerald-200/60 text-emerald-900' : 'bg-amber-200/80 text-amber-900'
                }`}>
                  {eligibility.is_first_year ? 'First-Year Privilege Active' : 'Post 1-Year Application Window'}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  Registered: {new Date(eligibility.registered_at || user?.createdAt || user?.created_at || Date.now()).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                </span>
              </div>
              <h4 className="text-sm sm:text-base font-bold mt-1 text-slate-900">
                {eligibility.is_first_year
                  ? 'Complimentary Award Nomination ($0 USD)'
                  : 'Administrative Verification Fee: $1.00 USD'}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                {eligibility.is_first_year
                  ? 'Scholars are entitled to apply for awards completely free during their first year after registration.'
                  : 'Scholars registered over 1 year ago require a nominal $1 USD application fee to support international referee verification.'}
              </p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            {eligibility.is_first_year ? (
              <span className="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white font-extrabold text-xs shadow-sm">
                FREE ($0.00)
              </span>
            ) : paymentReference ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold text-xs shadow-sm">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Fee Paid ($1.00)</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-md transition"
              >
                Pay $1.00 Fee
              </button>
            )}
          </div>
        </div>
      )}

      {/* Select Award Category & Tier */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-soft-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Select Award Category & Tier
            </label>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose your nomination category: Professorial Category or Doctoral (Ph.D.) Category.
            </p>
          </div>
          {/* Category Toggle */}
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('PROFESSORIAL');
                const firstProf = allAwards.find(a => (a.category || 'PROFESSORIAL') === 'PROFESSORIAL');
                if (firstProf) setCurrentAwardId(firstProf.id);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                categoryFilter === 'PROFESSORIAL'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Professorial Honors
            </button>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('DOCTORAL');
                const firstDoc = allAwards.find(a => a.category === 'DOCTORAL');
                if (firstDoc) setCurrentAwardId(firstDoc.id);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                categoryFilter === 'DOCTORAL'
                  ? 'bg-coral-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Doctoral (Ph.D.) Honors
            </button>
          </div>
        </div>

        {isDiasporaScholar && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <Globe2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Diaspora / Non-African University Rule ({scholarCountry}): </span>
              Scholars affiliated with universities outside Africa are only qualified for <strong>Global Awards</strong>.
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {filteredAwards.map((a) => {
            const val = parseJsonObject(a.award_value);
            const isSelected = selectedAward?.id === a.id;
            const lockedForDiaspora = isDiasporaScholar && a.tier !== 'GLOBAL';
            return (
              <button
                key={a.id}
                type="button"
                disabled={lockedForDiaspora}
                onClick={() => setCurrentAwardId(a.id)}
                className={`p-4 rounded-2xl text-left border transition ${
                  lockedForDiaspora
                    ? 'border-slate-200 bg-slate-100/80 text-slate-400 opacity-60 cursor-not-allowed'
                    : isSelected
                    ? (a.category === 'DOCTORAL' ? 'border-coral-500 bg-coral-50/80 text-coral-950 ring-2 ring-coral-300 font-bold' : 'border-brand-500 bg-brand-50 text-brand-900 ring-2 ring-brand-200 font-bold')
                    : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                    a.category === 'DOCTORAL' ? 'bg-coral-100 text-coral-800' : 'bg-brand-100 text-brand-700'
                  }`}>
                    {a.tier} TIER
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {lockedForDiaspora ? 'Africa Uni Only' : (a.year || '2027')}
                  </span>
                </div>
                <span className="text-sm font-bold block mt-2 leading-snug">{a.title}</span>
                <span className="text-sm text-amber-600 font-black mt-2 block">
                  {val.prize_amount || (a.category === 'DOCTORAL' ? (a.tier === 'NATIONAL' ? '$2,500' : a.tier === 'CONTINENTAL' ? '$7,500' : '$15,000') : '$5,000')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Award Summary & Key Evaluation Index Box */}
        {selectedAward && (
          <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-brand-600 shrink-0" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Evaluation Index Benchmarks ({selectedAward.category === 'DOCTORAL' ? 'Doctoral / Ph.D.' : 'Professorial'})
                </span>
              </div>
              <span className="text-xs font-extrabold text-amber-700 bg-amber-100/80 px-2.5 py-0.5 rounded-full w-fit">
                Award Amount: {parseJsonObject(selectedAward.award_value).prize_amount || (selectedAward.category === 'DOCTORAL' ? (selectedAward.tier === 'NATIONAL' ? '$2,500' : selectedAward.tier === 'CONTINENTAL' ? '$7,500' : '$15,000') : '$5,000')}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-700 pt-1">
              {parseJsonArray(selectedAward.evaluation_index).map((item, idx) => (
                <div key={idx} className="flex items-start space-x-2 p-2 rounded-xl bg-white border border-slate-200/60 shadow-2xs">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-snug">{item.rule}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Immutability & Privacy Banner Notice */}
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start space-x-3 text-xs text-amber-900">
        <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block">Important Application Integrity Notice:</span>
          <p className="mt-0.5 text-amber-800 leading-relaxed">
            Submitted applications are completely private to reviewers and strictly immutable. Once submitted, your nomination entry is permanently locked for evaluation and cannot be edited by the applicant.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center space-x-3 text-rose-800 text-xs font-semibold">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-6 rounded-3xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h3 className="text-lg font-bold text-emerald-950">Application Successfully Submitted!</h3>
          <p className="text-xs text-emerald-800">
            Your nomination has been locked and assigned to the Review Committee. Redirecting to your dashboard...
          </p>
        </div>
      )}

      {!success && selectedAward && (
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-soft-xl space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-bold text-slate-900">
              {isServiceAward
                ? `${selectedAward.title} — Application Form (₦500,000, Award Letter & Plaque)`
                : `Supporting Evidence for ${selectedAward.title}`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isServiceAward
                ? 'Complete all required service verification entries (10 years and above on full professorship) and upload at least one official letter.'
                : 'Please enter citations, DOI links, or conference documentation.'}
            </p>
          </div>

          {isServiceAward ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Service Status *
                  </label>
                  <select
                    name="service_status"
                    required
                    value={serviceAwardForm.service_status}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Serving">Serving Professor</option>
                    <option value="Retired">Retired Professor</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Years of Service (&ge; 10 years) *
                  </label>
                  <input
                    type="number"
                    name="years_of_service"
                    min={10}
                    required
                    value={serviceAwardForm.years_of_service}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Full Names *
                  </label>
                  <input
                    type="text"
                    name="full_names"
                    required
                    value={serviceAwardForm.full_names}
                    onChange={handleServiceFieldChange}
                    placeholder="Prof. Full Name"
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    University Affiliation *
                  </label>
                  <input
                    type="text"
                    name="university_affiliation"
                    required
                    value={serviceAwardForm.university_affiliation}
                    onChange={handleServiceFieldChange}
                    placeholder="University Name"
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Department / Discipline *
                  </label>
                  <input
                    type="text"
                    name="department"
                    required
                    value={serviceAwardForm.department}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Faculty / College *
                  </label>
                  <input
                    type="text"
                    name="faculty"
                    required
                    value={serviceAwardForm.faculty}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Country *
                  </label>
                  <input
                    type="text"
                    name="country"
                    required
                    value={serviceAwardForm.country}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    name="phone"
                    required
                    value={serviceAwardForm.phone}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Alternative Phone Number *
                  </label>
                  <input
                    type="text"
                    name="alt_phone"
                    required
                    value={serviceAwardForm.alt_phone}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={serviceAwardForm.email}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Alternative Email Address *
                  </label>
                  <input
                    type="email"
                    name="alt_email"
                    required
                    value={serviceAwardForm.alt_email}
                    onChange={handleServiceFieldChange}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  University Leadership at the Year of Full Professor Promotion
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      VC at Year of Full Professor Promotion *
                    </label>
                    <input
                      type="text"
                      name="vc_at_promotion"
                      required
                      value={serviceAwardForm.vc_at_promotion}
                      onChange={handleServiceFieldChange}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Registrar at Year of Full Professor Promotion *
                    </label>
                    <input
                      type="text"
                      name="registrar_at_promotion"
                      required
                      value={serviceAwardForm.registrar_at_promotion}
                      onChange={handleServiceFieldChange}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Dean at Year of Full Professor Promotion *
                    </label>
                    <input
                      type="text"
                      name="dean_at_promotion"
                      required
                      value={serviceAwardForm.dean_at_promotion}
                      onChange={handleServiceFieldChange}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      HoD at Year of Full Professor Promotion *
                    </label>
                    <input
                      type="text"
                      name="hod_at_promotion"
                      required
                      value={serviceAwardForm.hod_at_promotion}
                      onChange={handleServiceFieldChange}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  Contact Person at the University
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Full Name *</label>
                    <input
                      type="text"
                      name="contact_person_name"
                      required
                      value={serviceAwardForm.contact_person_name}
                      onChange={handleServiceFieldChange}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Email Address *</label>
                    <input
                      type="email"
                      name="contact_person_email"
                      required
                      value={serviceAwardForm.contact_person_email}
                      onChange={handleServiceFieldChange}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone Number *</label>
                    <input
                      type="text"
                      name="contact_person_phone"
                      required
                      value={serviceAwardForm.contact_person_phone}
                      onChange={handleServiceFieldChange}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                    Supporting Letter Attachment (At least one required) *
                  </h4>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    Upload your Promotion letter, Notification letter, Confirmation letter, VC-signed letter, or Dean-signed letter (PDF, JPG, PNG, WEBP).
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingAttachment ? 'Uploading...' : 'Upload Letter'}</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    disabled={uploadingAttachment}
                    onChange={handleServiceAttachmentUpload}
                    className="hidden"
                  />
                </label>

                {serviceAwardForm.attachments?.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {serviceAwardForm.attachments.map((att, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-emerald-200 text-xs">
                        <a href={att.url} target="_blank" rel="noreferrer" className="font-semibold text-emerald-800 underline truncate">
                          {att.label || att.url}
                        </a>
                        <button
                          type="button"
                          onClick={() => handleRemoveServiceAttachment(idx)}
                          className="text-rose-600 hover:text-rose-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              1. Conferences Attended within the Last 3 Years (One per line) *
            </label>
            <textarea
              rows={3}
              required
              name="conferences_list"
              value={evidence.conferences_list}
              onChange={handleEvidenceChange}
              placeholder="e.g. Nigerian Society of Engineers Annual National Conference, Abuja (2025)&#10;West African Clean Energy Summit, Lagos (2024)"
              className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono focus:border-brand-500 focus:outline-hidden"
            ></textarea>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              2. Regional / Continental Citation Spread Evidence *
            </label>
            <textarea
              rows={3}
              required
              name="regional_citations_spread"
              value={evidence.regional_citations_spread}
              onChange={handleEvidenceChange}
              placeholder="Detail citations from different regions (West, East, South, North) or continents with Google Scholar / Scopus corroboration..."
              className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:border-brand-500 focus:outline-hidden"
            ></textarea>
          </div>

          {/* Crossref DOI Auto-Validator & Inserter */}
          <div className="p-4 rounded-2xl bg-brand-50/60 border border-brand-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
                <span className="text-xs font-bold text-slate-800">
                  Crossref DOI Auto-Verification Assistant
                </span>
              </div>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-brand-100 text-brand-700">
                Official Crossref API
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Paste any Digital Object Identifier (DOI) to verify its indexing metadata and automatically generate verified citations for your application.
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={doiInput}
                onChange={(e) => setDoiInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleVerifyDoi();
                  }
                }}
                placeholder="e.g. 10.1038/s41586-020-2649-2 or https://doi.org/..."
                className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-brand-500 font-mono placeholder:text-slate-400"
              />
              <button
                type="button"
                disabled={doiLoading || !doiInput.trim()}
                onClick={handleVerifyDoi}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white font-bold text-xs shadow-xs transition flex items-center space-x-1.5 shrink-0"
              >
                <span>{doiLoading ? 'Verifying...' : 'Verify DOI'}</span>
              </button>
            </div>

            {doiError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{doiError}</span>
              </div>
            )}

            {doiResult && (() => {
              const isDoiInserted = Boolean(
                typeof evidence.q1_q2_publications === 'string' && 
                doiResult.doi && 
                evidence.q1_q2_publications.includes(doiResult.doi)
              );

              return (
                <div className="p-3.5 rounded-xl bg-white border border-emerald-300 shadow-xs space-y-2.5 animate-in fade-in">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-1.5 text-emerald-700 text-xs font-bold mb-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Verified: {doiResult.journal} ({doiResult.year})</span>
                      </div>
                      <h5 className="font-bold text-slate-900 text-xs leading-snug">{doiResult.title}</h5>
                      <p className="text-[11px] text-slate-500 mt-0.5">{doiResult.authors}</p>
                      <span className="text-[10px] font-semibold text-brand-600 flex items-center gap-1 mt-1">
                        <BookOpen className="w-3 h-3 text-brand-600" />
                        <span>{doiResult.citations_count?.toLocaleString() || 0} Crossref Citations recorded</span>
                      </span>
                    </div>

                    {isDoiInserted ? (
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shadow-xs flex items-center space-x-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                          <span>✓ Inserted</span>
                        </span>
                        <button
                          type="button"
                          onClick={handleRemoveDoiCitation}
                          className="text-[10px] text-slate-400 hover:text-rose-600 underline font-medium cursor-pointer transition"
                        >
                          Remove from dossier
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleInsertDoiCitation}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold shadow-xs shrink-0 flex items-center space-x-1.5 transition cursor-pointer"
                      >
                        <span>+ Insert into Dossier</span>
                      </button>
                    )}
                  </div>

                  {isDoiInserted && (
                    <div className="pt-2 border-t border-emerald-100 flex items-center justify-between text-[11px] text-emerald-800 bg-emerald-50/70 px-2.5 py-1.5 rounded-lg">
                      <span className="flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        Attached to <strong>Section 3 (Q1/Q2 Publications)</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('q1_q2_publications_field');
                          if (el) {
                            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            const ta = el.querySelector('textarea');
                            if (ta) ta.focus();
                          }
                        }}
                        className="font-bold text-emerald-800 hover:text-emerald-950 underline ml-2 cursor-pointer"
                      >
                        View in Form ↓
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Live ORCID iD Auto-Sync Assistant */}
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-4 h-4 rounded-full bg-[#a6ce39] text-white flex items-center justify-center text-[10px] font-bold">iD</span>
                <span className="text-xs font-bold text-slate-800">
                  ORCID Academic Profile & Works Auto-Sync
                </span>
              </div>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#a6ce39]/20 text-[#4c6012]">
                Global Researcher ID
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Connect your verified ORCID iD to auto-import your academic biography, institutional affiliations, and recent publications directly into this dossier.
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={orcidInput}
                onChange={(e) => setOrcidInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleVerifyOrcid();
                  }
                }}
                placeholder="e.g. 0000-0002-1825-0097 or https://orcid.org/..."
                className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-emerald-500 font-mono placeholder:text-slate-400"
              />
              <button
                type="button"
                disabled={orcidLoading || !orcidInput.trim()}
                onClick={handleVerifyOrcid}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs shadow-xs transition flex items-center space-x-1.5 shrink-0"
              >
                <span>{orcidLoading ? 'Syncing...' : 'Sync via ORCID'}</span>
              </button>
            </div>

            {orcidError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{orcidError}</span>
              </div>
            )}

            {orcidResult && (
              <div className="p-3.5 rounded-xl bg-white border border-emerald-300 shadow-xs space-y-2.5 animate-in fade-in">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center space-x-1.5 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{orcidResult.fullName} ({orcidResult.orcid})</span>
                    </div>
                    {orcidResult.primaryAffiliation && (
                      <p className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{orcidResult.role ? orcidResult.role + ' at ' : ''}{orcidResult.primaryAffiliation}</span>
                      </p>
                    )}
                    <span className="text-[10px] font-semibold text-brand-600 flex items-center gap-1 mt-1">
                      <BookOpen className="w-3 h-3 text-brand-600" />
                      <span>{orcidResult.totalWorksCount} Total Publications indexed in ORCID registry</span>
                    </span>
                  </div>
                  {(() => {
                    const isOrcidAppended = Boolean(
                      orcidResult && 
                      typeof evidence.supporting_urls === 'string' && 
                      orcidResult.orcid && 
                      evidence.supporting_urls.includes(orcidResult.orcid)
                    );

                    return isOrcidAppended ? (
                      <span className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shadow-xs flex items-center space-x-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                        <span>✓ Works Imported</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleInsertOrcidWorks}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-xs shrink-0 flex items-center space-x-1 cursor-pointer transition active:scale-95"
                      >
                        <span>+ Append Works to Dossier</span>
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>

          <div id="q1_q2_publications_field" className="scroll-mt-6 transition-all">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                3. Q1 and Q2 Journal Publications (With DOIs, One per line) *
              </label>
              {(evidence.q1_q2_publications || '').trim() && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  {(evidence.q1_q2_publications || '').split('\n').filter(Boolean).length} publication(s) attached
                </span>
              )}
            </div>
            <textarea
              rows={4}
              required
              name="q1_q2_publications"
              value={evidence.q1_q2_publications || ''}
              onChange={handleEvidenceChange}
              placeholder="e.g. Nature Energy (Q1, 2025) - DOI: 10.1038/s41560-025-0123-x&#10;Applied Energy (Q1, 2025) - DOI: 10.1016/j.apenergy.2025.119200"
              className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono focus:border-brand-500 focus:outline-hidden transition-all duration-300"
            ></textarea>
          </div>

          {selectedAward.tier === 'GLOBAL' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                4. Publications in Journals with Impact Factor (IF) &gt; 10 in Evaluation Year
              </label>
              <textarea
                rows={2}
                name="high_impact_publications"
                value={evidence.high_impact_publications}
                onChange={handleEvidenceChange}
                placeholder="e.g. Nature (IF 64.8, 2025), Science (IF 56.9, 2024)"
                className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono focus:border-brand-500 focus:outline-hidden"
              ></textarea>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              5. Research Grants & Institutional Collaborations *
            </label>
            <textarea
              rows={3}
              required
              name="grants_and_collaborations"
              value={evidence.grants_and_collaborations}
              onChange={handleEvidenceChange}
              placeholder="List granting agencies, amounts, collaborative partner institutions across Africa or internationally..."
              className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:border-brand-500 focus:outline-hidden"
            ></textarea>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              {selectedAward.category === 'DOCTORAL' ? '6. MSc / PhD Supervision Summary (Graduating PhDs is an Added Advantage) *' : '6. Doctoral & Masters Supervision Summary *'}
            </label>
            <input
              type="text"
              required
              name="supervision_graduates"
              value={evidence.supervision_graduates}
              onChange={handleEvidenceChange}
              placeholder={
                selectedAward.category === 'DOCTORAL'
                  ? (selectedAward.tier === 'NATIONAL'
                      ? 'e.g. At least 3 MSc supervised (graduating PhD/s is an added advantage)'
                      : selectedAward.tier === 'CONTINENTAL'
                      ? 'e.g. At least 5 MSc & 2 PhD graduates supervised'
                      : 'e.g. At least 7 MSc & 5 PhD graduates supervised')
                  : 'e.g. 14 PhDs & 32 MSc graduates verified by Postgraduate School'
              }
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:border-brand-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              7. Additional Supporting URLs / Scopus / Google Scholar Link
            </label>
            <textarea
              rows={2}
              name="supporting_urls"
              value={evidence.supporting_urls}
              onChange={handleEvidenceChange}
              placeholder="https://scholar.google.com/citations?user=...&#10;https://orcid.org/..."
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:border-brand-500 focus:outline-hidden"
            ></textarea>
          </div>

          {/* Section 8: Confidential Academic Referees */}
          <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Users className="w-4 h-4 text-amber-400 shrink-0" />
                <h4 className="text-sm font-bold text-white">
                  8. Confidential Academic Referees & Peer Endorsement
                </h4>
              </div>
              <span className="text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Institutional Validation
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Provide two distinguished academic peers (e.g. Dean, Vice-Chancellor, or international research collaborator). Upon dossier submission, our system will automatically email them a confidential zero-login evaluation link.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {/* Referee 1 */}
              <div className="p-3.5 bg-slate-800/80 border border-slate-700 rounded-xl space-y-2.5">
                <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                  Primary Academic Referee
                </div>
                <input
                  type="text"
                  placeholder="Full Name (e.g. Prof. Olanrewaju Bello)"
                  value={referees[0].name}
                  onChange={(e) => handleRefereeChange(0, 'name', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
                <input
                  type="email"
                  placeholder="Official Email (e.g. o.bello@university.edu)"
                  value={referees[0].email}
                  onChange={(e) => handleRefereeChange(0, 'email', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  placeholder="Institution & Faculty"
                  value={referees[0].institution}
                  onChange={(e) => handleRefereeChange(0, 'institution', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Referee 2 */}
              <div className="p-3.5 bg-slate-800/80 border border-slate-700 rounded-xl space-y-2.5">
                <div className="text-[11px] font-bold text-blue-400 uppercase tracking-wider">
                  Secondary Academic Referee
                </div>
                <input
                  type="text"
                  placeholder="Full Name (e.g. Dr. Catherine Mutua)"
                  value={referees[1].name}
                  onChange={(e) => handleRefereeChange(1, 'name', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
                <input
                  type="email"
                  placeholder="Official Email (e.g. c.mutua@uonbi.ac.ke)"
                  value={referees[1].email}
                  onChange={(e) => handleRefereeChange(1, 'email', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  placeholder="Institution & Faculty"
                  value={referees[1].institution}
                  onChange={(e) => handleRefereeChange(1, 'institution', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>
            </>
          )}

          {/* Acceptance of General Award Conditions */}
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs text-slate-700 space-y-2.5">
            <div className="flex items-center space-x-2 font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Acceptance of General Award Conditions</span>
            </div>
            <p className="leading-relaxed">
              By submitting this nomination, you acknowledge that you are competing in either the <strong>Professorial category</strong> or the <strong>Doctoral (PhD) category</strong>. In accordance with the official award governance, registration benefits and award allocations distribute <strong>80% directly to the beneficiary and 20% for ongoing research activities</strong>. In the event of natural disasters or travel restrictions affecting attendance, virtual participation options will be communicated approximately two months before the conference.
            </p>
            <div className="pt-1 flex items-center space-x-3 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab('terms', 'awards')}
                className="text-emerald-700 font-bold hover:underline"
              >
                View General Award Conditions
              </button>
              <span className="text-slate-400">•</span>
              <button
                type="button"
                onClick={() => setActiveTab('privacy')}
                className="text-azure-700 font-bold hover:underline"
              >
                Privacy Policy (Bluespectrum Innovative Ltd)
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-8 py-3 rounded-xl bg-gradient-to-r from-royal-700 to-brand-600 hover:from-royal-800 hover:to-brand-700 text-white font-bold text-sm shadow-lg shadow-brand-500/25 transition flex items-center space-x-2 disabled:opacity-50"
            >
              <span>{submitting ? 'Submitting Application...' : 'Submit Nomination'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Requirement 15: Payment Modal for $1 Application Fee */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 my-auto">
            <button
              type="button"
              onClick={() => setPaymentModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center font-black">
                <Award className="w-7 h-7 text-amber-600" />
              </div>
              <h3 className="text-xl font-black text-slate-900">
                Award Application Processing Fee
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Each scholar can apply for awards for free during the first year after registration. Since your account is over 1 year old, a nominal verification charge of $1 USD (~₦1,500) applies.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Award Category</span>
                <span className="font-bold text-slate-900">{selectedAward?.title}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Application Fee</span>
                <span className="font-black text-emerald-600 text-sm">$1.00 USD</span>
              </div>
              <div className="flex justify-between text-slate-600 border-t border-slate-200 pt-2">
                <span>Payment Gateway</span>
                <span className="font-bold text-brand-600">Paystack Secure Checkout</span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={paying}
                onClick={handleSimulatePayment}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/20 transition flex items-center justify-center space-x-2"
              >
                <span>{paying ? 'Authorizing Paystack Gateway...' : 'Pay $1.00 USD & Authorize'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs hover:bg-slate-200 transition"
              >
                Cancel & Review Application
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
