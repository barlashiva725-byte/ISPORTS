import React, {useCallback, useEffect, useState} from 'react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {Footer} from './components/Footer';
import {Navbar} from './components/Navbar';
import {OfflineIndicator} from './components/OfflineIndicator';
import {AuthProvider} from './context/AuthContext';
import {useMeetData} from './lib/useMeetData';
import {AdminPortal} from './pages/AdminPortal';
import {AuthPortal} from './pages/AuthPortal';
import {InChargePortal} from './pages/InChargePortal';
import {PublicPortal} from './pages/PublicPortal';
import {StandingsAndBrackets} from './pages/StandingsAndBrackets';
import {StudentPortal} from './pages/StudentPortal';
import {WorkspacePortal} from './pages/WorkspacePortal';

function AppShell() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname || '/' : '/',
  );
  const [currentSearch, setCurrentSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search || '' : '',
  );
  const meetData = useMeetData();
  const [dismissedError, setDismissedError] = useState<string | null>(null);

  useEffect(() => {
    setDismissedError(null);
  }, [meetData.error]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
      setCurrentSearch(window.location.search || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const qIdx = path.indexOf('?');
    const pathname = (qIdx >= 0 ? path.slice(0, qIdx) : path) || '/';
    const search = qIdx >= 0 ? path.slice(qIdx) : '';
    const fullNext = `${pathname}${search}`;
    const fullCur = `${window.location.pathname}${window.location.search}`;
    if (fullCur !== fullNext) {
      window.history.pushState({}, '', fullNext);
    }
    setCurrentPath(pathname);
    setCurrentSearch(search);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const renderPage = () => {
    if (currentPath === '/login') {
      return <AuthPortal initialRole="student" initialMode="login" navigate={navigate} />;
    }
    if (currentPath === '/signup' || currentPath === '/student/signup') {
      return <AuthPortal initialRole="student" initialMode="signup" navigate={navigate} />;
    }
    if (currentPath === '/admin/login') {
      return <AuthPortal initialRole="admin" initialMode="login" navigate={navigate} />;
    }
    if (currentPath === '/incharge/login') {
      return <AuthPortal initialRole="incharge" initialMode="login" navigate={navigate} />;
    }
    if (currentPath === '/results') {
      return <StandingsAndBrackets mode="results" meetData={meetData} />;
    }
    if (currentPath === '/brackets') {
      return <StandingsAndBrackets mode="brackets" meetData={meetData} />;
    }
    if (currentPath.startsWith('/workspace')) {
      return <WorkspacePortal meetData={meetData} navigate={navigate} />;
    }
    if (currentPath.startsWith('/student')) {
      return <StudentPortal meetData={meetData} routeSearch={currentSearch} navigate={navigate} />;
    }
    if (currentPath === '/admin/sports') {
      return (
        <AdminPortal meetData={meetData} initialSection="sports" navigate={navigate} />
      );
    }
    if (currentPath === '/admin/event/new') {
      return (
        <AdminPortal meetData={meetData} initialSection="events" navigate={navigate} />
      );
    }
    if (currentPath === '/admin/settings') {
      return (
        <AdminPortal meetData={meetData} initialSection="settings" navigate={navigate} />
      );
    }
    if (currentPath.startsWith('/admin')) {
      return (
        <AdminPortal meetData={meetData} initialSection="overview" navigate={navigate} />
      );
    }
    if (currentPath.startsWith('/scoring/')) {
      const eventId = currentPath.replace('/scoring/', '').split('/')[0];
      return (
        <InChargePortal
          meetData={meetData}
          selectedEventIdFromRoute={eventId}
          navigate={navigate}
        />
      );
    }
    if (currentPath.startsWith('/incharge') || currentPath.startsWith('/scoring')) {
      return <InChargePortal meetData={meetData} navigate={navigate} />;
    }
    return <PublicPortal meetData={meetData} navigate={navigate} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar currentPath={currentPath} navigate={navigate} />
      <main className="flex-1">
        {meetData.error && dismissedError !== meetData.error && (
          <div
            role="alert"
            className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-2.5"
          >
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="font-medium">{meetData.error}</p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void meetData.refresh()}
                  className="px-3 py-1 font-semibold bg-amber-700 text-white rounded-md hover:bg-amber-800 transition-colors"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedError(meetData.error)}
                  className="px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100 rounded-md transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}
        {renderPage()}
      </main>
      <Footer navigate={navigate} />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
