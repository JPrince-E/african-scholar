import React, { useState } from 'react';
import { Check, Code2, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { SITE_URL, toScholarSlug } from '../utils/seo';

export default function ScholarEmbedBadge({ scholar, onOpenPublicProfile }) {
  const [copiedType, setCopiedType] = useState('');

  if (!scholar?.id) return null;

  const slug = toScholarSlug(scholar);
  const profileUrl = `${SITE_URL}/scholar/${slug}`;
  const fullName = `${scholar.title} ${scholar.first_name}${scholar.initials ? ` ${scholar.initials}` : ''} ${scholar.surname}`;

  const htmlSnippet = `<a href="${profileUrl}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:8px;background:#041329;color:#ffffff;font-family:system-ui,sans-serif;font-size:12px;font-weight:700;text-decoration:none;border:1px solid #1e293b;">Verified Faculty • ${fullName} | Pan-African Scholars</a>`;
  const markdownSnippet = `[Verified on Pan-African Scholars — ${fullName} (${scholar.university_name})](${profileUrl})`;

  const copySnippet = (key, value) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value);
      setCopiedType(key);
      setTimeout(() => setCopiedType(''), 2000);
    }
  };

  return (
    <section className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Embeddable Verified Scholar Credential Badge</span>
          </h3>
          <p className="text-xs text-slate-500">
            Add your verified link to your university faculty page, Google Scholar, ORCID, LinkedIn, or personal website.
          </p>
        </div>

        {onOpenPublicProfile && (
          <a
            href={`/scholar/${slug}`}
            onClick={(e) => {
              e.preventDefault();
              onOpenPublicProfile(slug);
            }}
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline shrink-0"
          >
            <span>View Public Profile</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => copySnippet('url', profileUrl)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-coral-400 text-xs font-bold text-slate-700 transition"
        >
          {copiedType === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-coral-500" />}
          <span>{copiedType === 'url' ? 'Profile URL Copied' : 'Copy Canonical URL'}</span>
        </button>

        <button
          type="button"
          onClick={() => copySnippet('html', htmlSnippet)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-brand-400 text-xs font-bold text-slate-700 transition"
        >
          {copiedType === 'html' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Code2 className="w-3.5 h-3.5 text-brand-600" />}
          <span>{copiedType === 'html' ? 'HTML Badge Copied' : 'Copy HTML Badge'}</span>
        </button>

        <button
          type="button"
          onClick={() => copySnippet('md', markdownSnippet)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 text-xs font-bold text-slate-700 transition"
        >
          {copiedType === 'md' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-indigo-600" />}
          <span>{copiedType === 'md' ? 'Markdown Link Copied' : 'Copy Markdown Citation'}</span>
        </button>
      </div>
    </section>
  );
}
