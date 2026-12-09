import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Globe2,
  ShieldCheck,
  Users
} from 'lucide-react';
import api from '../services/api';
import {
  SITE_URL,
  buildBreadcrumbSchema,
  updateDocumentSeo
} from '../utils/seo';

export default function HubPage({ hubType, hubSlug, setActiveTab }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;
    if (!hubType || !hubSlug) {
      setError('Hub identifier missing.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    api
      .get(`/seo/hub/${encodeURIComponent(hubType)}/${encodeURIComponent(hubSlug)}`)
      .then((res) => {
        if (!isMounted) return;
        if (!res.data?.success) {
          setError('Registry hub not found.');
          return;
        }
        setData(res.data);

        const { hub, scholars = [] } = res.data;
        const canonicalPath = `/${hubType}/${hub.slug}`;

        const listSchema = {
          '@type': 'ItemList',
          name: `${hub.name} — Verified Scholars`,
          numberOfItems: scholars.length,
          itemListElement: scholars.map((s, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: s.full_name,
            url: `${SITE_URL}/scholar/${s.slug}`
          }))
        };

        if (hubType === 'country') {
          const desc = hub.stats
            ? `Academic excellence registry for ${hub.name}: ${hub.stats.scholars} mapped scholars (${hub.stats.professors} professors, ${hub.stats.phds} PhDs), flagship university ${hub.stats.flagship}, and ${hub.stats.laureates} laureates.`
            : `Verified university professors and doctoral scholars in ${hub.name} on Pan-African Scholars.`;
          updateDocumentSeo({
            title: `Top Scholars & Universities in ${hub.name} | Pan-African Scholars`,
            description: desc,
            path: canonicalPath,
            jsonLd: [
              buildBreadcrumbSchema([
                { name: 'Home', url: '/' },
                { name: 'Scholars Directory', url: '/directory' },
                { name: hub.name, url: canonicalPath }
              ]),
              listSchema
            ]
          });
        } else if (hubType === 'university') {
          const desc = hub.benchmark
            ? `${hub.name} (${hub.country}) ranks #${hub.benchmark.rank} on the Pan-African Impact Index (Score ${hub.benchmark.impactScore}) with ${hub.benchmark.laureatesCount} laureates and ${hub.benchmark.citationsEvaluated} citations evaluated.`
            : `Verified professors, research citations, h-index scores, and doctoral scholars at ${hub.name}, ${hub.country}.`;
          updateDocumentSeo({
            title: `${hub.name} (${hub.country}) — Scholars & Research Impact | Pan-African Scholars`,
            description: desc,
            path: canonicalPath,
            jsonLd: [
              buildBreadcrumbSchema([
                { name: 'Home', url: '/' },
                { name: 'Scholars Directory', url: '/directory' },
                { name: hub.country, url: `/country/${hub.countrySlug}` },
                { name: hub.name, url: canonicalPath }
              ]),
              {
                '@type': 'CollegeOrUniversity',
                name: hub.name,
                url: `${SITE_URL}${canonicalPath}`,
                address: { '@type': 'PostalAddress', addressCountry: hub.country }
              },
              listSchema
            ]
          });
        } else if (hubType === 'discipline') {
          const desc = `Verified African professors and doctoral scholars in ${hub.name}: ${hub.registeredCount} scholars, ${hub.totalCitations.toLocaleString()} combined citations, average h-index ${hub.avgHIndex}.`;
          updateDocumentSeo({
            title: `${hub.name} Scholars Across Africa | Pan-African Scholars`,
            description: desc,
            path: canonicalPath,
            jsonLd: [
              buildBreadcrumbSchema([
                { name: 'Home', url: '/' },
                { name: 'Scholars Directory', url: '/directory' },
                { name: hub.name, url: canonicalPath }
              ]),
              listSchema
            ]
          });
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setError('Requested academic hub was not found.');
        updateDocumentSeo({
          title: 'Registry Hub Not Found | Pan-African Scholars',
          description: 'The requested academic hub was not found.',
          path: `/${hubType}/${hubSlug}`,
          noindex: true
        });
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [hubType, hubSlug]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center space-y-3">
        <div className="w-10 h-10 border-3 border-coral-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-semibold text-slate-500">Loading academic hub data...</p>
      </div>
    );
  }

  if (error || !data?.hub) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Academic Hub Not Found</h1>
        <p className="text-sm text-slate-600">{error || 'This registry page does not exist.'}</p>
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className="px-5 py-2.5 rounded-xl btn-coral text-sm font-bold inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Explore Full Scholars Directory</span>
        </button>
      </div>
    );
  }

  const { hub, scholars = [] } = data;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Breadcrumb Nav */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
        <button type="button" onClick={() => setActiveTab('landing')} className="hover:text-slate-900">
          Home
        </button>
        <span>/</span>
        <button type="button" onClick={() => setActiveTab('directory')} className="hover:text-slate-900">
          Scholars Directory
        </button>
        {hubType === 'university' && hub.country && (
          <>
            <span>/</span>
            <button
              type="button"
              onClick={() => setActiveTab('country', hub.countrySlug)}
              className="hover:text-slate-900"
            >
              {hub.country}
            </button>
          </>
        )}
        <span>/</span>
        <span className="text-slate-900 font-bold">{hub.name}</span>
      </nav>

      {/* Hero Summary Card */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-soft-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-brand-100 text-brand-800 text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5">
            {hubType === 'country' && <Globe2 className="w-3.5 h-3.5" />}
            {hubType === 'university' && <Building2 className="w-3.5 h-3.5" />}
            {hubType === 'discipline' && <BookOpen className="w-3.5 h-3.5" />}
            <span>
              {hubType === 'country'
                ? 'National Academic Registry'
                : hubType === 'university'
                ? 'Institution Impact Profile'
                : 'Continental Discipline Hub'}
            </span>
          </span>
          {hub.benchmark && (
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
              Africa Rank #{hub.benchmark.rank} • Impact Score {hub.benchmark.impactScore}
            </span>
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {hubType === 'country'
              ? `Academic Excellence in ${hub.name}`
              : hubType === 'discipline'
              ? `${hub.name} Researchers in Africa`
              : hub.name}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
            {hubType === 'country' && hub.stats
              ? `Verified academic footprint in ${hub.name}, anchored by flagship institution ${hub.stats.flagship} with ${hub.stats.scholars} mapped scholars across professorial and doctoral tiers.`
              : hubType === 'university' && hub.benchmark
              ? `Ranked #${hub.benchmark.rank} across Africa with leading strengths in ${hub.benchmark.topDiscipline}, ${hub.benchmark.citationsEvaluated} citations evaluated, and ${hub.benchmark.laureatesCount} continental laureates.`
              : `Aggregated faculty citations, Google Scholar h-index benchmarks, and institutional affiliations verified under the Pan-African Scholars Methodology.`}
          </p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] uppercase font-bold text-slate-500 block">Registered Profiles</span>
            <span className="text-xl font-black text-slate-900 tabular-nums">{hub.registeredCount}</span>
          </div>
          <div className="p-4 rounded-2xl bg-brand-50 border border-brand-100">
            <span className="text-[11px] uppercase font-bold text-brand-700 block">Combined Citations</span>
            <span className="text-xl font-black text-brand-900 tabular-nums">
              {(hub.totalCitations || 0).toLocaleString()}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
            <span className="text-[11px] uppercase font-bold text-emerald-700 block">Mean h-index</span>
            <span className="text-xl font-black text-emerald-900 tabular-nums">{hub.avgHIndex || 0}</span>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100">
            <span className="text-[11px] uppercase font-bold text-amber-700 block">
              {hub.stats ? 'Mapped Scholars' : hub.benchmark ? 'Laureates' : 'Countries'}
            </span>
            <span className="text-xl font-black text-amber-900 tabular-nums">
              {hub.stats
                ? hub.stats.scholars
                : hub.benchmark
                ? hub.benchmark.laureatesCount
                : hub.countries?.length || 1}
            </span>
          </div>
        </div>

        {/* Related Hub Cross-Links */}
        <div className="flex flex-wrap gap-2 pt-2">
          {Array.isArray(hub.universities) &&
            hub.universities.map((u) => (
              <a
                key={u.slug}
                href={`/university/${u.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('university', u.slug);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-brand-50 text-xs font-bold text-slate-700 hover:text-brand-700 transition"
              >
                {u.name}
              </a>
            ))}
          {Array.isArray(hub.disciplines) &&
            hub.disciplines.map((d) => (
              <a
                key={d.slug}
                href={`/discipline/${d.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('discipline', d.slug);
                }}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-xs font-bold text-indigo-700 transition"
              >
                {d.name}
              </a>
            ))}
          {Array.isArray(hub.countries) &&
            hub.countries.map((c) => (
              <a
                key={c.slug}
                href={`/country/${c.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('country', c.slug);
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-700 transition"
              >
                {c.name}
              </a>
            ))}
        </div>
      </section>

      {/* Registered Faculty Roster */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-coral-500" />
            <span>Verified Faculty Profiles ({scholars.length})</span>
          </h2>
          <button
            type="button"
            onClick={() => setActiveTab('methodology')}
            className="text-xs font-bold text-brand-700 hover:underline inline-flex items-center gap-1"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>How Metrics Are Verified</span>
          </button>
        </div>

        {scholars.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
            <img src="/logo-mark.svg" alt="" width="40" height="40" className="w-10 h-10 object-contain mx-auto" aria-hidden="true" />
            <h3 className="text-base font-bold text-slate-900">
              Inaugural 2027 Nominations Open in {hub.name}
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Faculty and doctoral researchers at {hub.name} can claim their verified profile for free ($0.00 1-year waiver) and nominate publications for the 2027 Excellence Awards.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('register_scholar')}
              className="px-5 py-2.5 rounded-xl btn-coral text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>Register Scholar Profile</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scholars.map((s) => (
              <a
                key={s.id}
                href={`/scholar/${s.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('scholar', s.slug);
                }}
                className="bg-white rounded-2xl border border-slate-200 hover:border-coral-400 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[11px] font-extrabold">
                      {s.title} ({s.highest_degree})
                    </span>
                    {s.laureates?.length > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold inline-flex items-center gap-1">
                        <Award className="w-3 h-3" />
                        <span>Laureate</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-black text-slate-900">{s.full_name}</h3>
                  <p className="text-xs font-semibold text-slate-600">
                    {s.university_name} • {s.country}
                  </p>
                  <p className="text-xs font-medium text-brand-700">{s.discipline}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Citations</span>
                    <span className="text-sm font-black text-slate-900 tabular-nums">
                      {s.citations_count.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">h-index</span>
                    <span className="text-sm font-black text-emerald-700 tabular-nums">{s.google_h_index}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Publications</span>
                    <span className="text-sm font-black text-indigo-700 tabular-nums">{s.publications_count}</span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
