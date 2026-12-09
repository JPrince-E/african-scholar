import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer } from 'lucide-react';
import {
  acquirePrintModalLock,
  releasePrintModalLock,
  printWithDocumentTitle
} from '../utils/printModal';

const parseJsonValue = (val, fallback) => {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
};

const toStringList = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
};

const extractDoiOrUrl = (text) => {
  const urlMatch = text.match(/https?:\/\/\S+/i);
  if (urlMatch) {
    const cleanText = text.replace(urlMatch[0], '').trim();
    return { cleanText: cleanText || text, link: urlMatch[0] };
  }
  const doiMatch = text.match(/(?:DOI:\s*)(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)/i);
  if (doiMatch) {
    return { cleanText: text, link: `https://doi.org/${doiMatch[1]}` };
  }
  return { cleanText: text, link: null };
};

const parsePublicationEntry = (entry) => {
  if (entry && typeof entry === 'object') {
    return {
      title: entry.title || 'Untitled Publication',
      journal: entry.journal || null,
      year: entry.year || null,
      quartile: entry.quartile || null,
      impactFactor: entry.impact_factor || entry.impactFactor || null,
      authors: entry.authors || null,
      citations: entry.citations_count ?? null,
      doi: entry.doi || null,
      raw: null
    };
  }

  const text = String(entry || '').trim();
  if (!text) return null;

  const crossrefMatch = text.match(
    /^(.+?)\s*\(([^,)]+),\s*(\d{4}|n\.d\.)\)\s*\u2014\s*"(.+?)"\s+by\s+(.+?)\.\s*Citations:\s*(\d+)\.\s*DOI:\s*(.+)$/i
  );
  if (crossrefMatch) {
    return {
      journal: crossrefMatch[1].trim(),
      quartile: crossrefMatch[2].trim(),
      year: crossrefMatch[3].trim(),
      title: crossrefMatch[4].trim(),
      authors: crossrefMatch[5].trim(),
      citations: Number(crossrefMatch[6]),
      doi: crossrefMatch[7].trim(),
      impactFactor: null,
      raw: text
    };
  }

  const orcidDoiSplit = text.split(/\s*\u2014\s*DOI:\s*/i);
  const bodyPart = orcidDoiSplit[0]?.trim() || text;
  const doiPart = orcidDoiSplit[1]?.trim() || null;

  if (bodyPart.includes(' \u2014 ')) {
    const firstSep = bodyPart.indexOf(' \u2014 ');
    const journalPart = bodyPart.slice(0, firstSep).trim();
    const rest = bodyPart.slice(firstSep + 3).trim();
    const yearMatch = rest.match(/^(.+?)\s*\((\d{4}|n\.d\.)\)\s*$/);
    if (yearMatch) {
      return {
        journal: journalPart,
        title: yearMatch[1].trim(),
        year: yearMatch[2].trim(),
        quartile: null,
        impactFactor: null,
        authors: null,
        citations: null,
        doi: doiPart,
        raw: text
      };
    }
  }

  const { cleanText, link } = extractDoiOrUrl(text);
  return {
    title: null,
    journal: null,
    year: null,
    quartile: null,
    impactFactor: null,
    authors: null,
    citations: null,
    doi: link,
    raw: cleanText
  };
};

const mergeReferees = (app, supportingEvidence) => {
  const dbReferees = Array.isArray(app?.referees) ? app.referees : [];
  const submittedReferees = Array.isArray(supportingEvidence?.referees)
    ? supportingEvidence.referees
    : [];

  const byEmail = new Map();

  for (const r of submittedReferees) {
    const email = (r.email || '').trim().toLowerCase();
    const key = email || `sub-${byEmail.size}`;
    byEmail.set(key, {
      name: r.name || 'Unnamed Referee',
      title: r.title || '',
      institution: r.institution || '',
      email: r.email || '',
      status: r.status || 'INVITED',
      comments: null,
      ratings: null,
      submittedAt: null
    });
  }

  for (const dbRef of dbReferees) {
    const email = (dbRef.referee_email || '').trim().toLowerCase();
    const key = email || `db-${dbRef.id}`;
    const existing = byEmail.get(key) || {};
    byEmail.set(key, {
      name: dbRef.referee_name || existing.name || 'Unnamed Referee',
      title: dbRef.referee_title || existing.title || '',
      institution: dbRef.referee_institution || existing.institution || '',
      email: dbRef.referee_email || existing.email || '',
      status: dbRef.status || existing.status || 'INVITED',
      comments: dbRef.confidential_comments || null,
      ratings: parseJsonValue(dbRef.ratings, null),
      submittedAt: dbRef.submitted_at || null
    });
  }

  return Array.from(byEmail.values());
};

const formatRefereeStatus = (status) => {
  const s = String(status || '').toUpperCase();
  if (s === 'SUBMITTED' || s === 'ENDORSED') return 'Endorsement Submitted';
  if (s === 'INVITED') return 'Invitation Sent — Pending Response';
  return status || 'Pending';
};

const formatApplicationStatus = (status) => {
  const s = String(status || '').toUpperCase();
  switch (s) {
    case 'SUBMITTED':
      return 'Submitted — Awaiting Jury';
    case 'UNDER_REVIEW':
      return 'Under Committee Review';
    case 'APPROVED':
      return 'Approved by Committee';
    case 'AWARDED':
      return 'Awarded — Laureate';
    case 'REJECTED':
      return 'Not Selected';
    default:
      return status || 'Submitted';
  }
};

const getDossierRef = (app) => {
  const ts = app?.submitted_at || app?.createdAt || app?.created_at;
  const parsed = ts ? new Date(ts) : null;
  const yr = parsed && !Number.isNaN(parsed.getTime()) ? parsed.getFullYear() : 2027;
  return `PAS-${yr}-${String(app?.id || 0).padStart(5, '0')}`;
};

export default function JuryDossierPackModal({ applications = [], onClose }) {
  const [includeReferees, setIncludeReferees] = useState(true);
  const [includeRubricSheet, setIncludeRubricSheet] = useState(true);
  const [blindReviewMode, setBlindReviewMode] = useState(false);

  useEffect(() => {
    acquirePrintModalLock();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      releasePrintModalLock();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  if (!applications || applications.length === 0) return null;

  const isBatch = applications.length > 1;
  const exportDateStr = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const dateTag = new Date().toISOString().slice(0, 10);
  const packRef = isBatch
    ? `PAS-JURY-PACK-${dateTag}-${applications.length}`
    : getDossierRef(applications[0]);

  const handlePrint = () => {
    const fileTitle = isBatch
      ? `Pan-African_Scholars_Jury_Review_Pack_${dateTag}_${applications.length}_Dossiers`
      : `Pan-African_Scholars_Dossier_${getDossierRef(applications[0])}`;
    printWithDocumentTitle(fileTitle);
  };

  const modalMarkup = (
    <div
      data-printable-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 my-auto">
        {/* Screen-Only Jury Packet Controls */}
        <div className="sticky top-0 z-20 bg-slate-900 text-white px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 print:hidden">
          <div>
            <div className="text-sm font-bold tracking-wide">
              {isBatch
                ? `External Jury Review Packet (${applications.length} Applications)`
                : `Evaluation Dossier · ${getDossierRef(applications[0])}`}
            </div>
            <p className="text-[11px] text-slate-400">
              Formatted cleanly for A4 PDF export so external jury members can review offline without portal access.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center space-x-1.5 cursor-pointer select-none text-slate-200">
              <input
                type="checkbox"
                checked={includeReferees}
                onChange={(e) => setIncludeReferees(e.target.checked)}
                className="rounded border-slate-600 accent-brand-500"
              />
              <span>Referee Endorsements</span>
            </label>

            <label className="inline-flex items-center space-x-1.5 cursor-pointer select-none text-slate-200">
              <input
                type="checkbox"
                checked={includeRubricSheet}
                onChange={(e) => setIncludeRubricSheet(e.target.checked)}
                className="rounded border-slate-600 accent-brand-500"
              />
              <span>Jury Scoring Sheet</span>
            </label>

            <label className="inline-flex items-center space-x-1.5 cursor-pointer select-none text-slate-200">
              <input
                type="checkbox"
                checked={blindReviewMode}
                onChange={(e) => setBlindReviewMode(e.target.checked)}
                className="rounded border-slate-600 accent-brand-500"
              />
              <span>Blind Review (Hide Name/Email)</span>
            </label>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition inline-flex items-center space-x-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Export {isBatch ? `${applications.length} Dossiers` : 'Dossier'} as PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close jury packet preview"
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Pages Body */}
        <div className="p-7 sm:p-11 bg-white text-slate-900 print:p-0">
          {/* Batch Cover Sheet & Summary Index (when exporting multiple applications) */}
          {isBatch && (
            <section className="space-y-6 pb-8 print:pb-0">
              <header className="border-b-2 border-slate-900 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 print:flex-row print:items-end">
                <div className="space-y-2">
                  <img
                    src="/logo-landscape-navy.png"
                    alt="Pan-African Scholars"
                    width="190"
                    height="66"
                    className="h-11 w-auto object-contain"
                  />
                  <div>
                    <h1 className="text-lg font-bold uppercase tracking-wider text-slate-900">
                      External Academic Jury Review Packet
                    </h1>
                    <p className="text-xs text-slate-600">
                      Confidential Evaluation Dossiers · Pan-African Scholars Directorate
                    </p>
                  </div>
                </div>

                <table className="text-xs border border-slate-300 border-collapse shrink-0">
                  <tbody>
                    <tr className="border-b border-slate-300">
                      <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1.5 text-left">Packet Ref</th>
                      <td className="px-3 py-1.5 font-mono font-bold text-slate-900">{packRef}</td>
                    </tr>
                    <tr className="border-b border-slate-300">
                      <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1.5 text-left">Export Date</th>
                      <td className="px-3 py-1.5 text-slate-800">{exportDateStr}</td>
                    </tr>
                    <tr>
                      <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1.5 text-left">Dossiers</th>
                      <td className="px-3 py-1.5 font-bold text-slate-900">{applications.length} Candidates</td>
                    </tr>
                  </tbody>
                </table>
              </header>

              <div className="border border-slate-300 bg-slate-50/70 p-4 text-xs text-slate-700 leading-relaxed">
                <span className="font-bold uppercase tracking-wide text-slate-900 block mb-1">
                  Instructions to External Academic Jurors
                </span>
                Please evaluate each candidate strictly against the Pan-African Scholars Benchmark Criteria listed in their respective dossier using the 100-point scoring rubric provided (Research Impact 35 pts, Continental Relevance 25 pts, Postgraduate Mentorship 20 pts, Grants & Outreach 20 pts). This packet is confidential and intended solely for independent peer adjudication.
              </div>

              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1.5">
                  Batch Candidate Index
                </h2>
                <table className="w-full text-[11px] border border-slate-300 border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-left uppercase text-slate-600">
                      <th className="px-2.5 py-2 font-semibold">#</th>
                      <th className="px-2.5 py-2 font-semibold">Ref</th>
                      <th className="px-2.5 py-2 font-semibold">Candidate</th>
                      <th className="px-2.5 py-2 font-semibold">Institution & Country</th>
                      <th className="px-2.5 py-2 font-semibold">Award & Tier</th>
                      <th className="px-2.5 py-2 font-semibold text-right">Cit. / Pubs / h</th>
                      <th className="px-2.5 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {applications.map((item, idx) => {
                      const prof = item.applicant?.profile;
                      const aw = parseJsonValue(item.award, {}) || {};
                      const candidateDisplay = blindReviewMode
                        ? `Anonymous Candidate #${idx + 1}`
                        : prof
                        ? `${prof.title || ''} ${prof.first_name || ''} ${prof.surname || ''}`.trim()
                        : item.applicant?.email || `Applicant #${item.id}`;
                      return (
                        <tr key={item.id}>
                          <td className="px-2.5 py-2 font-mono text-slate-500">{idx + 1}</td>
                          <td className="px-2.5 py-2 font-mono font-semibold text-slate-800">{getDossierRef(item)}</td>
                          <td className="px-2.5 py-2 font-semibold text-slate-900">{candidateDisplay}</td>
                          <td className="px-2.5 py-2 text-slate-700">
                            {prof?.university_name || 'N/A'}{prof?.country ? `, ${prof.country}` : ''}
                          </td>
                          <td className="px-2.5 py-2 text-slate-700">
                            {aw.title || 'Award'}{aw.tier ? ` (${aw.tier})` : ''}
                          </td>
                          <td className="px-2.5 py-2 font-mono text-right text-slate-800">
                            {(prof?.citations_count ?? 0).toLocaleString()} / {prof?.publications_count ?? 0} / {prof?.google_h_index ?? 0}
                          </td>
                          <td className="px-2.5 py-2 text-slate-700">{formatApplicationStatus(item.status)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Individual Candidate Dossiers (each starts on a fresh A4 page when batched) */}
          {applications.map((app, appIndex) => {
            const award = parseJsonValue(app.award, {}) || {};
            const supportingEvidence = parseJsonValue(app.supporting_evidence, {}) || {};
            const profile = app.applicant?.profile || {};
            const dossierId = getDossierRef(app);
            const submittedTs = app.submitted_at || app.createdAt || app.created_at;
            const parsedDate = submittedTs ? new Date(submittedTs) : null;
            const submissionDate =
              parsedDate && !Number.isNaN(parsedDate.getTime())
                ? parsedDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
                : 'Recorded on file';

            const q1q2Pubs = toStringList(supportingEvidence.q1_q2_publications)
              .map(parsePublicationEntry)
              .filter(Boolean);
            const highImpactPubs = toStringList(supportingEvidence.high_impact_publications)
              .map(parsePublicationEntry)
              .filter(Boolean);
            const legacyPubs = Array.isArray(supportingEvidence.publications)
              ? supportingEvidence.publications.map(parsePublicationEntry).filter(Boolean)
              : [];

            const allPublications = [
              ...q1q2Pubs.map((p) => ({ ...p, groupLabel: 'Q1 / Q2 Peer-Reviewed' })),
              ...highImpactPubs.map((p) => ({ ...p, groupLabel: 'High-Impact Output' })),
              ...(q1q2Pubs.length === 0 && highImpactPubs.length === 0
                ? legacyPubs.map((p) => ({ ...p, groupLabel: 'Submitted Publication' }))
                : [])
            ];

            const conferences = toStringList(supportingEvidence.conferences_list);
            const grants = toStringList(supportingEvidence.grants_and_collaborations);
            const supportingUrls = toStringList(supportingEvidence.supporting_urls);
            const regionalCitations =
              typeof supportingEvidence.regional_citations_spread === 'string'
                ? supportingEvidence.regional_citations_spread.trim()
                : '';
            const supervisionNotes =
              typeof supportingEvidence.supervision_graduates === 'string'
                ? supportingEvidence.supervision_graduates.trim()
                : '';

            const referees = mergeReferees(app, supportingEvidence);
            const criteriaList = parseJsonValue(award.evaluation_index, []);
            const existingJuryReviews = Array.isArray(app.juryReviews) ? app.juryReviews : [];

            const candidateDisplayName = blindReviewMode
              ? `Anonymous Candidate #${appIndex + 1} (${dossierId})`
              : [profile.title, profile.first_name, profile.initials, profile.surname].filter(Boolean).join(' ') ||
                app.applicant?.email ||
                'Applicant';

            const needsPageBreak = isBatch || appIndex > 0;

            return (
              <article
                key={app.id}
                className={`space-y-6 bg-white text-slate-900 ${
                  needsPageBreak ? 'print-page-break pt-10 mt-10 border-t-4 border-slate-900 print:border-t-0 print:mt-0 print:pt-0' : ''
                }`}
              >
                {/* Letterhead */}
                <header className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4 print:flex-row print:items-end">
                  <div className="space-y-1.5">
                    <img
                      src="/logo-landscape-navy.png"
                      alt="Pan-African Scholars"
                      width="175"
                      height="60"
                      className="h-10 w-auto object-contain"
                    />
                    <div>
                      <h2 className="text-base font-bold uppercase tracking-wider text-slate-900">
                        Jury Evaluation Dossier {isBatch ? `— Candidate ${appIndex + 1} of ${applications.length}` : ''}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {award.category || 'Academic'} Award · {award.tier || 'Continental'} Tier · {award.year || 2027} Cycle
                      </p>
                    </div>
                  </div>

                  <table className="text-xs border border-slate-300 border-collapse shrink-0">
                    <tbody>
                      <tr className="border-b border-slate-300">
                        <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1 text-left">Dossier Ref</th>
                        <td className="px-3 py-1 font-mono font-bold text-slate-900">{dossierId}</td>
                      </tr>
                      <tr className="border-b border-slate-300">
                        <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1 text-left">Submitted</th>
                        <td className="px-3 py-1 text-slate-800">{submissionDate}</td>
                      </tr>
                      <tr>
                        <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1 text-left">Stage</th>
                        <td className="px-3 py-1 font-semibold text-slate-900">{formatApplicationStatus(app.status)}</td>
                      </tr>
                    </tbody>
                  </table>
                </header>

                {/* Nominated Category Banner */}
                <div className="border border-slate-300 bg-slate-50/70 px-4 py-3 print-avoid-break">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Nominated Award Category
                  </span>
                  <div className="text-base font-bold text-slate-900">
                    {award.title || 'Pan-African Scholars Excellence Award'}
                  </div>
                </div>

                {/* Section I: Candidate Credentials & Metrics */}
                <section className="space-y-2 print-avoid-break">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1">
                    I. Candidate Profile & Bibliometric Indicators
                  </h3>
                  <table className="w-full text-xs border border-slate-300 border-collapse">
                    <tbody>
                      <tr className="border-b border-slate-200">
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left w-1/4">Candidate</th>
                        <td className="px-3 py-1.5 font-semibold text-slate-900 w-1/4">{candidateDisplayName}</td>
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left w-1/4">Highest Degree</th>
                        <td className="px-3 py-1.5 text-slate-800 w-1/4">{profile.highest_degree || 'Not specified'}</td>
                      </tr>
                      <tr className="border-b border-slate-200">
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left">Institution</th>
                        <td className="px-3 py-1.5 text-slate-800">{profile.university_name || 'Not specified'}</td>
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left">Country</th>
                        <td className="px-3 py-1.5 text-slate-800">{profile.country || 'Not specified'}</td>
                      </tr>
                      <tr className="border-b border-slate-200">
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left">Discipline</th>
                        <td className="px-3 py-1.5 text-slate-800">{profile.discipline || 'Not specified'}</td>
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left">Email</th>
                        <td className="px-3 py-1.5 font-mono text-[11px] text-slate-800 break-all">
                          {blindReviewMode ? 'Redacted (Blind Review)' : profile.official_email || app.applicant?.email || 'Not specified'}
                        </td>
                      </tr>
                      <tr className="border-b border-slate-200">
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left">Total Citations</th>
                        <td className="px-3 py-1.5 font-semibold text-slate-900">
                          {typeof profile.citations_count === 'number' ? profile.citations_count.toLocaleString() : '0'}
                        </td>
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left">Google H-Index</th>
                        <td className="px-3 py-1.5 font-semibold text-slate-900">{profile.google_h_index ?? '0'}</td>
                      </tr>
                      <tr>
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left">Publications</th>
                        <td className="px-3 py-1.5 text-slate-800">{profile.publications_count ?? '0'}</td>
                        <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-1.5 text-left">Postgrad Mentored</th>
                        <td className="px-3 py-1.5 text-slate-800">
                          {profile.phd_count ?? 0} Ph.D. · {profile.msc_count ?? 0} M.Sc.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </section>

                {/* Section II: Submitted Publications */}
                <section className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1">
                    II. Submitted Journal Articles & Citations ({allPublications.length})
                  </h3>

                  {allPublications.length === 0 ? (
                    <p className="text-xs text-slate-600 italic py-1">
                      No publication entries were included in this submission.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-300">
                      {allPublications.map((pub, idx) => (
                        <div key={idx} className="p-3 text-xs space-y-1 print-avoid-break">
                          <div className="flex items-start justify-between gap-3">
                            <div className="font-semibold text-slate-900 leading-snug">
                              <span className="font-mono text-slate-500 mr-2">{idx + 1}.</span>
                              {pub.title || pub.raw}
                            </div>
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-600 bg-slate-100 border border-slate-300 px-2 py-0.5 shrink-0">
                              {pub.quartile ? pub.quartile : pub.groupLabel}
                            </span>
                          </div>
                          {(pub.journal || pub.year || pub.authors || pub.citations !== null) && (
                            <p className="text-[11px] text-slate-700 pl-5">
                              {[
                                pub.journal,
                                pub.year ? `Year: ${pub.year}` : null,
                                pub.authors ? `Authors: ${pub.authors}` : null,
                                pub.citations !== null ? `Citations: ${pub.citations}` : null
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                          {pub.doi && (
                            <p className="text-[11px] font-mono text-slate-500 pl-5 break-all">
                              {pub.doi.startsWith('http') ? pub.doi : `DOI: ${pub.doi}`}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Section III: Conferences, Grants, Supervision & Citation Spread */}
                <section className="space-y-2.5 print-avoid-break">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1">
                    III. Conferences, Grants, Supervision & Citation Spread
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="border border-slate-300 p-3 space-y-1">
                      <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                        Conferences & Symposia (Last 3 Years)
                      </h4>
                      {conferences.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-800">
                          {conferences.map((item, i) => (
                            <li key={i} className="leading-snug">{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-500 italic">None recorded.</p>
                      )}
                    </div>

                    <div className="border border-slate-300 p-3 space-y-1">
                      <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                        Grants & Institutional Collaborations
                      </h4>
                      {grants.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-800">
                          {grants.map((item, i) => (
                            <li key={i} className="leading-snug">{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-500 italic">None recorded.</p>
                      )}
                    </div>

                    <div className="border border-slate-300 p-3 space-y-1">
                      <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                        Regional / Continental Citation Spread
                      </h4>
                      {regionalCitations ? (
                        <p className="text-slate-800 leading-relaxed whitespace-pre-line break-all">{regionalCitations}</p>
                      ) : (
                        <p className="text-slate-500 italic">Not provided.</p>
                      )}
                    </div>

                    <div className="border border-slate-300 p-3 space-y-1">
                      <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                        Postgraduate Supervision Record
                      </h4>
                      {supervisionNotes ? (
                        <p className="text-slate-800 leading-relaxed whitespace-pre-line">{supervisionNotes}</p>
                      ) : (
                        <p className="text-slate-500 italic">Not provided.</p>
                      )}
                    </div>
                  </div>

                  {supportingUrls.length > 0 && (
                    <div className="border border-slate-300 p-3 text-xs space-y-1">
                      <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                        Supporting Verification URLs
                      </h4>
                      <ul className="space-y-0.5 font-mono text-[11px] text-slate-700 break-all">
                        {supportingUrls.map((u, i) => (
                          <li key={i}>{u}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>

                {/* Section IV: Referee Endorsements */}
                {includeReferees && (
                  <section className="space-y-2 print-avoid-break">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1">
                      IV. Confidential Referee Endorsements
                    </h3>
                    {referees.length === 0 ? (
                      <p className="text-xs text-slate-600 italic py-1">
                        No referees recorded on this submission.
                      </p>
                    ) : (
                      <div className="border border-slate-300 divide-y divide-slate-200">
                        {referees.map((ref, i) => (
                          <div key={i} className="p-3 text-xs space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-semibold text-slate-900">
                                  {ref.title ? `${ref.title} ` : ''}{ref.name}
                                </span>
                                {ref.institution && (
                                  <span className="text-slate-600"> · {ref.institution}</span>
                                )}
                                {ref.email && (
                                  <span className="text-slate-500 font-mono text-[11px]"> ({ref.email})</span>
                                )}
                              </div>
                              <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 border border-slate-300 bg-slate-50 text-slate-700">
                                {formatRefereeStatus(ref.status)}
                              </span>
                            </div>
                            {ref.comments && (
                              <p className="text-[11px] text-slate-700 bg-slate-50 p-2 border-l-2 border-slate-400">
                                “{ref.comments}”
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Section V: Award Benchmark Criteria & Printable Jury Scoring Rubric */}
                {includeRubricSheet && (
                  <section className="space-y-3 print-avoid-break">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1">
                      V. Benchmark Criteria & Independent Jury Evaluation Sheet
                    </h3>

                    {Array.isArray(criteriaList) && criteriaList.length > 0 && (
                      <table className="w-full text-[11px] border border-slate-300 border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-300 text-left uppercase text-slate-600">
                            <th className="px-3 py-1.5 font-semibold w-1/3">Benchmark Criterion</th>
                            <th className="px-3 py-1.5 font-semibold">Requirement Standard</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {criteriaList.map((crit, i) => (
                            <tr key={i}>
                              <td className="px-3 py-1.5 font-semibold text-slate-800">{crit.benchmark}</td>
                              <td className="px-3 py-1.5 text-slate-700">{crit.rule}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {/* Printable Juror Scoring Sheet */}
                    <table className="w-full text-xs border border-slate-400 border-collapse">
                      <thead>
                        <tr className="bg-slate-900 text-white text-[11px] uppercase">
                          <th className="px-3 py-2 text-left font-semibold">Jury Assessment Domain</th>
                          <th className="px-3 py-2 text-center font-semibold w-24">Max Score</th>
                          <th className="px-3 py-2 text-center font-semibold w-28">Juror Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300">
                        <tr>
                          <td className="px-3 py-2 text-slate-800 font-medium">1. Research Impact, Citations & Q1/Q2 Publications</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-600">35</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-500">____ / 35</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-2 text-slate-800 font-medium">2. Continental Relevance & Scientific Originality</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-600">25</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-500">____ / 25</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-2 text-slate-800 font-medium">3. Postgraduate Mentorship (Ph.D. / M.Sc. Supervision)</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-600">20</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-500">____ / 20</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-2 text-slate-800 font-medium">4. Competitive Grants, Collaborations & Outreach</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-600">20</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-500">____ / 20</td>
                        </tr>
                        <tr className="bg-slate-50 font-bold">
                          <td className="px-3 py-2 text-slate-900 uppercase text-[11px]">Composite Jury Score</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-900">100</td>
                          <td className="px-3 py-2 text-center font-mono text-slate-900">____ / 100</td>
                        </tr>
                      </tbody>
                    </table>

                    <div className="border border-slate-300 p-3 text-xs space-y-3">
                      <div className="flex flex-wrap items-center gap-6">
                        <span className="font-bold uppercase text-[11px] text-slate-700">Recommendation:</span>
                        <span>[ &nbsp; ] Recommend for Award</span>
                        <span>[ &nbsp; ] Needs Clarification / Revision</span>
                        <span>[ &nbsp; ] Do Not Recommend</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-[11px] text-slate-600">
                        <div className="border-b border-slate-400 pb-4">Juror Name & Affiliation:</div>
                        <div className="border-b border-slate-400 pb-4">Signature & Date:</div>
                      </div>
                      <div className="text-[11px] text-slate-600 pt-1">
                        <span>Juror Written Remarks:</span>
                        <div className="border-b border-slate-300 h-5" />
                        <div className="border-b border-slate-300 h-5" />
                      </div>
                    </div>

                    {existingJuryReviews.length > 0 && (
                      <div className="border border-slate-300 p-3 text-xs space-y-1 bg-slate-50">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-600 block">
                          Recorded Secretariat / Prior Juror Scores ({existingJuryReviews.length})
                        </span>
                        {existingJuryReviews.map((rev, idx) => (
                          <div key={idx} className="flex justify-between text-[11px] text-slate-700">
                            <span>{rev.juror_name} ({rev.juror_region || 'Jury'})</span>
                            <span className="font-mono font-semibold">{rev.composite_score} / 100 · {rev.recommendation}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                <footer className="pt-3 border-t border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-slate-500 print:flex-row print-avoid-break">
                  <span>Pan-African Scholars Platform · Strictly Confidential External Jury Packet</span>
                  <span className="font-mono">{dossierId}</span>
                </footer>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );

  return createPortal(modalMarkup, document.body);
}
