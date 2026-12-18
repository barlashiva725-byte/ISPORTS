import React, {useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  MapPin,
  Megaphone,
  Search,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {CategoryVectorGraphic, ResilientPhoto, StadiumTrackGraphic} from '../components/ArenaGraphic';
import {PortalAuthCard} from '../components/PortalAuthCard';
import {useAuth} from '../context/AuthContext';
import {SCORING_ENGINE_LABELS} from '../lib/scoringEngine';
import {
  COMPETITION_LEVEL_GUIDE,
  getSportProfile,
  SCORING_ENGINE_META,
  SGFI_AGE_DIVISIONS,
  SPECIALIZED_SPORT_PROFILES,
  SPORT_CATEGORIES,
} from '../lib/sportProfiles';
import {
  APP_IMAGES,
  getCategoryTheme,
  PORTAL_ROLE_THEMES,
  SPORT_CATEGORY_THEMES,
  type PortalRoleKind,
} from '../lib/sportTheme';
import {getTrustedNowMs} from '../lib/serverTime';
import {formatDateTime, formatShortDate, type MeetDataState} from '../lib/useMeetData';
import type {EventStatus, ScoringEngine, SportCategory, SportEvent} from '../types/isports';

interface PublicPortalProps {
  meetData: MeetDataState;
  navigate: (path: string) => void;
}

export const PublicPortal: React.FC<PublicPortalProps> = ({meetData, navigate}) => {
  const {user, isAdmin, isMainAdmin, inChargeActive} = useAuth();
  const {sports, events, matches, scores, brackets, institutions, appSettings, loading} = meetData;

  const [statusFilter, setStatusFilter] = useState<'ALL' | EventStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | SportCategory>('ALL');
  const [sportFilter, setSportFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<SportEvent | null>(null);
  const [directoryTab, setDirectoryTab] = useState<'configured' | 'manual' | 'systems'>(
    'configured',
  );
  const [manualCategory, setManualCategory] = useState<'ALL' | SportCategory>('ALL');
  const [manualSearch, setManualSearch] = useState('');

  // Home Portal Login & Signup focus state
  const [hubRole, setHubRole] = useState<PortalRoleKind>('student');
  const [hubMode, setHubMode] = useState<'login' | 'signup'>('login');
  const authHubRef = useRef<HTMLElement | null>(null);
  const catalogueRef = useRef<HTMLElement | null>(null);

  const sportById = useMemo(() => new Map(sports.map((s) => [s.id, s])), [sports]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      if (statusFilter !== 'ALL' && evt.status !== statusFilter) return false;
      if (sportFilter !== 'ALL' && evt.sportId !== sportFilter) return false;
      if (categoryFilter !== 'ALL') {
        const sp = sportById.get(evt.sportId);
        const evtCategory = sp?.category ?? getSportProfile(evt.sportKey, evt.scoringEngine).category;
        if (evtCategory !== categoryFilter) return false;
      }
      if (
        q &&
        !evt.name.toLowerCase().includes(q) &&
        !evt.sportName.toLowerCase().includes(q) &&
        !evt.venue.toLowerCase().includes(q) &&
        !(evt.institutionName || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [events, statusFilter, categoryFilter, sportFilter, searchQuery, sportById]);

  const verifiedResultsCount = scores.filter(
    (s) => s.status === 'Submitted' || s.status === 'Corrected' || s.status === 'Locked',
  ).length;
  const championsCount = brackets.filter((b) => Boolean(b.championName)).length;
  const meetTitle = appSettings?.meetTitle || 'Annual Sports Meet';
  const institutionLabel = appSettings?.institutionName || 'Govt. Polytechnic College, Nalgonda';
  const trustedNow = getTrustedNowMs();

  const focusPortalAccess = (role: PortalRoleKind, mode: 'login' | 'signup' = 'login') => {
    setHubRole(role);
    setHubMode(role === 'student' ? mode : 'login');
    authHubRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const handleCategorySpotlight = (cat: SportCategory) => {
    setCategoryFilter(cat);
    catalogueRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const activePortalSessionLabel = user
    ? isMainAdmin
      ? 'Main Administrator'
      : isAdmin
        ? 'Sub-Administrator'
        : inChargeActive
          ? 'Scoring In-Charge'
          : 'Student Athlete'
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-12">
      {/* Official Announcement Banner */}
      {appSettings?.bannerAnnouncement && (
        <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-blue-50 border border-amber-200 rounded-xl px-5 py-3.5 flex items-center gap-3 text-sm text-slate-900">
          <Megaphone className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
          <span className="font-medium">{appSettings.bannerAnnouncement}</span>
        </div>
      )}

      {/* Hero Showcase: Realistic Stadium Visual + Meet Command Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800 flex flex-col justify-between min-h-[430px]">
          <ResilientPhoto
            src={APP_IMAGES.heroArena}
            alt="Collegiate athletics stadium with 400m synthetic track and cheering stands"
            className="absolute inset-0 w-full h-full object-cover"
            fallbackTitle={`${institutionLabel} · ${meetTitle}`}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/25"
          />

          <div className="relative z-10 p-6 sm:p-10 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={APP_IMAGES.campusCrest}
                  alt="Collegiate athletic crest"
                  className="w-11 h-11 rounded-xl object-cover border border-white/25"
                />
                <div className="text-xs">
                  <p className="font-semibold text-amber-300">{institutionLabel}</p>
                  <p className="text-slate-200">{meetTitle}</p>
                </div>
              </div>
              {activePortalSessionLabel && (
                <span className="text-xs font-semibold text-emerald-300">
                  Signed in · {activePortalSessionLabel}
                </span>
              )}
            </div>

            <div className="my-6 max-w-2xl">
              <h1
                className="font-display-athletic font-bold text-white tracking-tight leading-[1.02]"
                style={{fontSize: 'clamp(2.35rem, 4.2vw, 3.85rem)', textWrap: 'balance'}}
              >
                One Platform. Every Sport. Every Score. Every Result.
              </h1>
              <p className="mt-4 text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
                Official sports meet management across 7 sport categories and 10 specialized scoring engines—from student athlete sign-up and automated eligibility checks to live trackside scoring and winner certificates.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => focusPortalAccess('student', 'signup')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0"
              >
                Student Sign Up &amp; Register
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/results')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                Live Standings &amp; Medals
              </button>
              <button
                type="button"
                onClick={() => focusPortalAccess('incharge', 'login')}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-slate-900/80 border border-white/25 rounded-lg hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                All Portals &amp; Logins
              </button>
            </div>
          </div>
        </div>

        {/* Right Hero Panel: Architectural Arena Graphic + 4-Stage Meet Lifecycle */}
        <div className="lg:col-span-5 bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-300">Campus Arena &amp; Meet Flow</span>
              <span className="font-mono text-slate-400">
                {SPECIALIZED_SPORT_PROFILES.length} Disciplines
              </span>
            </div>

            <div className="mt-3">
              <StadiumTrackGraphic />
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex items-start gap-3.5 border-b border-slate-800 pb-3">
                <span className="font-mono text-xs font-bold text-orange-400 mt-0.5">01</span>
                <div>
                  <p className="text-sm font-semibold text-white">Event &amp; Engine Publishing</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    10 specialized scoring systems spanning Mandal to International and SGFI age divisions.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5 border-b border-slate-800 pb-3">
                <span className="font-mono text-xs font-bold text-emerald-400 mt-0.5">02</span>
                <div>
                  <p className="text-sm font-semibold text-white">Automated 6-Point Eligibility</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Verified student account, deadline lock, age bounds, gender division &amp; duplicate protection.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5 border-b border-slate-800 pb-3">
                <span className="font-mono text-xs font-bold text-sky-400 mt-0.5">03</span>
                <div>
                  <p className="text-sm font-semibold text-white">45-Min Audited Live Scoring</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Offline-capable In-Charge scoring desk with server-clock window &amp; anomaly alerts.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <span className="font-mono text-xs font-bold text-amber-400 mt-0.5">04</span>
                <div>
                  <p className="text-sm font-semibold text-white">Standings, Brackets &amp; Certificates</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Tie-aware rankings, medal tallies, knockout draws, and official winner certificates.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <button
              type="button"
              onClick={() => focusPortalAccess('student', 'login')}
              className="hover:text-emerald-300 underline font-medium"
            >
              Student Login
            </button>
            <button
              type="button"
              onClick={() => focusPortalAccess('incharge', 'login')}
              className="hover:text-orange-300 underline font-medium"
            >
              In-Charge Login
            </button>
            <button
              type="button"
              onClick={() => focusPortalAccess('admin', 'login')}
              className="hover:text-indigo-300 underline font-medium"
            >
              Admin Console
            </button>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Vibrant KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 bg-blue-700" />
          <div className="p-5">
            <p className="text-xs font-semibold text-blue-700">Published Events</p>
            <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {loading ? '—' : events.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Across {sports.length} active meet sports</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 bg-emerald-600" />
          <div className="p-5">
            <p className="text-xs font-semibold text-emerald-700">Scheduled Fixtures</p>
            <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {loading ? '—' : matches.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Head-to-head matches &amp; track heats</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 bg-orange-600" />
          <div className="p-5">
            <p className="text-xs font-semibold text-orange-700">Official Scores</p>
            <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {loading ? '—' : verifiedResultsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Submitted &amp; 45-min locked results</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 bg-amber-500" />
          <div className="p-5">
            <p className="text-xs font-semibold text-amber-700">Crowned Champions</p>
            <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {loading ? '—' : championsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Completed knockout brackets</p>
          </div>
        </div>
      </section>

      {/* Unified Portals, Logins & Student Sign-Up Hub */}
      <section
        ref={authHubRef}
        id="portals-auth-hub"
        className="bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white rounded-2xl border border-slate-800 p-6 sm:p-8 lg:p-10 space-y-8"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-semibold text-amber-300">
              All Role Logins &amp; Student Account Sign-Up
            </p>
            <h2
              className="mt-1 font-display-athletic font-bold text-white tracking-tight"
              style={{fontSize: 'clamp(1.85rem, 3vw, 2.75rem)'}}
            >
              Sign In or Create Your iSPORTS Account
            </h2>
            <p className="mt-1 text-sm text-slate-300 max-w-2xl">
              Choose your portal role below to log in with Google or Email &amp; Password, or create a brand-new Student Athlete account right from the home page.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap"
            >
              Full-Screen Sign Up
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2 text-xs font-semibold text-white bg-white/10 border border-white/20 rounded-lg hover:bg-white/20 transition-colors whitespace-nowrap"
            >
              Dedicated Login Page
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 4 Color-Coded Role Cards with Photography */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(['student', 'incharge', 'subadmin', 'admin'] as const).map((roleId) => {
              const roleCard = PORTAL_ROLE_THEMES[roleId];
              const isSelected = hubRole === roleId;
              return (
                <div
                  key={roleId}
                  className={`rounded-xl overflow-hidden bg-white text-slate-900 border transition-transform duration-150 flex flex-col justify-between ${
                    isSelected
                      ? 'border-amber-400 ring-2 ring-amber-400/70'
                      : 'border-slate-700/60 hover:-translate-y-0.5'
                  }`}
                >
                  <div className="relative h-28 bg-slate-900 overflow-hidden">
                    <ResilientPhoto
                      src={roleCard.imageUrl}
                      alt={roleCard.title}
                      className="w-full h-full object-cover"
                      fallbackTitle={roleCard.title}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent"
                    />
                    <div className={`absolute top-0 inset-x-0 h-1.5 ${roleCard.topBarClass}`} />
                    <div className="absolute bottom-2.5 left-3.5 right-3.5 text-white">
                      <p className="text-[11px] font-medium text-slate-200">{roleCard.subtitle}</p>
                      <h3 className="text-base font-bold leading-tight">{roleCard.title}</h3>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {roleCard.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => focusPortalAccess(roleId, 'login')}
                        className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${roleCard.buttonClass}`}
                      >
                        {roleId === 'student' ? 'Login' : roleCard.ctaLabel}
                      </button>
                      {roleId === 'student' ? (
                        <button
                          type="button"
                          onClick={() => focusPortalAccess('student', 'signup')}
                          className="px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap"
                        >
                          Sign Up
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate(roleCard.route)}
                          className="px-2.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
                        >
                          Open
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Live Interactive Login / Sign-Up Form Card */}
          <div className="lg:col-span-6 text-slate-900">
            <PortalAuthCard
              initialRole={hubRole}
              initialMode={hubMode}
              allowRoleSwitch={true}
              onAuthenticated={(selectedRole) => {
                navigate(PORTAL_ROLE_THEMES[selectedRole].route);
              }}
              navigate={navigate}
            />
          </div>
        </div>
      </section>

      {/* Visual Highlights: 4 Photographic Discipline & Workflow Spotlights */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-orange-700">Visual Sports Meet Experience</p>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              From Starting Blocks to Podium Certificates
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/brackets')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline self-start sm:self-auto"
          >
            View Live Knockout Brackets
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <button
            type="button"
            onClick={() => handleCategorySpotlight('Athletics')}
            className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-orange-300 transition-colors"
          >
            <div className="aspect-[4/3] relative overflow-hidden bg-slate-900">
              <ResilientPhoto
                src={APP_IMAGES.trackAthletics}
                alt="Track athletes sprinting in lane starts"
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                fallbackTitle="Track & Field Athletics"
                fallbackCategory="Athletics"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent"
              />
              <div className="absolute top-0 inset-x-0 h-1 bg-orange-600" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[11px] text-orange-300 font-semibold">TIME &amp; DISTANCE</p>
                <h3 className="text-lg font-bold">Track &amp; Field Athletics</h3>
              </div>
            </div>
            <div className="p-4 text-xs text-slate-600">
              Sprints, relays, jumps, and throws ranked to 0.001s and centimetres.
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleCategorySpotlight('Indigenous & Traditional Indian Games')}
            className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-amber-300 transition-colors"
          >
            <div className="aspect-[4/3] relative overflow-hidden bg-slate-900">
              <ResilientPhoto
                src={APP_IMAGES.kabaddiTeam}
                alt="Indian collegiate athletes competing on Kabaddi court"
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                fallbackTitle="Kabaddi & Team Sports"
                fallbackCategory="Indigenous & Traditional Indian Games"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent"
              />
              <div className="absolute top-0 inset-x-0 h-1 bg-amber-600" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[11px] text-amber-300 font-semibold">AKFI · KHO-KHO · TEAM</p>
                <h3 className="text-lg font-bold">Kabaddi &amp; Indian Games</h3>
              </div>
            </div>
            <div className="p-4 text-xs text-slate-600">
              Raid, tackle, all-out Lona, Kho-Kho innings, Cricket Super Overs &amp; Volleyball sets.
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/incharge/login')}
            className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-blue-300 transition-colors"
          >
            <div className="aspect-[4/3] relative overflow-hidden bg-slate-900">
              <ResilientPhoto
                src={APP_IMAGES.liveScoring}
                alt="Trackside sports officials reviewing digital scoring tablet"
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                fallbackTitle="Official Live Scoring"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent"
              />
              <div className="absolute top-0 inset-x-0 h-1 bg-blue-700" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[11px] text-sky-300 font-semibold">OFFLINE &amp; AUDITED</p>
                <h3 className="text-lg font-bold">Live Scoring Desk</h3>
              </div>
            </div>
            <div className="p-4 text-xs text-slate-600">
              Dedicated In-Charge match sheets with 45-minute auto-lock and fraud anomaly alerts.
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/results')}
            className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-emerald-300 transition-colors"
          >
            <div className="aspect-[4/3] relative overflow-hidden bg-slate-900">
              <ResilientPhoto
                src={APP_IMAGES.championshipPodium}
                alt="Gold, silver, and bronze medals with trophy and winner certificates"
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                fallbackTitle="Medals & Certificates"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent"
              />
              <div className="absolute top-0 inset-x-0 h-1 bg-emerald-600" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[11px] text-emerald-300 font-semibold">PODIUM &amp; ARCHIVE</p>
                <h3 className="text-lg font-bold">Medals &amp; Certificates</h3>
              </div>
            </div>
            <div className="p-4 text-xs text-slate-600">
              Tie-aware 1,1,3 podium standings, department medal tables, and verified photo certificates.
            </div>
          </button>
        </div>
      </section>

      {/* 7 Sport Category Color Spectrum Graphics Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">7 Competitive Sport Categories</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Select a category graphic to filter live events and rules below.
            </p>
          </div>
          {categoryFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Show All Categories
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {SPORT_CATEGORIES.map((cat) => {
            const theme = SPORT_CATEGORY_THEMES[cat];
            const isSelected = categoryFilter === cat;
            const count = SPECIALIZED_SPORT_PROFILES.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategorySpotlight(cat)}
                className={`text-left rounded-xl border p-3.5 transition-colors flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? `${theme.softBgClass} ${theme.borderClass} ring-2 ring-slate-900/10`
                    : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-300'
                }`}
              >
                <CategoryVectorGraphic category={cat} className="w-9 h-9" />
                <div>
                  <p className={`text-xs font-bold leading-snug ${theme.accentTextClass}`}>
                    {theme.shortName}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                    {count} disciplines
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Events & Sports Catalogue */}
      <section ref={catalogueRef} className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              Events &amp; Sports Catalogue
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Filter by status, 7 sport categories, sport name, or venue.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              {(['ALL', 'Open', 'Live', 'Completed'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status === 'ALL' ? 'All Events' : status}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by sport category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | SportCategory)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="ALL">All 7 Categories</option>
              {SPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by sport"
              value={sportFilter}
              onChange={(e) => setSportFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="ALL">All Sports</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search event, venue, college..."
                aria-label="Search events"
                className="pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 w-48 sm:w-52"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-6 h-56 animate-pulse"
              >
                <div className="h-4 w-1/3 bg-slate-200 rounded" />
                <div className="mt-4 h-6 w-3/4 bg-slate-200 rounded" />
                <div className="mt-3 h-4 w-full bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
            <Trophy className="w-8 h-8 text-amber-500 mx-auto" aria-hidden="true" />
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                No matching events published yet
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                Administrators can publish new events or load the starter Polytechnic Sports Meet dataset from the Admin Console.
              </p>
            </div>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/admin/login')}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 transition-colors"
              >
                Open Admin Console
              </button>
              {statusFilter !== 'ALL' ||
              categoryFilter !== 'ALL' ||
              sportFilter !== 'ALL' ||
              searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('ALL');
                    setCategoryFilter('ALL');
                    setSportFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  Clear Filters
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredEvents.map((evt) => {
              const deadlineClosed = evt.registrationDeadline.toMillis() <= trustedNow;
              const sp = sportById.get(evt.sportId);
              const profile = getSportProfile(evt.sportKey, evt.scoringEngine);
              const catTheme = getCategoryTheme(sp?.category ?? profile.category);
              const govBody = evt.governingBody || profile.governingBody;
              const scoringLabel =
                evt.scoringSystemLabel ||
                profile.scoringSystemLabel ||
                SCORING_ENGINE_LABELS[evt.scoringEngine].shortName;

              return (
                <article
                  key={evt.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <div className={`h-1.5 ${catTheme.topBarClass}`} />
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {evt.sportName} · {evt.genderCategory} · {evt.registrationType}
                        </span>
                        <span
                          className={`font-semibold shrink-0 ${
                            evt.status === 'Live'
                              ? 'text-emerald-700'
                              : evt.status === 'Completed'
                                ? 'text-slate-600'
                                : deadlineClosed
                                  ? 'text-amber-700'
                                  : catTheme.accentTextClass
                          }`}
                        >
                          {evt.status === 'Open' && deadlineClosed ? 'Deadline Closed' : evt.status}
                        </span>
                      </div>

                      <h3 className="mt-2 text-xl font-bold text-slate-900">{evt.name}</h3>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        {evt.competitionLevel}
                        {evt.ageDivision ? ` (${evt.ageDivision})` : ''} · {evt.tournamentFormat}
                        {evt.institutionName ? ` · ${evt.institutionName}` : ''}
                      </p>
                      <p className={`mt-1 text-[11px] font-semibold ${catTheme.accentTextClass}`}>
                        Governing Body: {govBody}
                      </p>
                      <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                        {evt.description || evt.rules || profile.detailedRules}
                      </p>

                      <dl className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                        <div className="flex items-center justify-between gap-2">
                          <dt className="inline-flex items-center gap-1.5 text-slate-500">
                            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                            Event Date
                          </dt>
                          <dd className="font-mono font-medium text-slate-900 tabular-nums">
                            {formatShortDate(evt.eventDate.toMillis())}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="inline-flex items-center gap-1.5 text-slate-500">
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            Venue
                          </dt>
                          <dd className="font-medium text-slate-900 truncate max-w-[180px]">
                            {evt.venue}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="inline-flex items-center gap-1.5 text-slate-500">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Eligibility
                          </dt>
                          <dd className="font-mono font-medium text-slate-900 tabular-nums">
                            {evt.ageDivision ? `${evt.ageDivision} · ` : ''}Ages {evt.minAge}–
                            {evt.maxAge}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="inline-flex items-center gap-1.5 text-slate-500">
                            <Users className="w-3.5 h-3.5" aria-hidden="true" />
                            Scoring System
                          </dt>
                          <dd className="font-medium text-slate-900 truncate max-w-[190px]">
                            {scoringLabel}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(evt)}
                        className="text-xs font-semibold text-slate-700 hover:text-slate-900 underline"
                      >
                        Rules &amp; Scoring Info
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/student/dashboard?event=${encodeURIComponent(evt.id)}`)
                        }
                        className={`px-3.5 py-2 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${catTheme.buttonBgClass}`}
                      >
                        Register
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Participating Institutions */}
      {institutions.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
            <h2 className="text-2xl font-bold text-slate-900">Participating Institutions</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {institutions
              .filter((inst) => inst.isActive)
              .map((inst) => (
                <div
                  key={inst.id}
                  className="bg-slate-50/70 border border-slate-200 rounded-xl p-4"
                >
                  <p className="text-xs font-mono font-bold text-emerald-700">{inst.code}</p>
                  <p className="mt-1 text-base font-bold text-slate-900">{inst.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{inst.city}</p>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Sports Directory & Indian Scoring Manual V2 */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-orange-600 via-blue-700 to-emerald-600" />
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <BookOpen className="w-5 h-5 text-blue-700 mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Sports Directory &amp; Indian Scoring Manual (V2)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Indian governing bodies, 10 core scoring systems, detailed rules &amp; point values, and Mandal-to-International level adaptations
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setDirectoryTab('configured')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                directoryTab === 'configured'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Meet Sports ({sports.length})
            </button>
            <button
              type="button"
              onClick={() => setDirectoryTab('manual')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                directoryTab === 'manual'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manual V2 ({SPECIALIZED_SPORT_PROFILES.length})
            </button>
            <button
              type="button"
              onClick={() => setDirectoryTab('systems')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                directoryTab === 'systems'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              10 Core Systems &amp; Levels
            </button>
          </div>
        </div>

        {directoryTab === 'configured' &&
          (sports.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              No meet sports added yet. Switch to the{' '}
              <button
                type="button"
                onClick={() => setDirectoryTab('manual')}
                className="text-blue-700 font-semibold underline"
              >
                Manual V2 ({SPECIALIZED_SPORT_PROFILES.length})
              </button>{' '}
              tab to inspect all Indian sports rules, or populate them from Admin Console.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Sport / Event</th>
                    <th className="px-5 py-3">Indian Governing Body</th>
                    <th className="px-5 py-3">Scoring System</th>
                    <th className="px-5 py-3">Detailed Scoring Rules &amp; Point Values</th>
                    <th className="px-5 py-3 text-right">Squad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sports.map((sport) => {
                    const prof = getSportProfile(sport.sportKey, sport.defaultScoringEngine);
                    const catTheme = getCategoryTheme(sport.category);
                    return (
                      <tr key={sport.id} className="hover:bg-slate-50/70 align-top">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{sport.name}</p>
                          <p className={`text-[11px] font-medium mt-0.5 ${catTheme.accentTextClass}`}>
                            {sport.category}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium text-blue-700">
                          {sport.governingBody || prof.governingBody}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-800">
                          <span className="font-semibold">
                            {sport.scoringSystemLabel || prof.scoringSystemLabel}
                          </span>
                          <p className="text-[11px] text-slate-500">
                            {SCORING_ENGINE_LABELS[sport.defaultScoringEngine].shortName}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 max-w-md">
                          <p>{sport.detailedRules || sport.description || prof.detailedRules}</p>
                          {(sport.matchExample || prof.matchExample) && (
                            <p className="mt-1 text-[11px] text-slate-500">
                              <strong className="text-slate-700">Example:</strong>{' '}
                              {sport.matchExample || prof.matchExample}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                          {sport.teamSizeMin === sport.teamSizeMax
                            ? `${sport.teamSizeMin}`
                            : `${sport.teamSizeMin}–${sport.teamSizeMax}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {directoryTab === 'manual' && (
          <div>
            <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter manual disciplines by category"
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value as 'ALL' | SportCategory)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800"
              >
                <option value="ALL">All 7 Sport Categories</option>
                {SPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={manualSearch}
                  onChange={(e) => setManualSearch(e.target.value)}
                  placeholder="Search sport, governing body, rule..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
                />
              </div>
            </div>
            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-5 py-3">Sport / Event</th>
                    <th className="px-5 py-3">Indian Governing Body</th>
                    <th className="px-5 py-3">Scoring System</th>
                    <th className="px-5 py-3">Detailed Scoring Rules &amp; Point Values</th>
                    <th className="px-5 py-3">Real Match Example</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SPECIALIZED_SPORT_PROFILES.filter((p) => {
                    if (manualCategory !== 'ALL' && p.category !== manualCategory) return false;
                    const mq = manualSearch.trim().toLowerCase();
                    if (!mq) return true;
                    return (
                      p.name.toLowerCase().includes(mq) ||
                      p.governingBody.toLowerCase().includes(mq) ||
                      p.scoringSystemLabel.toLowerCase().includes(mq) ||
                      p.detailedRules.toLowerCase().includes(mq)
                    );
                  }).map((prof) => {
                    const catTheme = getCategoryTheme(prof.category);
                    return (
                      <tr key={prof.sportKey} className="hover:bg-slate-50/70 align-top">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-900">{prof.name}</p>
                          <p className={`text-[11px] font-medium mt-0.5 ${catTheme.accentTextClass}`}>
                            {prof.category}
                          </p>
                        </td>
                        <td className="px-5 py-3 text-xs font-medium text-blue-700 whitespace-nowrap">
                          {prof.governingBody}
                        </td>
                        <td className="px-5 py-3 text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {prof.scoringSystemLabel}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600 min-w-[260px]">
                          {prof.detailedRules}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500 min-w-[200px]">
                          {prof.matchExample}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {directoryTab === 'systems' && (
          <div className="p-6 space-y-8">
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-slate-900">
                The 10 Core Scoring Systems (Scoring Manual V2)
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Scoring System</th>
                      <th className="px-4 py-2.5">Core Mechanism</th>
                      <th className="px-4 py-2.5">Winning Condition</th>
                      <th className="px-4 py-2.5">Standard Tiebreaker</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(Object.keys(SCORING_ENGINE_META) as ScoringEngine[]).map((key) => {
                      const meta = SCORING_ENGINE_META[key];
                      return (
                        <tr key={key} className="align-top">
                          <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                            {meta.title}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{meta.coreMechanism}</td>
                          <td className="px-4 py-2.5 font-medium text-slate-800">
                            {meta.winningCondition}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{meta.standardTiebreaker}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-bold text-slate-900">
                Competition Level Adaptations (Mandal to International) &amp; SGFI Age Divisions
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {Object.values(COMPETITION_LEVEL_GUIDE).map((lvl) => (
                  <div
                    key={lvl.level}
                    className="border border-slate-200 rounded-lg p-3.5 text-xs space-y-1.5 bg-slate-50/50"
                  >
                    <p className="font-bold text-slate-900">{lvl.title}</p>
                    <p className="text-[11px] font-medium text-blue-700">{lvl.governingBodies}</p>
                    <p className="text-slate-600">
                      <strong className="text-slate-800">Tools:</strong> {lvl.timingMeasurementTools}
                    </p>
                    <p className="text-slate-600">
                      <strong className="text-slate-800">Format:</strong>{' '}
                      {lvl.formatAndTiebreakers}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2">
                {SGFI_AGE_DIVISIONS.map((div) => (
                  <div
                    key={div.division}
                    className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-3 text-xs"
                  >
                    <p className="font-bold text-slate-900">{div.division}</p>
                    <p className="font-mono text-[11px] text-emerald-700 mt-0.5">
                      Ages {div.minAge}–{div.maxAge} yrs
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1">{div.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Event Rules & Detail Modal */}
      {selectedEvent &&
        (() => {
          const prof = getSportProfile(selectedEvent.sportKey, selectedEvent.scoringEngine);
          const levelGuide = COMPETITION_LEVEL_GUIDE[selectedEvent.competitionLevel];
          const govBody = selectedEvent.governingBody || prof.governingBody;
          const scoringSystemLabel =
            selectedEvent.scoringSystemLabel ||
            prof.scoringSystemLabel ||
            SCORING_ENGINE_LABELS[selectedEvent.scoringEngine].title;

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="event-modal-title"
            >
              <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-4 my-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {selectedEvent.sportName} · {selectedEvent.competitionLevel} ·{' '}
                      {selectedEvent.genderCategory} · {selectedEvent.registrationType}
                    </p>
                    <h3 id="event-modal-title" className="text-2xl font-bold text-slate-900 mt-1">
                      {selectedEvent.name}
                    </h3>
                    <p className="text-xs font-semibold text-blue-700 mt-1">
                      Indian Governing Body: {govBody}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    aria-label="Close event details"
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {selectedEvent.description && (
                  <p className="text-sm text-slate-600">{selectedEvent.description}</p>
                )}

                <div className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-900">
                    Detailed Scoring Rules &amp; Point Values
                  </p>
                  <p className="whitespace-pre-line">
                    {selectedEvent.rules || prof.detailedRules}
                  </p>
                  {(selectedEvent.matchExample || prof.matchExample) && (
                    <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                      <strong className="text-slate-800">Real Match Example:</strong>{' '}
                      {selectedEvent.matchExample || prof.matchExample}
                    </p>
                  )}
                  <p className="text-xs text-slate-600">
                    <strong className="text-slate-800">Tiebreaker:</strong> {prof.tieBreakerRule}
                  </p>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="border border-slate-200 rounded-lg p-3">
                    <dt className="text-slate-500">Registration Deadline</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                      {formatDateTime(selectedEvent.registrationDeadline.toMillis())}
                    </dd>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <dt className="text-slate-500">Age Eligibility</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                      {selectedEvent.ageDivision ? `${selectedEvent.ageDivision} · ` : ''}
                      {selectedEvent.minAge} – {selectedEvent.maxAge} years
                    </dd>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <dt className="text-slate-500">Venue &amp; Format</dt>
                    <dd className="mt-1 font-semibold text-slate-900">
                      {selectedEvent.venue} · {selectedEvent.tournamentFormat}
                    </dd>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <dt className="text-slate-500">Scoring System</dt>
                    <dd className="mt-1 font-semibold text-slate-900">
                      {scoringSystemLabel} ({SCORING_ENGINE_LABELS[selectedEvent.scoringEngine].shortName})
                    </dd>
                  </div>
                  {levelGuide && (
                    <div className="sm:col-span-2 border border-slate-200 rounded-lg p-3 bg-slate-50/70">
                      <dt className="font-semibold text-slate-800">
                        {levelGuide.title} Standards
                      </dt>
                      <dd className="mt-1 text-slate-600">
                        {levelGuide.timingMeasurementTools} · {levelGuide.formatAndTiebreakers}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const evtId = selectedEvent.id;
                      setSelectedEvent(null);
                      navigate(`/student/dashboard?event=${encodeURIComponent(evtId)}`);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors"
                  >
                    Go to Student Registration
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
