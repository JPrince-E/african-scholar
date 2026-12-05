import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Globe2,
  Mail,
  ShieldCheck
} from 'lucide-react';
import api from '../services/api';
import ScholarEmbedBadge from '../components/ScholarEmbedBadge';
import {
  SITE_URL,
  buildBreadcrumbSchema,
  toCountrySlug,
  toDisciplineSlug,
  toScholarSlug,
  toUniversitySlug,
  updateDocumentSeo
} from '../utils/seo';

export default function ScholarProfilePage({ scholarSlug, setActiveTab }) {
  const [scholar, setScholar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const slugToFetch =
      scholarSlug ||
      (typeof window !== 'undefined'
        ? window.location.pathname.replace(/^\/scholar\//, '').split('/')[0]
        : '');

    if (!slugToFetch) {
      setError('Scholar profile identifier is missing.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    api
      .get(`/profiles/${encodeURIComponent(slugToFetch)}`)
      .then((res) => {
        if (!isMounted) return;
        if (res.data.success && res.data.scholar) {
          const s = res.data.scholar;
          setScholar(s);

          const fullName = `${s.title} ${s.first_name} ${s.surname}`;
          const canonicalSlug = toScholarSlug(s);
          const countrySlug = toCountrySlug(s.country);
          const uniSlug = toUniversitySlug(s.university_name);
          const avatarUrl =
            s.user?.avatar_url &&
            /^https?:\/\//i.test(s.user.avatar_url) &&
            !s.user.avatar_url.includes('unsplash')
              ? s.user.avatar_url
              : undefined;
          const bioSummary = s.bio
            ? s.bio.slice(0, 155).trim()
            : `${fullName} (${s.highest_degree}) in ${s.discipline} at ${s.university_name}, ${s.country}. Citations: ${s.citations_count || 0}, h-index: ${s.google_h_index || 0}.`;

          updateDocumentSeo({
            title: `${fullName} — ${s.university_name} | Pan-African Scholars`,
            description: bioSummary,
            path: `/scholar/${canonicalSlug}`,
            ogType: 'profile',
            ogImage: avatarUrl,
            jsonLd: [
              buildBreadcrumbSchema([
                { name: 'Home', url: '/' },
                { name: 'Scholars Directory', url: '/directory' },
                { name: s.country, url: `/country/${countrySlug}` },
                { name: s.university_name, url: `/university/${uniSlug}` },
                { name: fullName, url: `/scholar/${canonicalSlug}` }
              ]),
              {
                '@type': 'Person',
                name: fullName,
                honorificPrefix: s.title,
                jobTitle:
                  Array.isArray(s.present_positions) && s.present_positions[0]
                    ? s.present_positions[0]
                    : `${s.title} (${s.highest_degree})`,
                description: s.bio || bioSummary,
                url: `${SITE_URL}/scholar/${canonicalSlug}`,
                ...(avatarUrl ? { image: avatarUrl } : {}),
                nationality: s.nationality || s.country,
                affiliation: {
                  '@type': 'CollegeOrUniversity',
                  name: s.university_name,
                  url: `${SITE_URL}/university/${uniSlug}`,
                  address: {
                    '@type': 'PostalAddress',
                    addressLocality: s.city,
                    addressCountry: s.country
                  }
                },
                knowsAbout: [s.discipline, s.research_focus].filter(Boolean),
                ...(Array.isArray(s.laureates) && s.laureates.length > 0
                  ? {
                      award: s.laureates.map((l) => `${l.awardTitle} (${l.edition})`),
                      hasCredential: s.laureates.map((l) => ({
                        '@type': 'EducationalOccupationalCredential',
                        credentialCategory: l.tier,
                        name: l.awardTitle,
                        identifier: l.certificateCode,
                        url: `${SITE_URL}/verify/${l.certificateCode}`
                      }))
                    }
                  : {})
              }
            ]
          });
        } else {
          setError('Scholar record not found.');
        }
      })
      .catch(() => {
        if (isMounted) {
          setError('Scholar profile could not be loaded.');
          updateDocumentSeo({
            title: 'Scholar Not Found | Pan-African Scholars',
            description: 'The requested scholar profile could not be found.',
            path: `/scholar/${slugToFetch}`,
            noindex: true
          });
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [scholarSlug]);

  const handleCopyProfileLink = () => {
    if (!scholar) return;
    const shareUrl = `https://www.panafricanscholars.com/scholar/${toScholarSlug(scholar)}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-3">
        <div className="w-10 h-10 border-3 border-coral-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-semibold text-slate-500">Loading verified scholar profile...</p>
      </div>
    );
  }

  if (error || !scholar) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Scholar Profile Not Found</h1>
        <p className="text-sm text-slate-600">{error || 'This scholar record does not exist.'}</p>
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className="px-5 py-2.5 rounded-xl btn-coral text-sm font-bold inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Scholars Directory</span>
        </button>
      </div>
    );
  }

  const fullName = `${scholar.title} ${scholar.first_name}${scholar.initials ? ` ${scholar.initials}` : ''} ${scholar.surname}`;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Scholars Directory</span>
        </button>

        <button
          type="button"
          onClick={handleCopyProfileLink}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-coral-400 text-xs font-bold text-slate-700 shadow-xs transition"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-coral-500" />}
          <span>{copied ? 'Profile URL Copied' : 'Copy Public Profile Link'}</span>
        </button>
      </div>

      {/* Scholar Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-soft-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          <img
            src={scholar.user?.avatar_url && !scholar.user.avatar_url.includes('unsplash') ? scholar.user.avatar_url : '/default-avatar.svg'}
            alt={fullName}
            onError={(e) => { e.currentTarget.src = '/default-avatar.svg'; }}
            className="w-24 h-24 rounded-3xl object-cover border-4 border-brand-100 shadow-md bg-slate-900 shrink-0"
          />

          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="px-3 py-1 rounded-full bg-brand-100 text-brand-800 font-extrabold text-xs">
                {scholar.title} ({scholar.highest_degree})
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1">
                <Globe2 className="w-3 h-3" />
                {scholar.nationality || scholar.country}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Verified Faculty Record
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {fullName}
            </h1>

            <p className="text-sm font-semibold text-brand-700 flex items-center justify-center sm:justify-start gap-1.5">
              <BookOpen className="w-4 h-4 shrink-0" />
              <a
                href={`/discipline/${toDisciplineSlug(scholar.discipline)}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('discipline', toDisciplineSlug(scholar.discipline));
                }}
                className="hover:underline"
              >
                {scholar.discipline}
              </a>
            </p>

            <p className="text-xs text-slate-500 flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <a
                href={`/university/${toUniversitySlug(scholar.university_name)}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('university', toUniversitySlug(scholar.university_name));
                }}
                className="font-semibold hover:text-slate-900 hover:underline"
              >
                {scholar.university_name}
              </a>
              <span>• {scholar.campus || 'Main Campus'}, {scholar.city},</span>
              <a
                href={`/country/${toCountrySlug(scholar.country)}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('country', toCountrySlug(scholar.country));
                }}
                className="font-semibold hover:text-slate-900 hover:underline"
              >
                {scholar.country}
              </a>
            </p>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
          <div className="p-3.5 rounded-2xl bg-brand-50 border border-brand-100 text-center">
            <span className="text-[10px] uppercase font-bold text-brand-600 block">Total Citations</span>
            <span className="text-lg font-black text-brand-900 tabular-nums">
              {(scholar.citations_count || 0).toLocaleString()}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-100 text-center">
            <span className="text-[10px] uppercase font-bold text-indigo-600 block">Publications</span>
            <span className="text-lg font-black text-indigo-900 tabular-nums">{scholar.publications_count || 0}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-100 text-center">
            <span className="text-[10px] uppercase font-bold text-emerald-600 block">Google h-index</span>
            <span className="text-lg font-black text-emerald-900 tabular-nums">{scholar.google_h_index || 0}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-100 text-center">
            <span className="text-[10px] uppercase font-bold text-amber-600 block">i10-index</span>
            <span className="text-lg font-black text-amber-900 tabular-nums">{scholar.google_i10_index || 0}</span>
          </div>
        </div>

        {/* Biography */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Academic Biography</h2>
          <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
            {scholar.bio || 'No professional biography provided yet.'}
          </p>
          {scholar.research_focus && (
            <p className="text-xs text-slate-600 pt-1">
              <strong className="text-slate-800">Research Focus:</strong> {scholar.research_focus}
            </p>
          )}
        </section>

        {/* Positions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Present Positions</h2>
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
              {Array.isArray(scholar.present_positions) && scholar.present_positions.length > 0 ? (
                scholar.present_positions.map((pos, i) => (
                  <div key={i} className="text-xs font-semibold text-slate-800 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
                    <span>{pos}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">None specified</p>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Past Leadership Positions</h2>
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
              {Array.isArray(scholar.past_positions) && scholar.past_positions.length > 0 ? (
                scholar.past_positions.map((pos, i) => (
                  <div key={i} className="text-xs font-semibold text-slate-700 flex items-start gap-2">
                    <Award className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{pos}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">None specified</p>
              )}
            </div>
          </section>
        </div>

        {/* Supervision & Contact */}
        <div className="p-4 rounded-2xl bg-slate-100/70 border border-slate-200 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-600 gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              <strong className="text-slate-800">Ph.D.s Supervised:</strong> {scholar.phd_count || 0}
            </span>
            <span>
              <strong className="text-slate-800">M.Sc.s Supervised:</strong> {scholar.msc_count || 0}
            </span>
            <span>
              <strong className="text-slate-800">Patents:</strong> {scholar.patents_count || 0}
            </span>
          </div>
          {scholar.official_email && (
            <div className="flex items-center space-x-1 font-semibold text-brand-700">
              <Mail className="w-3.5 h-3.5" />
              <span>{scholar.official_email}</span>
            </div>
          )}
        </div>

        {/* Verified Laureate Honors (if awarded) */}
        {Array.isArray(scholar.laureates) && scholar.laureates.length > 0 && (
          <section className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>Conferred Pan-African Scholars Laureate Honors</span>
            </h2>
            <div className="space-y-1.5">
              {scholar.laureates.map((l) => (
                <div key={l.certificateCode} className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-800">
                  <span className="font-bold">
                    {l.awardTitle} ({l.tier})
                  </span>
                  <a
                    href={`/verify/${l.certificateCode}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveTab('verify');
                    }}
                    className="font-mono font-bold text-amber-900 underline"
                  >
                    Verify {l.certificateCode}
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Embeddable Backlink Badge */}
        <ScholarEmbedBadge scholar={scholar} />
      </div>
    </article>
  );
}
