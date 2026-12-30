import React, { useState, useEffect } from 'react';
import {
  Award,
  CheckCircle2,
  Calendar,
  DollarSign,
  Mic,
  Shield,
  ArrowRight,
  Layers,
  ChevronDown
} from 'lucide-react';
import api from '../services/api';
import { PROFESSORIAL_AWARDS, DOCTORAL_AWARDS, COMING_SOON_PROGRAMS } from '../utils/awardsData';

const parseJsonArray = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const parseJsonObject = (val) => {
  if (!val) return {};
  if (typeof val === 'object' && val !== null) return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return {};
    }
  }
  return {};
};

export default function AwardsPage({ setActiveTab, setSelectedAwardId }) {
  const [awards, setAwards] = useState([]);
  const [initiatives, setInitiatives] = useState(
    COMING_SOON_PROGRAMS.map((p, idx) => ({
      ...p,
      slug: p.id,
      is_active: p.id === 'professorial-service-award',
      sort_order: idx + 1
    }))
  );
  const [selectedCategory, setSelectedCategory] = useState('PROFESSORIAL'); // 'PROFESSORIAL' or 'DOCTORAL'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAwards = async () => {
      try {
        const [res, initRes] = await Promise.all([
          api.get('/awards'),
          api.get('/initiatives').catch(() => ({ data: null }))
        ]);
        if (res.data.success && res.data.awards && res.data.awards.length > 0) {
          setAwards(res.data.awards);
        } else {
          setAwards([...PROFESSORIAL_AWARDS, ...DOCTORAL_AWARDS]);
        }
        if (initRes.data?.success && Array.isArray(initRes.data.initiatives)) {
          setInitiatives(initRes.data.initiatives);
        }
      } catch (err) {
        console.error('Failed to load awards, using default benchmark dataset:', err);
        setAwards([...PROFESSORIAL_AWARDS, ...DOCTORAL_AWARDS]);
      } finally {
        setLoading(false);
      }
    };
    fetchAwards();
  }, []);

  const handleApplyClick = (awardId) => {
    if (setSelectedAwardId) setSelectedAwardId(awardId);
    setActiveTab('apply_award');
  };

  // Filter awards by currently selected category
  const activeAwards = awards.filter((a) => (a.category || 'PROFESSORIAL') === selectedCategory);
  const displayedAwards = activeAwards.length > 0 ? activeAwards : (selectedCategory === 'PROFESSORIAL' ? PROFESSORIAL_AWARDS : DOCTORAL_AWARDS);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">
          Pan-African Academic Awards
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto font-medium">
          Select a category to inspect tier criteria before submitting a nomination.
        </p>

        {/* Category Switcher (Professorial vs Doctoral) */}
        <div className="pt-2 flex justify-center">
          <div className="bg-slate-200/80 p-1.5 rounded-2xl border border-slate-300 flex items-center gap-1.5 shadow-inner">
            <button
              onClick={() => setSelectedCategory('PROFESSORIAL')}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${
                selectedCategory === 'PROFESSORIAL'
                  ? 'bg-white text-slate-900 shadow-md border border-slate-200/80 font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Professorial
            </button>
            <button
              onClick={() => setSelectedCategory('DOCTORAL')}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${
                selectedCategory === 'DOCTORAL'
                  ? 'bg-white text-slate-900 shadow-md border border-slate-200/80 font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Doctoral (Ph.D.)
            </button>
          </div>
        </div>

        {/* Selected Category Summary */}
        <p className="text-xs font-medium text-slate-600">
          {selectedCategory === 'PROFESSORIAL'
            ? 'Professorial Awards: National $5,000 · Continental $15,000 · Global $30,000'
            : 'Doctoral Awards: National $2,500 · Continental $7,500 · Global $15,000'}
        </p>
      </div>

      {/* Award Tiers Comparison */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <div className="w-10 h-10 border-3 border-coral-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm font-semibold text-slate-500">Loading award tiers and evaluation indices...</p>
        </div>
      ) : (
        <div className="space-y-10">
          {displayedAwards.map((award) => {
            const isContinental = award.tier === 'CONTINENTAL';
            const isGlobal = award.tier === 'GLOBAL';

            return (
              <div
                key={award.id}
                className={`bg-white rounded-3xl border overflow-hidden transition-all duration-300 shadow-soft-xl ${
                  isContinental
                    ? 'border-coral-500 ring-2 ring-coral-400/30'
                    : isGlobal
                    ? 'border-azure-400 shadow-azure-500/10'
                    : 'border-slate-200'
                }`}
              >
                {/* Award Banner Header */}
                <div
                  className="p-6 sm:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 hero-solid-bg bg-dot-pattern text-white"
                >
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex items-center space-x-3">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${
                          award.tier === 'NATIONAL'
                            ? 'text-emerald-300'
                            : award.tier === 'CONTINENTAL'
                            ? 'text-coral-300'
                            : 'text-azure-300'
                        }`}
                      >
                        {award.tier} Tier
                      </span>
                      <span className="text-xs text-slate-400 font-medium">· {award.year}</span>
                    </div>

                    <h2 className="text-2xl sm:text-3xl font-black">{award.title}</h2>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{award.description}</p>
                  </div>

                  <div className="bg-white/10 backdrop-blur-md p-5 rounded-2xl border border-white/15 text-center shrink-0 w-full md:w-auto">
                    <span className="text-[10px] uppercase font-bold text-slate-300 block">Monetary Honorarium</span>
                    <span className="text-3xl font-black text-amber-300 mt-1 block">
                      {award.award_value?.prize_amount || '$5,000'}
                    </span>
                    <button
                      onClick={() => handleApplyClick(award.id)}
                      className="mt-3 w-full py-2.5 px-6 rounded-xl btn-coral font-bold text-xs shadow-md transition flex items-center justify-center space-x-2"
                    >
                      <span>Apply For Nomination</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Award Inclusions & Details */}
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3 shadow-xs">
                      <div className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0">
                        <Award className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-extrabold text-slate-900 block tracking-tight">Physical Award Plaque</span>
                        <span className="text-xs font-bold text-slate-800 mt-0.5 block">{award.award_value?.plaque}</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3 shadow-xs">
                      <div className="p-2 rounded-xl bg-azure-100 text-azure-800 shrink-0">
                        <Mic className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-extrabold text-slate-900 block tracking-tight">Podcast / Media Session</span>
                        <span className="text-xs font-bold text-slate-800 mt-0.5 block">{award.award_value?.podcast_interview}</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3 shadow-xs">
                      <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800 shrink-0">
                        <Shield className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-extrabold text-slate-900 block tracking-tight">Icon Item</span>
                        <span className="text-xs font-bold text-slate-800 mt-0.5 block">{award.award_value?.icon_items}</span>
                      </div>
                    </div>
                  </div>

                  {/* Evaluation Index Checklist */}
                  <div className="space-y-4 pt-4">
                    <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200">
                      <h4 className="text-lg font-bold text-slate-900 tracking-tight">
                        Evaluation Criteria
                      </h4>
                      <span className="text-xs font-semibold text-slate-500">
                        {parseJsonArray(award.evaluation_index).length} criteria
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {parseJsonArray(award.evaluation_index).map((item, idx) => (
                        <div
                          key={idx}
                          className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3"
                        >
                          <div className="w-6 h-6 rounded-md bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className="font-bold text-slate-900 text-sm block">
                              {item.benchmark}
                            </span>
                            <p className="text-slate-600 text-xs mt-1 leading-relaxed">
                              {item.rule}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* General Award Conditions & Participant Notice Section */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-soft-xl space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              General Award Conditions
            </h2>
            <p className="text-sm text-slate-600">
              Eligibility categories and participant terms for the Pan-African Scholars Honours cycle.
            </p>
          </div>

          <button
            onClick={() => setActiveTab('terms', 'awards')}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition shadow-xs self-start sm:self-auto shrink-0"
          >
            <span>View Full Legal Terms</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 4 Condition Blocks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* 1. Award types/categories */}
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-black">1</span>
              <span>Award Types & Categories</span>
            </div>
            <p className="text-sm font-semibold text-slate-800 leading-relaxed">
              There are two (2) categories of the awards: The Professorial category and the Doctoral (PhD) category.
            </p>
            <div className="flex gap-2 pt-1">
              <span className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">
                • Professorial Category
              </span>
              <span className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">
                • Doctoral (PhD) Category
              </span>
            </div>
          </div>

          {/* 2. Awards arrangements */}
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-azure-700">
              <span className="w-6 h-6 rounded-lg bg-azure-100 text-azure-800 flex items-center justify-center font-black">2</span>
              <span>Awards Arrangements</span>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed font-medium">
              Award organiser and sponsor may make reasonable adjustments to the award schedule, speakers, venue, award benefits or program structure where necessary in line with available funds. Participants will be informed of significant changes where practicable.
            </p>
          </div>

          {/* 3. Registration benefits (80% / 20%) */}
          <div className="p-6 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3 md:col-span-2">
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black">3</span>
              <span>Registration Benefits & Research Allocation</span>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed font-medium">
              Registration benefits are intended for the registered participant (only registered individual can compete for the awards). It should be used in accordance with the applicable awards terms. Misuse may result in applicable cancellation and refund policy.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-white border border-emerald-300 shadow-xs flex items-center space-x-4">
                <div className="text-3xl font-black text-emerald-600">80%</div>
                <div>
                  <span className="text-xs font-bold text-slate-900 uppercase block">Direct to Beneficiary</span>
                  <p className="text-xs text-slate-600 mt-0.5">Disbursed directly to the honored awardee.</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-azure-300 shadow-xs flex items-center space-x-4">
                <div className="text-3xl font-black text-azure-600">20%</div>
                <div>
                  <span className="text-xs font-bold text-slate-900 uppercase block">For Research Activities</span>
                  <p className="text-xs text-slate-600 mt-0.5">Earmarked to support scholarly research and investigations.</p>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Acceptance of terms */}
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3 md:col-span-2">
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              <span className="w-6 h-6 rounded-lg bg-slate-200 text-slate-800 flex items-center justify-center font-black">4</span>
              <span>Acceptance of Terms</span>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed font-medium">
              By completing the registration process, participants acknowledge that they have read, understood, and agreed to the applicable terms and conditions.
            </p>
          </div>
        </div>

        {/* Notice to awardees and participants */}
        <div className="rounded-2xl border-2 border-azure-200 bg-azure-50/70 p-6 sm:p-8 space-y-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-azure-600 flex items-center justify-center text-white shadow-md">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-azure-700">
                Participation Contingency Directive
              </span>
              <h3 className="text-lg font-black text-slate-900">
                Notice to Awardees and Participants
              </h3>
            </div>
          </div>

          <div className="space-y-3 text-sm text-slate-700 leading-relaxed font-medium">
            <p>
              In the event of natural disasters, travel restrictions, or other unforeseen circumstances that may affect awardee’s/participants’ ability to attend the conference in person, virtual participation options may be provided, where feasible. Information on accessing the virtual platform, if applicable, will be communicated approximately two months before the conference.
            </p>
            <p>
              The award platform will be updated regularly with information regarding any changes to the event format, applicable safety measures, and other important announcements. Awardees or participants are encouraged to check the platform periodically for the latest information and updates.
            </p>
          </div>
        </div>
      </section>

      {/* Available Initiatives */}
      <section className="hero-solid-bg bg-dot-pattern rounded-3xl border border-slate-700/80 p-6 sm:p-10 shadow-2xl space-y-6 text-white">
        <div className="text-center space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-extrabold uppercase tracking-widest text-emerald-300">
            Scholarly Programmes
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-white">
            Available Initiatives
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Honours, service awards, and academic funding programmes managed by the Pan-African Scholars Registry.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {initiatives.map((item, idx) => {
            const accents = [
              'border-amber-400/40 bg-amber-500/10 text-amber-300',
              'border-coral-400/40 bg-coral-500/10 text-coral-300',
              'border-emerald-400/40 bg-emerald-500/10 text-emerald-300',
              'border-azure-400/40 bg-azure-500/10 text-azure-300',
              'border-purple-400/40 bg-purple-500/10 text-purple-300',
              'border-cyan-400/40 bg-cyan-500/10 text-cyan-300'
            ];
            const accent = accents[idx % accents.length];
            const parts = accent.split(' ');
            const canApply = Boolean(item.is_active);
            return (
              <div
                key={item.id}
                onClick={() => {
                  if (!canApply) return;
                  if (item.linked_award_id && setSelectedAwardId) {
                    setSelectedAwardId(item.linked_award_id);
                  }
                  setActiveTab('apply_award');
                }}
                className={`p-5 rounded-2xl border ${parts[0]} ${parts[1]} space-y-2 transition ${canApply ? 'cursor-pointer hover:scale-[1.01] ring-1 ring-emerald-400/40' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className={`font-extrabold text-sm ${parts[2]}`}>{item.title}</h3>
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full shrink-0 ${
                      item.is_active
                        ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                        : 'bg-white/10 text-white'
                    }`}
                  >
                    {item.is_active ? 'Active' : 'Coming Soon'}
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{item.subtitle}</p>
                {canApply && (
                  <div className="text-[11px] font-bold text-emerald-300 pt-1 inline-flex items-center gap-1">
                    <span>Apply Now</span>
                    <ArrowRight className="w-3 h-3" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Frequently Asked Questions (SEO + AEO) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-soft-xl space-y-6">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-coral-600 block">
            Frequently Asked Questions
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
            Award Eligibility, Prizes &amp; Verification
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <h3 className="font-bold text-sm text-slate-900">
              What award categories exist on Pan-African Scholars?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              The 2027 Honors cycle has two main categories: the Professorial Category (Reader / Associate Professors and Full Professors) and the Doctoral Category (Ph.D. and D.Sc. scholars), each across National, Continental (Africa), and Global tiers.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <h3 className="font-bold text-sm text-slate-900">
              What are the 2027 prize honoraria amounts?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Professorial honors award $5,000 (National), $15,000 (Continental), and $30,000 (Global). Doctoral honors award $2,500 (National), $7,500 (Continental), and $15,000 (Global), plus plaques, insignia, and podcast features.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <h3 className="font-bold text-sm text-slate-900">
              How much does scholar registration cost?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              For the inaugural 2027 cycle, registration is $0.00 (100% waived via a 1-Year Free Trial) for newly registered scholars, after which the standard annual nomination fee is $1.00 USD.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <h3 className="font-bold text-sm text-slate-900">
              How can a laureate certificate be verified?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Any institution or visitor can verify a credential publicly at{' '}
              <button
                type="button"
                onClick={() => setActiveTab && setActiveTab('verify')}
                className="text-coral-600 font-bold underline hover:text-coral-700"
              >
                /verify
              </button>{' '}
              using the certificate verification code printed on the official laureate document.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
