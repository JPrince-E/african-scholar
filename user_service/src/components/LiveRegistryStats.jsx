import React, { useState } from 'react';

const slugifySegment = (text = '') =>
  String(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export default function LiveRegistryStats({
  liveRegistry,
  liveCountries = [],
  liveUniversities = [],
  setActiveTab
}) {
  const [view, setView] = useState('universities'); // 'overview' | 'universities' | 'countries'
  const [query, setQuery] = useState('');

  if (!liveRegistry) {
    return null;
  }

  const normalizedQuery = query.trim().toLowerCase();
  const filteredUniversities = normalizedQuery
    ? liveUniversities.filter(
        (u) =>
          u.universityName.toLowerCase().includes(normalizedQuery) ||
          u.country.toLowerCase().includes(normalizedQuery) ||
          u.topDiscipline.toLowerCase().includes(normalizedQuery)
      )
    : liveUniversities;

  const filteredCountries = normalizedQuery
    ? liveCountries.filter(
        (c) =>
          c.country.toLowerCase().includes(normalizedQuery) ||
          (c.universities || []).some((u) => u.toLowerCase().includes(normalizedQuery))
      )
    : liveCountries;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6" id="live-registry-metrics">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-soft-xl p-6 sm:p-8 space-y-6">
        {/* Header & View Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Registered Network &amp; Impact Metrics
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Live figures calculated directly from registered accounts, scholars, universities, and countries across Africa.
            </p>
          </div>

          <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setView('universities');
                setQuery('');
              }}
              className={`px-3.5 py-2 rounded-lg transition ${
                view === 'universities' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Universities ({liveRegistry.totalUniversities})
            </button>
            <button
              type="button"
              onClick={() => {
                setView('countries');
                setQuery('');
              }}
              className={`px-3.5 py-2 rounded-lg transition ${
                view === 'countries' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Countries ({liveRegistry.totalCountries})
            </button>
            <button
              type="button"
              onClick={() => {
                setView('overview');
                setQuery('');
              }}
              className={`px-3.5 py-2 rounded-lg transition ${
                view === 'overview' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Africa Totals
            </button>
          </div>
        </div>

        {/* Summary Strip (always visible) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Registered Users
            </span>
            <span className="text-xl font-black text-slate-900 mt-0.5 block">
              {liveRegistry.totalRegisteredUsers.toLocaleString()}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Total Scholars
            </span>
            <span className="text-xl font-black text-slate-900 mt-0.5 block">
              {liveRegistry.totalScholars.toLocaleString()}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Professors
            </span>
            <span className="text-xl font-black text-brand-700 mt-0.5 block">
              {liveRegistry.totalProfessors.toLocaleString()}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Doctors (Ph.D. / D.Sc.)
            </span>
            <span className="text-xl font-black text-emerald-700 mt-0.5 block">
              {liveRegistry.totalDoctors.toLocaleString()}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Universities
            </span>
            <span className="text-xl font-black text-slate-900 mt-0.5 block">
              {liveRegistry.totalUniversities.toLocaleString()}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              African Countries
            </span>
            <span className="text-xl font-black text-slate-900 mt-0.5 block">
              {liveRegistry.totalCountries} / 54
            </span>
          </div>
        </div>

        {/* Tab 1: Registered Universities */}
        {view === 'universities' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-600">
                Showing {filteredUniversities.length} of {liveUniversities.length} registered universities
              </p>
              <input
                type="search"
                aria-label="Filter registered universities"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search registered university or country..."
                className="w-full sm:w-72 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:outline-hidden focus:border-brand-500"
              />
            </div>

            {filteredUniversities.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No matching registered universities found.</p>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 sticky top-0 whitespace-nowrap">
                    <tr>
                      <th className="py-3 px-4">University Name</th>
                      <th className="py-3 px-4">Country</th>
                      <th className="py-3 px-3 text-right">Scholars</th>
                      <th className="py-3 px-3 text-right">Profs</th>
                      <th className="py-3 px-3 text-right">Doctors</th>
                      <th className="py-3 px-3 text-right">Citations</th>
                      <th className="py-3 px-3 text-right">Pubs</th>
                      <th className="py-3 px-3 text-right">Avg h-index</th>
                      <th className="py-3 px-3 text-right">Ph.D.s Sup.</th>
                      <th className="py-3 px-3 text-right">M.Sc.s Sup.</th>
                      <th className="py-3 px-4 text-right">Patents</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUniversities.map((u) => (
                      <tr
                        key={`${u.universityName}-${u.country}`}
                        onClick={() => setActiveTab && setActiveTab('university', slugifySegment(u.universityName))}
                        className="hover:bg-slate-50/90 transition cursor-pointer"
                      >
                        <td className="py-3 px-4 font-bold text-slate-900">{u.universityName}</td>
                        <td className="py-3 px-4 text-slate-600">{u.country}</td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900">{u.totalScholars.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-semibold text-brand-700">{u.professorsCount.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-semibold text-emerald-700">{u.doctorsCount.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-800">{u.totalCitations.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right text-slate-600">{u.totalPublications.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right text-slate-600">{u.avgHIndex}</td>
                        <td className="py-3 px-3 text-right text-slate-600">{(u.totalPhdsSupervised || 0).toLocaleString()}</td>
                        <td className="py-3 px-3 text-right text-slate-600">{(u.totalMscsSupervised || 0).toLocaleString()}</td>
                        <td className="py-3 px-4 text-right text-slate-600">{(u.totalPatents || 0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Registered Countries */}
        {view === 'countries' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-600">
                Showing {filteredCountries.length} of {liveCountries.length} registered African countries
              </p>
              <input
                type="search"
                aria-label="Filter registered countries"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country or university..."
                className="w-full sm:w-72 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:outline-hidden focus:border-brand-500"
              />
            </div>

            {filteredCountries.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No matching registered countries found.</p>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 sticky top-0 whitespace-nowrap">
                    <tr>
                      <th className="py-3 px-4">Country</th>
                      <th className="py-3 px-3 text-right">Scholars</th>
                      <th className="py-3 px-3 text-right">Profs</th>
                      <th className="py-3 px-3 text-right">Doctors</th>
                      <th className="py-3 px-3 text-right">Universities</th>
                      <th className="py-3 px-4">Institutions</th>
                      <th className="py-3 px-3 text-right">Citations</th>
                      <th className="py-3 px-3 text-right">Pubs</th>
                      <th className="py-3 px-3 text-right">Avg h-index</th>
                      <th className="py-3 px-3 text-right">Ph.D.s Sup.</th>
                      <th className="py-3 px-3 text-right">M.Sc.s Sup.</th>
                      <th className="py-3 px-4 text-right">Patents</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCountries.map((c) => (
                      <tr
                        key={c.country}
                        onClick={() => setActiveTab && setActiveTab('country', slugifySegment(c.country))}
                        className="hover:bg-slate-50/90 transition cursor-pointer"
                      >
                        <td className="py-3 px-4 font-bold text-slate-900">{c.country}</td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900">{c.totalScholars.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-semibold text-brand-700">{c.professorsCount.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-semibold text-emerald-700">{c.doctorsCount.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-700">{c.universitiesCount.toLocaleString()}</td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs truncate" title={(c.universities || []).join(', ')}>
                          {(c.universities || []).join(', ')}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-800">{c.totalCitations.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right text-slate-600">{(c.totalPublications || 0).toLocaleString()}</td>
                        <td className="py-3 px-3 text-right text-slate-600">{c.avgHIndex ?? 0}</td>
                        <td className="py-3 px-3 text-right text-slate-600">{(c.totalPhdsSupervised || 0).toLocaleString()}</td>
                        <td className="py-3 px-3 text-right text-slate-600">{(c.totalMscsSupervised || 0).toLocaleString()}</td>
                        <td className="py-3 px-4 text-right text-slate-600">{(c.totalPatents || 0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Africa Essential Metrics Overview */}
        {view === 'overview' && (
          <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-2xl border border-slate-200 bg-white min-w-0 text-center">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Total Citations</span>
              <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block tabular-nums break-words">
                {liveRegistry.totalCitations.toLocaleString()}
              </span>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-white min-w-0 text-center">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Total Publications</span>
              <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block tabular-nums break-words">
                {liveRegistry.totalPublications.toLocaleString()}
              </span>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-white min-w-0 text-center">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Avg h-index</span>
              <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block tabular-nums">
                {liveRegistry.avgHIndex ?? 0}
              </span>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-white min-w-0 text-center">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Ph.D.s Supervised</span>
              <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block tabular-nums break-words">
                {liveRegistry.totalPhdsSupervised.toLocaleString()}
              </span>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-white min-w-0 text-center">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">M.Sc.s Supervised</span>
              <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block tabular-nums break-words">
                {liveRegistry.totalMscsSupervised.toLocaleString()}
              </span>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-white min-w-0 text-center">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Patents</span>
              <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block tabular-nums break-words">
                {liveRegistry.totalPatents.toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
