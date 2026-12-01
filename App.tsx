import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Compass,
  HeartHandshake,
  Home,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  User,
  Wallet,
  WifiOff,
  Zap,
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DataProvider, useData } from './contexts/DataContext';
import { ThemeLiteProvider, useThemeLite } from './contexts/ThemeLiteContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthModal } from './components/AuthModal';
import { HomeView } from './components/HomeView';
import { ExploreView } from './components/ExploreView';
import { AddPostView } from './components/AddPostView';
import { ZakatHelpModule } from './components/ZakatHelpModule';
import { ProfileAdminView } from './components/ProfileAdminView';
import { FullScreenEmergencyPopup } from './components/EmergencySystem';
import { SplashScreen, APP_LOGO_PATH } from './components/SplashScreen';
import { ProfileAvatar } from './components/ProfilePhotoManager';
import { SkippableAdModal } from './components/SkippableAdModal';
import { StartupEmergencyModal } from './components/StartupEmergencyModal';
import { PoliciesModal } from './components/PoliciesModal';
import { AdminPanelView } from './components/AdminPanelView';
import { ImageZoomProvider } from './components/ImageZoomModal';
import { OWNER_ADMIN_EMAIL, TEMPORARY_SUPPORT_EMAIL } from './config/adminConfig';
import { BottomTab, ExploreModule, SponsoredAd } from './types';

function checkIsAdminPortalUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/') ||
    new URLSearchParams(window.location.search).get('portal') === 'admin' ||
    window.location.hash === '#admin'
  );
}

function AppShell() {
  const { user, profile, showAuthModal, isOwnerAdmin, hasAdminPortalAccess, loginWithGoogle, logout, setShowAuthModal } = useAuth();
  const { toastMessage, showToast, unreadCount, isOffline, networkError, retrySync, sponsoredAds, wallet, appConfig } = useData();
  const { darkMode, toggleDarkMode, liteMode, toggleLiteMode } = useThemeLite();
  const [activeTab, setActiveTab] = useState<BottomTab>('home');
  const [exploreModule, setExploreModule] = useState<ExploreModule>('rides');
  const [showSplash, setShowSplash] = useState(true);
  const [showStartupEmergency, setShowStartupEmergency] = useState(false);
  const [activePolicy, setActivePolicy] = useState<'privacy' | 'terms' | 'refund' | 'safety' | null>(null);
  const [activeSkippableAd, setActiveSkippableAd] = useState<SponsoredAd | null>(null);
  const shownAdSurfacesRef = useRef<Set<string>>(new Set());
  const adRotationRef = useRef(0);
  const [isAdminPortal, setIsAdminPortal] = useState<boolean>(() => checkIsAdminPortalUrl());
  const navStackRef = useRef<Array<{ tab: BottomTab; module: ExploreModule }>>([{ tab: 'home', module: 'rides' }]);
  const modalStateRef = useRef({ activePolicy, showStartupEmergency, showAuthModal });

  useEffect(() => {
    modalStateRef.current = { activePolicy, showStartupEmergency, showAuthModal };
  }, [activePolicy, showStartupEmergency, showAuthModal]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.history.state?.grwRoot) {
      window.history.replaceState({ grwRoot: true, tab: 'home', module: 'rides' }, '');
      window.history.pushState({ grwSentinel: true, tab: 'home', module: 'rides' }, '');
    }

    const syncRoute = () => setIsAdminPortal(checkIsAdminPortalUrl());
    const onPopState = () => {
      syncRoute();
      if (checkIsAdminPortalUrl()) return;

      // 1) Close open ImageZoom overlay first if open
      const win = window as unknown as { __grwZoomClose?: (() => void) | null };
      if (win.__grwZoomClose) {
        const fn = win.__grwZoomClose;
        win.__grwZoomClose = null;
        fn();
        window.dispatchEvent(new Event('grw-close-zoom'));
        return;
      }

      // 2) Close open UI modals one step at a time
      if (modalStateRef.current.activePolicy) {
        setActivePolicy(null);
        return;
      }
      if (modalStateRef.current.showStartupEmergency) {
        setShowStartupEmergency(false);
        return;
      }
      if (modalStateRef.current.showAuthModal) {
        setShowAuthModal(false);
        return;
      }

      // 3) Step back 1 page inside internal app stack; never close app at Home
      if (navStackRef.current.length > 1) {
        navStackRef.current.pop();
        const prev = navStackRef.current[navStackRef.current.length - 1];
        setActiveTab(prev.tab);
        setExploreModule(prev.module);
        return;
      }

      setActiveTab('home');
      window.history.pushState({ grwSentinel: true, tab: 'home', module: 'rides' }, '');
    };

    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', onPopState);
    };
  }, [setShowAuthModal]);

  const pushNavStep = (nextTab: BottomTab, nextModule: ExploreModule) => {
    const top = navStackRef.current[navStackRef.current.length - 1];
    if (top && top.tab === nextTab && top.module === nextModule) return;
    navStackRef.current.push({ tab: nextTab, module: nextModule });
    if (navStackRef.current.length > 25) navStackRef.current.shift();
    if (typeof window !== 'undefined') {
      window.history.pushState({ grwStep: navStackRef.current.length, tab: nextTab, module: nextModule }, '');
    }
  };

  const eligibleAds = useMemo(() => {
    if (profile?.isPremiumNoAds) return [];
    return sponsoredAds.filter((ad) => {
      if (ad.status !== 'active' || ad.remainingBalance < 0.5) return false;
      if (ad.targetGender && ad.targetGender !== 'All' && profile?.gender && ad.targetGender !== profile.gender) return false;
      if (ad.targetAgeGroup && ad.targetAgeGroup !== 'All' && profile?.ageGroup && ad.targetAgeGroup !== profile.ageGroup) return false;
      return true;
    });
  }, [sponsoredAds, profile?.isPremiumNoAds, profile?.gender, profile?.ageGroup]);

  useEffect(() => {
    if (showSplash) {
      return;
    }

    let surface: 'home' | 'shop' | 'services' | null = null;
    if (activeTab === 'home') {
      surface = 'home';
    } else if (activeTab === 'explore') {
      if (exploreModule === 'rozgaar_bazar') surface = 'shop';
      else if (exploreModule === 'services') surface = 'services';
    }

    if (!surface || profile?.isPremiumNoAds || eligibleAds.length === 0) {
      if (!surface) setActiveSkippableAd(null);
      return;
    }

    if (!shownAdSurfacesRef.current.has(surface) && !activeSkippableAd) {
      const nextAd = eligibleAds[adRotationRef.current % eligibleAds.length];
      adRotationRef.current += 1;
      shownAdSurfacesRef.current.add(surface);
      setActiveSkippableAd(nextAd);
    }
  }, [showSplash, activeTab, exploreModule, profile?.isPremiumNoAds, eligibleAds, activeSkippableAd]);

  const handleOpenModule = (mod: ExploreModule) => {
    pushNavStep('explore', mod);
    setExploreModule(mod);
    setActiveTab('explore');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeTab = (tab: BottomTab) => {
    pushNavStep(tab, exploreModule);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exitAdminPortal = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState({ grwSentinel: true, tab: 'home', module: 'rides' }, '', '/');
    }
    setIsAdminPortal(false);
  };

  const handleOpenLogin = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState({ grwModal: 'auth' }, '');
    }
    setShowAuthModal(true);
  };

  const openPolicyModal = (p: 'privacy' | 'terms' | 'refund' | 'safety') => {
    if (typeof window !== 'undefined') {
      window.history.pushState({ grwModal: 'policy' }, '');
    }
    setActivePolicy(p);
  };

  if (isAdminPortal) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-[#F4F6F5] dark:bg-[#07110C] text-slate-900 dark:text-slate-100 flex flex-col">
        <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0D1A13]/95 ag-glass border-b border-slate-200 dark:border-emerald-950">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-12 md:h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <img src={APP_LOGO_PATH} alt="Gujranwala 360 Logo" className="w-8 h-8 object-contain rounded-lg shrink-0" />
              <span className="text-sm sm:text-base font-extrabold text-[#0A5C36] dark:text-emerald-400 truncate">
                GRW 360 · Admin Portal
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!user && (
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="h-8 px-3 rounded-xl bg-[#0A5C36] text-white text-xs font-bold"
                >
                  Admin Login
                </button>
              )}
              <button
                type="button"
                onClick={exitAdminPortal}
                className="h-8 px-3 rounded-xl bg-slate-100 dark:bg-emerald-950 text-slate-800 dark:text-slate-200 text-xs font-bold"
              >
                Main App
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4">
          {hasAdminPortalAccess ? (
            <AdminPanelView onBack={exitAdminPortal} />
          ) : (
            <div className="max-w-md mx-auto ag-card bg-white dark:bg-[#0D1A13] border border-slate-200 dark:border-emerald-950 p-5 text-center space-y-3 mt-6">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                Owner &amp; Authorized Staff Only
              </div>
              <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Admin Portal Restricted Access
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {user
                  ? `Access Blocked: Aapka mojooda account (${user.email || user.phoneNumber || 'Guest'}) authorized Owner ya Staff nahi hai.`
                  : `Owner Login ke liye Google Sign-In se "${OWNER_ADMIN_EMAIL}" (ya Owner-approved Staff Gmail) login karein.`}
              </p>
              <div className="text-left bg-[#ECF6F0] dark:bg-emerald-950/50 border border-[#0A5C36]/20 rounded-xl p-2.5 text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
                <p><strong>Owner Account:</strong> {OWNER_ADMIN_EMAIL} (Full Master Access)</p>
                <p><strong>Login Method:</strong> Google Sign-In (Niche button dabayein)</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (user) await logout();
                      await loginWithGoogle();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Google login mein masla aya.');
                    }
                  }}
                  className="flex-1 h-10 rounded-xl bg-[#0A5C36] text-white text-xs font-bold"
                >
                  {user ? 'Switch Account (Google Login)' : 'Google Se Owner / Staff Login Karein'}
                </button>
                <button
                  type="button"
                  onClick={exitAdminPortal}
                  className="h-10 px-4 rounded-xl bg-slate-100 dark:bg-emerald-950 text-slate-800 dark:text-slate-200 text-xs font-bold"
                >
                  Wapas App
                </button>
              </div>
            </div>
          )}
        </main>
        {toastMessage && (
          <div className="fixed bottom-5 right-3 left-3 sm:left-auto sm:max-w-sm z-50 bg-slate-900 text-white text-xs font-semibold px-3.5 py-2.5 rounded-2xl shadow-lg">
            {toastMessage}
          </div>
        )}
        <AuthModal />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F6F5] dark:bg-[#07110C] text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {showSplash && (
        <SplashScreen
          onFinish={() => {
            setShowSplash(false);
            setShowStartupEmergency(true);
          }}
        />
      )}

      {showStartupEmergency && (
        <StartupEmergencyModal
          onClose={() => setShowStartupEmergency(false)}
          onOpenBlood={() => {
            setShowStartupEmergency(false);
            handleOpenModule('blood');
          }}
          onOpenAmbulance={() => {
            setShowStartupEmergency(false);
            handleOpenModule('taleem_sehat');
          }}
        />
      )}

      {activePolicy && (
        <PoliciesModal
          policyType={activePolicy}
          supportEmail={(appConfig.supportEmail || TEMPORARY_SUPPORT_EMAIL).trim()}
          onClose={() => setActivePolicy(null)}
        />
      )}

      {/* Compact Sticky Top Bar */}
      <header className="grw-app-header sticky top-0 z-40 overflow-x-hidden bg-white/95 dark:bg-[#0D1A13]/95 ag-glass border-b border-slate-200 dark:border-emerald-950">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-12 md:h-14 flex items-center justify-between gap-1 sm:gap-3">
          <button
            onClick={() => handleChangeTab('home')}
            className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
          >
            <img
              src={APP_LOGO_PATH}
              alt="Gujranwala 360 Logo"
              className="w-7 h-7 sm:w-9 sm:h-9 object-contain rounded-lg shrink-0"
            />
            <span className="text-[13px] sm:text-base font-extrabold tracking-tight text-[#0A5C36] dark:text-emerald-400">
              GRW 360
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <button
              onClick={() => handleChangeTab('home')}
              className={`hover:text-[#0B7A43] dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'home' ? 'text-[#0B7A43] dark:text-emerald-400 font-bold' : ''
              }`}
            >
              Home
            </button>
            <button
              onClick={() => handleChangeTab('explore')}
              className={`hover:text-[#0B7A43] dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'explore' ? 'text-[#0B7A43] dark:text-emerald-400 font-bold' : ''
              }`}
            >
              Explore
            </button>
            <button
              onClick={() => handleOpenModule('services')}
              className={`hover:text-[#0B7A43] dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'explore' && exploreModule === 'services' ? 'text-[#0B7A43] dark:text-emerald-400 font-bold' : ''
              }`}
            >
              41 Services
            </button>
            <button
              onClick={() => handleOpenModule('madad_ghar')}
              className={`hover:text-[#0B7A43] dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'explore' && exploreModule === 'madad_ghar' ? 'text-[#0B7A43] dark:text-emerald-400 font-bold' : ''
              }`}
            >
              Madad Ghar
            </button>
            <button
              onClick={() => handleChangeTab('zakat')}
              className={`hover:text-[#0B7A43] dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'zakat' ? 'text-[#0B7A43] dark:text-emerald-400 font-bold' : ''
              }`}
            >
              Zakat &amp; Help
            </button>
            <button
              onClick={() => handleChangeTab('profile')}
              className={`hover:text-[#0B7A43] dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'profile' ? 'text-[#0B7A43] dark:text-emerald-400 font-bold' : ''
              }`}
            >
              Profile
            </button>
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {hasAdminPortalAccess && (
              <a
                href="#admin"
                className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-xl bg-[#C9A227] text-slate-950 text-[10px] sm:text-[11px] font-extrabold flex items-center whitespace-nowrap shrink-0 shadow-sm"
              >
                {isOwnerAdmin ? 'Owner HQ' : 'Staff HQ'}
              </a>
            )}
            {/* Top Balance Display (Visible on mobile & desktop without clipping) */}
            <button
              type="button"
              onClick={() => handleOpenModule('wallet')}
              className="flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-xl bg-[#ECF6F0] dark:bg-emerald-950 text-[#0A5C36] dark:text-emerald-300 text-[11px] sm:text-xs font-bold font-mono-num whitespace-nowrap"
            >
              <Wallet className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>Rs.{wallet.businessBalance.toLocaleString()}</span>
            </button>

            <button
              type="button"
              onClick={toggleLiteMode}
              title="2G/3G Lite Mode (Kam Data)"
              className={`hidden sm:flex h-8 px-2 rounded-xl text-[11px] font-bold border items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                liteMode
                  ? 'bg-[#C9A227]/15 border-[#C9A227] text-amber-800 dark:text-amber-300'
                  : 'bg-slate-100 dark:bg-emerald-950/60 border-slate-200 dark:border-emerald-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{liteMode ? 'Lite ON' : '2G Lite'}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle Dark or Light Mode"
              className="hidden sm:flex w-8 h-8 rounded-xl bg-slate-100 dark:bg-emerald-950/60 border border-slate-200 dark:border-emerald-900 text-slate-700 dark:text-amber-300 items-center justify-center shrink-0"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleOpenModule('emergency_history')}
              aria-label="Alerts and Emergency History"
              className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-100 dark:bg-emerald-950/60 border border-slate-200 dark:border-emerald-900 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0"
            >
              <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center font-mono-num">
                  {unreadCount}
                </span>
              )}
            </button>

            {user ? (
              <button
                onClick={() => handleChangeTab('add')}
                className="h-7 sm:h-8 px-2 sm:px-3 bg-gradient-to-r from-[#0A5C36] to-[#0B7A43] text-white text-[11px] sm:text-xs font-bold rounded-xl hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
              >
                + Post
              </button>
            ) : (
              <button
                onClick={handleOpenLogin}
                className="h-7 sm:h-8 px-2 sm:px-3 bg-gradient-to-r from-[#0A5C36] to-[#0B7A43] text-white text-[11px] sm:text-xs font-bold rounded-xl hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
              >
                <span className="sm:hidden">Login</span>
                <span className="hidden sm:inline">Login ({profile?.area?.split(' ')[0] || 'GRW'})</span>
              </button>
            )}

            <ProfileAvatar size="sm" onClick={() => handleChangeTab('profile')} />
          </div>
        </div>
      </header>

      {/* Offline / Slow 2G-3G Retry Banner */}
      {(isOffline || networkError) && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 px-3 py-2">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200 font-semibold">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>{networkError || 'Offline Mode — Purana saved data dikhaya ja raha hai.'}</span>
            </span>
            <button
              type="button"
              onClick={retrySync}
              className="px-2.5 py-1 rounded-lg bg-[#0A5C36] text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Dobara koshish karein</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Main Content */}
      <main className="grw-app-main flex-1 max-w-7xl w-full mx-auto px-2.5 sm:px-6 py-5 sm:py-7 overflow-x-hidden pb-24 md:pb-10">
        {activeTab === 'home' && (
          <HomeView onNavigateModule={handleOpenModule} onNavigateTab={handleChangeTab} />
        )}
        {activeTab === 'explore' && (
          <ExploreView activeModule={exploreModule} onSelectModule={(mod) => handleOpenModule(mod)} />
        )}
        {activeTab === 'add' && (
          <AddPostView onNavigateModule={handleOpenModule} onNavigateTab={handleChangeTab} />
        )}
        {activeTab === 'zakat' && <ZakatHelpModule />}
        {activeTab === 'profile' && <ProfileAdminView onNavigateModule={handleOpenModule} />}
      </main>

      {/* Clean Footer with Policies & Email-Only Support */}
      <footer className="border-t border-slate-200 dark:border-emerald-950 bg-white dark:bg-[#0D1A13] py-3 mt-auto">
        <div className="max-w-7xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <span>Apna Gujranwala · Shehar Ki Mukammal Zindagi App</span>
            <span className="hidden sm:inline">·</span>
            {(() => {
              const supportEmail = (appConfig.supportEmail || TEMPORARY_SUPPORT_EMAIL).trim();
              if (supportEmail.includes('@')) {
                return (
                  <a
                    href={`mailto:${supportEmail}?subject=Gujranwala%20360%20Help%20and%20Support`}
                    className="text-[#0A5C36] dark:text-emerald-400 font-bold hover:underline"
                  >
                    Email Help: {supportEmail}
                  </a>
                );
              }
              return (
                <span className="text-[#0A5C36] dark:text-emerald-400 font-bold">
                  Email Help: {supportEmail}
                </span>
              );
            })()}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-semibold">
            <button
              onClick={() => {
                handleChangeTab('profile');
                setTimeout(() => {
                  document.getElementById('feedback-tracker')?.scrollIntoView({ behavior: 'smooth' });
                }, 150);
              }}
              className="text-[#0A5C36] dark:text-emerald-400 font-bold hover:underline"
            >
              Report Issue
            </button>
            <span>·</span>
            <button onClick={() => openPolicyModal('privacy')} className="hover:text-[#0A5C36]">Privacy Policy</button>
            <span>·</span>
            <button onClick={() => openPolicyModal('terms')} className="hover:text-[#0A5C36]">Terms &amp; Conditions</button>
            <span>·</span>
            <button onClick={() => openPolicyModal('refund')} className="hover:text-[#0A5C36]">Refund Policy</button>
            <span>·</span>
            <button onClick={() => openPolicyModal('safety')} className="hover:text-[#0A5C36]">User Safety &amp; PECA</button>
            <span>·</span>
            <a href="#admin" className="text-slate-500 hover:text-[#0A5C36] font-semibold">Admin Login</a>
          </div>
        </div>
      </footer>

      {/* Compact Mobile Fixed Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0D1A13]/95 ag-glass border-t border-slate-200 dark:border-emerald-950 pb-safe">
        <div className="grid grid-cols-5 items-center h-14">
          <button
            onClick={() => handleChangeTab('home')}
            className={`min-h-[40px] flex flex-col items-center justify-center ${
              activeTab === 'home' ? 'text-[#0A5C36] dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Home className="w-4 h-4" />
            <span className="text-[10px] mt-0.5">Home</span>
          </button>

          <button
            onClick={() => handleChangeTab('explore')}
            className={`min-h-[40px] flex flex-col items-center justify-center ${
              activeTab === 'explore' ? 'text-[#0A5C36] dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span className="text-[10px] mt-0.5">Explore</span>
          </button>

          <button
            onClick={() => handleChangeTab('add')}
            aria-label="Add Post or Book"
            className="flex flex-col items-center justify-center"
          >
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#0A5C36] to-[#0B7A43] text-white flex items-center justify-center shadow-sm border border-[#C9A227]/40">
              <Plus className="w-5 h-5" />
            </div>
          </button>

          <button
            onClick={() => handleChangeTab('zakat')}
            className={`min-h-[40px] flex flex-col items-center justify-center ${
              activeTab === 'zakat' ? 'text-[#0A5C36] dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <HeartHandshake className="w-4 h-4" />
            <span className="text-[10px] mt-0.5">Madad</span>
          </button>

          <button
            onClick={() => handleChangeTab('profile')}
            className={`min-h-[40px] flex flex-col items-center justify-center ${
              activeTab === 'profile' ? 'text-[#0A5C36] dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <User className="w-4 h-4" />
            <span className="text-[10px] mt-0.5">Profile</span>
          </button>
        </div>
      </nav>

      {toastMessage && (
        <div className="fixed bottom-16 md:bottom-5 right-3 left-3 sm:left-auto sm:max-w-sm z-50 bg-slate-900 dark:bg-emerald-950 text-white text-xs font-semibold px-3.5 py-2.5 rounded-2xl shadow-lg border border-emerald-700/40">
          {toastMessage}
        </div>
      )}

      <SkippableAdModal ad={activeSkippableAd} onClose={() => setActiveSkippableAd(null)} />
      <FullScreenEmergencyPopup />
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeLiteProvider>
        <AuthProvider>
          <DataProvider>
            <ImageZoomProvider
              onOpenModalPushHistory={(closeFn) => {
                if (typeof window !== 'undefined') {
                  (window as unknown as { __grwZoomClose?: (() => void) | null }).__grwZoomClose = closeFn;
                  window.history.pushState({ grwModal: 'zoom' }, '');
                }
              }}
            >
              <AppShell />
            </ImageZoomProvider>
          </DataProvider>
        </AuthProvider>
      </ThemeLiteProvider>
    </ErrorBoundary>
  );
}
