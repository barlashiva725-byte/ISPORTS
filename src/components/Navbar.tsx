import React, {useState} from 'react';
import {Menu, X} from 'lucide-react';
import {PWAInstallButton} from './PWAInstallButton';
import {useAuth} from '../context/AuthContext';

interface NavbarProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({currentPath, navigate}) => {
  const {user, isAdmin, isMainAdmin, inChargeActive, signOut, signingIn} = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {label: 'Events', path: '/events'},
    {label: 'Standings', path: '/results'},
    {label: 'Brackets', path: '/brackets'},
    {label: 'Student', path: '/student/dashboard'},
    {label: 'Staff', path: isAdmin ? '/admin/dashboard' : '/incharge/login'},
  ];

  const isActive = (path: string) => {
    if (path === '/events' && (currentPath === '/' || currentPath === '/events')) return true;
    if (path === '/student/dashboard' && currentPath.startsWith('/student')) return true;
    if (
      path === (isAdmin ? '/admin/dashboard' : '/incharge/login') &&
      (currentPath.startsWith('/admin') ||
        currentPath.startsWith('/incharge') ||
        currentPath.startsWith('/scoring'))
    ) {
      return true;
    }
    return currentPath === path;
  };

  const handlePrimaryAction = () => {
    if (user && user.emailVerified) {
      if (isAdmin) {
        navigate('/admin/dashboard');
      } else if (inChargeActive) {
        navigate('/incharge/dashboard');
      } else {
        navigate('/student/dashboard');
      }
      return;
    }
    navigate('/login');
  };

  const primaryLabel =
    user && user.emailVerified
      ? isMainAdmin
        ? 'Admin Console'
        : isAdmin
          ? 'Sub-Admin Desk'
          : inChargeActive
            ? 'Scoring Desk'
            : 'My Portal'
      : signingIn
        ? 'Signing In...'
        : 'Login / Sign Up';

  return (
    <header className="print:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="font-display-athletic text-2xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
        >
          iSPORTS
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {navItems.map((item) => {
            const active = isActive(item.path);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.path);
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-sm ${
                  active
                    ? 'border-orange-600 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (desktop) + optional PWA install + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:block">
            <PWAInstallButton variant="compact" />
          </div>
          <button
            type="button"
            onClick={handlePrimaryAction}
            disabled={signingIn}
            className="hidden md:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            {primaryLabel}
          </button>
          {user && (
            <button
              type="button"
              onClick={() => void signOut()}
              className="hidden md:inline-flex items-center justify-center px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                navigate(item.path);
                setMobileOpen(false);
              }}
              className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive(item.path)
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {item.label}
            </a>
          ))}
          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                handlePrimaryAction();
              }}
              className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
            >
              {primaryLabel}
            </button>
            <PWAInstallButton variant="compact" />
            {user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void signOut();
                }}
                className="py-2.5 px-4 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
