import React from 'react';
import { LinkedInLogo, XLogo } from './SocialIcons';

export default function Footer({ setActiveTab }) {
  return (
    <footer className="bg-[#041329] text-slate-300 pt-14 pb-10 border-t border-slate-800/80 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-slate-800/80">
          {/* Col 1: Platform Overview */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-4">
            <img
              src="/logo-landscape-white.png"
              alt="Pan-African Scholars — Celebrating African Scholars"
              width="240"
              height="83"
              loading="lazy"
              decoding="async"
              className="h-11 w-auto object-contain"
            />
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              The pan-African registry celebrating academic excellence, tracking research citations, and honouring university professors and doctoral scholars across Africa.
            </p>
            <div className="flex items-center space-x-2.5 pt-1">
              <a
                href="https://www.linkedin.com/showcase/pan-african-scholar/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Pan-African Scholars on LinkedIn"
                title="Pan-African Scholars on LinkedIn"
                className="w-9 h-9 rounded-lg bg-slate-800/80 hover:bg-[#0A66C2] text-slate-200 hover:text-white border border-slate-700/80 hover:border-[#0A66C2] transition inline-flex items-center justify-center"
              >
                <LinkedInLogo className="w-4 h-4" />
              </a>
              <a
                href="https://x.com/panafrischolar"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Pan-African Scholars on X (@panafrischolar)"
                title="Pan-African Scholars on X (@panafrischolar)"
                className="w-9 h-9 rounded-lg bg-slate-800/80 hover:bg-black text-slate-200 hover:text-white border border-slate-700/80 hover:border-slate-500 transition inline-flex items-center justify-center"
              >
                <XLogo className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Col 2: Platform */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="eyebrow-accent">Platform</h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <button onClick={() => setActiveTab('directory')} className="text-left block hover:text-white transition">
                  Scholars Directory
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('awards')} className="text-left block hover:text-white transition">
                  Academic Awards
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('register_scholar')} className="text-left block hover:text-white transition">
                  Submit Scholar Metrics
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('verify')} className="text-left block hover:text-white transition">
                  Verify Certificate
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('methodology')} className="text-left block hover:text-white transition">
                  Ranking Methodology
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Award Tiers */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="eyebrow-accent">Award Tiers</h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <button
                  onClick={() => setActiveTab('awards')}
                  className="flex items-center space-x-2 text-left hover:text-white transition"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span>National Laureate</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('awards')}
                  className="flex items-center space-x-2 text-left hover:text-white transition"
                >
                  <span className="w-2 h-2 rounded-full bg-coral-400 shrink-0" />
                  <span>Continental Laureate</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('awards')}
                  className="flex items-center space-x-2 text-left hover:text-white transition"
                >
                  <span className="w-2 h-2 rounded-full bg-azure-400 shrink-0" />
                  <span>Global Laureate</span>
                </button>
              </li>
              <li className="text-xs text-slate-400 pt-1">
                Doctoral &amp; Professorial Honours
              </li>
            </ul>
          </div>

          {/* Col 4: Governance & Support */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="eyebrow-accent">Support &amp; Legal</h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <button onClick={() => setActiveTab('contact')} className="text-left block hover:text-white transition">
                  Contact &amp; Support
                </button>
              </li>
              <li>
                <a
                  href="mailto:support@panafricanscholars.com"
                  className="block hover:text-white transition break-all"
                >
                  support@panafricanscholars.com
                </a>
              </li>
              <li>
                <button onClick={() => setActiveTab('terms', 'advertising')} className="text-left block hover:text-white transition">
                  Advertising Terms (T&amp;Cs)
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('terms', 'awards')} className="text-left block hover:text-white transition">
                  General Award Conditions
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('privacy')} className="text-left block hover:text-white transition">
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-300">
          <p className="text-center sm:text-left">
            © 2027 Pan-African Scholars Platform. All rights reserved.
          </p>

          <p className="text-center sm:text-right whitespace-nowrap">
            <span>Provided by </span>
            <a
              href="https://bluespectruminnovative.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-azure-300 hover:text-white font-semibold underline underline-offset-2 transition"
            >
              Bluespectrum Innovative Ltd
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
