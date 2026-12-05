import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import LandingPage from './pages/LandingPage';
import DirectoryPage from './pages/DirectoryPage';
import ScholarProfilePage from './pages/ScholarProfilePage';
import RegisterScholarPage from './pages/RegisterScholarPage';
import AwardsPage from './pages/AwardsPage';
import ApplyAwardPage from './pages/ApplyAwardPage';
import UserDashboardPage from './pages/UserDashboardPage';
import RefereeEndorsePage from './pages/RefereeEndorsePage';
import VerifyCertificatePage from './pages/VerifyCertificatePage';
import TermsPage from './pages/TermsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import { updateDocumentSeo } from './utils/seo';

const ROUTE_SEO = {
  landing: {
    title: 'Pan-African Scholars — Celebrating Academic Excellence in Africa',
    description:
      'Pan-African Scholars tracks, celebrates, and awards outstanding academic excellence, citations, and research milestones across 54 African countries.',
    path: '/'
  },
  directory: {
    title: 'African Scholars & Professors Directory | Pan-African Scholars',
    description:
      'Browse verified university professors and doctoral (Ph.D. / D.Sc.) scholars across 54 African countries by citations, h-index, discipline, and institution.',
    path: '/directory'
  },
  awards: {
    title: '2027 Pan-African Academic Awards & Criteria | Pan-African Scholars',
    description:
      'Explore the 2027 Pan-African Scholars Professorial and Doctoral award tiers ($2,500–$30,000), peer-reviewed benchmark criteria, and general award conditions.',
    path: '/awards',
    jsonLd: {
      '@context': 'https://schema.org',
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
  }
};

export default function App() {
  const getInitialTab = () => {
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    if (path.startsWith('/scholar/')) return 'scholar';
    if (path.startsWith('/verify')) return 'verify';
    if (path.startsWith('/endorse')) return 'endorse';
    if (path.startsWith('/dashboard')) return 'dashboard';
    if (path.startsWith('/directory')) return 'directory';
    if (path.startsWith('/register_scholar')) return 'register_scholar';
    if (path.startsWith('/apply_award')) return 'apply_award';
    if (path.startsWith('/awards')) return 'awards';
    if (path.startsWith('/terms')) return 'terms';
    if (path.startsWith('/privacy')) return 'privacy';
    return 'landing';
  };

  const getInitialScholarSlug = () => {
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    if (path.startsWith('/scholar/')) {
      return path.replace(/^\/scholar\//, '').split('/')[0];
    }
    return '';
  };

  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [selectedAwardId, setSelectedAwardId] = useState(null);
  const [selectedScholarSlug, setSelectedScholarSlug] = useState(getInitialScholarSlug);
  const [termsSection, setTermsSection] = useState('all');

  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getInitialTab());
      setSelectedScholarSlug(getInitialScholarSlug());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleTabChange = (tab, extra = 'all') => {
    if (tab === 'scholar' && typeof extra === 'string' && extra) {
      setSelectedScholarSlug(extra);
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState(null, '', `/scholar/${extra}`);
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
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState(null, '', tab === 'landing' ? '/' : `/${tab}`);
      }
    }
    setActiveTab(tab);
  };

  // Update dynamic document SEO metadata per route (ScholarProfilePage sets its own person SEO)
  useEffect(() => {
    if (activeTab === 'scholar') return;
    const seoConfig = ROUTE_SEO[activeTab] || ROUTE_SEO.landing;
    updateDocumentSeo(seoConfig);
  }, [activeTab]);

  // Ensure every newly opened page starts at the top
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [activeTab]);

  const renderActivePage = () => {
    switch (activeTab) {
      case 'landing':
        return <LandingPage setActiveTab={handleTabChange} setSelectedAwardId={setSelectedAwardId} />;
      case 'directory':
        return <DirectoryPage setActiveTab={handleTabChange} />;
      case 'scholar':
        return <ScholarProfilePage scholarSlug={selectedScholarSlug} setActiveTab={handleTabChange} />;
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
      default:
        return <LandingPage setActiveTab={handleTabChange} setSelectedAwardId={setSelectedAwardId} />;
    }
  };

  return (
    <AuthProvider>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-brand-500 selection:text-white">
        <Navbar activeTab={activeTab} setActiveTab={handleTabChange} />
        
        <main className="flex-1">
          {renderActivePage()}
        </main>

        <Footer setActiveTab={handleTabChange} />
        <AuthModal setActiveTab={handleTabChange} />
      </div>
    </AuthProvider>
  );
}
