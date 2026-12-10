import React from 'react';
import { LinkedInLogo, XLogo } from './SocialIcons';

export default function Footer({ setActiveTab }) {
  return (
    <footer className="bg-[#041329] text-slate-400 pt-16 pb-12 border-t border-slate-800/80 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-12 border-b border-slate-800/80">
          {/* Col 1: Platform Overview */}
          <div className="space-y-4">
            <img
              src="/logo-landscape-white.png"
              alt="Pan-African Scholars — Celebrating African Scholars"
              width="240"
              height="83"
              loading="lazy"
              decoding="async"
              className="h-12 w-auto object-contain"
            />
            <p className="text-sm text-slate-300 leading-relaxed">
              The premier pan-African platform celebrating academic excellence, tracking research citations, and awarding university professors and doctoral scholars (Ph.D. / Dr.) across Africa.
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

          {/* Col 2: Platform Services */}
          <div className="space-y-3">
            <h4 className="eyebrow-accent">Platform Services</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button onClick={() => setActiveTab('directory')} className="text-left block hover:text-white transition">
                  Scholars Directory
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('awards')} className="text-left block hover:text-white transition">
                  Academic Award Categories
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('register_scholar')} className="text-left block hover:text-white transition">
                  Academic Metric Registration
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('verify')} className="text-left block hover:text-white transition">
                  Verify Certificate
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('methodology')} className="text-left block hover:text-white transition">
                  Ranking &amp; Verification Methodology
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('landing')} className="text-left block hover:text-white transition">
                  Sponsorships &amp; Showcase
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('contact')} className="text-left block hover:text-white transition">
                  Contact &amp; Support
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Award Tiers */}
          <div className="space-y-3">
            <h4 className="eyebrow-accent">Award Tiers</h4>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>National Scholar of the Year</span>
              </li>
              <li className="flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-coral-500"></span>
                <span>Continental Scholar of the Year</span>
              </li>
              <li className="flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-azure-400"></span>
                <span>Global Scholar of the Year</span>
              </li>
              <li className="flex items-center space-x-2 text-slate-300 text-xs pt-1">
                <span>Doctoral & Professorial Laureates</span>
              </li>
            </ul>
          </div>

          {/* Col 4: Legal & Policies */}
          <div className="space-y-3">
            <h4 className="eyebrow-accent">Legal & Policies</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  onClick={() => setActiveTab('terms', 'advertising')}
                  className="text-left block text-coral-300 hover:text-coral-200 font-medium transition"
                >
                  Advertising Terms (T&Cs)
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('terms', 'awards')}
                  className="text-left block text-emerald-400 hover:text-emerald-300 font-medium transition"
                >
                  General Award Conditions
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('terms', 'all')}
                  className="text-left block hover:text-white transition"
                >
                  All Terms & Conditions
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('privacy')}
                  className="text-left block hover:text-white transition"
                >
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col md:flex-row items-center justify-between text-xs text-slate-300 gap-4">
          <p>© 2027 Pan-African Scholars Platform. All rights reserved.</p>

          <div className="flex flex-wrap items-center justify-center gap-4 text-slate-300">
            <button
              onClick={() => setActiveTab('terms', 'advertising')}
              className="hover:text-coral-400 transition"
            >
              Advertising T&Cs
            </button>
            <span className="text-slate-700">•</span>
            <button
              onClick={() => setActiveTab('terms', 'awards')}
              className="hover:text-emerald-400 transition"
            >
              General Award Conditions
            </button>
            <span className="text-slate-700">•</span>
            <button
              onClick={() => setActiveTab('privacy')}
              className="hover:text-azure-400 transition"
            >
              Privacy Policy
            </button>
            <span className="text-slate-700">•</span>
            <a
              href="mailto:support@panafricanscholars.com"
              className="hover:text-white transition"
            >
              support@panafricanscholars.com
            </a>
          </div>

          <div className="flex items-center space-x-1.5 font-medium text-slate-300 hover:text-white transition">
            <span>Provided by</span>
            <a
              href="https://bluespectruminnovative.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-azure-400 hover:text-azure-300 font-semibold underline underline-offset-2"
            >
              Bluespectrum Innovative Ltd
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
