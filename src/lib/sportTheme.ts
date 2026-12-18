import type {SportCategory} from '../types/isports';

const ASSET_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';

const assetUrl = (relPath: string): string => `${ASSET_BASE}${relPath.replace(/^\/+/, '')}`;

export const APP_IMAGES = {
  heroArena: assetUrl('src/assets/images/hero_sports_arena_1797278181209.jpg'),
  trackAthletics: assetUrl('src/assets/images/discipline_track_athletics_1797278181557.jpg'),
  kabaddiTeam: assetUrl('src/assets/images/discipline_kabaddi_team_1797278180178.jpg'),
  liveScoring: assetUrl('src/assets/images/discipline_live_scoring_1797278181777.jpg'),
  championshipPodium: assetUrl('src/assets/images/discipline_championship_podium_1797278180726.jpg'),
  campusCrest: assetUrl('src/assets/images/campus_polytechnic_crest_1797278181133.jpg'),
} as const;

export interface CategoryColorTheme {
  shortName: string;
  topBarClass: string;
  softBgClass: string;
  borderClass: string;
  accentTextClass: string;
  buttonBgClass: string;
  dotColorHex: string;
  imageUrl: string;
}

export const SPORT_CATEGORY_THEMES: Record<SportCategory, CategoryColorTheme> = {
  Athletics: {
    shortName: 'Athletics',
    topBarClass: 'bg-orange-600',
    softBgClass: 'bg-orange-50/70',
    borderClass: 'border-orange-200',
    accentTextClass: 'text-orange-700',
    buttonBgClass: 'bg-orange-600 hover:bg-orange-700',
    dotColorHex: '#EA580C',
    imageUrl: APP_IMAGES.trackAthletics,
  },
  'Indigenous & Traditional Indian Games': {
    shortName: 'Indian Games',
    topBarClass: 'bg-amber-600',
    softBgClass: 'bg-amber-50/70',
    borderClass: 'border-amber-200',
    accentTextClass: 'text-amber-700',
    buttonBgClass: 'bg-amber-600 hover:bg-amber-700',
    dotColorHex: '#D97706',
    imageUrl: APP_IMAGES.kabaddiTeam,
  },
  'Combat & Martial Arts': {
    shortName: 'Combat & Martial',
    topBarClass: 'bg-rose-600',
    softBgClass: 'bg-rose-50/70',
    borderClass: 'border-rose-200',
    accentTextClass: 'text-rose-700',
    buttonBgClass: 'bg-rose-600 hover:bg-rose-700',
    dotColorHex: '#E11D48',
    imageUrl: APP_IMAGES.kabaddiTeam,
  },
  'Outdoor & Indoor Team Sports': {
    shortName: 'Team Sports',
    topBarClass: 'bg-emerald-600',
    softBgClass: 'bg-emerald-50/70',
    borderClass: 'border-emerald-200',
    accentTextClass: 'text-emerald-700',
    buttonBgClass: 'bg-emerald-600 hover:bg-emerald-700',
    dotColorHex: '#059669',
    imageUrl: APP_IMAGES.heroArena,
  },
  'Racquet, Paddle & Net Sports': {
    shortName: 'Racquet & Net',
    topBarClass: 'bg-blue-700',
    softBgClass: 'bg-blue-50/70',
    borderClass: 'border-blue-200',
    accentTextClass: 'text-blue-700',
    buttonBgClass: 'bg-blue-700 hover:bg-blue-800',
    dotColorHex: '#1D4ED8',
    imageUrl: APP_IMAGES.liveScoring,
  },
  'Indoor Board, Cue & Mind Sports': {
    shortName: 'Board & Mind',
    topBarClass: 'bg-indigo-700',
    softBgClass: 'bg-indigo-50/70',
    borderClass: 'border-indigo-200',
    accentTextClass: 'text-indigo-700',
    buttonBgClass: 'bg-indigo-700 hover:bg-indigo-800',
    dotColorHex: '#4338CA',
    imageUrl: APP_IMAGES.championshipPodium,
  },
  'Aquatics, Precision & Strength Sports': {
    shortName: 'Aquatics & Strength',
    topBarClass: 'bg-teal-700',
    softBgClass: 'bg-teal-50/70',
    borderClass: 'border-teal-200',
    accentTextClass: 'text-teal-700',
    buttonBgClass: 'bg-teal-700 hover:bg-teal-800',
    dotColorHex: '#0F766E',
    imageUrl: APP_IMAGES.trackAthletics,
  },
};

export function getCategoryTheme(category?: SportCategory): CategoryColorTheme {
  if (category && SPORT_CATEGORY_THEMES[category]) {
    return SPORT_CATEGORY_THEMES[category];
  }
  return SPORT_CATEGORY_THEMES['Racquet, Paddle & Net Sports'];
}

export type PortalRoleKind = 'student' | 'incharge' | 'subadmin' | 'admin';

export interface PortalRoleTheme {
  id: PortalRoleKind;
  title: string;
  subtitle: string;
  description: string;
  route: string;
  ctaLabel: string;
  topBarClass: string;
  badgeTextClass: string;
  buttonClass: string;
  surfaceTintClass: string;
  imageUrl: string;
}

export const PORTAL_ROLE_THEMES: Record<PortalRoleKind, PortalRoleTheme> = {
  student: {
    id: 'student',
    title: 'Student Athlete',
    subtitle: 'Login & New Account Sign-Up',
    description:
      'Create your verified athlete profile, pass automated age & gender eligibility checks, register for solo or team events, and download winner certificates.',
    route: '/student/dashboard',
    ctaLabel: 'Student Login / Sign Up',
    topBarClass: 'bg-emerald-600',
    badgeTextClass: 'text-emerald-700',
    buttonClass: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    surfaceTintClass: 'bg-emerald-50/50 border-emerald-200',
    imageUrl: APP_IMAGES.trackAthletics,
  },
  incharge: {
    id: 'incharge',
    title: 'Scoring In-Charge',
    subtitle: 'Assigned Match Official Login',
    description:
      'Record live match scores and track heats offline or online with automatic sport rules, server-clock 45-minute correction locks, and full audit logging.',
    route: '/incharge/dashboard',
    ctaLabel: 'Scoring Official Login',
    topBarClass: 'bg-orange-600',
    badgeTextClass: 'text-orange-700',
    buttonClass: 'bg-orange-600 hover:bg-orange-700 text-white',
    surfaceTintClass: 'bg-orange-50/50 border-orange-200',
    imageUrl: APP_IMAGES.liveScoring,
  },
  subadmin: {
    id: 'subadmin',
    title: 'Sub-Administrator',
    subtitle: 'Scoped Coordinator Login',
    description:
      'Review and approve student entries, generate knockout brackets, schedule fixtures, and upload verified winner certificate photos for assigned events.',
    route: '/admin/dashboard',
    ctaLabel: 'Sub-Admin Login',
    topBarClass: 'bg-blue-700',
    badgeTextClass: 'text-blue-700',
    buttonClass: 'bg-blue-700 hover:bg-blue-800 text-white',
    surfaceTintClass: 'bg-blue-50/50 border-blue-200',
    imageUrl: APP_IMAGES.kabaddiTeam,
  },
  admin: {
    id: 'admin',
    title: 'Main Administrator',
    subtitle: 'Meet Director Console Login',
    description:
      'Full institutional governance: configure 40+ Indian sport profiles, publish events, issue expiring In-Charge accounts, resolve audit alerts, and export CSV/JSON.',
    route: '/admin/dashboard',
    ctaLabel: 'Admin Console Login',
    topBarClass: 'bg-indigo-700',
    badgeTextClass: 'text-indigo-700',
    buttonClass: 'bg-indigo-700 hover:bg-indigo-800 text-white',
    surfaceTintClass: 'bg-indigo-50/50 border-indigo-200',
    imageUrl: APP_IMAGES.campusCrest,
  },
};
