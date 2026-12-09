import React, { useEffect } from 'react';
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

const extractDoi = (text) => {
  const match = text.match(/(?:DOI:\s*|https?:\/\/(?:dx\.)?doi\.org\/)(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)/i);
  return match ? match[1] : null;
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

  // Crossref DOI helper format:
  // `${journal} (${quartile}, ${year}) — "${title}" by ${authors}. Citations: ${count}. DOI: ${doi}`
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

  // ORCID helper format:
  // `${journal} — ${title} (${year}) — DOI: ${doi}` or `${title} (${year}) — DOI: ${doi}`
  const orcidDoiSplit = text.split(/\s*\u2014\s*DOI:\s*/i);
  const bodyPart = orcidDoiSplit[0]?.trim() || text;
  const doiPart = orcidDoiSplit[1]?.trim() || extractDoi(text);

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

  return {
    title: null,
    journal: null,
    year: null,
    quartile: null,
    impactFactor: null,
    authors: null,
    citations: null,
    doi: doiPart,
    raw: text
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
      return 'Submitted — Awaiting Jury Review';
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

export default function NominationDossierModal({ app, profile, userEmail, onClose }) {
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

  if (!app) return null;

  const award = parseJsonValue(app.award, {}) || {};
  const supportingEvidence = parseJsonValue(app.supporting_evidence, {}) || {};
  const submittedTimestamp = app.submitted_at || app.createdAt || app.created_at;
  const parsedDate = submittedTimestamp ? new Date(submittedTimestamp) : null;
  const yearNum = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.getFullYear() : 2027;
  const dossierId = `PAS-${yearNum}-${String(app.id).padStart(5, '0')}`;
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
  // Support legacy applications that may have used supporting_evidence.publications
  const legacyPubs = Array.isArray(supportingEvidence.publications)
    ? supportingEvidence.publications.map(parsePublicationEntry).filter(Boolean)
    : [];

  const allPublications = [
    ...q1q2Pubs.map((p) => ({ ...p, groupLabel: 'Peer-Reviewed (Q1 / Q2)' })),
    ...highImpactPubs.map((p) => ({ ...p, groupLabel: 'High-Impact & Flagship Output' })),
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

  const candidateName = profile
    ? [profile.title, profile.first_name, profile.initials, profile.surname].filter(Boolean).join(' ')
    : userEmail || 'Applicant';

  const handlePrint = () => {
    printWithDocumentTitle(`Pan-African_Scholars_Dossier_${dossierId}`);
  };

  const modalMarkup = (
    <div
      data-printable-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 my-auto">
        {/* Screen-only Action Toolbar */}
        <div className="sticky top-0 z-20 bg-slate-900 text-white px-6 py-3.5 flex items-center justify-between border-b border-slate-800 print:hidden">
          <div className="text-xs sm:text-sm font-semibold tracking-wide text-slate-100">
            Nomination Dossier · <span className="font-mono">{dossierId}</span>
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-lg bg-coral-600 hover:bg-coral-500 text-white text-xs font-bold transition inline-flex items-center space-x-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save as PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dossier preview"
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="p-7 sm:p-11 space-y-7 bg-white text-slate-900 print:p-0 print:space-y-6">
          {/* Official Institutional Letterhead */}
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
                <h1 className="text-base font-bold uppercase tracking-wider text-slate-900">
                  Award Nomination Dossier
                </h1>
                <p className="text-xs text-slate-600">
                  Academic Evaluation Directorate · Pan-African Scholars Platform
                </p>
              </div>
            </div>

            <table className="text-xs border border-slate-300 border-collapse shrink-0">
              <tbody>
                <tr className="border-b border-slate-300">
                  <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1.5 text-left">Dossier Ref</th>
                  <td className="px-3 py-1.5 font-mono font-bold text-slate-900">{dossierId}</td>
                </tr>
                <tr className="border-b border-slate-300">
                  <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1.5 text-left">Submitted</th>
                  <td className="px-3 py-1.5 text-slate-800">{submissionDate}</td>
                </tr>
                <tr>
                  <th className="bg-slate-100 text-slate-600 font-semibold px-3 py-1.5 text-left">Status</th>
                  <td className="px-3 py-1.5 font-semibold text-slate-900">{formatApplicationStatus(app.status)}</td>
                </tr>
              </tbody>
            </table>
          </header>

          {/* Nominated Award Summary */}
          <section className="border border-slate-300 bg-slate-50/70 p-4 print:break-inside-avoid">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {award.category || 'Academic'} Award · {award.tier || 'Continental'} Tier · {award.year || yearNum} Cycle
                </p>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                  {award.title || 'Pan-African Scholars Excellence Award'}
                </h2>
              </div>
              <div className="text-xs text-slate-600 shrink-0">
                Fee Record:{' '}
                <span className="font-semibold text-slate-900">
                  {app.payment_status === 'FREE_FIRST_YEAR'
                    ? 'First-Year Waiver ($0.00)'
                    : app.payment_status === 'PAID'
                    ? `Paid ($${Number(app.application_fee_usd || 1).toFixed(2)})`
                    : app.payment_status || 'Recorded'}
                </span>
              </div>
            </div>
          </section>

          {/* Section I: Candidate Academic Credentials */}
          <section className="space-y-2.5 print:break-inside-avoid">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1.5">
              I. Candidate Academic Credentials
            </h3>

            <table className="w-full text-xs border border-slate-300 border-collapse">
              <tbody>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-2 text-left w-1/4">Full Name</th>
                  <td className="px-3 py-2 font-semibold text-slate-900 w-1/4">{candidateName}</td>
                  <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-2 text-left w-1/4">Highest Degree</th>
                  <td className="px-3 py-2 text-slate-800 w-1/4">{profile?.highest_degree || 'Not specified'}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-2 text-left">Institution</th>
                  <td className="px-3 py-2 text-slate-800">{profile?.university_name || 'Not specified'}</td>
                  <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-2 text-left">Country</th>
                  <td className="px-3 py-2 text-slate-800">{profile?.country || 'Not specified'}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-2 text-left">Discipline</th>
                  <td className="px-3 py-2 text-slate-800">{profile?.discipline || 'Not specified'}</td>
                  <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-2 text-left">Institutional Email</th>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-800 break-all">
                    {profile?.official_email || userEmail || 'Not specified'}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-2 text-left">Google Scholar H-Index</th>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {profile?.google_h_index !== null && profile?.google_h_index !== undefined ? profile.google_h_index : 'N/A'}
                  </td>
                  <th className="bg-slate-50 text-slate-600 font-semibold px-3 py-2 text-left">Recorded Citations</th>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {typeof profile?.citations_count === 'number' ? profile.citations_count.toLocaleString() : 'N/A'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Section II: Submitted Publications & Journal Record */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1.5">
              II. Submitted Publications & Citation Evidence ({allPublications.length})
            </h3>

            {allPublications.length === 0 ? (
              <p className="text-xs text-slate-600 italic py-2">
                No publication citations were included in this nomination submission.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-300">
                {allPublications.map((pub, idx) => (
                  <div key={idx} className="p-3.5 text-xs space-y-1 print:break-inside-avoid">
                    <div className="flex items-start justify-between gap-4">
                      <div className="font-semibold text-slate-900 leading-snug">
                        <span className="font-mono text-slate-500 mr-2">{idx + 1}.</span>
                        {pub.title || pub.raw}
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-600 bg-slate-100 border border-slate-300 px-2 py-0.5 shrink-0">
                        {pub.quartile ? `${pub.quartile}` : pub.groupLabel}
                      </span>
                    </div>

                    {(pub.journal || pub.year || pub.authors || pub.citations !== null) && (
                      <p className="text-[11px] text-slate-700 pl-5">
                        {[
                          pub.journal,
                          pub.year ? `Year: ${pub.year}` : null,
                          pub.authors ? `Authors: ${pub.authors}` : null,
                          pub.citations !== null ? `Citations: ${pub.citations}` : null,
                          pub.impactFactor ? `IF: ${pub.impactFactor}` : null
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}

                    {pub.doi && (
                      <p className="text-[11px] font-mono text-slate-500 pl-5 break-all">
                        DOI: {pub.doi}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section III: Conferences, Grants, Supervision & Citation Scope */}
          <section className="space-y-3 print:break-inside-avoid">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1.5">
              III. Supporting Academic Evidence
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-300 p-3.5 space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Conferences & Symposia
                </h4>
                {conferences.length > 0 ? (
                  <ul className="list-disc pl-4 space-y-1 text-slate-800">
                    {conferences.map((item, i) => (
                      <li key={i} className="leading-snug">{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-slate-500 italic">Not provided on submission.</p>
                )}
              </div>

              <div className="border border-slate-300 p-3.5 space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Grants & Institutional Collaborations
                </h4>
                {grants.length > 0 ? (
                  <ul className="list-disc pl-4 space-y-1 text-slate-800">
                    {grants.map((item, i) => (
                      <li key={i} className="leading-snug">{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-slate-500 italic">Not provided on submission.</p>
                )}
              </div>

              <div className="border border-slate-300 p-3.5 space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Regional & International Citation Scope
                </h4>
                {regionalCitations ? (
                  <p className="text-slate-800 leading-relaxed whitespace-pre-line">{regionalCitations}</p>
                ) : (
                  <p className="text-slate-500 italic">Not provided on submission.</p>
                )}
              </div>

              <div className="border border-slate-300 p-3.5 space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Graduate Supervision & Mentorship
                </h4>
                {supervisionNotes ? (
                  <p className="text-slate-800 leading-relaxed whitespace-pre-line">{supervisionNotes}</p>
                ) : (
                  <p className="text-slate-500 italic">Not provided on submission.</p>
                )}
              </div>
            </div>

            {supportingUrls.length > 0 && (
              <div className="border border-slate-300 p-3.5 text-xs space-y-1">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Verification Links & Researcher Identifiers
                </h4>
                <ul className="space-y-0.5 font-mono text-[11px] text-slate-700 break-all">
                  {supportingUrls.map((url, i) => (
                    <li key={i}>{url}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Section IV: Nominated Referees & Endorsements */}
          <section className="space-y-2.5 print:break-inside-avoid">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1.5">
              IV. Nominated Referees & Endorsement Record
            </h3>

            {referees.length === 0 ? (
              <p className="text-xs text-slate-600 italic py-2">
                No independent referees were attached to this nomination record.
              </p>
            ) : (
              <table className="w-full text-xs border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-left text-[11px] uppercase text-slate-600">
                    <th className="px-3 py-2 font-semibold">#</th>
                    <th className="px-3 py-2 font-semibold">Referee</th>
                    <th className="px-3 py-2 font-semibold">Institution</th>
                    <th className="px-3 py-2 font-semibold">Email</th>
                    <th className="px-3 py-2 font-semibold">Endorsement Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {referees.map((ref, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-mono text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {ref.title ? `${ref.title} ` : ''}
                        {ref.name}
                      </td>
                      <td className="px-3 py-2 text-slate-700">{ref.institution || '—'}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-700 break-all">{ref.email || '—'}</td>
                      <td className="px-3 py-2 text-slate-800 font-medium">{formatRefereeStatus(ref.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* Section V: Committee Review Remarks & Official Registry Footer */}
          {app.admin_comments && (
            <section className="border border-slate-300 bg-slate-50 p-3.5 text-xs space-y-1 print:break-inside-avoid">
              <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                Review Committee Remarks
              </h3>
              <p className="text-slate-800 leading-relaxed">{app.admin_comments}</p>
            </section>
          )}

          <footer className="pt-4 border-t border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 print:flex-row print:break-inside-avoid">
            <div>
              <span className="font-semibold text-slate-700">Pan-African Scholars Platform</span> · Nomination Record {dossierId}
            </div>
            <div>
              Submitted {submissionDate} · Registry Portal: www.panafricanscholars.com
            </div>
          </footer>
        </div>
      </div>
    </div>
  );

  return createPortal(modalMarkup, document.body);
}
