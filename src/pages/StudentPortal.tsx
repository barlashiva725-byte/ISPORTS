import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Award,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Plus,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {ResilientPhoto} from '../components/ArenaGraphic';
import {CertificatePreview} from '../components/CertificatePreview';
import {GoogleWorkspaceHub} from '../components/GoogleWorkspaceHub';
import {PortalAuthCard} from '../components/PortalAuthCard';
import {useAuth} from '../context/AuthContext';
import {db, OperationType, reportFirestoreActionError} from '../lib/firebase';
import {getSportProfile} from '../lib/sportProfiles';
import {APP_IMAGES, getCategoryTheme} from '../lib/sportTheme';
import {getTrustedNowMs} from '../lib/serverTime';
import {formatDateTime, type MeetDataState} from '../lib/useMeetData';
import {
  computeAgeFromDob,
  evaluateEligibility,
  validateProfileForm,
  VALIDATION_LIMITS,
} from '../lib/validation';
import type {
  Certificate,
  NotificationItem,
  Registration,
  SportEvent,
} from '../types/isports';

interface StudentPortalProps {
  meetData: MeetDataState;
  routeSearch?: string;
  navigate: (path: string) => void;
}

type StudentTab =
  | 'events'
  | 'registrations'
  | 'matches'
  | 'achievements'
  | 'notifications'
  | 'workspace'
  | 'profile';

export const StudentPortal: React.FC<StudentPortalProps> = ({
  meetData,
  routeSearch = '',
  navigate,
}) => {
  const {authReady, user, profile, refreshUserContext} = useAuth();
  const [activeTab, setActiveTab] = useState<StudentTab>('events');
  const [myRegistrations, setMyRegistrations] = useState<Registration[]>([]);
  const [myCertificates, setMyCertificates] = useState<Certificate[]>([]);
  const [myNotifications, setMyNotifications] = useState<NotificationItem[]>([]);
  const [readBroadcastIds, setReadBroadcastIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('isports_read_broadcasts_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [loadingMine, setLoadingMine] = useState(false);

  // Student Profile Form
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [dob, setDob] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [institutionName, setInstitutionName] = useState(
    'Govt. Polytechnic College, Nalgonda',
  );
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [phone, setPhone] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Registration modal state
  const [registerTarget, setRegisterTarget] = useState<SportEvent | null>(null);
  const [teamName, setTeamName] = useState('');
  const [teamMemberInput, setTeamMemberInput] = useState('');
  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [regFeedback, setRegFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  const requestedEventId = useMemo(() => {
    const searchStr =
      routeSearch || (typeof window !== 'undefined' ? window.location.search : '');
    return new URLSearchParams(searchStr).get('event') || '';
  }, [routeSearch]);
  const [handledRequestedEventId, setHandledRequestedEventId] = useState<string>('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setRollNumber(profile.rollNumber);
      setDob(profile.dob);
      setDepartment(profile.department);
      setInstitutionName(profile.institutionName || 'Govt. Polytechnic College, Nalgonda');
      setGender(profile.gender);
      setPhone(profile.phone);
    } else if (user) {
      setFullName(user.displayName || '');
    }
  }, [profile, user]);

  const loadStudentData = useCallback(async () => {
    if (!authReady || !user) {
      setMyRegistrations([]);
      setMyCertificates([]);
      setMyNotifications([]);
      return;
    }
    setLoadingMine(true);
    try {
      const [regSnap, certSnap, notifSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'registrations'), where('studentUid', '==', user.uid), limit(50)),
        ).catch((err) => {
          reportFirestoreActionError(err, OperationType.LIST, 'registrations');
          return null;
        }),
        getDocs(
          query(collection(db, 'certificates'), where('studentUid', '==', user.uid), limit(50)),
        ).catch((err) => {
          reportFirestoreActionError(err, OperationType.LIST, 'certificates');
          return null;
        }),
        getDocs(
          query(
            collection(db, 'notifications'),
            where('recipientUid', 'in', [user.uid, 'ALL']),
            limit(30),
          ),
        ).catch(() => null),
      ]);

      if (regSnap) {
        setMyRegistrations(
          regSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Registration, 'id'>)})),
        );
      }
      if (certSnap) {
        setMyCertificates(
          certSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Certificate, 'id'>)})),
        );
      }
      if (notifSnap) {
        setMyNotifications(
          notifSnap.docs
            .map((d) => ({id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>)}))
            .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)),
        );
      }
    } finally {
      setLoadingMine(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    void loadStudentData();
  }, [loadStudentData]);

  // Honor ?event=<id> passed from Home page Register button
  useEffect(() => {
    if (
      !requestedEventId ||
      requestedEventId === handledRequestedEventId ||
      !authReady ||
      !user?.emailVerified ||
      meetData.loading ||
      loadingMine
    ) {
      return;
    }
    const target = meetData.events.find((e) => e.id === requestedEventId);
    setHandledRequestedEventId(requestedEventId);
    if (!target) {
      setRegFeedback({type: 'err', text: 'Requested event was not found in the current meet.'});
      return;
    }
    setActiveTab('events');
    const check = evaluateEligibility(
      user,
      profile,
      target,
      myRegistrations,
      getTrustedNowMs(),
    );
    if (check.eligible) {
      setRegisterTarget(target);
      setTeamName('');
      setTeamMembers([]);
      setRegFeedback(null);
    } else if (!profile) {
      setRegFeedback({
        type: 'err',
        text: `To register for "${target.name}", save your Student Profile below first.`,
      });
    } else {
      setRegFeedback({
        type: 'err',
        text: `${target.name}: ${check.blockingReason || 'Not eligible for this event.'}`,
      });
    }
  }, [
    requestedEventId,
    handledRequestedEventId,
    authReady,
    user,
    profile,
    meetData.loading,
    meetData.events,
    loadingMine,
    myRegistrations,
  ]);

  const myRelevantMatches = useMemo(() => {
    const myEventIds = new Set(myRegistrations.map((r) => r.eventId));
    return meetData.matches.filter((m) => myEventIds.has(m.eventId));
  }, [meetData.matches, myRegistrations]);

  const scoreByMatchId = useMemo(
    () => new Map(meetData.scores.map((s) => [s.matchId, s])),
    [meetData.scores],
  );

  const unreadCount = useMemo(
    () =>
      myNotifications.filter((n) =>
        n.recipientUid === 'ALL' ? !readBroadcastIds.includes(n.id) : !n.isRead,
      ).length,
    [myNotifications, readBroadcastIds],
  );

  const handleMarkNotificationRead = async (item: NotificationItem) => {
    if (item.recipientUid === 'ALL') {
      if (readBroadcastIds.includes(item.id)) return;
      const next = [...readBroadcastIds, item.id];
      setReadBroadcastIds(next);
      window.localStorage.setItem('isports_read_broadcasts_v1', JSON.stringify(next));
      await refreshUserContext();
      return;
    }
    if (item.isRead) return;
    try {
      await updateDoc(doc(db, 'notifications', item.id), {isRead: true});
      await Promise.all([loadStudentData(), refreshUserContext()]);
    } catch (error) {
      const msg = reportFirestoreActionError(
        error,
        OperationType.UPDATE,
        `notifications/${item.id}`,
        'Could not mark notification as read.',
      );
      setRegFeedback({type: 'err', text: msg});
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;

    const validationErr = validateProfileForm({
      fullName,
      rollNumber,
      dob,
      department,
      institutionName,
      gender,
      phone,
    });
    if (validationErr) {
      setProfileError(validationErr);
      setProfileMessage(null);
      return;
    }

    setProfileSaving(true);
    setProfileError(null);
    setProfileMessage(null);

    const age = computeAgeFromDob(dob.trim());
    const userRef = doc(db, 'users', user.uid);
    const cleanInstitution = institutionName.trim().slice(0, 100);

    try {
      if (profile) {
        const needsOnboardingBackfill =
          !profile.role ||
          !profile.approvalStatus ||
          !profile.verificationStatus ||
          typeof profile.reviewedBy !== 'string' ||
          typeof profile.adminNote !== 'string';
        // Owner updates modify ONLY permitted profile fields; protected fields remain immutable.
        await updateDoc(userRef, {
          fullName: fullName.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
          rollNumber: rollNumber.trim().slice(0, VALIDATION_LIMITS.ROLL_MAX),
          dob: dob.trim(),
          age,
          department: department.trim().slice(0, VALIDATION_LIMITS.DEPT_MAX),
          institutionName: cleanInstitution,
          gender,
          phone: phone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX),
          ...(needsOnboardingBackfill
            ? {
                role: 'Student',
                approvalStatus: 'Pending',
                verificationStatus: 'Unverified',
                reviewedBy: '',
                adminNote: '',
              }
            : {}),
          updatedAt: serverTimestamp(),
        });
      } else {
        // First-time student onboarding always starts as Student / Pending / Unverified.
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          fullName: fullName.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
          rollNumber: rollNumber.trim().slice(0, VALIDATION_LIMITS.ROLL_MAX),
          dob: dob.trim(),
          age,
          department: department.trim().slice(0, VALIDATION_LIMITS.DEPT_MAX),
          institutionName: cleanInstitution,
          gender,
          phone: phone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX),
          role: 'Student',
          approvalStatus: 'Pending',
          verificationStatus: 'Unverified',
          reviewedBy: '',
          adminNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await refreshUserContext();
      setProfileMessage(
        profile
          ? 'Student profile details updated.'
          : 'Student profile submitted with status Pending. An administrator must approve your profile before event registration unlocks.',
      );
    } catch (error) {
      const msg = reportFirestoreActionError(
        error,
        OperationType.WRITE,
        `users/${user.uid}`,
        'Failed to save student profile. Verify your fields and retry.',
      );
      setProfileError(msg);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAddTeamMember = () => {
    const name = teamMemberInput.trim();
    if (!name || teamMembers.length >= VALIDATION_LIMITS.TEAM_MEMBERS_MAX) return;
    setTeamMembers((prev) => [...prev, name.slice(0, 80)]);
    setTeamMemberInput('');
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !registerTarget) return;

    if (meetData.appSettings && !meetData.appSettings.allowPublicRegistration) {
      setRegFeedback({
        type: 'err',
        text: 'Registrations are currently paused by Meet Administration.',
      });
      return;
    }

    const check = evaluateEligibility(
      user,
      profile,
      registerTarget,
      myRegistrations,
      getTrustedNowMs(),
    );
    if (!check.eligible) {
      setRegFeedback({
        type: 'err',
        text: check.blockingReason || 'You are not eligible for this event.',
      });
      return;
    }

    if (registerTarget.registrationType === 'Team' && teamName.trim().length < 2) {
      setRegFeedback({type: 'err', text: 'Please enter a team name (at least 2 characters).'});
      return;
    }

    setRegSubmitting(true);
    setRegFeedback(null);

    const regId = `${registerTarget.id}_${user.uid}`;
    const regRef = doc(db, 'registrations', regId);
    const notifId = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    try {
      const batch = writeBatch(db);
      batch.set(regRef, {
        eventId: registerTarget.id,
        eventName: registerTarget.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
        studentUid: user.uid,
        studentName: profile.fullName.slice(0, VALIDATION_LIMITS.NAME_MAX),
        rollNumber: profile.rollNumber.slice(0, VALIDATION_LIMITS.ROLL_MAX),
        studentAge: profile.age,
        department: profile.department.slice(0, VALIDATION_LIMITS.DEPT_MAX),
        registrationType: registerTarget.registrationType,
        teamName:
          registerTarget.registrationType === 'Team'
            ? teamName.trim().slice(0, VALIDATION_LIMITS.TEAM_NAME_MAX)
            : '',
        teamMembers:
          registerTarget.registrationType === 'Team'
            ? [profile.fullName, ...teamMembers].slice(0, VALIDATION_LIMITS.TEAM_MEMBERS_MAX)
            : [],
        status: 'Pending',
        adminNote: '',
        reviewedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'notifications', notifId), {
        recipientUid: user.uid,
        title: `Registration Received: ${registerTarget.name}`,
        message: `Your ${registerTarget.registrationType} entry has passed automated age, gender, and deadline checks and is now Pending review.`,
        category: 'Registration',
        isRead: false,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      setRegisterTarget(null);
      setTeamName('');
      setTeamMembers([]);
      setRegFeedback({
        type: 'ok',
        text: 'Registration submitted with status Pending. Track admin approval in My Registrations.',
      });
      await Promise.all([loadStudentData(), refreshUserContext()]);
      setActiveTab('registrations');
    } catch (error) {
      const msg = reportFirestoreActionError(
        error,
        OperationType.CREATE,
        `registrations/${regId}`,
        'Could not submit registration. Confirm event deadline and profile age limits.',
      );
      setRegFeedback({type: 'err', text: msg});
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleWithdraw = async (reg: Registration) => {
    if (reg.status !== 'Pending' || withdrawingId) return;
    setWithdrawingId(reg.id);
    try {
      await deleteDoc(doc(db, 'registrations', reg.id));
      await loadStudentData();
      setRegFeedback({type: 'ok', text: `Withdrawn pending entry from "${reg.eventName}".`});
    } catch (error) {
      const msg = reportFirestoreActionError(
        error,
        OperationType.DELETE,
        `registrations/${reg.id}`,
        'Could not withdraw registration.',
      );
      setRegFeedback({type: 'err', text: msg});
    } finally {
      setWithdrawingId(null);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
        Checking student session...
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800 flex flex-col justify-between min-h-[340px]">
            <ResilientPhoto
              src={APP_IMAGES.trackAthletics}
              alt="Collegiate track athletes sprinting out of starting blocks"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
              fallbackTitle="Student Athlete Portal"
              fallbackCategory="Athletics"
            />
            <div className="relative z-10 bg-gradient-to-t from-slate-950 via-slate-950/70 to-emerald-950/40 p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-300">Student Athlete Portal</p>
                <h1 className="mt-2 font-display-athletic text-4xl font-bold text-white tracking-tight leading-tight">
                  Sign Up &amp; Compete in Campus Sports
                </h1>
              </div>

              <div className="space-y-2 text-xs text-slate-200 pt-6 border-t border-white/15">
                <p>
                  Manage your athlete profile, register for campus sports, sync schedules to Google Calendar, and download official certificates.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <PortalAuthCard
              initialRole="student"
              initialMode={
                typeof window !== 'undefined' && window.location.pathname.includes('signup')
                  ? 'signup'
                  : 'login'
              }
              allowRoleSwitch={true}
              navigate={navigate}
            />
          </div>
        </div>
      </div>
    );
  }

  const computedPreviewAge = computeAgeFromDob(dob);
  const trustedNow = getTrustedNowMs();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Emerald & Stadium Navy Athlete Header */}
      <section className="relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800">
        <ResilientPhoto
          src={APP_IMAGES.trackAthletics}
          alt="Track sprinters competing on campus track"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
          fallbackTitle="Student Portal"
          fallbackCategory="Athletics"
        />
        <div className="relative z-10 bg-gradient-to-r from-emerald-950/95 via-slate-950/85 to-blue-950/85 p-6 sm:p-8 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-emerald-300">Student Athlete Portal</p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-white tracking-tight">
                {profile ? profile.fullName : user.displayName || 'Complete Your Student Profile'}
              </h1>
              <p className="mt-1 text-sm text-slate-200">
                {profile
                  ? `${profile.rollNumber} · ${profile.department} · ${profile.institutionName || 'Polytechnic'} · Age ${profile.age} yrs`
                  : `Signed in as ${user.email} — complete your student details below to unlock event registration.`}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-900/90 border border-white/15 rounded-lg overflow-x-auto max-w-full">
              {[
                {id: 'events', label: 'Open Events'},
                {id: 'registrations', label: `Registrations (${myRegistrations.length})`},
                {id: 'matches', label: `Matches & Results (${myRelevantMatches.length})`},
                {id: 'achievements', label: `Certificates (${myCertificates.length})`},
                {id: 'notifications', label: `Inbox (${unreadCount})`},
                {id: 'workspace', label: 'Calendar & Drive'},
                {id: 'profile', label: profile ? 'Profile' : 'Complete Profile'},
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as StudentTab)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {regFeedback && (
        <div
          className={`rounded-lg border p-4 text-sm font-medium ${
            regFeedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {regFeedback.text}
        </div>
      )}

      {/* Prompt profile setup or show pending/rejected verification notice */}
      {!profile && activeTab !== 'profile' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-amber-900">
              Student profile required for automated eligibility verification
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              Enter your Roll Number, Date of Birth, Department, and Institution once so administrators can verify and approve your athlete profile.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="px-4 py-2 text-xs font-semibold text-white bg-amber-700 rounded-lg hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0"
          >
            Complete Profile Now
          </button>
        </div>
      )}
      {profile && profile.approvalStatus !== 'Approved' && (
        <div
          className={`border rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 ${
            profile.approvalStatus === 'Rejected'
              ? 'bg-red-50 border-red-200'
              : 'bg-blue-50 border-blue-200'
          }`}
        >
          <div>
            <p
              className={`text-sm font-semibold ${
                profile.approvalStatus === 'Rejected' ? 'text-red-900' : 'text-blue-900'
              }`}
            >
              {profile.approvalStatus === 'Rejected'
                ? 'Student profile verification rejected'
                : 'Student profile pending admin approval'}
            </p>
            <p
              className={`text-xs mt-0.5 ${
                profile.approvalStatus === 'Rejected' ? 'text-red-800' : 'text-blue-800'
              }`}
            >
              {profile.approvalStatus === 'Rejected'
                ? profile.adminNote || 'Please update your profile details and contact Meet Administration for re-review.'
                : 'Your profile is saved (Role: Student · Status: Pending). Event registration unlocks once an administrator verifies and approves your profile.'}
            </p>
          </div>
          <span
            className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap shrink-0 ${
              profile.approvalStatus === 'Rejected'
                ? 'bg-red-100 text-red-800'
                : 'bg-blue-100 text-blue-800'
            }`}
          >
            {profile.approvalStatus || 'Pending'} · {profile.verificationStatus || 'Unverified'}
          </span>
        </div>
      )}

      {/* Tab 1: Open Events with 5-Check Eligibility */}
      {activeTab === 'events' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {meetData.events.length === 0 ? (
            <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
              No events have been published yet. Check back soon.
            </div>
          ) : (
            meetData.events.map((evt) => {
              const check = evaluateEligibility(
                user,
                profile,
                evt,
                myRegistrations,
                trustedNow,
              );

              const prof = getSportProfile(evt.sportKey, evt.scoringEngine);
              const catTheme = getCategoryTheme(prof.category);
              const govBody = evt.governingBody || prof.governingBody;
              const scoringLabel = evt.scoringSystemLabel || prof.scoringSystemLabel;

              return (
                <article
                  key={evt.id}
                  className={`bg-white border rounded-xl overflow-hidden flex flex-col justify-between ${
                    requestedEventId === evt.id
                      ? 'border-blue-600 ring-2 ring-blue-600/20'
                      : 'border-slate-200'
                  }`}
                >
                  <div className={`h-1.5 ${catTheme.topBarClass}`} />
                  <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>
                          {evt.sportName} · {evt.genderCategory} · {evt.registrationType}
                        </span>
                        <span className={`font-semibold ${catTheme.accentTextClass}`}>{evt.status}</span>
                      </div>
                      <h2 className="mt-2 text-xl font-bold text-slate-900">{evt.name}</h2>
                      <p className="mt-1 text-xs text-slate-600">
                        {evt.venue} · {evt.competitionLevel}
                        {evt.ageDivision ? ` (${evt.ageDivision})` : ''} · Ages {evt.minAge}–{evt.maxAge}
                      </p>
                    <p className="mt-1 text-[11px] font-medium text-blue-700">
                      {govBody} · {scoringLabel}
                    </p>
                    <p className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                      Deadline: {formatDateTime(evt.registrationDeadline.toMillis())}
                    </p>
                    <p className="mt-2 text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2.5 line-clamp-2">
                      {evt.rules || prof.detailedRules}
                    </p>

                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-1.5 text-xs">
                      <p className="font-semibold text-slate-900 mb-2">
                        Automated Eligibility Check
                      </p>
                      <div className="flex items-center gap-2">
                        {check.loggedInOk && check.profileApprovedOk ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        )}
                        <span className="text-slate-700">Approved &amp; Verified Student Profile</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {check.deadlineOpenOk ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        )}
                        <span className="text-slate-700">Registration Deadline Open</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {check.ageWithinLimitsOk ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        )}
                        <span className="text-slate-700">
                          Age within {evt.minAge}–{evt.maxAge} yrs
                          {profile ? ` (Yours: ${profile.age})` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {check.genderOk ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        )}
                        <span className="text-slate-700">
                          Division: {evt.genderCategory}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {check.noDuplicateOk ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        )}
                        <span className="text-slate-700">
                          {check.noDuplicateOk
                            ? 'No Duplicate Entry'
                            : `Already Registered (${check.existingRegistration?.status})`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    {check.eligible ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRegisterTarget(evt);
                          setTeamName('');
                          setTeamMembers([]);
                        }}
                        className={`w-full py-2.5 px-4 text-xs font-semibold text-white rounded-lg transition-colors ${catTheme.buttonBgClass}`}
                      >
                        Register as {evt.registrationType}
                      </button>
                    ) : (
                      <div className="text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                        {check.blockingReason}
                      </div>
                    )}
                  </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: My Registrations */}
      {activeTab === 'registrations' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">My Event Registrations</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Track Pending, Approved, or Rejected entries reviewed by Meet Admin
              </p>
            </div>
            <ClipboardList className="w-5 h-5 text-slate-400" aria-hidden="true" />
          </div>

          {loadingMine ? (
            <div className="p-8 text-sm text-slate-500">Loading registrations...</div>
          ) : myRegistrations.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-600">You have not registered for any events yet.</p>
              <button
                type="button"
                onClick={() => setActiveTab('events')}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Browse Open Events
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myRegistrations.map((reg) => (
                <div
                  key={reg.id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-slate-500">
                      {reg.registrationType}
                      {reg.teamName ? ` · Team: ${reg.teamName}` : ''}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-slate-900">{reg.eventName}</h3>
                    {reg.teamMembers.length > 0 && (
                      <p className="mt-1 text-xs text-slate-600">
                        Squad ({reg.teamMembers.length}): {reg.teamMembers.join(', ')}
                      </p>
                    )}
                    {reg.adminNote && (
                      <p className="mt-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 inline-block">
                        Admin Note: {reg.adminNote}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <span
                      className={`text-xs font-bold ${
                        reg.status === 'Approved'
                          ? 'text-emerald-700'
                          : reg.status === 'Rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      Status: {reg.status}
                    </span>

                    {reg.status === 'Pending' && (
                      <button
                        type="button"
                        disabled={withdrawingId === reg.id}
                        onClick={() => void handleWithdraw(reg)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-60 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {withdrawingId === reg.id ? 'Withdrawing...' : 'Withdraw'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Upcoming Matches & Personal Results */}
      {activeTab === 'matches' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                My Event Fixtures &amp; Live Results
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Fixtures and verified scores for events you are registered in
              </p>
            </div>
            <Calendar className="w-5 h-5 text-slate-400" aria-hidden="true" />
          </div>

          {myRelevantMatches.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              No fixtures scheduled yet for your registered events.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myRelevantMatches.map((m) => {
                const sc = scoreByMatchId.get(m.id);
                const visibleScore = sc && sc.status !== 'Draft' ? sc : null;
                return (
                  <div
                    key={m.id}
                    className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-slate-500">
                        {m.eventName} · Match #{m.matchNumber} · {m.roundName}
                      </p>
                      <p className="mt-1 text-base font-bold text-slate-900">
                        {m.participantBName
                          ? `${m.participantAName} vs ${m.participantBName}`
                          : m.participantAName}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {formatDateTime(m.scheduledAt.toMillis())} · {m.venue}
                      </p>
                    </div>
                    <div className="sm:text-right">
                      {visibleScore ? (
                        <>
                          <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                            {visibleScore.heatEntries.length > 0
                              ? visibleScore.heatEntries
                                  .slice(0, 2)
                                  .map((h) => `#${h.rank} ${h.participantName} (${h.displayValue})`)
                                  .join(' · ')
                              : `${visibleScore.scoreA} — ${visibleScore.scoreB}`}
                          </p>
                          <p className="text-xs font-semibold text-emerald-700">
                            {visibleScore.winnerName ? `Winner: ${visibleScore.winnerName}` : visibleScore.status}
                          </p>
                        </>
                      ) : (
                        <span className="text-xs font-semibold text-blue-700">{m.status}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Achievements (Winner Certificate Photos) */}
      {activeTab === 'achievements' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Achievements &amp; Certificates</h2>
              <p className="text-xs text-slate-600 mt-1">
                Verified photos of physical winner certificates uploaded by Admin. Visible only to you.
              </p>
            </div>
            <Award className="w-6 h-6 text-amber-600 shrink-0" aria-hidden="true" />
          </div>

          {myCertificates.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm text-slate-600">
                No winner certificates uploaded for your account yet. Once an Admin uploads your podium certificate photo, it appears here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {myCertificates.map((cert) => (
                <CertificatePreview key={cert.id} certificate={cert} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Notifications Inbox */}
      {activeTab === 'notifications' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Notifications Inbox</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Registration updates, certificate awards, and official meet announcements
              </p>
            </div>
            <Bell className="w-5 h-5 text-slate-400" aria-hidden="true" />
          </div>

          {myNotifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              Your inbox is empty. Announcements and status updates appear here automatically.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myNotifications.map((ntf) => {
                const isRead =
                  ntf.recipientUid === 'ALL' ? readBroadcastIds.includes(ntf.id) : ntf.isRead;
                return (
                  <div
                    key={ntf.id}
                    className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isRead ? 'bg-white' : 'bg-blue-50/40'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-blue-700">
                        {ntf.category}
                        {ntf.recipientUid === 'ALL' ? ' · Meet Broadcast' : ''}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-slate-900">{ntf.title}</h3>
                      <p className="mt-0.5 text-sm text-slate-600">{ntf.message}</p>
                      <p className="mt-1 text-xs font-mono text-slate-400">
                        {ntf.createdAt ? formatDateTime(ntf.createdAt.toMillis()) : 'Just now'}
                      </p>
                    </div>
                    {!isRead && (
                      <button
                        type="button"
                        onClick={() => void handleMarkNotificationRead(ntf)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Mark Read
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 6: Student Profile Form */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-2xl space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Student Profile</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Your age is calculated from Date of Birth and enforced during event registration.
              </p>
            </div>
            <UserCheck className="w-5 h-5 text-blue-700" aria-hidden="true" />
          </div>

          {profileError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {profileError}
            </p>
          )}
          {profileMessage && (
            <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              {profileMessage}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.NAME_MAX}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. K. Jashwanth"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Roll Number / Pin
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.ROLL_MAX}
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 23001-CS-045"
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date of Birth {computedPreviewAge > 0 ? `(Age: ${computedPreviewAge} yrs)` : ''}
              </label>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department / Branch
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="CSE">Computer Science (CSE)</option>
                <option value="ECE">Electronics (ECE)</option>
                <option value="EEE">Electrical (EEE)</option>
                <option value="MECH">Mechanical (MECH)</option>
                <option value="CIVIL">Civil Engineering (CIVIL)</option>
                <option value="AI & ML">AI &amp; ML</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Institution / College Name
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder="e.g. Govt. Polytechnic College, Nalgonda"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                required
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={profileSaving}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors"
          >
            {profileSaving ? 'Saving Profile...' : 'Save Student Profile'}
          </button>
        </form>
      )}

      {activeTab === 'workspace' && (
        <GoogleWorkspaceHub
          meetData={meetData}
          mode="student"
          defaultEvents={(() => {
            const regEventIds = new Set(myRegistrations.map((r) => r.eventId));
            const registered = meetData.events.filter((e) => regEventIds.has(e.id));
            return registered.length > 0 ? registered : meetData.events;
          })()}
        />
      )}

      {/* Registration Submission Modal */}
      {registerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitRegistration}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div>
              <p className="text-xs font-medium text-blue-700">
                {registerTarget.sportName} · {registerTarget.registrationType} Entry
              </p>
              <h3 className="mt-1 text-2xl font-bold text-slate-900">{registerTarget.name}</h3>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1.5 text-slate-700">
              <p>
                Applicant: <span className="font-semibold text-slate-900">{profile?.fullName}</span>{' '}
                ({profile?.rollNumber})
              </p>
              <p>
                Verified Age: <span className="font-mono font-semibold">{profile?.age} yrs</span>{' '}
                (Allowed: {registerTarget.minAge}–{registerTarget.maxAge}
                {registerTarget.ageDivision ? ` · ${registerTarget.ageDivision}` : ''})
              </p>
              <p className="pt-1 border-t border-slate-200">
                <strong className="text-slate-900">Indian Governing Body:</strong>{' '}
                {registerTarget.governingBody ||
                  getSportProfile(registerTarget.sportKey, registerTarget.scoringEngine).governingBody}
              </p>
              <p>
                <strong className="text-slate-900">Scoring System:</strong>{' '}
                {registerTarget.scoringSystemLabel ||
                  getSportProfile(registerTarget.sportKey, registerTarget.scoringEngine)
                    .scoringSystemLabel}
              </p>
              <p className="text-slate-600">
                <strong className="text-slate-900">Rules:</strong>{' '}
                {registerTarget.rules ||
                  getSportProfile(registerTarget.sportKey, registerTarget.scoringEngine).detailedRules}
              </p>
            </div>

            {registerTarget.registrationType === 'Team' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Team Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.TEAM_NAME_MAX}
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. CSE Strikers"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Add Teammates (Optional, max 14 additional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={teamMemberInput}
                      onChange={(e) => setTeamMemberInput(e.target.value)}
                      placeholder="Teammate full name"
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                    <button
                      type="button"
                      onClick={handleAddTeamMember}
                      className="px-3 py-2 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                  {teamMembers.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-slate-700">
                      {teamMembers.map((member, idx) => (
                        <li
                          key={`${member}_${idx}`}
                          className="flex items-center justify-between bg-slate-50 px-2.5 py-1 rounded"
                        >
                          <span>{member}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setTeamMembers((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setRegisterTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={regSubmitting}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
              >
                {regSubmitting ? 'Submitting...' : 'Confirm Registration'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
