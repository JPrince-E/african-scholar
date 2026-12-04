import React, { useState, useRef, useEffect } from 'react';
import {
  Award,
  Home,
  Users,
  LogOut,
  Menu,
  X,
  ChevronRight,
  LayoutDashboard,
  Settings,
  UserPlus
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

export default function Navbar({ activeTab, setActiveTab }) {
  const { user, logout, openAuth } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef(null);

  const navLinks = [
    { id: 'landing', label: 'Home', mobileLabel: 'Home', icon: Home },
    { id: 'directory', label: 'Scholars Directory', mobileLabel: 'Directory', icon: Users },
    { id: 'awards', label: 'Academic Awards', mobileLabel: 'Awards', icon: Award },
    { id: 'register_scholar', label: 'Profile Registration', mobileLabel: 'Profile', icon: UserPlus }
  ];

  const mobileTabs = user
    ? [
        ...navLinks,
        { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Dashboard', icon: LayoutDashboard }
      ]
    : navLinks;

  const handleNotificationNavigate = (link) => {
    if (!link) return;
    if (link.startsWith('http://') || link.startsWith('https://')) {
      window.open(link, '_blank', 'noopener,noreferrer');
      return;
    }
    const clean = link.replace(/^\//, '');
    if (clean === 'dashboard') setActiveTab('dashboard');
    else if (clean === 'awards') setActiveTab('awards');
    else if (clean === 'awards/apply' || clean === 'apply' || clean === 'apply_award') setActiveTab('apply_award');
    else if (clean === 'directory') setActiveTab('directory');
    else if (clean.includes('register')) setActiveTab('register_scholar');
    else setActiveTab(clean || 'landing');
  };

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
      <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center gap-3">
            {/* Brand Mark */}
            <div
              onClick={() => {
                setActiveTab('landing');
                setMobileMenuOpen(false);
              }}
              className="flex items-center space-x-2.5 cursor-pointer group min-w-0"
            >
              <div className="w-9 h-9 rounded-lg bg-coral-500 flex items-center justify-center text-white shadow-sm shadow-coral-500/20 group-hover:scale-105 transition-transform duration-200 shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 font-display block truncate">
                  Pan-African Scholars
                </span>
                <span className="block text-[9px] sm:text-[10px] uppercase font-bold tracking-widest text-coral-600 truncate">
                  Academic Excellence
                </span>
              </div>
            </div>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex items-center space-x-1 lg:space-x-3">
              {navLinks.map((link) => {
                const isActive = activeTab === link.id;
                return (
                  <button
                    key={link.id}
                    onClick={() => setActiveTab(link.id)}
                    className={`relative px-3 py-2 text-sm font-semibold rounded-lg transition-colors duration-150 ${
                      isActive
                        ? 'text-slate-900 font-bold bg-slate-100/80'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <span>{link.label}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-coral-500 rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Right Utility Cluster (NotificationBell visible on BOTH mobile & desktop) */}
            <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
              <NotificationBell onNavigate={handleNotificationNavigate} />

              {/* Desktop Auth / Profile Menu */}
              <div className="hidden md:flex items-center space-x-2.5">
                {user ? (
                  <div className="relative" ref={profileDropdownRef}>
                    <button
                      onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                      className={`relative p-0.5 rounded-full border-2 transition-all focus:outline-none ${
                        profileDropdownOpen || activeTab === 'dashboard'
                          ? 'border-coral-500 ring-4 ring-coral-500/20'
                          : 'border-slate-300 hover:border-coral-400'
                      }`}
                      title="My Scholar Profile Account"
                      aria-label="User Profile Menu"
                    >
                      <img
                        src={user.avatar_url || '/default-avatar.svg'}
                        alt="profile avatar"
                        className="w-9 h-9 rounded-full object-cover bg-slate-900"
                      />
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                    </button>

                    {profileDropdownOpen && (
                      <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-2xl z-50 overflow-hidden text-slate-900 animate-in fade-in zoom-in-95 duration-150">
                        <div className="p-4 bg-slate-900 text-white space-y-1">
                          <div className="flex items-center space-x-3">
                            <img
                              src={user.avatar_url || '/default-avatar.svg'}
                              alt="profile avatar"
                              className="w-10 h-10 rounded-lg object-cover border border-coral-500 bg-slate-800"
                            />
                            <div className="min-w-0">
                              <h4 className="font-bold text-sm text-white truncate">
                                {user.profile ? `${user.profile.title} ${user.profile.first_name} ${user.profile.surname}` : user.email}
                              </h4>
                              <p className="text-[11px] text-slate-300 truncate">{user.email}</p>
                            </div>
                          </div>
                        </div>

                        <div className="p-2 space-y-1 divide-y divide-slate-100">
                          <div className="space-y-1">
                            <button
                              onClick={() => {
                                setActiveTab('dashboard');
                                setProfileDropdownOpen(false);
                              }}
                              className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition ${
                                activeTab === 'dashboard'
                                  ? 'bg-coral-50 text-coral-700 font-bold'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <LayoutDashboard className="w-4 h-4 text-coral-500" />
                              <span>My Dashboard & Nominations</span>
                            </button>

                            <button
                              onClick={() => {
                                setActiveTab('register_scholar');
                                setProfileDropdownOpen(false);
                              }}
                              className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition ${
                                activeTab === 'register_scholar'
                                  ? 'bg-coral-50 text-coral-700 font-bold'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Settings className="w-4 h-4 text-slate-400" />
                              <span>Update Profile Metrics</span>
                            </button>
                          </div>

                          <div className="pt-1">
                            <button
                              onClick={() => {
                                setProfileDropdownOpen(false);
                                logout();
                              }}
                              className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
                            >
                              <LogOut className="w-4 h-4 text-rose-600" />
                              <span>Log Out Account</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => openAuth('login')}
                      className="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
                    >
                      Log In
                    </button>
                    <button
                      onClick={() => openAuth('register')}
                      className="btn-coral px-4 py-2 text-sm rounded-lg font-bold shadow-sm"
                    >
                      Join Platform
                    </button>
                  </div>
                )}
              </div>

              {/* Mobile Menu Button & Quick Avatar/Sign-In */}
              <div className="md:hidden flex items-center space-x-1.5">
                {user ? (
                  <button
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                    className="relative p-0.5 rounded-full border-2 border-slate-200 focus:outline-none"
                    aria-label="Toggle Account Menu"
                  >
                    <img
                      src={user.avatar_url || '/default-avatar.svg'}
                      alt="profile avatar"
                      className="w-8 h-8 rounded-full object-cover bg-slate-900"
                    />
                  </button>
                ) : (
                  <button
                    onClick={() => openAuth('login')}
                    className="px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                  >
                    Log In
                  </button>
                )}

                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 focus:outline-hidden"
                  aria-label="Toggle Menu"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Secondary Drawer (Account, Terms, Privacy, Quick Actions) */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 shadow-lg">
            {user ? (
              <div className="space-y-2">
                <div className="p-3 rounded-lg bg-slate-900 text-white flex items-center space-x-3">
                  <img
                    src={user.avatar_url || '/default-avatar.svg'}
                    alt="profile avatar"
                    className="w-9 h-9 rounded-lg object-cover border border-coral-500 bg-slate-800 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-xs truncate">
                      {user.profile ? `${user.profile.title} ${user.profile.first_name} ${user.profile.surname}` : user.email}
                    </div>
                    <div className="text-[11px] text-slate-300 truncate">{user.email}</div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setActiveTab('dashboard');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-100 text-slate-800 font-semibold text-xs"
                >
                  <span>My Dashboard & Nominations</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setActiveTab('register_scholar');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 text-slate-700 font-semibold text-xs border border-slate-200"
                >
                  <span>Update Profile Metrics</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 text-rose-600 font-semibold text-xs"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    openAuth('login');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 text-center text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
                >
                  Log In
                </button>
                <button
                  onClick={() => {
                    openAuth('register');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 text-center text-xs font-bold text-white bg-coral-500 rounded-lg shadow-xs"
                >
                  Join Platform
                </button>
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Fixed Mobile Bottom App Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className={`grid ${mobileTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'} h-16`}>
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  isActive ? 'text-coral-600' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span
                  className={`p-1 rounded-lg transition-colors ${
                    isActive ? 'bg-coral-50 text-coral-600' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className={`text-[10px] leading-none truncate max-w-full ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {tab.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
