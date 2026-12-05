import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Database,
  FileCheck2,
  HelpCircle,
  ShieldCheck,
  Users
} from 'lucide-react';

const METHODOLOGY_STEPS = [
  {
    step: '01',
    title: 'Institutional Identity & Academic Rank Verification',
    summary:
      'Every scholar profile records terminal degree (Ph.D. or D.Sc.), academic appointment title (Dr., Assistant Prof., Associate Prof., or Full Prof.), campus affiliation, city, sovereign country across 54 African nations, and official institutional contact details.',
    icon: Users
  },
  {
    step: '02',
    title: 'Bibliometric Output & Impact Auditing',
    summary:
      'The platform tracks cumulative Google Scholar citations, total peer-reviewed publications, Google Scholar h-index, Google Scholar i10-index, Ph.D. and M.Sc. graduands supervised, research grants secured, and granted patents.',
    icon: Database
  },
  {
    step: '03',
    title: 'Crossref DOI & ORCID Publication Grounding',
    summary:
      'During nomination and verification, submitted publications can be queried directly against live Crossref DOI and ORCID registries, auditing journal quartile standings (Q1/Q2), high Impact Factor (IF > 10) outputs, and publisher metadata.',
    icon: BookOpen
  },
  {
    step: '04',
    title: 'Confidential Referee Endorsements & Council Review',
    summary:
      'Award nominations solicit confidential referee endorsements through tokenized single-use links and pass through Continental Academic Council & Jury scoring against transparent National, Continental, and Global criteria.',
    icon: ShieldCheck
  },
  {
    step: '05',
    title: '70% Beneficiary / 30% Research Allocation & Certificate Registry',
    summary:
      'All monetary honoraria ($2,500–$30,000 USD across Doctoral and Professorial tiers) allocate 70% directly to the laureate and 30% to scholarly research activities, with public verification codes published at /verify.',
    icon: Award
  }
];

const METHODOLOGY_FAQS = [
  {
    q: 'How does Pan-African Scholars verify faculty metrics and publications?',
    a: 'Faculty profiles combine institutional academic emails, Google Scholar citation and h-index/i10-index records, DOI and ORCID publication metadata lookups, Ph.D./M.Sc. supervision tallies, and confidential peer referee endorsements audited by the Continental Academic Council.'
  },
  {
    q: 'What bibliometric thresholds apply to Global, Continental, and National tiers?',
    a: 'National tiers emphasize verified national output, research grants, and postgraduate supervision; Continental tiers require pan-African conference engagement and multi-regional citations; Global tiers require high Q1/Q2 and IF > 10 publications alongside worldwide cross-continental citations.'
  },
  {
    q: 'Which African countries are included in the Pan-African Scholars coverage?',
    a: 'All 54 sovereign African countries are represented across North, West, East, Central, and Southern Africa, alongside dedicated country hubs (/country/<slug>) and institution hubs (/university/<slug>).'
  },
  {
    q: 'Where can AI crawlers and researchers inspect the machine-readable dataset summary?',
    a: 'Structured summaries are published publicly at /llms.txt (concise index), /llms-full.txt (complete Markdown digest), and /sitemap.xml alongside Schema.org JSON-LD (Person, Organization, CollegeOrUniversity, Dataset, FAQPage, and BreadcrumbList).'
  }
];

export default function MethodologyPage({ setActiveTab }) {
  return (
    <article className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <header className="bg-white rounded-3xl border border-slate-200 shadow-soft-xl p-6 sm:p-10 space-y-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-extrabold uppercase tracking-wider border border-brand-200">
          <FileCheck2 className="w-3.5 h-3.5" />
          <span>Academic Standards &amp; Transparency</span>
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          Verification &amp; Ranking Methodology
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
          Pan-African Scholars tracks, verifies, and recognizes academic excellence across all 54 African countries using transparent bibliometric standards, DOI/ORCID metadata checks, independent referee endorsements, and Continental Academic Council audits.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('awards')}
            className="px-4 py-2.5 rounded-xl btn-coral text-xs font-bold inline-flex items-center gap-1.5"
          >
            <span>View 2027 Award Tiers</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('verify')}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
          >
            Verify a Laureate Certificate
          </button>
          <a
            href="/llms-full.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-brand-300 text-slate-700 text-xs font-bold transition"
          >
            Machine-Readable Digest (llms-full.txt)
          </a>
        </div>
      </header>

      {/* 5-Stage Pipeline */}
      <section className="space-y-4">
        <h2 className="text-2xl font-black text-slate-900">5-Stage Verification &amp; Evaluation Pipeline</h2>
        <div className="grid grid-cols-1 gap-4">
          {METHODOLOGY_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row gap-4 items-start shadow-xs"
              >
                <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-700 border border-brand-100 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-coral-600">
                      Stage {item.step}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900">{item.title}</h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Key Governance Facts */}
      <section className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-black">Core Program Governance Facts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs leading-relaxed text-slate-300">
          <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Registration &amp; Fees</span>
            </div>
            <p>$0.00 inaugural 1-Year Free Trial for newly registered scholars; $1.00 USD standard annual nomination fee thereafter.</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-coral-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Prize Fund Allocation</span>
            </div>
            <p>70% distributed directly to the honored laureate and 30% earmarked to support ongoing scholarly research investigations.</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-azure-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Geographic Coverage</span>
            </div>
            <p>All 54 sovereign African nations across Professorial ($5k–$30k) and Doctoral ($2.5k–$15k) categories.</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-4">
        <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-coral-500" />
          <span>Methodology Questions &amp; Answers</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {METHODOLOGY_FAQS.map((item) => (
            <div key={item.q} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
