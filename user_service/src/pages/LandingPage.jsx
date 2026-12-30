import React, { Suspense, lazy, useState, useEffect } from 'react';
import {
  Award,
  BookOpen,
  Users,
  Search,
  CheckCircle2,
  ArrowRight,
  GraduationCap,
  Building2
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import SponsorBanner from '../components/SponsorBanner';
import LiveRegistryStats from '../components/LiveRegistryStats';
import { PROFESSORIAL_AWARDS, DOCTORAL_AWARDS, COMING_SOON_PROGRAMS } from '../utils/awardsData';

const AfricanExcellenceMap = lazy(() => import('../components/AfricanExcellenceMap'));
const UniversityLeaderboard = lazy(() => import('../components/UniversityLeaderboard'));
const AdvertisementShowcase = lazy(() => import('../components/AdvertisementShowcase'));

const LAUREATE_IMAGES = [
  {
    url: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=680&auto=format&fit=crop&q=75&fm=webp",
    title: "Celebrating Pan-African Scholars, Ph.D. & Professor of the Year",
    subtitle: "Rewarding scientific breakthrough & youth mentorship"
  },
  {
    url: "https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=680&auto=format&fit=crop&q=75&fm=webp",
    title: "Honouring Doctoral Researchers & Pioneering Faculty",
    subtitle: "Groundbreaking biomedical, energy & climate discovery"
  },
  {
    url: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=680&auto=format&fit=crop&q=75&fm=webp",
    title: "Continental Academic Keynotes & Symposia",
    subtitle: "Connecting scholars across all 54 African nations"
  },
  {
    url: "https://images.unsplash.com/photo-1577495508048-b635879837f1?w=680&auto=format&fit=crop&q=75&fm=webp",
    title: "Nurturing the Next Generation of African Ph.D.s",
    subtitle: "Post-graduate supervision, publishing & international fellowships"
  }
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
  const [initiatives, setInitiatives] = useState(
    COMING_SOON_PROGRAMS.map((p, idx) => ({
      ...p,
      slug: p.id,
      is_active: p.id === 'professorial-service-award',
      sort_order: idx + 1
    }))
  );
  const [awardCategory, setAwardCategory] = useState('PROFESSORIAL'); // 'PROFESSORIAL' | 'DOCTORAL'
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [liveRegistry, setLiveRegistry] = useState(null);
  const [liveCountries, setLiveCountries] = useState([]);
  const [liveUniversities, setLiveUniversities] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Periodically cycle through laureate images (every 4 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % LAUREATE_IMAGES.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [scholarsRes, awardsRes, statsRes, initiativesRes] = await Promise.all([
          api.get('/profiles/directory?limit=3&sortBy=citations_count'),
          api.get('/awards'),
          api.get('/analytics/continental-stats'),
          api.get('/initiatives').catch(() => ({ data: null }))
        ]);

        if (scholarsRes.data.success) {
          setTopScholars(scholarsRes.data.scholars);
        }
        if (awardsRes.data.success) {
          setAwards(awardsRes.data.awards);
        }
        if (initiativesRes.data?.success && Array.isArray(initiativesRes.data.initiatives)) {
          setInitiatives(initiativesRes.data.initiatives);
        }
        if (statsRes.data?.success && statsRes.data.liveRegistry) {
          setLiveRegistry(statsRes.data.liveRegistry);
          setLiveCountries(statsRes.data.liveCountries || []);
          setLiveUniversities(statsRes.data.liveUniversities || []);
        }
      } catch (err) {
        console.error('Error loading landing data:', err);
      }
    };
    fetchData();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setActiveTab('directory');
  };

  return (
    <div className="space-y-20 pb-16">
      {/* 1. HERO SECTION (Bluespectrum Navy & Orange Aesthetic) */}
      <section className="relative overflow-hidden hero-bluespectrum-bg text-white pt-16 pb-24 md:pt-24 md:pb-32 px-4 sm:px-6 lg:px-8">
        {/* Decorative subtle ambient glows */}
        <div className="absolute top-12 left-10 w-96 h-96 bg-coral-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-navy-600/30 rounded-full blur-3xl pointer-events-none"></div>

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Hero Content */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              {/* Top Eyebrow Tag Pill with Left Orange Bar Accent */}
              <div className="eyebrow-accent inline-flex w-fit mx-auto lg:mx-0">
                <img
                  src="/logo-mark-white.svg"
                  alt=""
                  width="16"
                  height="16"
                  className="w-4 h-4 object-contain shrink-0"
                  aria-hidden="true"
                />
                <span>Celebrating African Academic Milestones & Excellence</span>
              </div>

              {/* Main Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.12] text-white font-display">
                Honouring <span className="text-coral-500">Pioneering Scholars</span> Across Africa
              </h1>

              {/* Subtitle */}
              <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto lg:mx-0 font-normal leading-relaxed">
                The premier registry tracking professors, doctoral scholars (Ph.D. / Dr.), citations, and high-impact research output. From national recognition to continental and global laureates.
              </p>

              {/* Action Buttons Pair */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
                <button
                  onClick={() => {
                    if (user) {
                      setActiveTab('register_scholar');
                    } else {
                      openAuth('register');
                    }
                  }}
                  className="px-7 py-3.5 rounded-xl btn-coral text-white font-bold text-sm shadow-md transition flex items-center space-x-2"
                >
                  <span>Register Profile</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={() => setActiveTab('awards')}
                  className="px-7 py-3.5 rounded-xl btn-azure text-white font-bold text-sm shadow-sm transition"
                >
                  View 2027 Award Criteria
                </button>
              </div>

              {/* Search Bar Widget */}
              <form
                onSubmit={handleSearchSubmit}
                className="bg-white/95 backdrop-blur-md p-2 rounded-2xl shadow-2xl border border-white/20 flex flex-col sm:flex-row items-center gap-2 max-w-xl mx-auto lg:mx-0 mt-4"
              >
                <div className="flex items-center px-3 w-full text-slate-700">
                  <Search className="w-5 h-5 text-coral-500 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by Scholar (Ph.D. / Professor), University, or Discipline..."
                    className="w-full py-2 bg-transparent text-sm text-slate-900 placeholder:text-slate-450 focus:outline-hidden"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-6 py-3 rounded-xl btn-coral text-sm font-bold shrink-0"
                >
                  Search
                </button>
              </form>

              {/* Small metric tags */}
              <div className="flex items-center justify-center lg:justify-start space-x-6 text-xs text-slate-300 pt-3">
                <span className="flex items-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mr-1.5" /> Peer Verified
                </span>
                <span className="flex items-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mr-1.5" /> First Year Promo $0
                </span>
                <span className="flex items-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mr-1.5" /> Q1/Q2 Index Benchmarks
                </span>
              </div>
            </div>

            {/* Right Hero Visual with Periodically Changing Laureate Image (Requirement 14) */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Main Hero Card */}
                <div className="rounded-3xl overflow-hidden border border-white/20 bg-slate-900/90 backdrop-blur-xl p-6 shadow-2xl space-y-6">
                  <div className="relative h-64 rounded-2xl overflow-hidden group">
                    <img
                      key={currentImageIndex}
                      src={LAUREATE_IMAGES[currentImageIndex].url}
                      alt={LAUREATE_IMAGES[currentImageIndex].title}
                      width="680"
                      height="383"
                      fetchPriority={currentImageIndex === 0 ? 'high' : 'auto'}
                      decoding="async"
                      className="w-full h-full object-cover transition-all duration-700 ease-in-out transform scale-100 animate-fadeIn"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/30 to-transparent"></div>
                    
                    {/* Slide Indicator Dots */}
                    <div className="absolute top-3 right-3 flex items-center space-x-1 bg-slate-950/75 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/10">
                      {LAUREATE_IMAGES.map((imgItem, dotIdx) => (
                        <button
                          key={dotIdx}
                          type="button"
                          aria-label={`Show slide ${dotIdx + 1}: ${imgItem.title}`}
                          aria-pressed={dotIdx === currentImageIndex}
                          onClick={() => setCurrentImageIndex(dotIdx)}
                          className="w-6 h-6 inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          <span
                            className={`h-1.5 rounded-full ${
                              dotIdx === currentImageIndex ? 'w-4 bg-coral-400' : 'w-1.5 bg-white/60'
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    <div className="absolute bottom-4 left-4 right-4">
                      <h2 className="text-lg font-bold text-white leading-snug">
                        {LAUREATE_IMAGES[currentImageIndex].title}
                      </h2>
                      <p className="text-xs text-slate-200 mt-0.5">
                        {LAUREATE_IMAGES[currentImageIndex].subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Stat widgets on card */}
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="p-3.5 rounded-xl bg-white/10 border border-white/10 backdrop-blur-md flex flex-col items-center justify-center text-center">
                      <span className="text-[11px] text-slate-300 block text-center">Total Citations Recorded</span>
                      <span className="text-xl font-black text-amber-300 mt-0.5 block text-center">
                        {liveRegistry ? liveRegistry.totalCitations.toLocaleString() : '—'}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-medium block text-center">Verified Google Scholar / Scopus</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white/10 border border-white/10 backdrop-blur-md flex flex-col items-center justify-center text-center">
                      <span className="text-[11px] text-slate-300 block text-center">Registered Universities</span>
                      <span className="text-xl font-black text-white mt-0.5 block text-center">
                        {liveRegistry ? liveRegistry.totalUniversities.toLocaleString() : '—'}
                      </span>
                      <span className="text-[10px] text-azure-300 font-medium block text-center">
                        Across {liveRegistry ? liveRegistry.totalCountries : '—'} African Countries
                      </span>
                    </div>
                  </div>
                </div>

                {/* Floating Badge 1 - Top Left */}
                <div className="absolute -top-4 -left-6 bg-white rounded-2xl p-3 shadow-xl border border-slate-100 flex items-center space-x-3 text-slate-900 hidden sm:flex">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-black">
                    <Award className="w-5 h-5 text-amber-700" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold block">Annual Laureates</span>
                    <span className="text-[11px] text-slate-500">$50K+ In Research Grants</span>
                  </div>
                </div>

                {/* Floating Badge 2 - Bottom Right */}
                <div className="absolute -bottom-6 -right-4 bg-slate-900 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 shadow-2xl text-white flex items-center space-x-3 hidden sm:flex">
                  <div className="w-10 h-10 rounded-xl bg-azure-500/20 border border-azure-400/30 text-azure-400 flex items-center justify-center">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold block">100% Peer Reviewed</span>
                    <span className="text-[10px] text-emerald-400">Strict Q1/Q2 Index Criteria</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SPONSOR BANNER SLOT */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-20">
        <SponsorBanner placement="HERO_BANNER" />
      </div>

      {/* 3. PLATFORM KPI COUNTERS - Live Registry Figures */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Container 1: Registered Scholars & Accounts */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-100/90 border-2 border-blue-200/90 rounded-3xl p-7 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex p-3 rounded-2xl bg-blue-600 text-white mb-3 shadow-md shadow-blue-500/30">
                <Users className="w-6 h-6" />
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                {liveRegistry ? liveRegistry.totalScholars.toLocaleString() : '—'}
              </div>
              <div className="text-xs font-black uppercase tracking-wider text-blue-900 mt-1.5">
                Registered Scholars ({liveRegistry ? `${liveRegistry.totalRegisteredUsers.toLocaleString()} Accounts` : 'Live'})
              </div>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-3 pt-3 border-t border-blue-200/60">
              {liveRegistry
                ? `${liveRegistry.totalProfessors.toLocaleString()} Professors · ${liveRegistry.totalDoctors.toLocaleString()} Doctors`
                : 'Loading live breakdown...'}
            </p>
          </div>

          {/* Container 2: Registered Universities */}
          <div className="bg-gradient-to-br from-emerald-50 to-teal-100/90 border-2 border-emerald-200/90 rounded-3xl p-7 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex p-3 rounded-2xl bg-emerald-600 text-white mb-3 shadow-md shadow-emerald-500/30">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                {liveRegistry ? liveRegistry.totalUniversities.toLocaleString() : '—'}
              </div>
              <div className="text-xs font-black uppercase tracking-wider text-emerald-900 mt-1">
                Registered Universities
              </div>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-3 pt-3 border-t border-emerald-200/60">
              Across {liveRegistry ? liveRegistry.totalCountries : '—'} African Countries Represented
            </p>
          </div>

          {/* Container 3: Research Output */}
          <div className="bg-gradient-to-br from-amber-50 to-orange-100/90 border-2 border-amber-200/90 rounded-3xl p-7 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex p-3 rounded-2xl bg-amber-600 text-white mb-3 shadow-md shadow-amber-500/30">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                {liveRegistry ? liveRegistry.totalPublications.toLocaleString() : '—'}
              </div>
              <div className="text-xs font-black uppercase tracking-wider text-amber-900 mt-1">
                Indexed Publications
              </div>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-3 pt-3 border-t border-amber-200/60">
              {liveRegistry
                ? `${liveRegistry.totalCitations.toLocaleString()} Citations · ${liveRegistry.totalPhdsSupervised.toLocaleString()} Ph.D.s Supervised`
                : 'Peer-reviewed outputs & mentorship'}
            </p>
          </div>

          {/* Container 4: Annual Award Pool */}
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

      {/* 4. LIVE REGISTERED NETWORK BREAKDOWN (Universities, Countries & Totals) */}
      <LiveRegistryStats
        liveRegistry={liveRegistry}
        liveCountries={liveCountries}
        liveUniversities={liveUniversities}
        setActiveTab={setActiveTab}
      />

      {/* 5. 2027 ACADEMIC AWARD TIERS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-4xl lg:max-w-5xl mx-auto space-y-3">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Academic Excellence Awards
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            Recognising faculty and doctoral researchers by verified publication indices, citation spread, and mentorship.
          </p>

          {/* Category Switcher: Professorial vs Doctoral Honors */}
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
                <span>Professorial</span>
                <span className={`text-[11px] font-semibold ${
                  awardCategory === 'PROFESSORIAL' ? 'text-amber-300' : 'text-slate-500'
                }`}>
                  · Up to $30k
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
                <span>Doctoral (Ph.D.)</span>
                <span className={`text-[11px] font-semibold ${
                  awardCategory === 'DOCTORAL' ? 'text-white/90' : 'text-slate-500'
                }`}>
                  · Up to $15k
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
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        award.tier === 'NATIONAL'
                          ? 'text-emerald-700'
                          : award.tier === 'CONTINENTAL'
                          ? 'text-coral-600'
                          : 'text-azure-700'
                      }`}
                    >
                      {award.tier} Tier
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
                    <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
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

        {/* Available Initiatives */}
        <div className="hero-solid-bg bg-dot-pattern rounded-3xl border border-slate-700/80 p-6 sm:p-8 shadow-2xl space-y-6 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-700/70 pb-4">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-extrabold uppercase tracking-widest text-emerald-300">
                Scholarly Programmes
              </span>
              <h3 className="text-2xl font-black text-white mt-2">
                Available Initiatives
              </h3>
            </div>
            <span className="text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-400/30 px-3 py-1.5 rounded-xl">
              Additional honours &amp; research grants
            </span>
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
                  className={`p-4 rounded-2xl border ${accent.split(' ').slice(0, 2).join(' ')} space-y-2 transition hover:scale-[1.01] ${canApply ? 'cursor-pointer ring-1 ring-emerald-400/40' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className={`text-sm font-extrabold ${accent.split(' ')[2]}`}>{item.title}</div>
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full shrink-0 ${
                        item.is_active
                          ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                          : 'bg-white/10 text-slate-200'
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
        </div>
      </section>

      {/* 5b. CONTINENTAL EXCELLENCE RADAR & UNIVERSITY LEADERBOARD */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <Suspense fallback={<div className="h-80 rounded-3xl bg-slate-100 animate-pulse" />}>
          <AfricanExcellenceMap />
          <UniversityLeaderboard />
        </Suspense>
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
                    width="64"
                    height="64"
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shadow-sm bg-slate-100"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] font-semibold text-brand-700">
                      {scholar.title} · {scholar.highest_degree}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5 truncate">
                      {scholar.first_name} {scholar.surname}
                    </h3>
                    <p className="text-xs text-slate-600 truncate">{scholar.university_name}</p>
                    <span className="text-[11px] text-slate-600 font-medium">{scholar.country}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 mt-4 line-clamp-3 leading-relaxed">
                  {scholar.bio}
                </p>

                {/* Metric pills */}
                <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100 text-center">
                  <div className="p-2 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-600 uppercase font-bold block">Citations</span>
                    <span className="text-sm font-black text-slate-900">{scholar.citations_count?.toLocaleString()}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-600 uppercase font-bold block">Pubs</span>
                    <span className="text-sm font-black text-slate-900">{scholar.publications_count}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-600 uppercase font-bold block">h-index</span>
                    <span className="text-sm font-black text-brand-700">{scholar.google_h_index}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3">
                <button
                  onClick={() => setActiveTab('directory')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-brand-50 text-slate-700 hover:text-brand-700 text-xs font-bold transition"
                >
                  View Full Academic Profile
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. ADVERTISE WITH US / BUSINESS & SPONSOR SHOWCASE (Requirement 16) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 !mt-6">
        <Suspense fallback={<div className="h-64 rounded-3xl bg-slate-100 animate-pulse" />}>
          <AdvertisementShowcase />
        </Suspense>
      </section>
    </div>
  );
}
