import React, { useState, useEffect } from 'react';
import {
  Award,
  BookOpen,
  Users,
  Search,
  Globe2,
  CheckCircle2,
  ArrowRight,
  GraduationCap,
  Building2,
  LayoutDashboard
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import SponsorBanner from '../components/SponsorBanner';
import AfricanExcellenceMap from '../components/AfricanExcellenceMap';
import UniversityLeaderboard from '../components/UniversityLeaderboard';
import AdvertisementShowcase from '../components/AdvertisementShowcase';
import { PROFESSORIAL_AWARDS, DOCTORAL_AWARDS } from './AwardsPage';

const FEATURED_UNIVERSITIES = [
  { label: 'University of Cape Town (South Africa)', query: 'University of Cape Town' },
  { label: 'Cairo University (Egypt)', query: 'Cairo University' },
  { label: 'University of Ibadan (Nigeria)', query: 'University of Ibadan' },
  { label: 'University of the Witwatersrand (South Africa)', query: 'University of the Witwatersrand' },
  { label: 'Makerere University (Uganda)', query: 'Makerere University' },
  { label: 'Kwame Nkrumah University of Science & Technology (Ghana)', query: 'Kwame Nkrumah' },
  { label: 'University of Nairobi (Kenya)', query: 'University of Nairobi' },
  { label: 'Stellenbosch University (South Africa)', query: 'Stellenbosch University' }
];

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

export default function LandingPage({ setActiveTab, setSelectedAwardId }) {
  const { user, openAuth } = useAuth();
  const [topScholars, setTopScholars] = useState([]);
  const [awards, setAwards] = useState([]);
  const [awardCategory, setAwardCategory] = useState('PROFESSORIAL'); // 'PROFESSORIAL' | 'DOCTORAL'
  const [continentalSummary, setContinentalSummary] = useState({
    totalProfessorsMapped: '850,000+',
    totalPhdsMapped: '650,000+',
    totalScholarsEnrolled: '1.5M+',
    africanNationsRepresented: 54,
    totalResearchGrantsConferred: '$4.2M USD'
  });
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [scholarsRes, awardsRes, statsRes] = await Promise.all([
          api.get('/profiles/directory?limit=3&sortBy=citations_count'),
          api.get('/awards'),
          api.get('/analytics/continental-stats').catch(() => null)
        ]);

        if (scholarsRes.data.success) {
          setTopScholars(scholarsRes.data.scholars);
        }
        if (awardsRes.data.success) {
          setAwards(awardsRes.data.awards);
        }
        if (statsRes?.data?.success && statsRes.data.summary) {
          setContinentalSummary(statsRes.data.summary);
        }
      } catch (err) {
        console.error('Error loading landing data:', err);
      }
    };
    fetchData();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setActiveTab('directory', searchQuery.trim());
  };

  const scholarDisplayName = user?.profile
    ? `${user.profile.title} ${user.profile.first_name} ${user.profile.surname}`
    : user?.email;

  return (
    <div className="space-y-12 pb-16">
      {/* 1. APP WORKSPACE COMMAND HEADER */}
      <section className="hero-bluespectrum-bg text-white py-8 sm:py-10 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left: Command Search & Quick Actions */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 border border-white/15 font-semibold text-coral-300">
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>{continentalSummary.africanNationsRepresented || 54} Nations Registry</span>
                </span>
                {user && (
                  <span className="text-slate-300 font-medium truncate">
                    Signed in as <strong className="text-white">{scholarDisplayName}</strong>
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-white font-display">
                  Pan-African Scholars <span className="text-coral-400">Registry & Awards</span>
                </h1>
                <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                  Search verified university professors and doctoral researchers across Africa, benchmark citation indices, or submit 2027 award nominations.
                </p>
              </div>

              {/* Working Global Directory Search */}
              <form
                onSubmit={handleSearchSubmit}
                className="bg-white p-1.5 rounded-xl shadow-lg border border-white/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-2xl"
              >
                <div className="flex items-center px-3 flex-1 text-slate-700 min-w-0">
                  <Search className="w-4 h-4 text-coral-500 mr-2.5 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search scholar name, university, or discipline..."
                    className="w-full py-2 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg btn-coral text-xs sm:text-sm font-bold shrink-0"
                >
                  Search Directory
                </button>
              </form>

              {/* Quick Workspace Action Strip */}
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('directory')}
                  className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-xs sm:text-sm transition flex items-center justify-center sm:justify-start gap-2"
                >
                  <Users className="w-4 h-4 text-coral-400 shrink-0" />
                  <span>Browse Directory</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('awards')}
                  className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-xs sm:text-sm transition flex items-center justify-center sm:justify-start gap-2"
                >
                  <Award className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>2027 Award Criteria</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (user) {
                      setActiveTab('register_scholar');
                    } else {
                      openAuth('register');
                    }
                  }}
                  className="px-4 py-2.5 rounded-lg btn-coral font-bold text-xs sm:text-sm transition flex items-center justify-center sm:justify-start gap-1.5"
                >
                  <span>{user ? 'Update Scholar Metrics' : 'Join & Register'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>

                {user && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className="px-4 py-2.5 rounded-lg btn-azure font-semibold text-xs sm:text-sm transition flex items-center justify-center sm:justify-start gap-2"
                  >
                    <LayoutDashboard className="w-4 h-4 shrink-0" />
                    <span>My Dashboard</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right: Live Continental Index Snapshot */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-white/15 bg-slate-900/75 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Continental Index Snapshot
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                    2027 Cycle Active
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                    <span className="text-[11px] text-slate-400 block">Professors Mapped</span>
                    <span className="text-lg sm:text-xl font-black text-white tabular-nums mt-0.5 block">
                      {continentalSummary.totalProfessorsMapped || '850,000+'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                    <span className="text-[11px] text-slate-400 block">Ph.D. Scholars</span>
                    <span className="text-lg sm:text-xl font-black text-white tabular-nums mt-0.5 block">
                      {continentalSummary.totalPhdsMapped || '650,000+'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                    <span className="text-[11px] text-slate-400 block">Research Grants Pool</span>
                    <span className="text-lg sm:text-xl font-black text-amber-300 tabular-nums mt-0.5 block">
                      {continentalSummary.totalResearchGrantsConferred || '$4.2M USD'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                    <span className="text-[11px] text-slate-400 block">Inaugural Membership</span>
                    <span className="text-lg sm:text-xl font-black text-emerald-400 tabular-nums mt-0.5 block">
                      $0 / Year 1
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-300">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Peer-reviewed Q1/Q2 criteria
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('apply_award')}
                    className="text-coral-400 hover:text-coral-300 font-bold inline-flex items-center gap-1"
                  >
                    <span>Submit Nomination</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SPONSOR BANNER SLOT */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SponsorBanner placement="HERO_BANNER" />
      </div>

      {/* 3. PLATFORM KPI COUNTERS - Distinct Rich Background Containers (Requirements 4, 5, 6, 17) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Container 1: Azure / Indigo Background */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-100/90 border-2 border-blue-200/90 rounded-3xl p-7 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex p-3 rounded-2xl bg-blue-600 text-white mb-3 shadow-md shadow-blue-500/30">
                <Users className="w-6 h-6" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">850k+ Profs • 650k+ PhDs</div>
              <div className="text-xs font-black uppercase tracking-wider text-blue-900 mt-1.5">1.5M+ Scholars Mapped Across Africa</div>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-3 pt-3 border-t border-blue-200/60">Nigeria, Kenya, Ghana, S.A., Egypt</p>
          </div>

          {/* Container 2: Emerald / Mint Background */}
          <div className="bg-gradient-to-br from-emerald-50 to-teal-100/90 border-2 border-emerald-200/90 rounded-3xl p-7 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex p-3 rounded-2xl bg-emerald-600 text-white mb-3 shadow-md shadow-emerald-500/30">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">1000+</div>
              <div className="text-xs font-black uppercase tracking-wider text-emerald-900 mt-1">Universities Covered</div>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-3 pt-3 border-t border-emerald-200/60">Institutions of higher learning</p>
          </div>

          {/* Container 3: Amber / Warm Gold Background */}
          <div className="bg-gradient-to-br from-amber-50 to-orange-100/90 border-2 border-amber-200/90 rounded-3xl p-7 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex p-3 rounded-2xl bg-amber-600 text-white mb-3 shadow-md shadow-amber-500/30">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">12,500+</div>
              <div className="text-xs font-black uppercase tracking-wider text-amber-900 mt-1">Indexed Publications</div>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-3 pt-3 border-t border-amber-200/60">Q1 & Q2 Scientific Journals</p>
          </div>

          {/* Container 4: Purple / Violet Background */}
          <div className="bg-gradient-to-br from-purple-50 to-pink-100/90 border-2 border-purple-200/90 rounded-3xl p-7 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex p-3 rounded-2xl bg-purple-600 text-white mb-3 shadow-md shadow-purple-500/30">
                <Award className="w-6 h-6" />
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">$50,000+</div>
              <div className="text-xs font-black uppercase tracking-wider text-purple-900 mt-1">Annual Award Pool</div>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-3 pt-3 border-t border-purple-200/60">Monetary, Plaques & Media</p>
          </div>
        </div>
      </section>

      {/* 4. FEATURED UNIVERSITIES STRIP (Requirement 7: Big & Bold Heading) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 bg-brand-50 border border-brand-200 text-brand-700 text-xs font-black uppercase tracking-widest px-4 py-1.5 rounded-full">
            <GraduationCap className="w-4 h-4 text-brand-600" />
            <span>Continental Academic Network</span>
          </div>
          <h3 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Faculty Networked from Leading African Universities
          </h3>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto font-medium">
            Active doctoral researchers (Ph.D.), deans, and professors collaborating across premier African tertiary institutions.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          {FEATURED_UNIVERSITIES.map((uni, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveTab('directory', uni.query)}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-200/90 shadow-xs text-xs sm:text-sm font-bold text-slate-800 hover:border-brand-400 hover:text-brand-600 hover:shadow-md transition flex items-center space-x-2 text-left"
            >
              <Building2 className="w-4 h-4 text-brand-500 shrink-0" />
              <span>{uni.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 5. 2027 ACADEMIC AWARD TIERS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-4xl lg:max-w-5xl mx-auto space-y-4">
          <div className="eyebrow-accent-dark inline-flex w-fit mx-auto">
            <Award className="w-3.5 h-3.5 text-coral-500" />
            <span>2027 Honours Cycle & Criteria</span>
          </div>
          <div>
            <div className="inline-flex items-center justify-center px-6 sm:px-8 py-3 rounded-2xl bg-gradient-to-r from-coral-50 via-amber-50/70 to-coral-50 border-2 border-coral-500 shadow-md shadow-coral-500/10">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Academic Excellence Awards
              </h2>
            </div>
          </div>
          <p className="text-slate-600 text-sm sm:text-base lg:whitespace-nowrap">
            Benchmarked against verified publication indices, international citation spread, and post-graduate mentorship.
          </p>

          {/* Category Switcher Pill: Professorial vs Doctoral Honors */}
          <div className="flex justify-center pt-2">
            <div className="inline-flex p-1.5 rounded-2xl bg-slate-100 border border-slate-200/80 shadow-inner">
              <button
                type="button"
                onClick={() => setAwardCategory('PROFESSORIAL')}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center space-x-2 ${
                  awardCategory === 'PROFESSORIAL'
                    ? 'bg-slate-900 text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Professorial Category (Professors)</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  awardCategory === 'PROFESSORIAL' ? 'bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-700'
                }`}>
                  Up to $30k
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAwardCategory('DOCTORAL')}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center space-x-2 ${
                  awardCategory === 'DOCTORAL'
                    ? 'bg-coral-600 text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Doctoral Category (PhDs / Dr.)</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  awardCategory === 'DOCTORAL' ? 'bg-white text-coral-600' : 'bg-slate-200 text-slate-700'
                }`}>
                  Up to $15k
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {(awards.some(a => a.category === awardCategory)
            ? awards.filter(a => a.category === awardCategory)
            : (awardCategory === 'PROFESSORIAL' ? PROFESSORIAL_AWARDS : DOCTORAL_AWARDS)
          ).map((award) => {
            const isContinental = award.tier === 'CONTINENTAL';
            const awardVal = parseJsonObject(award.award_value);

            return (
              <div
                key={award.id}
                className={`relative rounded-3xl p-8 bg-white border transition-all duration-300 flex flex-col justify-between ${
                  isContinental
                    ? 'border-coral-500 shadow-xl shadow-coral-500/10 ring-2 ring-coral-400/30'
                    : 'border-slate-200 shadow-soft-xl hover:shadow-xl'
                }`}
              >
                {isContinental && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-coral-500 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-md">
                    Flagship Continental
                  </span>
                )}

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                        award.tier === 'NATIONAL'
                          ? 'bg-emerald-100 text-emerald-800'
                          : award.tier === 'CONTINENTAL'
                          ? 'bg-coral-100 text-coral-800'
                          : 'bg-azure-100 text-azure-800'
                      }`}
                    >
                      {award.tier} TIER
                    </span>
                    <span className="text-xl font-black text-slate-900">
                      {awardVal.prize_amount || (award.category === 'DOCTORAL' ? (award.tier === 'NATIONAL' ? '$2,500' : award.tier === 'CONTINENTAL' ? '$7,500' : '$15,000') : '$5,000')}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-slate-900">{award.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{award.description}</p>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                    <span className="font-bold text-slate-800 block">Award Inclusions:</span>
                    <div className="flex items-center space-x-2 text-slate-600">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{awardVal.plaque || 'Plaque award'}</span>
                    </div>
                    {awardVal.icon_items && (
                      <div className="flex items-center space-x-2 text-slate-600">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{awardVal.icon_items || 'Icon item/s'}</span>
                      </div>
                    )}
                    <div className="flex items-center space-x-2 text-slate-600">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{awardVal.podcast_interview || (award.category === 'DOCTORAL' ? 'Interview/Podcast session with doctoral person of the year' : 'Exclusive Feature on The Pan-African Scholars Podcast')}</span>
                    </div>
                  </div>

                  {/* Benchmark highlights */}
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      Key Benchmark Index
                    </span>
                    {parseJsonArray(award.evaluation_index).slice(0, 5).map((rule, idx) => (
                      <div key={idx} className="flex items-start space-x-2 text-xs text-slate-700">
                        <div className="w-1.5 h-1.5 rounded-full bg-coral-500 mt-1.5 shrink-0"></div>
                        <span className="line-clamp-2">{rule.rule}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100">
                  <button
                    onClick={() => {
                      if (setSelectedAwardId) setSelectedAwardId(award.id);
                      setActiveTab('apply_award');
                    }}
                    className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition flex items-center justify-center space-x-2 ${
                      isContinental
                        ? 'btn-coral text-white shadow-md'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    <span>Submit Nomination</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5b. CONTINENTAL EXCELLENCE RADAR & UNIVERSITY LEADERBOARD */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <AfricanExcellenceMap />
        <UniversityLeaderboard />
      </section>

      {/* 6. FEATURED SCHOLARS SHOWCASE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4">
          <div className="inline-block px-5 py-3 rounded-2xl bg-gradient-to-r from-slate-50 via-azure-50/60 to-slate-50 border-2 border-azure-300 shadow-xs">
            <span className="text-xs font-extrabold uppercase tracking-widest text-azure-700 block">
              Leading Researchers
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Top Ranked African Faculty
            </h2>
          </div>
          <button
            onClick={() => setActiveTab('directory')}
            className="text-sm font-bold text-brand-600 hover:text-brand-700 flex items-center space-x-1"
          >
            <span>View All Faculty Directory</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {topScholars.map((scholar) => (
            <div
              key={scholar.id}
              className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft-xl hover:shadow-xl transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start space-x-4">
                  <img
                    src={(scholar.user?.avatar_url && !scholar.user?.avatar_url.includes('unsplash')) ? scholar.user.avatar_url : '/default-avatar.svg'}
                    alt={scholar.surname}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-brand-100 shadow-md bg-slate-900"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md">
                      {scholar.title} ({scholar.highest_degree})
                    </span>
                    <h4 className="text-base font-bold text-slate-900 mt-1 truncate">
                      {scholar.first_name} {scholar.surname}
                    </h4>
                    <p className="text-xs text-slate-500 truncate">{scholar.university_name}</p>
                    <span className="text-[11px] text-slate-400 font-medium">{scholar.country}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 mt-4 line-clamp-3 leading-relaxed">
                  {scholar.bio}
                </p>

                {/* Metric pills */}
                <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100 text-center">
                  <div className="p-2 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Citations</span>
                    <span className="text-sm font-black text-slate-900">{scholar.citations_count?.toLocaleString()}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Pubs</span>
                    <span className="text-sm font-black text-slate-900">{scholar.publications_count}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">h-index</span>
                    <span className="text-sm font-black text-brand-600">{scholar.google_h_index}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3">
                <button
                  onClick={() => setActiveTab('directory', `${scholar.first_name} ${scholar.surname}`.trim())}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-brand-50 text-slate-700 hover:text-brand-700 text-xs font-bold transition"
                >
                  View in Directory
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. ADVERTISE WITH US / BUSINESS & SPONSOR SHOWCASE (Requirement 16) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 !mt-6">
        <AdvertisementShowcase />
      </section>
    </div>
  );
}
