import React, {useEffect, useState} from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {PORTAL_ROLE_THEMES, type PortalRoleKind} from '../lib/sportTheme';

interface PortalAuthCardProps {
  initialRole?: PortalRoleKind;
  initialMode?: 'login' | 'signup';
  allowRoleSwitch?: boolean;
  onAuthenticated?: (role: PortalRoleKind) => void;
  navigate: (path: string) => void;
}

export const PortalAuthCard: React.FC<PortalAuthCardProps> = ({
  initialRole = 'student',
  initialMode = 'login',
  allowRoleSwitch = true,
  onAuthenticated,
  navigate,
}) => {
  const {
    user,
    isAdmin,
    isMainAdmin,
    inChargeActive,
    signingIn,
    authError,
    authNotice,
    clearAuthFeedback,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    sendPasswordReset,
    refreshUserContext,
    signOut,
  } = useAuth();

  const [role, setRole] = useState<PortalRoleKind>(initialRole);
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const roleTheme = PORTAL_ROLE_THEMES[role];
  const isStudent = role === 'student';

  const handleSelectRole = (nextRole: PortalRoleKind) => {
    setRole(nextRole);
    if (nextRole !== 'student' && mode === 'signup') {
      setMode('login');
    }
    setLocalError(null);
    clearAuthFeedback();
  };

  const handleGoogleAuth = async () => {
    setLocalError(null);
    const signedUser = await signInWithGoogle();
    if (signedUser && signedUser.emailVerified && onAuthenticated) {
      onAuthenticated(role);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (mode === 'reset') {
      await sendPasswordReset(email);
      return;
    }

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setLocalError('Enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setLocalError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      const created = await signUpWithEmail(email, password, fullName);
      if (created && created.emailVerified && onAuthenticated) {
        onAuthenticated(role);
      }
      return;
    }

    const signed = await signInWithEmail(email, password);
    if (signed && signed.emailVerified && onAuthenticated) {
      onAuthenticated(role);
    }
  };

  // Unverified email/password session banner
  if (user && !user.emailVerified) {
    return (
      <div className="bg-white border border-amber-200 rounded-xl overflow-hidden">
        <div className="h-1.5 bg-amber-500" />
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <Mail className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-amber-700">Email Verification Required</p>
              <h3 className="mt-1 text-xl font-bold text-slate-900">
                Verify {user.email} to activate your account
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                iSPORTS requires verified email addresses before writing registrations or official scores. Open the verification email we sent you, then click Refresh Status below—or switch to Google Sign-In for instant verification.
              </p>
            </div>
          </div>

          {(authError || authNotice) && (
            <div
              className={`rounded-lg border p-3 text-xs font-medium ${
                authError
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {authError || authNotice}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshUserContext()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Verification Status
            </button>
            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              className="px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Resend Link
            </button>
            <button
              type="button"
              onClick={() => void handleGoogleAuth()}
              className="px-4 py-2.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
            >
              Use Google Instead
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 underline"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Already signed-in verified account view
  if (user && user.emailVerified) {
    const activeDestination = isAdmin
      ? '/admin/dashboard'
      : inChargeActive
        ? '/incharge/dashboard'
        : '/student/dashboard';
    const activeRoleLabel = isMainAdmin
      ? 'Main Administrator'
      : isAdmin
        ? 'Sub-Administrator'
        : inChargeActive
          ? 'Scoring In-Charge'
          : 'Student Athlete';

    const selectedMatchesSession =
      role === 'student' ||
      (role === 'incharge' && inChargeActive) ||
      (role === 'subadmin' && isAdmin) ||
      (role === 'admin' && isMainAdmin);

    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className={`h-1.5 ${roleTheme.topBarClass}`} />
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-emerald-700">Verified Session Active</p>
              <h3 className="mt-1 text-2xl font-bold text-slate-900">
                {user.displayName || user.email}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Signed in as {user.email} · Active Role:{' '}
                <strong className="text-slate-900">{activeRoleLabel}</strong>
              </p>
            </div>
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" aria-hidden="true" />
          </div>

          {!selectedMatchesSession && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
              <span>
                You selected <strong>{roleTheme.title}</strong>, but {user.email} does not hold{' '}
                {roleTheme.title} privileges.
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="px-3 py-1.5 font-semibold text-white bg-amber-700 rounded-lg hover:bg-amber-800 shrink-0"
              >
                Sign Out &amp; Switch Account
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => navigate('/student/dashboard')}
              className="px-4 py-3 text-left border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 rounded-lg transition-colors"
            >
              <p className="text-xs font-semibold text-emerald-800">Student Portal</p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Profile, eligibility, registration &amp; certificates
              </p>
            </button>
            <button
              type="button"
              onClick={() => navigate(role === 'student' ? activeDestination : roleTheme.route)}
              className="px-4 py-3 text-left border border-blue-200 bg-blue-50/60 hover:bg-blue-50 rounded-lg transition-colors"
            >
              <p className="text-xs font-semibold text-blue-800">
                Open {role === 'student' ? activeRoleLabel : roleTheme.title} Desk
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Launch your selected portal workspace directly
              </p>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/incharge/dashboard')}
                className="font-semibold text-orange-700 hover:underline"
              >
                Scoring In-Charge Desk
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/dashboard')}
                className="font-semibold text-indigo-700 hover:underline"
              >
                Admin Console
              </button>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="font-semibold text-slate-600 hover:text-slate-900 underline"
            >
              Sign Out / Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className={`h-1.5 ${roleTheme.topBarClass}`} />
      <div className="p-6 sm:p-8 space-y-5">
        {allowRoleSwitch && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-lg">
            {(
              [
                {id: 'student', label: 'Student', icon: Users},
                {id: 'incharge', label: 'In-Charge', icon: ClipboardCheck},
                {id: 'subadmin', label: 'Sub-Admin', icon: ShieldCheck},
                {id: 'admin', label: 'Main Admin', icon: KeyRound},
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectRole(item.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <p className={`text-xs font-semibold ${roleTheme.badgeTextClass}`}>
              {roleTheme.title} · {roleTheme.subtitle}
            </p>
            <h3 className="mt-1 text-2xl font-bold text-slate-900">
              {mode === 'signup'
                ? 'Create Student Athlete Account'
                : mode === 'reset'
                  ? 'Reset Account Password'
                  : `${roleTheme.title} Sign In`}
            </h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">{roleTheme.description}</p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 self-start w-fit">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setLocalError(null);
              clearAuthFeedback();
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          {isStudent && (
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setLocalError(null);
                clearAuthFeedback();
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Student Sign Up
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMode('reset');
              setLocalError(null);
              clearAuthFeedback();
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              mode === 'reset'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Reset Password
          </button>
        </div>

        {(localError || authError || authNotice) && (
          <div
            className={`rounded-lg border p-3 text-xs font-medium ${
              localError || authError
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {localError || authError || authNotice}
          </div>
        )}

        {/* Primary Google Instant Sign-In / Sign-Up */}
        <div className={`rounded-xl border p-4 space-y-3 ${roleTheme.surfaceTintClass}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900">
              {isStudent
                ? 'Instant Google Sign-In & Student Sign-Up'
                : `Authorized ${roleTheme.title} Google Account`}
            </span>
            <span className="font-mono text-[11px] text-slate-600">Pre-verified</span>
          </div>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleAuth()}
            className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg disabled:opacity-60 transition-colors ${roleTheme.buttonClass}`}
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            {signingIn
              ? 'Connecting...'
              : isStudent
                ? 'Continue with Google (Login / Sign Up)'
                : `Sign in as ${roleTheme.title} with Google`}
          </button>
          {!isStudent && (
            <p className="text-[11px] text-slate-600">
              {role === 'incharge'
                ? 'Use the exact Gmail / Google address assigned by the Meet Admin in In-Charge Accounts.'
                : role === 'subadmin'
                  ? 'Use the exact email assigned by the Main Admin in Sub-Admin Permissions.'
                  : 'Main Administrators sign in using their registered institutional admin account.'}
            </p>
          )}
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-3.5 pt-2 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-700">
            {mode === 'signup'
              ? 'Or register with Email & Password'
              : mode === 'reset'
                ? 'Send Password Reset Link'
                : 'Or sign in with Email & Password'}
          </p>

          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. K. Jashwanth"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          {mode !== 'reset' && (
            <div className={mode === 'signup' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-900 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 disabled:opacity-60 transition-colors"
          >
            {mode === 'signup' ? (
              <>
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Create Student Account
              </>
            ) : mode === 'reset' ? (
              <>
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                Send Reset Email
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                Sign In with Email
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
