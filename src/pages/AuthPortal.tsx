import React from 'react';
import {ArrowLeft, CheckCircle2, ShieldCheck, Trophy} from 'lucide-react';
import {ResilientPhoto} from '../components/ArenaGraphic';
import {PortalAuthCard} from '../components/PortalAuthCard';
import {APP_IMAGES, PORTAL_ROLE_THEMES, type PortalRoleKind} from '../lib/sportTheme';

interface AuthPortalProps {
  initialRole?: PortalRoleKind;
  initialMode?: 'login' | 'signup';
  navigate: (path: string) => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  initialRole = 'student',
  initialMode = 'login',
  navigate,
}) => {
  const theme = PORTAL_ROLE_THEMES[initialRole];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to iSPORTS Home
        </button>
        <span className="text-xs text-slate-500">
          Govt. Polytechnic College, Nalgonda · Unified Portal Access
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800 flex flex-col justify-between min-h-[380px]">
          <ResilientPhoto
            src={APP_IMAGES.heroArena}
            alt="Collegiate sports stadium and running track"
            className="absolute inset-0 w-full h-full object-cover opacity-45"
            fallbackTitle="iSPORTS Portal Access"
          />
          <div className="relative z-10 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/35 p-6 sm:p-8 flex-1 flex flex-col justify-between">
            <div className="flex items-center gap-3">
              <img
                src={APP_IMAGES.campusCrest}
                alt="iSPORTS Collegiate Athletic Crest"
                className="w-12 h-12 rounded-xl object-cover border border-white/20"
              />
              <div>
                <p className="text-xs font-semibold text-amber-300">Role-Based Access Gateway</p>
                <p className="text-sm font-bold text-white">iSPORTS Campus Meet Platform</p>
              </div>
            </div>

            <div className="my-6 space-y-4">
              <h1
                className="font-display-athletic font-bold tracking-tight leading-[1.05]"
                style={{fontSize: 'clamp(2rem, 3.5vw, 3rem)', textWrap: 'balance'}}
              >
                {initialMode === 'signup'
                  ? 'Join the Meet. Verify Once. Compete Everywhere.'
                  : 'Every Role. One Verified Sports Platform.'}
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed">
                Select your role on the right to sign in with Google or email credentials—or create a new Student Athlete account in seconds.
              </p>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-white/15 text-xs text-slate-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Students: Automated age &amp; gender eligibility, team entries &amp; certificates</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
                <span>Scoring In-Charge: Offline/online scoring with 45-min correction locks</span>
              </div>
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Admin &amp; Sub-Admin: Meet governance, brackets, audit &amp; CSV/JSON exports</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-center">
          <PortalAuthCard
            initialRole={theme.id}
            initialMode={initialMode}
            allowRoleSwitch={true}
            onAuthenticated={(selectedRole) => {
              navigate(PORTAL_ROLE_THEMES[selectedRole].route);
            }}
            navigate={navigate}
          />
        </div>
      </div>
    </div>
  );
};
