import React, { useState, useEffect } from 'react';
import { Users, Search, Building2, Globe2, BookOpen, ExternalLink, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../services/api';
import AdminHeader from '../components/AdminHeader';
import { downloadCsv } from '../utils/csvExport';

export default function AdminFacultyPage() {
  const [scholars, setScholars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchFaculty = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50', page: String(targetPage) });
      if (search.trim()) params.set('search', search.trim());
      const res = await api.get(`/profiles/directory?${params.toString()}`);
      if (res.data.success) {
        setScholars(res.data.scholars || []);
        setTotalPages(res.data.totalPages || 1);
        setTotalCount(res.data.totalCount || (res.data.scholars || []).length);
      }
    } catch (err) {
      console.error('Failed to load faculty:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFaculty(page);
  }, [page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchFaculty(1);
  };

  return (
    <div className="space-y-8 pb-12">
      <AdminHeader
        title="Pan-African Faculty Registry"
        subtitle="Complete database of verified doctoral scholars (PhD/Dr.) and professors, citations, publication volumes, and institutional affiliations."
        onRefresh={() => fetchFaculty(page)}
      />

      <div className="px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search faculty by name, country, or university..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-brand-500 shadow-xs placeholder:text-slate-400"
              />
            </div>
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
              Search
            </button>
          </form>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `faculty-registry-page-${page}.csv`,
                ['Name', 'Title', 'University', 'University Country', 'Residence Country', 'Origin Country', 'Discipline', 'Publications', 'Citations', 'H-Index'],
                scholars.map((s) => [
                  `${s.first_name} ${s.surname}`,
                  s.title,
                  s.university_name,
                  s.country,
                  s.residence_country || '',
                  s.nationality || '',
                  s.discipline,
                  s.publications_count,
                  s.citations_count,
                  s.google_h_index
                ])
              )
            }
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({scholars.length})</span>
          </button>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-soft-xl">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400">Loading faculty...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                  <tr>
                    <th className="py-4 px-6">Scholar / Professor Name</th>
                    <th className="py-4 px-6">University</th>
                    <th className="py-4 px-6">Country</th>
                    <th className="py-4 px-6">Discipline</th>
                    <th className="py-4 px-6">Publications</th>
                    <th className="py-4 px-6">Citations</th>
                    <th className="py-4 px-6">Google H-Index</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {scholars.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition">
                      <td className="py-4 px-6 font-bold text-slate-900 flex items-center space-x-3">
                        <img
                          src={s.user?.avatar_url || '/default-avatar.svg'}
                          alt="avatar"
                          className="w-8 h-8 rounded-full object-cover border border-slate-200 bg-slate-100"
                        />
                        <span>{s.title} {s.first_name} {s.surname}</span>
                      </td>
                      <td className="py-4 px-6 text-slate-800">{s.university_name}</td>
                      <td className="py-4 px-6 text-emerald-700 font-semibold">{s.country}</td>
                      <td className="py-4 px-6 text-slate-500 max-w-xs truncate">{s.discipline}</td>
                      <td className="py-4 px-6 font-bold text-slate-700">{s.publications_count}</td>
                      <td className="py-4 px-6 font-bold text-amber-700">{s.citations_count?.toLocaleString()}</td>
                      <td className="py-4 px-6 font-black text-brand-600">{s.google_h_index}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} ({totalCount.toLocaleString()} total scholars)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
