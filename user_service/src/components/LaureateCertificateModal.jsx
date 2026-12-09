import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Copy, Check } from 'lucide-react';
import { LinkedInLogo, XLogo } from './SocialIcons';
import { QrCodeSvg, EngravedCorner, EngravedCouncilSeal } from './CertificateArtwork';
import {
  acquirePrintModalLock,
  releasePrintModalLock,
  printWithDocumentTitle
} from '../utils/printModal';

const CANONICAL_ORIGIN = import.meta.env.PROD ? 'https://www.panafricanscholars.com' : (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

export default function LaureateCertificateModal({ winner, laureateData, onClose }) {
  const [copied, setCopied] = useState(false);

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

  const data = laureateData || {};
  const profile = winner?.applicant?.profile || {};
  const award = winner?.award || {};
  const awardYear = String(data.year || award.year || 2027);

  const fullName =
    data.recipientName ||
    (profile.first_name
      ? [profile.title, profile.first_name, profile.initials, profile.surname].filter(Boolean).join(' ') +
        (profile.highest_degree ? `, ${profile.highest_degree}` : '')
      : winner?.applicant?.email || 'Academic Laureate');

  const university = data.institution
    ? `${data.institution}${data.country ? `, ${data.country}` : ''}`
    : profile.university_name
    ? `${profile.university_name}${profile.country ? `, ${profile.country}` : ''}`
    : 'Affiliated African Institution';

  const awardTitle = data.awardTitle || award.title || 'Pan-African Scholars Excellence Award';
  const awardTier = data.tier || (award.tier ? `${award.tier} Tier` : 'Continental Tier');
  const certId =
    data.certificateCode ||
    winner?.certificate_code ||
    `AS-${awardYear}-${String(winner?.id || 1).padStart(4, '0')}`;

  const citation =
    data.citation ||
    winner?.admin_comments ||
    'Conferred in recognition of distinguished scholarship, peer-reviewed research impact, postgraduate mentorship, and enduring contribution to academic excellence across Africa.';

  const rawDate = winner?.updatedAt || winner?.updated_at || winner?.submitted_at;
  const dateConferred =
    data.dateConferred ||
    (rawDate
      ? new Date(rawDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
      : `Academic Cycle ${awardYear}`);

  const baseOrigin = typeof window !== 'undefined' && !import.meta.env.PROD ? window.location.origin : CANONICAL_ORIGIN;
  const verifyUrl = `${baseOrigin}/verify/${encodeURIComponent(certId)}`;

  const handlePrint = () => {
    printWithDocumentTitle(`Pan-African_Scholars_Certificate_${certId}`);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(verifyUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleAddToLinkedIn = () => {
    const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(awardTitle)}&organizationName=Pan-African+Scholars&issueYear=${awardYear}&issueMonth=9&certUrl=${encodeURIComponent(verifyUrl)}&certId=${encodeURIComponent(certId)}`;
    window.open(linkedInUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShareOnX = () => {
    const text = `Honored to receive the ${awardTitle} (${awardYear}) from Pan-African Scholars. Verify credential: ${verifyUrl}`;
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
  };

  return createPortal(
    <div
      data-printable-modal="true"
      data-print-landscape="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto"
    >
      <div className="relative w-full max-w-5xl max-h-[94vh] overflow-y-auto bg-white rounded-2xl shadow-2xl my-auto border border-slate-200">
        {/* Screen-Only Action Bar */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden sticky top-0 z-20">
          <div className="text-xs font-semibold tracking-wide text-slate-200">
            Official Laureate Certificate · <span className="font-mono text-white">{certId}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddToLinkedIn}
              className="px-3 py-1.5 rounded-lg bg-[#0A66C2] hover:bg-[#004182] text-white font-semibold text-xs transition inline-flex items-center space-x-1.5"
              title="Add this credential to your LinkedIn profile"
            >
              <LinkedInLogo className="w-3.5 h-3.5" />
              <span>Add to LinkedIn</span>
            </button>

            <button
              type="button"
              onClick={handleShareOnX}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition inline-flex items-center space-x-1.5"
              title="Share on X"
            >
              <XLogo className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition inline-flex items-center space-x-1"
              title="Copy verification link"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Verify Link'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs transition inline-flex items-center space-x-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate preview"
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Heirloom Ivory Diploma Sheet */}
        <div className="p-5 sm:p-8 bg-[#EFECE4] print:p-0 print:bg-[#FAF8F3]">
          <div className="bg-[#FAF8F3] border-[3px] border-[#061d38] p-2 sm:p-3 print:border-[3px]">
            <div className="border border-[#9E7B2F] px-6 py-7 sm:px-12 sm:py-9 relative text-center space-y-6">
              {/* Engraved Corner Filigrees */}
              <EngravedCorner className="w-9 h-9 absolute top-2 left-2 pointer-events-none" rotate={0} />
              <EngravedCorner className="w-9 h-9 absolute top-2 right-2 pointer-events-none" rotate={90} />
              <EngravedCorner className="w-9 h-9 absolute bottom-2 left-2 pointer-events-none" rotate={270} />
              <EngravedCorner className="w-9 h-9 absolute bottom-2 right-2 pointer-events-none" rotate={180} />

              {/* Institution Crest & Title */}
              <header className="space-y-2.5 pt-1">
                <img
                  src="/logo-landscape-navy.png"
                  alt="Pan-African Scholars"
                  width="200"
                  height="69"
                  className="h-12 sm:h-14 w-auto mx-auto object-contain"
                />
                <div className="flex items-center justify-center gap-3 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#7B5E1D]">
                  <span className="h-px w-10 bg-[#C5A059]" />
                  <span>Continental Academic Council · Honours Registry</span>
                  <span className="h-px w-10 bg-[#C5A059]" />
                </div>
                <h1
                  className="text-3xl sm:text-4xl font-bold tracking-wide text-[#061d38] uppercase pt-1"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  Certificate of Academic Laureate
                </h1>
              </header>

              {/* Conferring Statement & Recipient */}
              <div className="space-y-1.5 py-1">
                <p
                  className="text-xs sm:text-sm italic text-slate-600"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  Be it known that the Academic Council hereby confers this honour upon
                </p>
                <h2
                  className="text-3xl sm:text-5xl font-bold text-[#061d38] tracking-tight pt-1"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  {fullName}
                </h2>
                <p className="text-xs sm:text-sm font-medium tracking-wide text-slate-700">
                  {university}
                </p>
              </div>

              {/* Engraved Rule Award Classification */}
              <div className="max-w-xl mx-auto border-y border-[#C5A059] py-3 px-4 space-y-0.5">
                <div
                  className="text-base sm:text-xl font-bold text-[#061d38] uppercase tracking-wider"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  {awardTitle}
                </div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7B5E1D]">
                  {awardTier} · Academic Class of {awardYear}
                </div>
              </div>

              {/* Citation */}
              <div className="max-w-2xl mx-auto px-2">
                <p
                  className="text-sm sm:text-base text-slate-700 italic leading-relaxed"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  “{citation}”
                </p>
              </div>

              {/* Signatories & Engraved Council Seal */}
              <div className="grid grid-cols-3 gap-4 items-end pt-4 max-w-3xl mx-auto">
                <div className="text-center space-y-1 pb-2">
                  <div
                    className="h-9 border-b border-slate-400 mx-auto w-36 flex items-end justify-center pb-1 text-lg italic text-[#061d38]"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    Adebayo Ogunlesi
                  </div>
                  <div className="text-[11px] font-bold text-[#061d38]">Prof. Adebayo Ogunlesi</div>
                  <div className="text-[9px] uppercase tracking-widest text-slate-500">Continental Jury Chair</div>
                </div>

                <div className="flex justify-center">
                  <EngravedCouncilSeal year={awardYear} className="w-24 h-24 sm:w-28 sm:h-28" />
                </div>

                <div className="text-center space-y-1 pb-2">
                  <div
                    className="h-9 border-b border-slate-400 mx-auto w-36 flex items-end justify-center pb-1 text-lg italic text-[#061d38]"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    Amina Touré
                  </div>
                  <div className="text-[11px] font-bold text-[#061d38]">Dr. Amina Touré</div>
                  <div className="text-[9px] uppercase tracking-widest text-slate-500">Secretary-General, Council</div>
                </div>
              </div>

              {/* Cryptographic Verification Footer & Live Scannable QR Code */}
              <footer className="pt-4 border-t border-[#D8C593] flex flex-col sm:flex-row items-center justify-between gap-4 text-left print:flex-row">
                <div className="flex items-center gap-3.5">
                  <div className="p-1 bg-white border border-slate-300 shrink-0" title={`Scan to verify: ${verifyUrl}`}>
                    <QrCodeSvg value={verifyUrl} className="w-16 h-16" />
                  </div>
                  <div className="space-y-0.5 text-[11px] text-slate-700">
                    <div>
                      <span className="text-slate-500 uppercase text-[10px] tracking-wider font-semibold mr-1.5">Credential ID:</span>
                      <span className="font-mono font-bold text-[#061d38]">{certId}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 uppercase text-[10px] tracking-wider font-semibold mr-1.5">Date Conferred:</span>
                      <span className="font-medium text-slate-800">{dateConferred}</span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 break-all">
                      {verifyUrl}
                    </div>
                  </div>
                </div>

                <div className="text-center sm:text-right text-[10px] text-slate-500 max-w-[230px] leading-snug print:text-right">
                  Scan the QR code or visit <span className="font-mono font-semibold text-[#061d38]">panafricanscholars.com/verify</span> to confirm authenticity in the official public registry.
                </div>
              </footer>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
