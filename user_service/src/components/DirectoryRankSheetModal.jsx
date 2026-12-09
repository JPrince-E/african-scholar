import React, { useState, useEffect, useMemo } from 'react';
import { X, Download, Search, ChevronLeft, ChevronRight, ShieldCheck, Table } from 'lucide-react';
import api from '../services/api';
import { toScholarSlug } from '../utils/seo';

const BAND_SIZE = 1000;
const SUB_SLICE_SIZE = 250;

const isVerifiedAcademic = (email) => {
  if (!email) return false;
  const lower = email.toLowerCase();
  return lower.includes('.edu') || lower.includes('.ac.') || lower.includes('.org') || lower.includes('.gov');
};

export default function DirectoryRankSheetModal({
  filters,
  totalScholars = 0,
  onSelectScholar,
  onNavigateProfile,
  onClose
}) {
  const [band, setBand] = useState(1);
  const [loading, setLoading] = useState(true);
  const [sheetData, setSheetData] = useState({
    scholars: [],
    total: totalScholars,
    band: 1,
    totalBands: Math.max(1, Math.ceil(totalScholars / BAND_SIZE)),
    startRank: 0,
    endRank: 0
  });
  const [quickFilter, setQuickFilter] = useState('');
  const [subSlice, setSubSlice] = useState(0); // 0, 1, 2, 3 or -1 for All 1,000
  const [rankJumpInput, setRankJumpInput] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const loadBand = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (filters?.search?.trim()) params.append('search', filters.search.trim());
        if (filters?.country) params.append('country', filters.country);
        if (filters?.university) params.append('university', filters.university);
        if (filters?.category && filters.category !== 'ALL') params.append('category', filters.category);
        if (filters?.citationTier) params.append('citationTier', filters.citationTier);
        if (filters?.sortBy) params.append('sortBy', filters.sortBy);
        params.append('band', String(band));
        params.append('bandSize', String(BAND_SIZE));

        const res = await api.get(`/profiles/directory-sheet?${params.toString()}`, {
          signal: controller.signal
        });
        if (res.data?.success && isMounted) {
          setSheetData(res.data);
          setSubSlice(0);
        }
      } catch (err) {
        if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
          console.error('Failed loading rank sheet band:', err);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadBand();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [band, filters]);

  const filteredRows = useMemo(() => {
    const q = quickFilter.trim().toLowerCase();
    const rows = sheetData.scholars || [];
    if (!q) return rows;
    return rows.filter((s) =>
      `${s.first_name || ''} ${s.surname || ''} ${s.university_name || ''} ${s.country || ''} ${s.discipline || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [sheetData.scholars, quickFilter]);

  const visibleRows = useMemo(() => {
    if (quickFilter.trim() || subSlice === -1 || filteredRows.length <= SUB_SLICE_SIZE) {
      return filteredRows;
    }
    const start = subSlice * SUB_SLICE_SIZE;
    return filteredRows.slice(start, start + SUB_SLICE_SIZE);
  }, [filteredRows, quickFilter, subSlice]);

  const totalBands = Math.max(1, sheetData.totalBands || Math.ceil((sheetData.total || 0) / BAND_SIZE));

  const handleJumpToRank = (e) => {
    e.preventDefault();
    const targetRank = parseInt(rankJumpInput, 10);
    if (!targetRank || targetRank < 1) return;
    const targetBand = Math.min(totalBands, Math.ceil(targetRank / BAND_SIZE));
    setBand(targetBand);
    setRankJumpInput('');
  };

  const handleDownloadCsv = () => {
    const rows = sheetData.scholars || [];
    if (rows.length === 0) return;
    const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Rank', 'Title', 'First Name', 'Surname', 'Degree', 'Institution', 'Country', 'Discipline', 'Citations', 'H-Index', 'Publications'];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.rank,
          escapeCsv(r.title),
          escapeCsv(r.first_name),
          escapeCsv(r.surname),
          escapeCsv(r.highest_degree),
          escapeCsv(r.university_name),
          escapeCsv(r.country),
          escapeCsv(r.discipline),
          r.citations_count ?? 0,
          r.google_h_index ?? 0,
          r.publications_count ?? 0
        ].join(',')
      )
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pan-african-scholars-ranks-${sheetData.startRank}-${sheetData.endRank}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sortLabel =
    filters?.sortBy === 'google_h_index'
      ? 'Google H-Index'
      : filters?.sortBy === 'publications_count'
      ? 'Publications'
      : filters?.sortBy === 'created_at'
      ? 'Registration Date'
      : 'Citations';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs">
      <div className="w-full max-w-6xl h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Sheet Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-slate-800 border border-slate-700">
              <Table className="w-4 h-4 text-coral-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                Ranked Scholar Index Sheet — Grouped by 1,000s
              </h2>
              <p className="text-[11px] text-slate-400">
                Ranked by <span className="text-slate-200 font-semibold">{sortLabel}</span> · Showing ranks{' '}
                <span className="text-white font-semibold">
                  {sheetData.startRank.toLocaleString()}–{sheetData.endRank.toLocaleString()}
                </span>{' '}
                of <span className="text-white font-semibold">{(sheetData.total || 0).toLocaleString()}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={loading || visibleRows.length === 0}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-slate-200 inline-flex items-center space-x-1.5 border border-slate-700 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Band CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close rank sheet"
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 1,000-Scholar Band Selector & Quick Filter Toolbar */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 space-y-2.5 shrink-0 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Band Picker (Thousands Groups) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">
                Rank Band (1,000s):
              </span>

              {totalBands <= 8 ? (
                Array.from({ length: totalBands }, (_, i) => {
                  const bNum = i + 1;
                  const startR = i * BAND_SIZE + 1;
                  const endR = Math.min((i + 1) * BAND_SIZE, sheetData.total || (i + 1) * BAND_SIZE);
                  const active = band === bNum;
                  return (
                    <button
                      key={bNum}
                      type="button"
                      onClick={() => setBand(bNum)}
                      className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      #{startR.toLocaleString()}–{endR.toLocaleString()}
                    </button>
                  );
                })
              ) : (
                <div className="flex items-center space-x-1.5">
                  <button
                    type="button"
                    disabled={band <= 1}
                    onClick={() => setBand((b) => Math.max(1, b - 1))}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40"
                    aria-label="Previous 1,000 band"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <select
                    value={band}
                    onChange={(e) => setBand(Number(e.target.value))}
                    aria-label="Select 1,000-scholar rank band"
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-mono text-xs font-bold text-slate-800"
                  >
                    {Array.from({ length: totalBands }, (_, i) => {
                      const bNum = i + 1;
                      const startR = i * BAND_SIZE + 1;
                      const endR = Math.min((i + 1) * BAND_SIZE, sheetData.total);
                      return (
                        <option key={bNum} value={bNum}>
                          Ranks #{startR.toLocaleString()} – #{endR.toLocaleString()}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    disabled={band >= totalBands}
                    onClick={() => setBand((b) => Math.min(totalBands, b + 1))}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40"
                    aria-label="Next 1,000 band"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Jump directly to Rank # */}
            {totalBands > 1 && (
              <form onSubmit={handleJumpToRank} className="flex items-center space-x-1.5">
                <input
                  type="number"
                  min="1"
                  max={sheetData.total || 1000000}
                  value={rankJumpInput}
                  onChange={(e) => setRankJumpInput(e.target.value)}
                  placeholder="Jump to Rank #"
                  className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-hidden focus:border-azure-500"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800"
                >
                  Go
                </button>
              </form>
            )}
          </div>

          {/* Search inside band & sub-chunk toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                placeholder="Filter inside this 1,000-scholar band (name, university, country)..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-hidden focus:border-azure-500"
              />
            </div>

            {!quickFilter.trim() && filteredRows.length > SUB_SLICE_SIZE && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] text-slate-500 font-semibold mr-1">View slice:</span>
                {Array.from({ length: Math.ceil(filteredRows.length / SUB_SLICE_SIZE) }, (_, sIdx) => {
                  const baseOffset = (band - 1) * BAND_SIZE;
                  const from = baseOffset + sIdx * SUB_SLICE_SIZE + 1;
                  const to = Math.min(baseOffset + (sIdx + 1) * SUB_SLICE_SIZE, sheetData.endRank);
                  return (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => setSubSlice(sIdx)}
                      className={`px-2 py-1 rounded text-[11px] font-mono font-semibold ${
                        subSlice === sIdx
                          ? 'bg-azure-700 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {from.toLocaleString()}–{to.toLocaleString()}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSubSlice(-1)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold ${
                    subSlice === -1
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Show All ({filteredRows.length})
                </button>
              </div>
            )}
          </div>
        </div>

        {/* High-Density Spreadsheet Table */}
        <div className="flex-1 overflow-auto bg-white">
          {loading ? (
            <div className="py-20 text-center text-xs text-slate-500">
              Loading ranked scholar sheet...
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="py-20 text-center text-xs text-slate-500">
              No scholars matched this filter inside band #{sheetData.startRank}–{sheetData.endRank}.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-300 text-[10px] uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-bold w-16">Rank</th>
                  <th className="py-2.5 px-3 font-bold">Scholar</th>
                  <th className="py-2.5 px-3 font-bold hidden md:table-cell">Institution</th>
                  <th className="py-2.5 px-3 font-bold hidden sm:table-cell">Country</th>
                  <th className="py-2.5 px-3 font-bold hidden lg:table-cell">Discipline</th>
                  <th className="py-2.5 px-3 font-bold text-right">Citations</th>
                  <th className="py-2.5 px-3 font-bold text-right">H-Index</th>
                  <th className="py-2.5 px-3 font-bold text-right hidden sm:table-cell">Pubs</th>
                  <th className="py-2.5 px-3 font-bold text-right w-28">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRows.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition">
                    <td className="py-2 px-3 font-mono font-bold text-slate-700">
                      #{s.rank?.toLocaleString()}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center space-x-1.5">
                        <span className="font-bold text-slate-900">
                          {s.title} {s.first_name} {s.surname}
                        </span>
                        {isVerifiedAcademic(s.official_email || s.user?.email) && (
                          <ShieldCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" title="Verified Academic Email" />
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 md:hidden block">
                        {s.university_name} · {s.country}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-700 hidden md:table-cell max-w-[220px] truncate">
                      {s.university_name}
                    </td>
                    <td className="py-2 px-3 text-slate-600 hidden sm:table-cell whitespace-nowrap">
                      {s.country}
                    </td>
                    <td className="py-2 px-3 text-slate-600 hidden lg:table-cell max-w-[180px] truncate">
                      {s.discipline}
                    </td>
                    <td className="py-2 px-3 font-mono font-extrabold text-slate-900 text-right">
                      {(s.citations_count ?? 0).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-brand-700 text-right">
                      {s.google_h_index ?? 0}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-600 text-right hidden sm:table-cell">
                      {s.publications_count ?? 0}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => onSelectScholar(s)}
                        className="text-xs font-bold text-azure-700 hover:underline"
                      >
                        Quick View
                      </button>
                      {onNavigateProfile && (
                        <a
                          href={`/scholar/${toScholarSlug(s)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigateProfile(toScholarSlug(s));
                          }}
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 hidden sm:inline"
                        >
                          Page
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
