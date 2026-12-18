import React from 'react';
import {PWAInstallButton} from './PWAInstallButton';
import {useAuth} from '../context/AuthContext';
import {APP_IMAGES} from '../lib/sportTheme';

interface FooterProps {
  navigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({navigate}) => {
  const {user, signOut} = useAuth();

  return (
    <footer className="print:hidden border-t border-slate-800 bg-slate-950 text-slate-200 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div>
            <div className="flex items-center gap-3">
              <img
                src={APP_IMAGES.campusCrest}
                alt="iSPORTS Collegiate Athletic Crest"
                className="w-10 h-10 rounded-lg object-cover border border-slate-700"
              />
              <p className="font-display-athletic text-2xl font-bold text-white tracking-tight">
                iSPORTS
              </p>
            </div>
            <p className="mt-3 text-sm text-slate-300 max-w-sm">
              Sports Event Management, Registration &amp; Live Scoring Platform for Govt. Polytechnic College, Nalgonda.
            </p>
            <p className="mt-3 text-xs text-slate-400 leading-relaxed">
              Dept. of CSE · Principal: Ch. Narsimha Rao, M.Tech · HOD: G. Sree Madhuri, M.Tech · Guide: G. Laxmi Prasanna, M.Tech
            </p>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Team: K. Jashwanth, B. Shiva, S. Siddu, A. Avinash, Y. Yashaswini &amp; T. Harika
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-amber-300">Public Arena</p>
              <a
                href="/events"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/events');
                }}
                className="block text-slate-300 hover:text-white transition-colors"
              >
                Home &amp; Events
              </a>
              <a
                href="/results"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/results');
                }}
                className="block text-slate-300 hover:text-white transition-colors"
              >
                Live Standings &amp; Medals
              </a>
              <a
                href="/brackets"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/brackets');
                }}
                className="block text-slate-300 hover:text-white transition-colors"
              >
                Tournament Brackets
              </a>
            </div>
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-emerald-300">Logins &amp; Sign Up</p>
              <a
                href="/signup"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/signup');
                }}
                className="block text-slate-300 hover:text-white transition-colors"
              >
                Student Sign Up
              </a>
              <a
                href="/student/login"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/student/login');
                }}
                className="block text-slate-300 hover:text-white transition-colors"
              >
                Student Login
              </a>
              <a
                href="/incharge/login"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/incharge/login');
                }}
                className="block text-slate-300 hover:text-white transition-colors"
              >
                Scoring In-Charge Login
              </a>
              <a
                href="/admin/login"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/admin/login');
                }}
                className="block text-slate-300 hover:text-white transition-colors"
              >
                Admin / Sub-Admin Login
              </a>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-3">
            <PWAInstallButton variant="compact" />
            {user && (
              <div className="text-xs text-slate-400 sm:text-right">
                <span>Signed in as {user.email}</span>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="ml-3 font-semibold text-amber-300 hover:text-amber-200 underline"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
