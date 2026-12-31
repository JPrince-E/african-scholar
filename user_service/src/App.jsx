import React, { Suspense, lazy, useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import api from './services/api';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import LandingPage from './pages/LandingPage';
import { SITE_URL, buildBreadcrumbSchema, updateDocumentSeo } from './utils/seo';
import { trackPageView } from './utils/analytics';

const CHUNK_RELOAD_KEY = 'pas_chunk_reload_at';

const isChunkLoadError = (err) => {
  const msg = String(err?.message || err || '');
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /Loading chunk [\d]+ failed/i.test(msg) ||
    /ChunkLoadError/i.test(msg)
  );
};

// Auto-reload once when a stale tab requests an old Vite chunk hash after a new deploy
const lazyWithRetry = (importer) =>
  lazy(async () => {
    try {
      const mod = await importer();
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      return mod;
    } catch (err) {
      if (isChunkLoadError(err) && typeof window !== 'undefined') {
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
        if (!lastReload || Date.now() - lastReload > 15000) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
          window.location.reload();
          return new Promise(() => {});
        }
      }
      throw err;
    }
  });

const DirectoryPage = lazyWithRetry(() => import('./pages/DirectoryPage'));
const ScholarProfilePage = lazyWithRetry(() => import('./pages/ScholarProfilePage'));
const HubPage = lazyWithRetry(() => import('./pages/HubPage'));
const MethodologyPage = lazyWithRetry(() => import('./pages/MethodologyPage'));
const RegisterScholarPage = lazyWithRetry(() => import('./pages/RegisterScholarPage'));
const AwardsPage = lazyWithRetry(() => import('./pages/AwardsPage'));
const ApplyAwardPage = lazyWithRetry(() => import('./pages/ApplyAwardPage'));
const UserDashboardPage = lazyWithRetry(() => import('./pages/UserDashboardPage'));
const RefereeEndorsePage = lazyWithRetry(() => import('./pages/RefereeEndorsePage'));
const VerifyCertificatePage = lazyWithRetry(() => import('./pages/VerifyCertificatePage'));
const TermsPage = lazyWithRetry(() => import('./pages/TermsPage'));
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/PrivacyPolicyPage'));
const ResetPasswordPage = lazyWithRetry(() => import('./pages/ResetPasswordPage'));
const ContactPage = lazyWithRetry(() => import('./pages/ContactPage'));

const ROUTE_SEO = {
  landing: {
    title: 'Pan-African Scholars — Celebrating Academic Excellence in Africa',
    description:
      'Pan-African Scholars tracks, celebrates, and awards outstanding academic excellence, citations, and research milestones across 54 African countries.',
    path: '/',
    jsonLd: {
      '@type': 'Dataset',
      name: 'Pan-African Scholars Continental Academic Impact Registry',
      description:
        'Verified registry of university professors, doctoral scholars (Ph.D. / D.Sc.), research citations, Google Scholar h-index benchmarks, and 2027 Excellence Awards across 54 African countries.',
      url: `${SITE_URL}/directory`,
      spatialCoverage: 'Africa'
    }
  },
  directory: {
    title: 'African Scholars & Professors Directory | Pan-African Scholars',
    description:
      'Browse verified university professors and doctoral (Ph.D. / D.Sc.) scholars across 54 African countries by citations, h-index, discipline, and institution.',
    path: '/directory',
    jsonLd: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Scholars Directory', url: '/directory' }
      ]),
      {
        '@type': 'Dataset',
        name: 'Pan-African Scholars Faculty Directory',
        description:
          'Searchable directory of African university faculty and doctoral researchers ranked by citations, publications, and Google Scholar h-index.',
        url: `${SITE_URL}/directory`,
        spatialCoverage: 'Africa'
      }
    ]
  },
  awards: {
    title: '2027 Pan-African Academic Awards & Criteria | Pan-African Scholars',
    description:
      'Explore the 2027 Pan-African Scholars Professorial and Doctoral award tiers ($2,500–$30,000), peer-reviewed benchmark criteria, and general award conditions.',
    path: '/awards',
    jsonLd: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: '2027 Academic Awards', url: '/awards' }
      ]),
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'What award categories exist on Pan-African Scholars?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Pan-African Scholars offers two main categories for the 2027 Honors cycle: the Professorial Category (for Assistant, Associate, and Full Professors) and the Doctoral Category (for Ph.D. and D.Sc. scholars) across National, Continental, and Global tiers.'
            }
          },
          {
            '@type': 'Question',
            name: 'What are the prize honoraria for the 2027 Pan-African Scholars Awards?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Professorial prizes are $5,000 (National), $15,000 (Continental), and $30,000 (Global). Doctoral prizes are $2,500 (National), $7,500 (African Continental), and $15,000 (Global).'
            }
          },
          {
            '@type': 'Question',
            name: 'How much does it cost to register as a scholar on Pan-African Scholars?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'For the inaugural 2027 academic cycle, registration is $0.00 (100% waived via a 1-Year Free Trial) for newly registered scholars, after which the standard annual nomination fee is $1.00 USD.'
            }
          },
          {
            '@type': 'Question',
            name: 'How can someone verify a Pan-African Scholars laureate certificate?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Anyone can verify a laureate credential publicly at https://www.panafricanscholars.com/verify using the official verification code printed on the certificate.'
            }
          }
        ]
      }
    ]
  },
  methodology: {
    title: 'Verification & Academic Impact Methodology | Pan-African Scholars',
    description:
      'How Pan-African Scholars verifies faculty identities, Google Scholar citations, h-index metrics, DOI/ORCID records, peer referee endorsements, and 2027 award tiers.',
    path: '/methodology',
    jsonLd: [
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Verification & Ranking Methodology', url: '/methodology' }
      ]),
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How does Pan-African Scholars verify faculty metrics and publications?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Faculty profiles combine institutional academic emails, Google Scholar citation and h-index/i10-index records, DOI and ORCID publication metadata lookups, Ph.D./M.Sc. supervision tallies, and confidential peer referee endorsements audited by the Continental Academic Council.'
            }
          },
          {
            '@type': 'Question',
            name: 'Which African countries are included in the Pan-African Scholars coverage?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'All 54 sovereign African nations are represented across national hubs (/country/<slug>) and institution hubs (/university/<slug>).'
            }
          }
        ]
      }
    ]
  },
  verify: {
    title: 'Laureate & Certificate Verification Registry | Pan-African Scholars',
    description:
      'Verify the authenticity of Pan-African Scholars honors, laureate degrees, and institutional peer-review citations issued by the Continental Academic Council.',
    path: '/verify'
  },
  terms: {
    title: 'Terms & Conditions | Pan-African Scholars',
    description:
      'Binding legal terms and conditions governing Pan-African Scholars advertisements, sponsorships, partnerships, and academic awards.',
    path: '/terms'
  },
  privacy: {
    title: 'Privacy Policy | Pan-African Scholars',
    description:
      'How Pan-African Scholars and Bluespectrum Innovative Limited collect, process, protect, and manage personal data.',
    path: '/privacy'
  },
  contact: {
    title: 'Contact & Support | Pan-African Scholars',
    description:
      'Contact the Pan-African Scholars verification, awards, and partnerships team.',
    path: '/contact'
  },
  register_scholar: {
    title: 'Scholar Registration & Metrics | Pan-African Scholars',
    description: 'Register and update your academic profile, publications, and citation metrics.',
    path: '/register_scholar',
    noindex: true
  },
  apply_award: {
    title: 'Submit Award Nomination | Pan-African Scholars',
    description: 'Submit an official nomination dossier for the 2027 Pan-African Scholars Awards.',
    path: '/apply_award',
    noindex: true
  },
  dashboard: {
    title: 'Scholar Dashboard | Pan-African Scholars',
    description: 'Manage your Pan-African Scholars profile and award nominations.',
    path: '/dashboard',
    noindex: true
  },
  endorse: {
    title: 'Confidential Referee Endorsement | Pan-African Scholars',
    description: 'Submit a confidential referee endorsement for a Pan-African Scholars award nominee.',
    path: '/endorse',
    noindex: true
  },
  reset_password: {
    title: 'Reset Password | Pan-African Scholars',
    description: 'Reset your Pan-African Scholars account password.',
    path: '/reset-password',
    noindex: true
  },
  not_found: {
    title: 'Page Not Found (404) | Pan-African Scholars',
    description: 'The requested page could not be found on Pan-African Scholars.',
    path: '/404',
    noindex: true
  }
};

const parseRouteState = () => {
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  const clean = path === '/' ? '/' : path.replace(/\/+$/, '');

  if (clean === '/' || clean === '/landing') return { tab: 'landing', slug: '' };
  if (clean.startsWith('/scholar/')) return { tab: 'scholar', slug: clean.slice('/scholar/'.length).split('/')[0] };
  if (clean.startsWith('/country/')) return { tab: 'country', slug: clean.slice('/country/'.length).split('/')[0] };
  if (clean.startsWith('/university/')) return { tab: 'university', slug: clean.slice('/university/'.length).split('/')[0] };
  if (clean.startsWith('/discipline/')) return { tab: 'discipline', slug: clean.slice('/discipline/'.length).split('/')[0] };
  if (clean === '/methodology') return { tab: 'methodology', slug: '' };
  if (clean.startsWith('/verify')) return { tab: 'verify', slug: '' };
  if (clean.startsWith('/endorse')) return { tab: 'endorse', slug: '' };
  if (clean === '/dashboard') return { tab: 'dashboard', slug: '' };
  if (clean === '/directory') return { tab: 'directory', slug: '' };
  if (clean === '/register_scholar') return { tab: 'register_scholar', slug: '' };
  if (clean === '/apply_award') return { tab: 'apply_award', slug: '' };
  if (clean === '/awards') return { tab: 'awards', slug: '' };
  if (clean === '/terms') return { tab: 'terms', slug: '' };
  if (clean === '/privacy') return { tab: 'privacy', slug: '' };
  if (clean === '/contact') return { tab: 'contact', slug: '' };
  if (clean === '/reset-password') return { tab: 'reset_password', slug: '' };
  return { tab: 'not_found', slug: '' };
};

const RouteFallback = () => (
  <div className="max-w-4xl mx-auto px-4 py-16 text-center">
    <div className="w-8 h-8 border-2 border-coral-500 border-t-transparent rounded-full animate-spin mx-auto" />
  </div>
);

export default function App() {
  const initialRoute = parseRouteState();
  const [activeTab, setActiveTab] = useState(initialRoute.tab);
  const [selectedAwardId, setSelectedAwardId] = useState(null);
  const [selectedRouteSlug, setSelectedRouteSlug] = useState(initialRoute.slug);
  const [termsSection, setTermsSection] = useState('all');
  const [emailVerifyBanner, setEmailVerifyBanner] = useState({ type: '', text: '' });

  useEffect(() => {
    const handlePopState = () => {
      const next = parseRouteState();
      setActiveTab(next.tab);
      setSelectedRouteSlug(next.slug);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleTabChange = (tab, extra = 'all') => {
    if (['scholar', 'country', 'university', 'discipline'].includes(tab) && typeof extra === 'string' && extra) {
      setSelectedRouteSlug(extra);
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState(null, '', `/${tab}/${extra}`);
      }
    } else if (tab === 'terms') {
      setTermsSection(typeof extra === 'string' ? extra : 'all');
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState(null, '', '/terms');
      }
    } else if (tab === 'privacy') {
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState(null, '', '/privacy');
      }
    } else {
      setSelectedRouteSlug('');
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState(null, '', tab === 'landing' ? '/' : `/${tab}`);
      }
    }
    setActiveTab(tab);
  };

  useEffect(() => {
    if (['scholar', 'country', 'university', 'discipline'].includes(activeTab)) return;
    const seoConfig = ROUTE_SEO[activeTab] || ROUTE_SEO.not_found;
    updateDocumentSeo(seoConfig);
  }, [activeTab]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const path = typeof window !== 'undefined' ? window.location.pathname : '/';
    trackPageView(path, document.title);
  }, [activeTab, selectedRouteSlug]);

  const renderActivePage = () => {
    switch (activeTab) {
      case 'landing':
        return <LandingPage setActiveTab={handleTabChange} setSelectedAwardId={setSelectedAwardId} />;
      case 'directory':
        return <DirectoryPage setActiveTab={handleTabChange} />;
      case 'scholar':
        return <ScholarProfilePage scholarSlug={selectedRouteSlug} setActiveTab={handleTabChange} />;
      case 'country':
      case 'university':
      case 'discipline':
        return <HubPage hubType={activeTab} hubSlug={selectedRouteSlug} setActiveTab={handleTabChange} />;
      case 'methodology':
        return <MethodologyPage setActiveTab={handleTabChange} />;
      case 'register_scholar':
        return <RegisterScholarPage setActiveTab={handleTabChange} />;
      case 'awards':
        return <AwardsPage setActiveTab={handleTabChange} setSelectedAwardId={setSelectedAwardId} />;
      case 'apply_award':
        return <ApplyAwardPage selectedAwardId={selectedAwardId} setActiveTab={handleTabChange} />;
      case 'dashboard':
        return <UserDashboardPage setActiveTab={handleTabChange} setSelectedAwardId={setSelectedAwardId} />;
      case 'verify':
        return <VerifyCertificatePage setActiveTab={handleTabChange} />;
      case 'endorse':
        return <RefereeEndorsePage setActiveTab={handleTabChange} />;
      case 'terms':
        return <TermsPage setActiveTab={handleTabChange} initialSection={termsSection} />;
      case 'privacy':
        return <PrivacyPolicyPage setActiveTab={handleTabChange} />;
      case 'contact':
        return <ContactPage />;
      case 'reset_password':
        return <ResetPasswordPage setActiveTab={handleTabChange} />;
      default:
        return (
          <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
            <h1 className="text-3xl font-black text-slate-900">404 — Page Not Found</h1>
            <p className="text-sm text-slate-600">
              The page you requested could not be found in the Pan-African Scholars Registry.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleTabChange('landing')}
                className="px-5 py-2.5 rounded-xl btn-coral text-xs font-bold"
              >
                Return Home
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('directory')}
                className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
              >
                Explore Directory
              </button>
            </div>
          </div>
        );
    }
  };

  return (
    <AuthProvider>
      <EmailVerificationHandler setActiveTab={handleTabChange} setBanner={setEmailVerifyBanner} />
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-brand-500 selection:text-white">
        <Navbar activeTab={activeTab} setActiveTab={handleTabChange} />

        <main className="flex-1">
          {emailVerifyBanner.text && (
            <div className="max-w-4xl mx-auto px-4 pt-4">
              <div
                className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center justify-between gap-3 ${
                  emailVerifyBanner.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border border-rose-200 text-rose-800'
                }`}
              >
                <span>{emailVerifyBanner.text}</span>
                <button
                  type="button"
                  onClick={() => setEmailVerifyBanner({ type: '', text: '' })}
                  className="underline font-bold shrink-0"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          <Suspense fallback={<RouteFallback />}>{renderActivePage()}</Suspense>
        </main>

        <Footer setActiveTab={handleTabChange} />
        <AuthModal setActiveTab={handleTabChange} />
      </div>
    </AuthProvider>
  );
}

function EmailVerificationHandler({ setActiveTab, setBanner }) {
  const { completeVerification } = useAuth();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const verifyToken = params.get('verify_token');
    const confirmEmailToken = params.get('confirm_email_token');

    if (verifyToken) {
      api
        .post('/auth/verify-email', { token: verifyToken })
        .then((res) => {
          if (res.data?.success) {
            completeVerification(res.data.token, res.data.user);
            setBanner({
              type: 'success',
              text: res.data.message || 'Email verified successfully! You are now signed in.'
            });
            window.history.replaceState(null, '', '/dashboard');
            setActiveTab('dashboard');
          }
        })
        .catch((err) => {
          setBanner({
            type: 'error',
            text: err.response?.data?.message || 'Email verification link is invalid or expired.'
          });
        });
    } else if (confirmEmailToken) {
      api
        .post('/auth/confirm-email-change', { token: confirmEmailToken })
        .then((res) => {
          if (res.data?.success) {
            completeVerification(res.data.token, null);
            setBanner({
              type: 'success',
              text: res.data.message || 'Your sign-in email has been updated.'
            });
            window.history.replaceState(null, '', '/dashboard');
            setActiveTab('dashboard');
          }
        })
        .catch((err) => {
          setBanner({
            type: 'error',
            text: err.response?.data?.message || 'Email change link is invalid or expired.'
          });
        });
    }
  }, [completeVerification, setActiveTab, setBanner]);

  return null;
}
