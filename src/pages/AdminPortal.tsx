import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Building2,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  GitBranch,
  Globe,
  Lock,
  LogOut,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trophy,
  Unlock,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {ResilientPhoto} from '../components/ArenaGraphic';
import {BracketView} from '../components/BracketView';
import {CertificatePreview} from '../components/CertificatePreview';
import {GoogleWorkspaceHub} from '../components/GoogleWorkspaceHub';
import {PortalAuthCard} from '../components/PortalAuthCard';
import {SpecializedScoringEditor} from '../components/SpecializedScoringEditor';
import {useAuth} from '../context/AuthContext';
import {auth, db, OperationType, reportFirestoreActionError} from '../lib/firebase';
import {APP_IMAGES} from '../lib/sportTheme';
import {buildReportTable, exportReportCsv, type ReportKind} from '../lib/reports';
import {
  generateKnockoutNodes,
  isHeatEngine,
  isScoreEffectivelyLocked,
  SCORING_ENGINE_LABELS,
  sortHeatEntries,
} from '../lib/scoringEngine';
import {getTrustedNowMs} from '../lib/serverTime';
import {
  COMPETITION_LEVEL_GUIDE,
  computeSpecializedMatchOutcome,
  getSportProfile,
  SGFI_AGE_DIVISIONS,
  SPECIALIZED_SPORT_PROFILES,
  SPORT_CATEGORIES,
} from '../lib/sportProfiles';
import {formatDateTime, type MeetDataState} from '../lib/useMeetData';
import {sanitizeId, VALIDATION_LIMITS} from '../lib/validation';
import type {
  AgeDivision,
  AuditAlert,
  BracketNode,
  Certificate,
  CertificatePosition,
  CompetitionLevel,
  EventStatus,
  GenderCategory,
  HeatEntry,
  InChargeAccount,
  NotificationCategory,
  Registration,
  RegistrationType,
  ScoreAudit,
  ScoreDetailsMap,
  ScoreRecord,
  ScoringEngine,
  SportCategory,
  SubAdminAccount,
  SubAdminPermissions,
  TournamentFormat,
  UserProfile,
} from '../types/isports';

interface AdminPortalProps {
  meetData: MeetDataState;
  initialSection?:
    | 'overview'
    | 'sports'
    | 'events'
    | 'registrations'
    | 'incharge'
    | 'audit'
    | 'certificates'
    | 'settings';
  navigate: (path: string) => void;
}

type AdminTab =
  | 'overview'
  | 'sports'
  | 'events'
  | 'registrations'
  | 'incharge'
  | 'subadmins'
  | 'institutions'
  | 'audit'
  | 'certificates'
  | 'notifications'
  | 'reports'
  | 'workspace'
  | 'settings';

export const AdminPortal: React.FC<AdminPortalProps> = ({
  meetData,
  initialSection = 'overview',
  navigate,
}) => {
  const {
    authReady,
    user,
    isAdmin,
    isMainAdmin,
    subAdminAccount,
    refreshUserContext,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>(initialSection);

  useEffect(() => {
    setActiveTab(initialSection);
  }, [initialSection]);

  // Admin collections state
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [inChargeAccounts, setInChargeAccounts] = useState<InChargeAccount[]>([]);
  const [subAdmins, setSubAdmins] = useState<SubAdminAccount[]>([]);
  const [audits, setAudits] = useState<ScoreAudit[]>([]);
  const [alerts, setAlerts] = useState<AuditAlert[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [adminMsg, setAdminMsg] = useState<{type: 'ok' | 'err'; text: string} | null>(null);
  const [busy, setBusy] = useState(false);

  const cleanScoreDetails = (details: ScoreDetailsMap): ScoreDetailsMap => {
    const cleaned: ScoreDetailsMap = {};
    for (const [key, value] of Object.entries(details)) {
      if (key === 'lastAuditId' || key === 'lastCorrectionId') continue;
      if (Object.keys(cleaned).length >= 22) break;
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        cleaned[key] = value;
      }
    }
    return cleaned;
  };

  // GitHub OAuth & Private Repo Push state (Main Admin Settings)
  const oauthPopupRef = useRef<Window | null>(null);
  const [ghStatus, setGhStatus] = useState<{
    configured: boolean;
    missingClientId: boolean;
    missingClientSecret: boolean;
    callbackUrl: string;
    connected: boolean;
    user: {login: string; avatarUrl: string; htmlUrl: string} | null;
  } | null>(null);
  const [ghRepoName, setGhRepoName] = useState('isports-platform');
  const [ghRepoDesc, setGhRepoDesc] = useState(
    'iSPORTS — Sports Event Management, Registration & Live Scoring Platform',
  );
  const [ghBusy, setGhBusy] = useState(false);
  const [ghPushResult, setGhPushResult] = useState<{
    fullName: string;
    repoUrl: string;
    branch: string;
    filesCount: number;
    commitSha: string;
  } | null>(null);

  // Permissions helpers
  const perms = subAdminAccount?.permissions;
  const subAssignedEvents = useMemo(
    () => new Set(subAdminAccount?.assignedEventIds ?? []),
    [subAdminAccount],
  );
  const canDo = useCallback(
    (perm: keyof SubAdminPermissions) => isMainAdmin || Boolean(perms?.[perm]),
    [isMainAdmin, perms],
  );
  const actorRole: 'Admin' | 'SubAdmin' = isMainAdmin ? 'Admin' : 'SubAdmin';

  // Sport form
  const [sportName, setSportName] = useState('');
  const [sportCategory, setSportCategory] = useState<SportCategory>('Athletics');
  const [sportEngine, setSportEngine] = useState<ScoringEngine>('TIME');
  const [sportGovBody, setSportGovBody] = useState('');
  const [sportScoringLabel, setSportScoringLabel] = useState('');
  const [teamMin, setTeamMin] = useState(1);
  const [teamMax, setTeamMax] = useState(1);
  const [sportDesc, setSportDesc] = useState('');
  const [sportDetailedRules, setSportDetailedRules] = useState('');
  const [sportMatchExample, setSportMatchExample] = useState('');
  const [sportTieBreakerRule, setSportTieBreakerRule] = useState('');
  const [ruleVersion, setRuleVersion] = useState('V2');

  // Event form
  const [eventName, setEventName] = useState('');
  const [eventSportId, setEventSportId] = useState('');
  const [eventInstitution, setEventInstitution] = useState(
    'Govt. Polytechnic College, Nalgonda',
  );
  const [eventDesc, setEventDesc] = useState('');
  const [competitionLevel, setCompetitionLevel] = useState<CompetitionLevel>('Inter-Polytechnic');
  const [ageDivision, setAgeDivision] = useState<AgeDivision>('U-21');
  const [genderCategory, setGenderCategory] = useState<GenderCategory>('Open');
  const [tournamentFormat, setTournamentFormat] = useState<TournamentFormat>('Knockout');
  const [eventDateStr, setEventDateStr] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 16);
  });
  const [eventDeadlineStr, setEventDeadlineStr] = useState(() => {
    const d = new Date(Date.now() + 5 * 86400000);
    return d.toISOString().slice(0, 16);
  });
  const [eventVenue, setEventVenue] = useState('Main Athletic Ground');
  const [eventRules, setEventRules] = useState('');
  const [minAge, setMinAge] = useState(17);
  const [maxAge, setMaxAge] = useState(21);
  const [regType, setRegType] = useState<RegistrationType>('Individual');
  const [eventEngine, setEventEngine] = useState<ScoringEngine>('TIME');
  const [maxParticipants, setMaxParticipants] = useState(64);

  // Fixture form
  const [fixtureEventId, setFixtureEventId] = useState('');
  const [fixtureRound, setFixtureRound] = useState('Quarterfinal');
  const [fixtureNumber, setFixtureNumber] = useState(1);
  const [fixtureCompA, setFixtureCompA] = useState('');
  const [fixtureCompB, setFixtureCompB] = useState('');
  const [fixtureHeatList, setFixtureHeatList] = useState('');
  const [fixtureVenue, setFixtureVenue] = useState('Main Court');

  // In-Charge account form
  const [incName, setIncName] = useState('');
  const [incEmail, setIncEmail] = useState('');
  const [incHours, setIncHours] = useState(24);
  const [incEventIds, setIncEventIds] = useState<string[]>([]);
  const [incMatchIds, setIncMatchIds] = useState<string[]>([]);

  // Sub-Admin form
  const [subName, setSubName] = useState('');
  const [subEmail, setSubEmail] = useState('');
  const [subEventIds, setSubEventIds] = useState<string[]>([]);
  const [subPerms, setSubPerms] = useState<SubAdminPermissions>({
    canManageEvents: true,
    canApproveRegistrations: true,
    canManageFixtures: true,
    canReviewAudit: false,
    canUploadCertificates: true,
  });

  // Institution form
  const [instName, setInstName] = useState('');
  const [instCode, setInstCode] = useState('');
  const [instCity, setInstCity] = useState('Nalgonda');

  // Registration review note
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  // Certificate form
  const [certStudentUid, setCertStudentUid] = useState('');
  const [certEventId, setCertEventId] = useState('');
  const [certPosition, setCertPosition] = useState<CertificatePosition>('1st Place');
  const [certDate, setCertDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [certFile, setCertFile] = useState<File | null>(null);

  // Audit filter & Admin Exceptional Correction Modal
  const [auditSearch, setAuditSearch] = useState('');
  const [editingScore, setEditingScore] = useState<ScoreRecord | null>(null);
  const [editScoreA, setEditScoreA] = useState(0);
  const [editScoreB, setEditScoreB] = useState(0);
  const [editMetricLabel, setEditMetricLabel] = useState('');
  const [editDetails, setEditDetails] = useState<ScoreDetailsMap>({});
  const [editHeatEntries, setEditHeatEntries] = useState<HeatEntry[]>([]);
  const [editReason, setEditReason] = useState('');

  // Notifications broadcast form
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifCategory, setNotifCategory] = useState<NotificationCategory>('Announcement');
  const [notifRecipient, setNotifRecipient] = useState<string>('ALL');

  // Reports tab
  const [reportKind, setReportKind] = useState<ReportKind>('events');

  // App Settings form
  const [setMeetTitle, setSetMeetTitle] = useState('Annual Polytechnic Sports Meet');
  const [setInstitution, setSetInstitution] = useState('Govt. Polytechnic College, Nalgonda');
  const [setCorrWindow, setSetCorrWindow] = useState(45);
  const [setAllowReg, setSetAllowReg] = useState(true);
  const [setBanner, setSetBanner] = useState('');

  useEffect(() => {
    if (meetData.appSettings) {
      setSetMeetTitle(meetData.appSettings.meetTitle);
      setSetInstitution(meetData.appSettings.institutionName);
      setSetCorrWindow(meetData.appSettings.correctionWindowMinutes);
      setSetAllowReg(meetData.appSettings.allowPublicRegistration);
      setSetBanner(meetData.appSettings.bannerAnnouncement);
    }
  }, [meetData.appSettings]);

  const fetchGitHubStatus = useCallback(async () => {
    if (!isMainAdmin) return;
    try {
      const resp = await fetch('/api/auth/status', {credentials: 'include'});
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        configured: boolean;
        missingClientId: boolean;
        missingClientSecret: boolean;
        callbackUrl: string;
        connected: boolean;
        user: {login: string; avatarUrl: string; htmlUrl: string} | null;
      };
      setGhStatus(data);
    } catch {
      // Ignore passive status check failure
    }
  }, [isMainAdmin]);

  useEffect(() => {
    if (!isMainAdmin) return;
    void fetchGitHubStatus();
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (oauthPopupRef.current && event.source !== oauthPopupRef.current) return;
      const data = event.data as {type?: string; error?: string} | null;
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        setAdminMsg({
          type: 'ok',
          text: 'GitHub connected successfully. Create or update your Private repository below.',
        });
        void fetchGitHubStatus();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        setAdminMsg({
          type: 'err',
          text: data.error || 'GitHub OAuth connection failed.',
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isMainAdmin, fetchGitHubStatus]);

  const loadAdminData = useCallback(async () => {
    if (!authReady || !user || !isAdmin || auth.currentUser?.uid !== user.uid) return;
    setLoadingAdmin(true);
    let firstLoadError: string | null = null;
    const captureLoadErr = (error: unknown, op: OperationType, path: string) => {
      if (!auth.currentUser || auth.currentUser.uid !== user.uid) return null;
      const msg = reportFirestoreActionError(error, op, path);
      if (!firstLoadError) firstLoadError = msg;
      return null;
    };

    try {
      if (isMainAdmin) {
        const [regSnap, incSnap, subSnap, audSnap, altSnap, certSnap, usrSnap] = await Promise.all([
          getDocs(query(collection(db, 'registrations'), limit(200))).catch((e) =>
            captureLoadErr(e, OperationType.LIST, 'registrations'),
          ),
          getDocs(query(collection(db, 'incharge_accounts'), limit(50))).catch((e) =>
            captureLoadErr(e, OperationType.LIST, 'incharge_accounts'),
          ),
          getDocs(query(collection(db, 'sub_admin_accounts'), limit(50))).catch((e) =>
            captureLoadErr(e, OperationType.LIST, 'sub_admin_accounts'),
          ),
          getDocs(
            query(collection(db, 'score_audit'), orderBy('createdAt', 'desc'), limit(120)),
          ).catch((e) => captureLoadErr(e, OperationType.LIST, 'score_audit')),
          getDocs(
            query(collection(db, 'audit_alerts'), orderBy('createdAt', 'desc'), limit(60)),
          ).catch((e) => captureLoadErr(e, OperationType.LIST, 'audit_alerts')),
          getDocs(query(collection(db, 'certificates'), limit(120))).catch((e) =>
            captureLoadErr(e, OperationType.LIST, 'certificates'),
          ),
          getDocs(query(collection(db, 'users'), limit(200))).catch((e) =>
            captureLoadErr(e, OperationType.LIST, 'users'),
          ),
        ]);

        if (regSnap) {
          setRegistrations(
            regSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Registration, 'id'>)})),
          );
        }
        if (incSnap) {
          setInChargeAccounts(
            incSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<InChargeAccount, 'id'>)})),
          );
        }
        if (subSnap) {
          setSubAdmins(
            subSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<SubAdminAccount, 'id'>)})),
          );
        }
        if (audSnap) {
          setAudits(audSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<ScoreAudit, 'id'>)})));
        }
        if (altSnap) {
          setAlerts(altSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<AuditAlert, 'id'>)})));
        }
        if (certSnap) {
          setCertificates(
            certSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Certificate, 'id'>)})),
          );
        }
        if (usrSnap) {
          setStudents(usrSnap.docs.map((d) => d.data() as UserProfile));
        }
      } else if (subAdminAccount && subAdminAccount.assignedEventIds.length > 0) {
        const scopedIds = subAdminAccount.assignedEventIds.slice(0, 20);
        const canSeeAllRegs = Boolean(perms?.canApproveRegistrations);
        const canSeeApprovedRegsForCert = Boolean(perms?.canUploadCertificates);

        const [regSnaps, audSnaps, altSnaps, certSnaps] = await Promise.all([
          canSeeAllRegs || canSeeApprovedRegsForCert
            ? Promise.all(
                scopedIds.map((evtId) =>
                  getDocs(
                    canSeeAllRegs
                      ? query(collection(db, 'registrations'), where('eventId', '==', evtId), limit(100))
                      : query(
                          collection(db, 'registrations'),
                          where('eventId', '==', evtId),
                          where('status', '==', 'Approved'),
                          limit(100),
                        ),
                  ).catch((e) => captureLoadErr(e, OperationType.LIST, `registrations/${evtId}`)),
                ),
              )
            : Promise.resolve([]),
          perms?.canReviewAudit
            ? Promise.all(
                scopedIds.map((evtId) =>
                  getDocs(
                    query(collection(db, 'score_audit'), where('eventId', '==', evtId), limit(60)),
                  ).catch((e) => captureLoadErr(e, OperationType.LIST, `score_audit/${evtId}`)),
                ),
              )
            : Promise.resolve([]),
          perms?.canReviewAudit
            ? Promise.all(
                scopedIds.map((evtId) =>
                  getDocs(
                    query(collection(db, 'audit_alerts'), where('eventId', '==', evtId), limit(40)),
                  ).catch((e) => captureLoadErr(e, OperationType.LIST, `audit_alerts/${evtId}`)),
                ),
              )
            : Promise.resolve([]),
          perms?.canUploadCertificates
            ? Promise.all(
                scopedIds.map((evtId) =>
                  getDocs(
                    query(collection(db, 'certificates'), where('eventId', '==', evtId), limit(80)),
                  ).catch((e) => captureLoadErr(e, OperationType.LIST, `certificates/${evtId}`)),
                ),
              )
            : Promise.resolve([]),
        ]);

        if (canSeeAllRegs || canSeeApprovedRegsForCert) {
          const list: Registration[] = [];
          for (const snap of regSnaps) {
            if (!snap) continue;
            for (const d of snap.docs) {
              list.push({id: d.id, ...(d.data() as Omit<Registration, 'id'>)});
            }
          }
          setRegistrations(list);
        }
        if (perms?.canReviewAudit) {
          const audList: ScoreAudit[] = [];
          for (const snap of audSnaps) {
            if (!snap) continue;
            for (const d of snap.docs) {
              audList.push({id: d.id, ...(d.data() as Omit<ScoreAudit, 'id'>)});
            }
          }
          audList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
          setAudits(audList);

          const altList: AuditAlert[] = [];
          for (const snap of altSnaps) {
            if (!snap) continue;
            for (const d of snap.docs) {
              altList.push({id: d.id, ...(d.data() as Omit<AuditAlert, 'id'>)});
            }
          }
          altList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
          setAlerts(altList);
        }
        if (perms?.canUploadCertificates) {
          const certList: Certificate[] = [];
          for (const snap of certSnaps) {
            if (!snap) continue;
            for (const d of snap.docs) {
              certList.push({id: d.id, ...(d.data() as Omit<Certificate, 'id'>)});
            }
          }
          setCertificates(certList);
        }
      }

      if (firstLoadError) {
        setAdminMsg({type: 'err', text: firstLoadError});
      }
    } finally {
      setLoadingAdmin(false);
    }
  }, [authReady, user, isAdmin, isMainAdmin, subAdminAccount, perms]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const scopedEvents = useMemo(() => {
    if (isMainAdmin) return meetData.events;
    return meetData.events.filter((e) => subAssignedEvents.has(e.id));
  }, [isMainAdmin, meetData.events, subAssignedEvents]);

  useEffect(() => {
    if (meetData.sports.length && !eventSportId) {
      const first = meetData.sports[0];
      const prof = getSportProfile(first.sportKey, first.defaultScoringEngine);
      setEventSportId(first.id);
      setEventEngine(first.defaultScoringEngine);
      setEventRules((prev) => prev || first.detailedRules || prof.detailedRules);
    }
  }, [meetData.sports, eventSportId]);

  useEffect(() => {
    if (scopedEvents.length && !fixtureEventId) {
      setFixtureEventId(scopedEvents[0].id);
    }
    if (scopedEvents.length && !certEventId) {
      setCertEventId(scopedEvents[0].id);
    }
  }, [scopedEvents, fixtureEventId, certEventId]);

  const certificateStudentOptions = useMemo(() => {
    if (isMainAdmin && students.length > 0) {
      return students.map((s) => ({
        uid: s.uid,
        fullName: s.fullName,
        rollNumber: s.rollNumber,
      }));
    }
    const map = new Map<string, {uid: string; fullName: string; rollNumber: string}>();
    for (const r of registrations) {
      if (!map.has(r.studentUid)) {
        map.set(r.studentUid, {
          uid: r.studentUid,
          fullName: r.studentName,
          rollNumber: r.rollNumber,
        });
      }
    }
    return Array.from(map.values());
  }, [isMainAdmin, students, registrations]);

  useEffect(() => {
    if (certificateStudentOptions.length && !certStudentUid) {
      setCertStudentUid(certificateStudentOptions[0].uid);
    }
  }, [certificateStudentOptions, certStudentUid]);

  // Guarded single-batch sample meet seeder (<= 10 docs, strictly user-triggered)
  const handleLoadSampleMeet = async () => {
    if (!user || !isMainAdmin) return;
    setBusy(true);
    setAdminMsg(null);
    try {
      const existingSports = new Set(meetData.sports.map((s) => s.id));
      const existingEvents = new Set(meetData.events.map((e) => e.id));
      const existingMatches = new Set(meetData.matches.map((m) => m.id));
      const existingInst = new Set(meetData.institutions.map((i) => i.id));

      const batch = writeBatch(db);
      const now = serverTimestamp();
      const eventDate = Timestamp.fromMillis(Date.now() + 10 * 86400000);
      const deadline = Timestamp.fromMillis(Date.now() + 7 * 86400000);
      let writeCount = 0;

      if (!existingInst.has('inst_gpt_nalgonda')) {
        batch.set(doc(db, 'institutions', 'inst_gpt_nalgonda'), {
          name: 'Govt. Polytechnic College, Nalgonda',
          code: 'GPT-NLG',
          city: 'Nalgonda',
          isActive: true,
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }

      if (!existingSports.has('sport_athletics')) {
        const p = getSportProfile('athletics_track', 'TIME');
        batch.set(doc(db, 'sports', 'sport_athletics'), {
          sportKey: 'athletics_track',
          name: p.name.slice(0, VALIDATION_LIMITS.SPORT_NAME_MAX),
          category: 'Athletics',
          defaultScoringEngine: 'TIME',
          governingBody: p.governingBody.slice(0, 100),
          scoringSystemLabel: p.scoringSystemLabel.slice(0, 64),
          teamSizeMin: 1,
          teamSizeMax: 4,
          description: p.summary.slice(0, VALIDATION_LIMITS.DESC_MAX),
          detailedRules: p.detailedRules.slice(0, VALIDATION_LIMITS.RULES_MAX),
          matchExample: p.matchExample.slice(0, 300),
          tieBreakerRule: p.tieBreakerRule.slice(0, 240),
          ruleVersion: 'V2',
          isActive: true,
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }
      if (!existingSports.has('sport_volleyball')) {
        const p = getSportProfile('volleyball', 'SETS');
        batch.set(doc(db, 'sports', 'sport_volleyball'), {
          sportKey: 'volleyball',
          name: 'Volleyball',
          category: 'Racquet, Paddle & Net Sports',
          defaultScoringEngine: 'SETS',
          governingBody: p.governingBody.slice(0, 100),
          scoringSystemLabel: p.scoringSystemLabel.slice(0, 64),
          teamSizeMin: 6,
          teamSizeMax: 12,
          description: p.summary.slice(0, VALIDATION_LIMITS.DESC_MAX),
          detailedRules: p.detailedRules.slice(0, VALIDATION_LIMITS.RULES_MAX),
          matchExample: p.matchExample.slice(0, 300),
          tieBreakerRule: p.tieBreakerRule.slice(0, 240),
          ruleVersion: 'V2',
          isActive: true,
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }
      if (!existingSports.has('sport_kabaddi')) {
        const p = getSportProfile('kabaddi', 'POINTS');
        batch.set(doc(db, 'sports', 'sport_kabaddi'), {
          sportKey: 'kabaddi',
          name: 'Kabaddi',
          category: 'Indigenous & Traditional Indian Games',
          defaultScoringEngine: 'POINTS',
          governingBody: p.governingBody.slice(0, 100),
          scoringSystemLabel: p.scoringSystemLabel.slice(0, 64),
          teamSizeMin: 7,
          teamSizeMax: 12,
          description: p.summary.slice(0, VALIDATION_LIMITS.DESC_MAX),
          detailedRules: p.detailedRules.slice(0, VALIDATION_LIMITS.RULES_MAX),
          matchExample: p.matchExample.slice(0, 300),
          tieBreakerRule: p.tieBreakerRule.slice(0, 240),
          ruleVersion: 'V2',
          isActive: true,
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }

      if (!existingEvents.has('evt_100m_sprint')) {
        const p = getSportProfile('athletics_track', 'TIME');
        batch.set(doc(db, 'events', 'evt_100m_sprint'), {
          name: '100m Men & Women Sprint',
          sportId: 'sport_athletics',
          sportKey: 'athletics_track',
          sportName: p.name.slice(0, VALIDATION_LIMITS.SPORT_NAME_MAX),
          governingBody: p.governingBody.slice(0, 100),
          scoringSystemLabel: p.scoringSystemLabel.slice(0, 64),
          ageDivision: 'U-21',
          matchExample: p.matchExample.slice(0, 300),
          institutionName: 'Govt. Polytechnic College, Nalgonda',
          description: 'Official Polytechnic Annual Track Sprint Finals.',
          competitionLevel: 'Inter-Polytechnic',
          genderCategory: 'Open',
          tournamentFormat: 'Finals',
          eventDate,
          venue: 'College Athletic Track',
          rules: p.detailedRules.slice(0, VALIDATION_LIMITS.RULES_MAX),
          minAge: 15,
          maxAge: 24,
          registrationDeadline: deadline,
          registrationType: 'Individual',
          scoringEngine: 'TIME',
          status: 'Open',
          resultsPublished: false,
          maxParticipants: 48,
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }
      if (!existingEvents.has('evt_volleyball_cup')) {
        const p = getSportProfile('volleyball', 'SETS');
        batch.set(doc(db, 'events', 'evt_volleyball_cup'), {
          name: 'Inter-Dept Volleyball Cup',
          sportId: 'sport_volleyball',
          sportKey: 'volleyball',
          sportName: 'Volleyball',
          governingBody: p.governingBody.slice(0, 100),
          scoringSystemLabel: p.scoringSystemLabel.slice(0, 64),
          ageDivision: 'U-21',
          matchExample: p.matchExample.slice(0, 300),
          institutionName: 'Govt. Polytechnic College, Nalgonda',
          description: 'Inter-branch knockout court championship.',
          competitionLevel: 'College',
          genderCategory: 'Men',
          tournamentFormat: 'Knockout',
          eventDate,
          venue: 'Central Volleyball Court',
          rules: p.detailedRules.slice(0, VALIDATION_LIMITS.RULES_MAX),
          minAge: 16,
          maxAge: 24,
          registrationDeadline: deadline,
          registrationType: 'Team',
          scoringEngine: 'SETS',
          status: 'Live',
          resultsPublished: false,
          maxParticipants: 16,
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }
      if (!existingEvents.has('evt_kabaddi_cup')) {
        const p = getSportProfile('kabaddi', 'POINTS');
        batch.set(doc(db, 'events', 'evt_kabaddi_cup'), {
          name: 'Polytechnic Kabaddi Championship',
          sportId: 'sport_kabaddi',
          sportKey: 'kabaddi',
          sportName: 'Kabaddi',
          governingBody: p.governingBody.slice(0, 100),
          scoringSystemLabel: p.scoringSystemLabel.slice(0, 64),
          ageDivision: 'U-21',
          matchExample: p.matchExample.slice(0, 300),
          institutionName: 'Govt. Polytechnic College, Nalgonda',
          description: 'Traditional Indian Kabaddi meet with Raid & Tackle live scoring.',
          competitionLevel: 'Inter-Polytechnic',
          genderCategory: 'Open',
          tournamentFormat: 'Knockout',
          eventDate,
          venue: 'Kabaddi Mat Arena',
          rules: p.detailedRules.slice(0, VALIDATION_LIMITS.RULES_MAX),
          minAge: 16,
          maxAge: 24,
          registrationDeadline: deadline,
          registrationType: 'Team',
          scoringEngine: 'POINTS',
          status: 'Open',
          resultsPublished: false,
          maxParticipants: 16,
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }

      if (!existingMatches.has('match_vb_sf1')) {
        batch.set(doc(db, 'matches', 'match_vb_sf1'), {
          eventId: 'evt_volleyball_cup',
          eventName: 'Inter-Dept Volleyball Cup',
          sportKey: 'volleyball',
          roundName: 'Semifinal 1',
          matchNumber: 1,
          scoringEngine: 'SETS',
          participantAName: 'CSE Strikers',
          participantBName: 'ECE Titans',
          heatParticipants: [],
          scheduledAt: eventDate,
          venue: 'Central Volleyball Court',
          status: 'Scheduled',
          winnerName: '',
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }
      if (!existingMatches.has('match_100m_heat1')) {
        batch.set(doc(db, 'matches', 'match_100m_heat1'), {
          eventId: 'evt_100m_sprint',
          eventName: '100m Men & Women Sprint',
          sportKey: 'athletics_track',
          roundName: 'Heat 1',
          matchNumber: 1,
          scoringEngine: 'TIME',
          participantAName: 'Heat 1 (Lanes 1–4)',
          participantBName: '',
          heatParticipants: [
            'K. Jashwanth (CSE)',
            'R. Karthik (ECE)',
            'S. Naveen (MECH)',
            'M. Arjun (EEE)',
          ],
          scheduledAt: eventDate,
          venue: 'College Athletic Track',
          status: 'Scheduled',
          winnerName: '',
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        writeCount++;
      }

      if (writeCount === 0) {
        setAdminMsg({
          type: 'ok',
          text: 'Sample Polytechnic Meet data is already loaded.',
        });
        return;
      }

      await batch.commit();
      await Promise.all([meetData.refresh(), loadAdminData()]);
      setAdminMsg({
        type: 'ok',
        text: 'Sample Polytechnic Meet loaded (institution, 3 sports, 3 events, 2 fixtures).',
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.WRITE, 'sample_meet_seed'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLoadAllManualSports = async () => {
    if (!user || !isMainAdmin) return;
    setBusy(true);
    setAdminMsg(null);
    try {
      const existingKeys = new Set(meetData.sports.map((s) => s.sportKey));
      const batch = writeBatch(db);
      const now = serverTimestamp();
      let added = 0;

      for (const prof of SPECIALIZED_SPORT_PROFILES) {
        if (existingKeys.has(prof.sportKey)) continue;
        const id = `sport_${prof.sportKey}`;
        batch.set(doc(db, 'sports', id), {
          sportKey: prof.sportKey.slice(0, 48),
          name: prof.name.slice(0, VALIDATION_LIMITS.SPORT_NAME_MAX),
          category: prof.category,
          defaultScoringEngine: prof.engine,
          governingBody: prof.governingBody.slice(0, 100),
          scoringSystemLabel: prof.scoringSystemLabel.slice(0, 64),
          teamSizeMin: prof.teamSizeMin,
          teamSizeMax: Math.min(25, Math.max(prof.teamSizeMin, prof.teamSizeMax)),
          description: prof.summary.slice(0, VALIDATION_LIMITS.DESC_MAX),
          detailedRules: prof.detailedRules.slice(0, VALIDATION_LIMITS.RULES_MAX),
          matchExample: prof.matchExample.slice(0, 300),
          tieBreakerRule: prof.tieBreakerRule.slice(0, 240),
          ruleVersion: (prof.ruleVersion || 'V2').slice(0, 24),
          isActive: true,
          createdBy: user.uid,
          createdAt: now,
          updatedAt: now,
        });
        added++;
      }

      if (added === 0) {
        setAdminMsg({
          type: 'ok',
          text: `All ${SPECIALIZED_SPORT_PROFILES.length} Scoring Manual V2 disciplines are already loaded.`,
        });
        return;
      }
      await batch.commit();
      await meetData.refresh();
      setAdminMsg({
        type: 'ok',
        text: `Added ${added} Manual V2 sport profiles with governing bodies, scoring rules & match examples.`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.WRITE, 'sports_seed_manual_v2'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin) return;
    const cleanName = sportName.trim();
    if (cleanName.length < 2) {
      setAdminMsg({type: 'err', text: 'Sport name must be at least 2 characters.'});
      return;
    }
    setBusy(true);
    setAdminMsg(null);
    const sportKey = sanitizeId(cleanName.toLowerCase()).slice(0, 48);
    const id = `sport_${sportKey}_${Date.now().toString().slice(-4)}`;
    const engineMeta = SCORING_ENGINE_LABELS[sportEngine];
    try {
      await setDoc(doc(db, 'sports', id), {
        sportKey,
        name: cleanName.slice(0, VALIDATION_LIMITS.SPORT_NAME_MAX),
        category: sportCategory,
        defaultScoringEngine: sportEngine,
        governingBody: (sportGovBody.trim() || 'SGFI / National Federation').slice(0, 100),
        scoringSystemLabel: (sportScoringLabel.trim() || engineMeta.shortName).slice(0, 64),
        teamSizeMin: Number(teamMin),
        teamSizeMax: Math.min(25, Math.max(Number(teamMin), Number(teamMax))),
        description: sportDesc.trim().slice(0, VALIDATION_LIMITS.DESC_MAX),
        detailedRules: (sportDetailedRules.trim() || sportDesc.trim() || engineMeta.coreMechanism).slice(
          0,
          VALIDATION_LIMITS.RULES_MAX,
        ),
        matchExample: sportMatchExample.trim().slice(0, 300),
        tieBreakerRule: (sportTieBreakerRule.trim() || engineMeta.standardTiebreaker).slice(0, 240),
        ruleVersion: (ruleVersion.trim() || 'V2').slice(0, 24),
        isActive: true,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSportName('');
      setSportGovBody('');
      setSportScoringLabel('');
      setSportDesc('');
      setSportDetailedRules('');
      setSportMatchExample('');
      setSportTieBreakerRule('');
      await meetData.refresh();
      setAdminMsg({type: 'ok', text: `Sport "${cleanName}" added to Sports Catalogue.`});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.CREATE, `sports/${id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canDo('canManageEvents')) return;
    const sport = meetData.sports.find((s) => s.id === eventSportId);
    if (!sport) {
      setAdminMsg({type: 'err', text: 'Create or select a sport from the catalogue first.'});
      return;
    }
    const cleanName = eventName.trim();
    if (cleanName.length < 2 || eventRules.trim().length < 2) {
      setAdminMsg({type: 'err', text: 'Event name and official rules are required.'});
      return;
    }
    setBusy(true);
    setAdminMsg(null);
    const id = `evt_${sanitizeId(cleanName.toLowerCase())}_${Date.now().toString().slice(-4)}`;
    const prof = getSportProfile(sport.sportKey, eventEngine);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'events', id), {
        name: cleanName.slice(0, VALIDATION_LIMITS.NAME_MAX),
        sportId: sport.id,
        sportKey: (sport.sportKey || sanitizeId(sport.name.toLowerCase())).slice(0, 48),
        sportName: sport.name.slice(0, VALIDATION_LIMITS.SPORT_NAME_MAX),
        governingBody: (sport.governingBody || prof.governingBody).slice(0, 100),
        scoringSystemLabel: (
          sport.scoringSystemLabel ||
          prof.scoringSystemLabel ||
          SCORING_ENGINE_LABELS[eventEngine].shortName
        ).slice(0, 64),
        ageDivision: ageDivision.slice(0, 32),
        matchExample: (sport.matchExample || prof.matchExample).slice(0, 300),
        institutionName: eventInstitution.trim().slice(0, 120),
        description: eventDesc.trim().slice(0, VALIDATION_LIMITS.EVENT_DESC_MAX),
        competitionLevel,
        genderCategory,
        tournamentFormat,
        eventDate: Timestamp.fromDate(new Date(eventDateStr)),
        venue: eventVenue.trim().slice(0, VALIDATION_LIMITS.VENUE_MAX),
        rules: eventRules.trim().slice(0, VALIDATION_LIMITS.RULES_MAX),
        minAge: Number(minAge),
        maxAge: Math.max(Number(minAge), Number(maxAge)),
        registrationDeadline: Timestamp.fromDate(new Date(eventDeadlineStr)),
        registrationType: regType,
        scoringEngine: eventEngine,
        status: 'Open',
        resultsPublished: false,
        maxParticipants: Number(maxParticipants),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const audId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'score_audit', audId), {
        scoreId: id,
        matchId: id,
        eventId: id,
        action: 'EVENT_MODIFIED',
        previousSummary: '',
        newSummary: `Event published: ${cleanName} (${SCORING_ENGINE_LABELS[eventEngine].title})`,
        reason: 'Event created',
        actorUid: user.uid,
        actorName: (user.displayName || user.email || actorRole).slice(0, 100),
        actorRole,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setEventName('');
      setEventDesc('');
      setEventRules('');
      await Promise.all([meetData.refresh(), loadAdminData()]);
      setAdminMsg({
        type: 'ok',
        text: `Event "${cleanName}" published with locked ${SCORING_ENGINE_LABELS[eventEngine].title} engine.`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.CREATE, `events/${id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateEventStatus = async (eventId: string, status: EventStatus) => {
    if (!user) return;
    setBusy(true);
    setAdminMsg(null);
    try {
      await updateDoc(doc(db, 'events', eventId), {
        status,
        updatedAt: serverTimestamp(),
      });
      await meetData.refresh();
      setAdminMsg({type: 'ok', text: `Event status updated to ${status}.`});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `events/${eventId}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublishResults = async (evtId: string, evtName: string, nextVal: boolean) => {
    if (!user) return;
    setBusy(true);
    setAdminMsg(null);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'events', evtId), {
        resultsPublished: nextVal,
        updatedAt: serverTimestamp(),
      });
      const audId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'score_audit', audId), {
        scoreId: evtId,
        matchId: evtId,
        eventId: evtId,
        action: 'RESULTS_PUBLISHED',
        previousSummary: nextVal ? 'Unpublished' : 'Published',
        newSummary: nextVal
          ? `Official results published for ${evtName}`
          : `Results unpublished for ${evtName}`,
        reason: 'Admin result publication toggle',
        actorUid: user.uid,
        actorName: (user.displayName || user.email || actorRole).slice(0, 100),
        actorRole,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await Promise.all([meetData.refresh(), loadAdminData()]);
      setAdminMsg({
        type: 'ok',
        text: nextVal
          ? `Official results published publicly for ${evtName}.`
          : `Results hidden from public view for ${evtName}.`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `events/${evtId}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canDo('canManageFixtures')) return;
    const evt = scopedEvents.find((x) => x.id === fixtureEventId);
    if (!evt) return;

    const isHeat = isHeatEngine(evt.scoringEngine);
    const heatList = isHeat
      ? fixtureHeatList
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 12)
      : [];

    if (!isHeat && (!fixtureCompA.trim() || !fixtureCompB.trim())) {
      setAdminMsg({type: 'err', text: 'Enter both Competitor A and Competitor B names.'});
      return;
    }
    if (isHeat && !fixtureCompA.trim()) {
      setAdminMsg({type: 'err', text: 'Enter a Heat title (e.g. Heat 1).'});
      return;
    }

    setBusy(true);
    const matchId = `match_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'matches', matchId), {
        eventId: evt.id,
        eventName: evt.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
        sportKey: evt.sportKey || getSportProfile(undefined, evt.scoringEngine).sportKey,
        roundName: fixtureRound.trim().slice(0, 64),
        matchNumber: Number(fixtureNumber),
        scoringEngine: evt.scoringEngine,
        participantAName: fixtureCompA.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
        participantBName: isHeat ? '' : fixtureCompB.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
        heatParticipants: heatList,
        scheduledAt: evt.eventDate,
        venue: (fixtureVenue.trim() || evt.venue).slice(0, VALIDATION_LIMITS.VENUE_MAX),
        status: 'Scheduled',
        winnerName: '',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFixtureCompA('');
      setFixtureCompB('');
      setFixtureHeatList('');
      setFixtureNumber((n) => n + 1);
      await meetData.refresh();
      setAdminMsg({type: 'ok', text: `Fixture created for ${evt.name}.`});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.CREATE, `matches/${matchId}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateBracket = async (eventId: string) => {
    if (!user || !canDo('canManageFixtures')) return;
    const evt = scopedEvents.find((e) => e.id === eventId);
    if (!evt) return;
    const approved = registrations.filter((r) => r.eventId === eventId && r.status === 'Approved');
    if (approved.length < 2) {
      setAdminMsg({
        type: 'err',
        text: 'At least 2 Approved registrations are needed to generate a knockout bracket.',
      });
      return;
    }
    const {totalRounds, nodes} = generateKnockoutNodes(approved);
    const bracketId = `brk_${eventId}`;
    try {
      await setDoc(doc(db, 'brackets', bracketId), {
        eventId: evt.id,
        eventName: evt.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
        totalRounds,
        championName: '',
        nodes,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await meetData.refresh();
      setAdminMsg({type: 'ok', text: `Knockout bracket generated for ${evt.name}.`});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.WRITE, `brackets/${bracketId}`),
      });
    }
  };

  const handleAdvanceBracket = async (bracketId: string, slotId: string, winnerName: string) => {
    const brk = meetData.brackets.find((b) => b.id === bracketId);
    if (!brk) return;
    const nodes: BracketNode[] = brk.nodes.map((n) => ({...n}));
    const idx = nodes.findIndex((n) => n.slotId === slotId);
    if (idx === -1) return;
    const target = nodes[idx];
    target.winnerName = winnerName;
    target.scoreLabel = `${actorRole} Verified`;
    let nextChamp = brk.championName;
    if (target.roundIndex + 1 < brk.totalRounds) {
      const nextNode = nodes.find(
        (n) =>
          n.roundIndex === target.roundIndex + 1 &&
          n.matchIndex === Math.floor(target.matchIndex / 2),
      );
      if (nextNode) {
        if (target.matchIndex % 2 === 0) nextNode.participantA = winnerName;
        else nextNode.participantB = winnerName;
      }
    } else {
      nextChamp = winnerName;
    }

    try {
      await updateDoc(doc(db, 'brackets', bracketId), {
        nodes,
        championName: nextChamp,
        updatedAt: serverTimestamp(),
      });
      await meetData.refresh();
      setAdminMsg({type: 'ok', text: `Bracket advanced: ${winnerName} recorded as winner.`});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `brackets/${bracketId}`),
      });
    }
  };

  const handleReviewRegistration = async (reg: Registration, nextStatus: 'Approved' | 'Rejected') => {
    if (!user || !canDo('canApproveRegistrations')) return;
    const note = (reviewNotes[reg.id] || '').trim().slice(0, VALIDATION_LIMITS.ADMIN_NOTE_MAX);
    const actorName = (user.displayName || user.email || actorRole).slice(0, 100);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'registrations', reg.id), {
        status: nextStatus,
        adminNote: note,
        reviewedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      const ntfId = `ntf_reg__${reg.id}__${Date.now()}`;
      batch.set(doc(db, 'notifications', ntfId), {
        recipientUid: reg.studentUid,
        title: `Registration ${nextStatus}: ${reg.eventName}`,
        message: note
          ? `Status updated to ${nextStatus}. Note: ${note}`
          : `Your entry for ${reg.eventName} has been ${nextStatus.toLowerCase()}.`,
        category: 'Registration',
        isRead: false,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });

      if (isMainAdmin || canDo('canReviewAudit')) {
        const audId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        batch.set(doc(db, 'score_audit', audId), {
          scoreId: reg.id,
          matchId: reg.id,
          eventId: reg.eventId,
          action: nextStatus === 'Approved' ? 'REG_APPROVED' : 'REG_REJECTED',
          previousSummary: reg.status,
          newSummary: `${nextStatus}: ${reg.studentName} (${reg.rollNumber})`,
          reason: note || `Registration ${nextStatus.toLowerCase()}`,
          actorUid: user.uid,
          actorName,
          actorRole,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      await loadAdminData();
      setAdminMsg({
        type: 'ok',
        text: `${reg.studentName}'s registration for ${reg.eventName} marked ${nextStatus}.`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `registrations/${reg.id}`),
      });
    }
  };

  const handleReviewStudentProfile = async (
    student: UserProfile,
    nextStatus: 'Approved' | 'Rejected',
  ) => {
    if (!user || !canDo('canApproveRegistrations')) return;
    const note = (reviewNotes[`profile_${student.uid}`] || '')
      .trim()
      .slice(0, VALIDATION_LIMITS.ADMIN_NOTE_MAX);
    const verificationStatus = nextStatus === 'Approved' ? 'Verified' : 'Unverified';
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', student.uid), {
        ...(!student.role ? {role: 'Student'} : {}),
        approvalStatus: nextStatus,
        verificationStatus,
        adminNote: note,
        reviewedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      const ntfId = `ntf_prof__${student.uid}__${Date.now()}`;
      batch.set(doc(db, 'notifications', ntfId), {
        recipientUid: student.uid,
        title: `Student Profile ${nextStatus}`,
        message: note
          ? `Your athlete profile status is now ${nextStatus} (${verificationStatus}). Note: ${note}`
          : `Your athlete profile has been ${nextStatus.toLowerCase()} (${verificationStatus}).`,
        category: 'Account',
        isRead: false,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      await loadAdminData();
      setAdminMsg({
        type: 'ok',
        text: `${student.fullName}'s student profile marked ${nextStatus} (${verificationStatus}).`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `users/${student.uid}`),
      });
    }
  };

  const handleCreateInCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin) return;
    if (!incName.trim() || !incEmail.trim().includes('@') || incEventIds.length === 0) {
      setAdminMsg({
        type: 'err',
        text: 'Enter official name, valid Google email, and select at least one assigned event.',
      });
      return;
    }
    setBusy(true);
    const id = `inc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const expiresAt = Timestamp.fromMillis(getTrustedNowMs() + Number(incHours) * 3600000);
    const actorName = (user.displayName || user.email || 'Admin').slice(0, 100);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'incharge_accounts', id), {
        name: incName.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
        assignedEmail: incEmail.trim().toLowerCase(),
        assignedEventIds: incEventIds.slice(0, VALIDATION_LIMITS.ASSIGNED_EVENTS_MAX),
        assignedMatchIds: incMatchIds.slice(0, 50),
        expiresAt,
        isActive: true,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const audId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'score_audit', audId), {
        scoreId: id,
        matchId: id,
        eventId: incEventIds[0],
        action: 'ACCOUNT_CREATED',
        previousSummary: '',
        newSummary: `In-Charge issued: ${incName.trim()} (${incEmail.trim().toLowerCase()})`,
        reason: `${incHours}h window across ${incEventIds.length} event(s)`,
        actorUid: user.uid,
        actorName,
        actorRole: 'Admin',
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setIncName('');
      setIncEmail('');
      setIncEventIds([]);
      setIncMatchIds([]);
      await Promise.all([loadAdminData(), refreshUserContext()]);
      setAdminMsg({
        type: 'ok',
        text: `Expiring In-Charge account created (${incHours}h window).`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.CREATE, `incharge_accounts/${id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleInCharge = async (acct: InChargeAccount) => {
    if (!user || !isMainAdmin) return;
    const actorName = (user.displayName || user.email || 'Admin').slice(0, 100);
    setBusy(true);
    setAdminMsg(null);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'incharge_accounts', acct.id), {
        isActive: !acct.isActive,
        updatedAt: serverTimestamp(),
      });
      const audId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'score_audit', audId), {
        scoreId: acct.id,
        matchId: acct.id,
        eventId: acct.assignedEventIds[0] || 'system',
        action: 'ACCOUNT_TOGGLED',
        previousSummary: acct.isActive ? 'Active' : 'Revoked',
        newSummary: `${acct.name}: ${!acct.isActive ? 'Activated' : 'Revoked'}`,
        reason: 'Admin account control',
        actorUid: user.uid,
        actorName,
        actorRole: 'Admin',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await Promise.all([loadAdminData(), refreshUserContext()]);
      setAdminMsg({
        type: 'ok',
        text: `In-Charge account ${acct.name} ${!acct.isActive ? 'activated' : 'revoked'}.`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `incharge_accounts/${acct.id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExtendInCharge = async (acct: InChargeAccount) => {
    setBusy(true);
    setAdminMsg(null);
    try {
      await updateDoc(doc(db, 'incharge_accounts', acct.id), {
        expiresAt: Timestamp.fromMillis(
          Math.max(getTrustedNowMs(), acct.expiresAt.toMillis()) + 24 * 3600000,
        ),
        isActive: true,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([loadAdminData(), refreshUserContext()]);
      setAdminMsg({type: 'ok', text: `Extended In-Charge access for ${acct.name} by 24 hours.`});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `incharge_accounts/${acct.id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSubAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin) return;
    if (!subName.trim() || !subEmail.trim().includes('@') || subEventIds.length === 0) {
      setAdminMsg({
        type: 'err',
        text: 'Enter Sub-Admin name, valid Google email, and select at least 1 assigned event.',
      });
      return;
    }
    setBusy(true);
    const id = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'sub_admin_accounts', id), {
        name: subName.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
        assignedEmail: subEmail.trim().toLowerCase(),
        assignedEventIds: subEventIds.slice(0, 30),
        permissions: subPerms,
        isActive: true,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubName('');
      setSubEmail('');
      setSubEventIds([]);
      await Promise.all([loadAdminData(), refreshUserContext()]);
      setAdminMsg({type: 'ok', text: 'Sub-Admin account created and scoped to assigned events.'});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.CREATE, `sub_admin_accounts/${id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSubAdmin = async (acct: SubAdminAccount) => {
    if (!isMainAdmin) return;
    setBusy(true);
    setAdminMsg(null);
    try {
      await updateDoc(doc(db, 'sub_admin_accounts', acct.id), {
        isActive: !acct.isActive,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([loadAdminData(), refreshUserContext()]);
      setAdminMsg({
        type: 'ok',
        text: `Sub-Admin ${acct.name} ${!acct.isActive ? 'activated' : 'deactivated'}.`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `sub_admin_accounts/${acct.id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin) return;
    if (instName.trim().length < 2 || instCode.trim().length < 2) {
      setAdminMsg({type: 'err', text: 'Institution name and code are required.'});
      return;
    }
    setBusy(true);
    const id = `inst_${sanitizeId(instCode.toLowerCase())}_${Date.now().toString().slice(-4)}`;
    try {
      await setDoc(doc(db, 'institutions', id), {
        name: instName.trim().slice(0, 120),
        code: instCode.trim().toUpperCase().slice(0, 24),
        city: instCity.trim().slice(0, 64) || 'Nalgonda',
        isActive: true,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setInstName('');
      setInstCode('');
      await meetData.refresh();
      setAdminMsg({type: 'ok', text: 'Participating institution registered.'});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.CREATE, `institutions/${id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLockOrUnlockScore = async (score: ScoreRecord, lock: boolean) => {
    if (!user || !isMainAdmin) return;
    const auditId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const batch = writeBatch(db);
    batch.update(doc(db, 'scores', score.id), {
      status: lock ? 'Locked' : 'Submitted',
      lockedAt: lock ? serverTimestamp() : null,
      details: {
        ...(score.details ?? {}),
        lastAuditId: auditId,
      },
      lastUpdatedByUid: user.uid,
      lastUpdatedByName: (user.displayName || user.email || 'Admin').slice(0, 100),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'score_audit', auditId), {
      scoreId: score.id,
      matchId: score.matchId,
      eventId: score.eventId,
      action: lock ? 'LOCKED' : 'UNLOCKED',
      previousSummary: `${score.status}: ${score.winnerName || 'No winner'}`,
      newSummary: lock ? 'Locked Final by Admin' : 'Unlocked for review by Admin',
      reason: lock ? 'Official final verification' : 'Re-opened by Admin',
      actorUid: user.uid,
      actorName: (user.displayName || user.email || 'Admin').slice(0, VALIDATION_LIMITS.NAME_MAX),
      actorRole: 'Admin',
      createdAt: serverTimestamp(),
    });
    setBusy(true);
    setAdminMsg(null);
    try {
      await batch.commit();
      await Promise.all([meetData.refresh(), loadAdminData()]);
      setAdminMsg({
        type: 'ok',
        text: lock ? 'Official score locked cleanly.' : 'Score unlocked for correction review.',
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `scores/${score.id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const openAdminCorrectionModal = (sc: ScoreRecord) => {
    setEditingScore(sc);
    setEditScoreA(sc.scoreA);
    setEditScoreB(sc.scoreB);
    setEditMetricLabel(sc.metricLabel);
    setEditDetails(sc.details ?? {});
    setEditHeatEntries(sc.heatEntries ?? []);
    setEditReason('');
  };

  const handleCommitAdminCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin || !editingScore) return;
    if (editReason.trim().length < 5) {
      setAdminMsg({type: 'err', text: 'Provide a clear reason (min 5 chars) for exceptional Admin correction.'});
      return;
    }

    const match = meetData.matches.find((m) => m.id === editingScore.matchId);
    const isHeat = isHeatEngine(editingScore.scoringEngine);
    const rankedHeat = isHeat
      ? sortHeatEntries(editHeatEntries, editingScore.scoringEngine, editingScore.sportKey)
      : [];
    const outcome = isHeat
      ? {
          scoreA: 0,
          scoreB: 0,
          winnerName: rankedHeat[0]?.participantName || '',
          summaryLabel: editMetricLabel,
        }
      : computeSpecializedMatchOutcome(
          editingScore.sportKey,
          editingScore.scoringEngine,
          match?.participantAName || 'Side A',
          match?.participantBName || 'Side B',
          editScoreA,
          editScoreB,
          editDetails,
        );

    const prevSummary = isHeat
      ? editingScore.heatEntries.slice(0, 3).map((h) => `#${h.rank} ${h.participantName}: ${h.displayValue}`).join(' | ') || 'Heat'
      : `${editingScore.scoreA} - ${editingScore.scoreB} (${editingScore.winnerName})`;
    const newSummary = isHeat
      ? rankedHeat.slice(0, 3).map((h) => `#${h.rank} ${h.participantName}: ${h.displayValue}`).join(' | ') || 'Heat'
      : `${outcome.scoreA} - ${outcome.scoreB} (${outcome.winnerName})`;
    const actorName = (user.displayName || user.email || 'Admin').slice(0, 100);

    setBusy(true);
    try {
      const corrId = `cor_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const audId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const cleanedDetails: ScoreDetailsMap = {
        ...cleanScoreDetails(editDetails),
        lastAuditId: audId,
        lastCorrectionId: corrId,
      };
      const batch = writeBatch(db);
      batch.update(doc(db, 'scores', editingScore.id), {
        scoreA: outcome.scoreA,
        scoreB: outcome.scoreB,
        metricLabel: (editMetricLabel || outcome.summaryLabel || '').slice(0, VALIDATION_LIMITS.METRIC_LABEL_MAX),
        details: cleanedDetails,
        heatEntries: rankedHeat.slice(0, 12),
        winnerName: outcome.winnerName.slice(0, 100),
        status: 'Corrected',
        correctionCount: (editingScore.correctionCount ?? 0) + 1,
        submittedAt: editingScore.submittedAt ?? serverTimestamp(),
        lockedAt: editingScore.lockedAt ?? null,
        lastUpdatedByUid: user.uid,
        lastUpdatedByName: actorName,
        updatedAt: serverTimestamp(),
      });

      if (match) {
        batch.update(doc(db, 'matches', match.id), {
          status: 'Completed',
          winnerName: outcome.winnerName.slice(0, 100),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'score_corrections', corrId), {
        scoreId: editingScore.id,
        matchId: editingScore.matchId,
        eventId: editingScore.eventId,
        previousSummary: prevSummary.slice(0, 240),
        newSummary: newSummary.slice(0, 240),
        reason: editReason.trim().slice(0, 300),
        actorUid: user.uid,
        actorName,
        actorRole: 'Admin',
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'score_audit', audId), {
        scoreId: editingScore.id,
        matchId: editingScore.matchId,
        eventId: editingScore.eventId,
        action: 'ADMIN_CORRECTION',
        previousSummary: prevSummary.slice(0, 240),
        newSummary: newSummary.slice(0, 240),
        reason: editReason.trim().slice(0, 300),
        actorUid: user.uid,
        actorName,
        actorRole: 'Admin',
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setEditingScore(null);
      await Promise.all([meetData.refresh(), loadAdminData()]);
      setAdminMsg({type: 'ok', text: 'Exceptional Admin score correction recorded in audit log.'});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `scores/${editingScore.id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResolveAlert = async (alert: AuditAlert, status: 'Acknowledged' | 'Resolved') => {
    if (!user || !canDo('canReviewAudit')) return;
    setBusy(true);
    setAdminMsg(null);
    try {
      await updateDoc(doc(db, 'audit_alerts', alert.id), {
        status,
        resolvedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      await loadAdminData();
      setAdminMsg({type: 'ok', text: `Audit alert marked ${status}.`});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.UPDATE, `audit_alerts/${alert.id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUploadCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canDo('canUploadCertificates')) return;
    const student = certificateStudentOptions.find((s) => s.uid === certStudentUid);
    const evt = scopedEvents.find((x) => x.id === certEventId);
    if (!student || !evt || !certFile) {
      setAdminMsg({
        type: 'err',
        text: 'Select a student, an event, and upload a certificate photo.',
      });
      return;
    }

    setBusy(true);
    setAdminMsg(null);
    try {
      const compressCertificateImage = async (
        file: File,
      ): Promise<{mimeType: string; dataBase64: string}> => {
        const rawUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(file);
        });

        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Invalid image format.'));
            el.src = rawUrl;
          });

          const maxDim = 1600;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return {mimeType: file.type || 'image/jpeg', dataBase64: rawUrl};
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outputMime =
            file.type === 'image/png' && file.size <= 900 * 1024
              ? 'image/png'
              : file.type === 'image/webp'
                ? 'image/webp'
                : 'image/jpeg';
          const compressed = canvas.toDataURL(outputMime, 0.85);
          return {mimeType: outputMime, dataBase64: compressed};
        } catch {
          return {mimeType: file.type || 'image/jpeg', dataBase64: rawUrl};
        }
      };

      const {mimeType, dataBase64} = await compressCertificateImage(certFile);

      const idToken = await user.getIdToken();
      const uploadResp = await fetch('/api/certificates/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          mimeType,
          dataBase64,
        }),
      });

      const uploadJson = (await uploadResp.json()) as {imageUrl?: string; error?: string};
      if (!uploadResp.ok || !uploadJson.imageUrl) {
        throw new Error(uploadJson.error || 'Server upload failed.');
      }

      const certId = `cert_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const batch = writeBatch(db);
      batch.set(doc(db, 'certificates', certId), {
        studentUid: student.uid,
        studentName: student.fullName.slice(0, VALIDATION_LIMITS.NAME_MAX),
        rollNumber: student.rollNumber.slice(0, VALIDATION_LIMITS.ROLL_MAX),
        eventId: evt.id,
        eventName: evt.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
        sportName: evt.sportName.slice(0, VALIDATION_LIMITS.SPORT_NAME_MAX),
        position: certPosition,
        imageUrl: uploadJson.imageUrl,
        awardedDate: certDate,
        uploadedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const ntfId = `ntf_cert__${certId}`;
      batch.set(doc(db, 'notifications', ntfId), {
        recipientUid: student.uid,
        title: `Certificate Awarded: ${certPosition} — ${evt.name}`,
        message: `Your ${certPosition} certificate photo for ${evt.name} is now available in Achievements.`,
        category: 'Result',
        isRead: false,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setCertFile(null);
      await loadAdminData();
      setAdminMsg({
        type: 'ok',
        text: `Certificate photo published to ${student.fullName}'s Achievements dashboard.`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: error instanceof Error ? error.message : 'Failed to upload certificate.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCertificate = async (certId: string) => {
    if (!isMainAdmin) return;
    try {
      await deleteDoc(doc(db, 'certificates', certId));
      await loadAdminData();
      setAdminMsg({type: 'ok', text: 'Certificate removed.'});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.DELETE, `certificates/${certId}`),
      });
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin) return;
    if (notifTitle.trim().length < 2 || notifMessage.trim().length < 2) {
      setAdminMsg({type: 'err', text: 'Title and message are required.'});
      return;
    }
    setBusy(true);
    const id = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'notifications', id), {
        recipientUid: notifRecipient,
        title: notifTitle.trim().slice(0, 120),
        message: notifMessage.trim().slice(0, 400),
        category: notifCategory,
        isRead: false,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setNotifTitle('');
      setNotifMessage('');
      setAdminMsg({
        type: 'ok',
        text:
          notifRecipient === 'ALL'
            ? 'Meet-wide broadcast announcement sent.'
            : 'Targeted student notification sent.',
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.CREATE, `notifications/${id}`),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin) return;
    setBusy(true);
    const actorName = (user.displayName || user.email || 'Admin').slice(0, 100);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'app_settings', 'default'), {
        meetTitle: setMeetTitle.trim().slice(0, 120),
        institutionName: setInstitution.trim().slice(0, 120),
        correctionWindowMinutes: Math.max(5, Math.min(180, Number(setCorrWindow) || 45)),
        allowPublicRegistration: setAllowReg,
        bannerAnnouncement: setBanner.trim().slice(0, 240),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      const audId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'score_audit', audId), {
        scoreId: 'default',
        matchId: 'default',
        eventId: 'system',
        action: 'SETTINGS_UPDATED',
        previousSummary: '',
        newSummary: `Settings saved: ${setMeetTitle.trim()} (Window ${setCorrWindow}m)`,
        reason: 'Platform settings updated',
        actorUid: user.uid,
        actorName,
        actorRole: 'Admin',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await Promise.all([meetData.refresh(), loadAdminData()]);
      setAdminMsg({type: 'ok', text: 'Platform settings saved and logged to audit trail.'});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: reportFirestoreActionError(error, OperationType.WRITE, 'app_settings/default'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setAdminMsg({type: 'ok', text: `Copied ${label} to clipboard.`});
    } catch {
      setAdminMsg({type: 'err', text: `Clipboard blocked by browser. Copy manually: ${value}`});
    }
  };

  const handleConnectGitHub = async () => {
    if (!isMainAdmin) return;
    setGhBusy(true);
    setAdminMsg(null);
    try {
      const resp = await fetch('/api/auth/url', {credentials: 'include'});
      const data = (await resp.json()) as {url?: string; error?: string};
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Could not initialize GitHub OAuth URL.');
      }
      const popup = window.open(data.url, 'isports_github_oauth', 'width=600,height=720');
      if (!popup) {
        throw new Error(
          'Browser blocked the GitHub sign-in popup. Enable popups for this site and retry.',
        );
      }
      oauthPopupRef.current = popup;
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: error instanceof Error ? error.message : 'Unable to start GitHub connection.',
      });
    } finally {
      setGhBusy(false);
    }
  };

  const handleDisconnectGitHub = async () => {
    setGhBusy(true);
    setAdminMsg(null);
    try {
      const resp = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      if (!resp.ok) {
        throw new Error('Could not disconnect GitHub session.');
      }
      setGhPushResult(null);
      await fetchGitHubStatus();
      setAdminMsg({type: 'ok', text: 'GitHub session disconnected.'});
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: error instanceof Error ? error.message : 'Failed to disconnect GitHub.',
      });
    } finally {
      setGhBusy(false);
    }
  };

  const handlePushPrivateGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin) return;
    const cleanName = ghRepoName.trim() || 'isports-platform';
    setGhBusy(true);
    setAdminMsg(null);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/github/push-private', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          repoName: cleanName,
          description: ghRepoDesc.trim(),
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        fullName?: string;
        repoUrl?: string;
        branch?: string;
        filesCount?: number;
        commitSha?: string;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.repoUrl) {
        throw new Error(data.error || 'Failed to push iSPORTS to private GitHub repository.');
      }
      setGhPushResult({
        fullName: data.fullName || cleanName,
        repoUrl: data.repoUrl,
        branch: data.branch || 'main',
        filesCount: data.filesCount || 0,
        commitSha: data.commitSha || '',
      });
      setAdminMsg({
        type: 'ok',
        text: `Pushed ${data.filesCount ?? 0} files in Private mode to ${data.fullName || cleanName}.`,
      });
    } catch (error) {
      setAdminMsg({
        type: 'err',
        text: error instanceof Error ? error.message : 'GitHub private repository push failed.',
      });
    } finally {
      setGhBusy(false);
    }
  };

  const pendingRegistrations = useMemo(
    () => registrations.filter((r) => r.status === 'Pending'),
    [registrations],
  );
  const openAlerts = useMemo(
    () => alerts.filter((a) => a.status === 'Open'),
    [alerts],
  );
  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return audits;
    return audits.filter(
      (a) =>
        a.action.toLowerCase().includes(q) ||
        a.newSummary.toLowerCase().includes(q) ||
        a.actorName.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q),
    );
  }, [audits, auditSearch]);

  const activeReport = useMemo(
    () =>
      buildReportTable(reportKind, {
        events: scopedEvents,
        registrations,
        matches: meetData.matches,
        scores: meetData.scores,
        audits,
        inChargeAccounts,
      }),
    [reportKind, scopedEvents, registrations, meetData.matches, meetData.scores, audits, inChargeAccounts],
  );

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
        Verifying administrator permissions...
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800 flex flex-col justify-between min-h-[340px]">
            <ResilientPhoto
              src={APP_IMAGES.heroArena}
              alt="Collegiate sports stadium"
              className="absolute inset-0 w-full h-full object-cover opacity-40"
              fallbackTitle="Admin & Sub-Admin Console"
            />
            <div className="relative z-10 bg-gradient-to-t from-slate-950 via-slate-950/75 to-indigo-950/60 p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={APP_IMAGES.campusCrest}
                  alt="Collegiate athletic crest"
                  className="w-12 h-12 rounded-xl object-cover border border-white/20"
                />
                <div>
                  <p className="text-xs font-semibold text-indigo-300">Admin &amp; Sub-Admin Console</p>
                  <p className="text-sm font-bold text-white">Meet Administration</p>
                </div>
              </div>

              <div className="my-6">
                <h1 className="font-display-athletic text-4xl font-bold text-white tracking-tight leading-tight">
                  Meet Governance, Audit &amp; Brackets
                </h1>
              </div>

              <div className="space-y-2 text-xs text-slate-200 pt-4 border-t border-white/15">
                <p>
                  Configure sports, approve entries, manage brackets, sync schedules to Google Calendar, archive reports to Drive, and resolve audit alerts.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <PortalAuthCard
              initialRole="admin"
              initialMode="login"
              allowRoleSwitch={true}
              navigate={navigate}
            />
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-red-200 rounded-xl p-8 space-y-4">
          <Shield className="w-7 h-7 text-red-600" />
          <h1 className="text-2xl font-bold text-slate-900">Administrator Access Required</h1>
          <p className="text-sm text-slate-600">
            The signed-in account (<span className="font-mono">{user.email}</span>) does not hold Main Admin or active Sub-Admin privileges.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/student/dashboard')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Student Portal
            </button>
            <button
              type="button"
              onClick={() => navigate('/incharge/login')}
              className="px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200"
            >
              Scoring In-Charge
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allTabs: Array<{id: AdminTab; label: string; show: boolean}> = [
    {id: 'overview', label: 'Overview', show: true},
    {id: 'sports', label: 'Sports', show: isMainAdmin},
    {id: 'events', label: 'Events & Brackets', show: canDo('canManageEvents') || canDo('canManageFixtures')},
    {id: 'registrations', label: `Approvals (${pendingRegistrations.length})`, show: canDo('canApproveRegistrations')},
    {id: 'incharge', label: 'In-Charge', show: isMainAdmin},
    {id: 'subadmins', label: 'Sub-Admins', show: isMainAdmin},
    {id: 'institutions', label: 'Institutions', show: isMainAdmin},
    {id: 'audit', label: `Audit (${openAlerts.length})`, show: isMainAdmin || canDo('canReviewAudit')},
    {id: 'certificates', label: 'Certificates', show: canDo('canUploadCertificates')},
    {id: 'notifications', label: 'Broadcasts', show: isMainAdmin},
    {id: 'reports', label: 'Reports', show: true},
    {id: 'workspace', label: 'Calendar & Drive', show: true},
    {id: 'settings', label: 'Settings', show: isMainAdmin},
  ];
  const tabs = allTabs.filter((t) => t.show);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Indigo & Stadium Navy Governance Header */}
      <section className="print:hidden relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800">
        <ResilientPhoto
          src={APP_IMAGES.heroArena}
          alt="Campus sports stadium"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
          fallbackTitle="Sports Meet Control Center"
        />
        <div className="relative z-10 bg-gradient-to-r from-slate-950/95 via-indigo-950/90 to-slate-950/90 p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src={APP_IMAGES.campusCrest}
                alt="Collegiate athletic crest"
                className="w-12 h-12 rounded-xl object-cover border border-white/20 shrink-0"
              />
              <div>
                <p className="text-xs font-semibold text-indigo-300">
                  {isMainAdmin ? 'Main Administrator Console' : 'Scoped Sub-Administrator Desk'}
                </p>
                <h1 className="mt-0.5 text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  Sports Meet Control Center
                </h1>
                <p className="mt-0.5 text-sm text-slate-300">
                  Signed in as {actorRole} ({user.email})
                  {!isMainAdmin && subAdminAccount
                    ? ` · Scoped to ${subAdminAccount.assignedEventIds.length} event(s)`
                    : ''}
                </p>
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-900/90 border border-white/15 rounded-lg overflow-x-auto max-w-full">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-indigo-500 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {adminMsg && (
        <div
          className={`print:hidden rounded-lg border p-4 text-sm font-medium flex items-center justify-between ${
            adminMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{adminMsg.text}</span>
          <button type="button" onClick={() => setAdminMsg(null)} aria-label="Dismiss message">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="h-1 bg-indigo-700" />
              <div className="p-5">
                <p className="text-xs text-indigo-700 font-semibold">Sports Catalogue</p>
                <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                  {meetData.sports.length}
                </p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="h-1 bg-emerald-600" />
              <div className="p-5">
                <p className="text-xs text-emerald-700 font-semibold">Managed Events</p>
                <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                  {scopedEvents.length}
                </p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="h-1 bg-amber-500" />
              <div className="p-5">
                <p className="text-xs text-amber-700 font-semibold">Pending Approvals</p>
                <p className="mt-2 font-mono text-3xl font-bold text-amber-700 tabular-nums">
                  {loadingAdmin ? '—' : pendingRegistrations.length}
                </p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="h-1 bg-rose-600" />
              <div className="p-5">
                <p className="text-xs text-rose-700 font-semibold">Open Audit Alerts</p>
                <p className="mt-2 font-mono text-3xl font-bold text-rose-700 tabular-nums">
                  {loadingAdmin ? '—' : openAlerts.length}
                </p>
              </div>
            </div>
          </div>

          {isMainAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Quick Meet Setup</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Populate starter Polytechnic Meet data (institution, Athletics Track, Volleyball, Kabaddi, 3 events, and 2 fixtures) in one batch.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLoadSampleMeet()}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {busy ? 'Loading...' : 'Load Sample Polytechnic Meet'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Sports Catalogue (Main Admin) */}
      {activeTab === 'sports' && isMainAdmin && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {SPECIALIZED_SPORT_PROFILES.length} Indian Scoring Manual (V2) Sport Profiles Ready
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Populate Track &amp; Field Athletics, Indigenous Indian Games (Kabaddi, Kho-Kho, Mallakhamb, Yogasana, Lagori, Gilli-Danda), Combat &amp; Martial Arts, Team Sports, Racquet &amp; Net, Indoor Mind Sports, Aquatics, Shooting, Archery &amp; Strength disciplines with governing bodies &amp; point values.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLoadAllManualSports()}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              Populate All {SPECIALIZED_SPORT_PROFILES.length} Manual V2 Sports
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleCreateSport}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h2 className="text-xl font-bold text-slate-900">Add Custom Sport</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sport / Event Name</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.SPORT_NAME_MAX}
                  value={sportName}
                  onChange={(e) => setSportName(e.target.value)}
                  placeholder="e.g. Sepak Takraw"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={sportCategory}
                    onChange={(e) => setSportCategory(e.target.value as SportCategory)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {SPORT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Core Scoring Engine
                  </label>
                  <select
                    value={sportEngine}
                    onChange={(e) => setSportEngine(e.target.value as ScoringEngine)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {Object.entries(SCORING_ENGINE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Indian Governing Body
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={sportGovBody}
                    onChange={(e) => setSportGovBody(e.target.value)}
                    placeholder="e.g. STFI / ISTAF"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Scoring System Label
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    value={sportScoringLabel}
                    onChange={(e) => setSportScoringLabel(e.target.value)}
                    placeholder="e.g. Set-Based (Best of 3)"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Min Squad</label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={teamMin}
                    onChange={(e) => setTeamMin(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Squad</label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={teamMax}
                    onChange={(e) => setTeamMax(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Rule Ver</label>
                  <input
                    type="text"
                    maxLength={24}
                    value={ruleVersion}
                    onChange={(e) => setRuleVersion(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Short Summary</label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.DESC_MAX}
                  value={sportDesc}
                  onChange={(e) => setSportDesc(e.target.value)}
                  placeholder="One-line format summary..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Detailed Scoring Rules &amp; Point Values
                </label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION_LIMITS.RULES_MAX}
                  value={sportDetailedRules}
                  onChange={(e) => setSportDetailedRules(e.target.value)}
                  placeholder="Point values, halves/sets, penalties, and win conditions..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Real Match Example
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={sportMatchExample}
                    onChange={(e) => setSportMatchExample(e.target.value)}
                    placeholder="e.g. 21-15, 21-18"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tie-Break Rule
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={sportTieBreakerRule}
                    onChange={(e) => setSportTieBreakerRule(e.target.value)}
                    placeholder="e.g. Golden point / sudden death"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
              >
                Add Sport
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-xl font-bold text-slate-900">
                  Configured Sports ({meetData.sports.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
                {meetData.sports.map((s) => {
                  const prof = getSportProfile(s.sportKey, s.defaultScoringEngine);
                  return (
                    <div key={s.id} className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-bold text-slate-900">{s.name}</p>
                        <span className="text-[11px] font-mono text-slate-500 shrink-0">
                          Squad {s.teamSizeMin}–{s.teamSizeMax} · {s.ruleVersion || 'V2'}
                        </span>
                      </div>
                      <p className="text-xs text-blue-700 font-medium">
                        {s.governingBody || prof.governingBody} ·{' '}
                        {s.scoringSystemLabel || prof.scoringSystemLabel} (
                        {SCORING_ENGINE_LABELS[s.defaultScoringEngine].shortName})
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {s.detailedRules || s.description || prof.detailedRules}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Events, Fixtures & Brackets */}
      {activeTab === 'events' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {canDo('canManageEvents') && (
              <form
                onSubmit={handleCreateEvent}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <h2 className="text-xl font-bold text-slate-900">Publish New Event</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Event Name
                    </label>
                    <input
                      type="text"
                      required
                      value={eventName}
                      onChange={(e) => setEventName(e.target.value)}
                      placeholder="e.g. Men's Long Jump Finals"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  {meetData.sports.length === 0 && (
                    <div className="sm:col-span-2 bg-amber-50 border border-amber-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-amber-900 font-medium">
                        No sports in the catalogue yet. Load the Indian Scoring Manual V2 sports before publishing an event.
                      </p>
                      {isMainAdmin && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleLoadAllManualSports()}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60"
                        >
                          Populate Manual V2 Sports
                        </button>
                      )}
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Sport</label>
                    <select
                      value={eventSportId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setEventSportId(id);
                        const found = meetData.sports.find((s) => s.id === id);
                        if (found) {
                          setEventEngine(found.defaultScoringEngine);
                          const prof = getSportProfile(found.sportKey, found.defaultScoringEngine);
                          setEventRules(found.detailedRules || prof.detailedRules);
                        }
                      }}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {meetData.sports.length === 0 && <option value="">No sports configured</option>}
                      {meetData.sports.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Scoring Engine (Fixed)
                    </label>
                    <select
                      value={eventEngine}
                      onChange={(e) => setEventEngine(e.target.value as ScoringEngine)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {Object.entries(SCORING_ENGINE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Competition Level
                    </label>
                    <select
                      value={competitionLevel}
                      onChange={(e) => setCompetitionLevel(e.target.value as CompetitionLevel)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Mandal">Mandal / Block Level</option>
                      <option value="District">District &amp; School (SGFI)</option>
                      <option value="College">College / Intra-Dept</option>
                      <option value="Inter-Polytechnic">Inter-Polytechnic</option>
                      <option value="State">State &amp; University (AIU)</option>
                      <option value="National">National / Khelo India</option>
                      <option value="International">International / Olympic</option>
                      <option value="Open">Open</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      SGFI Age Division
                    </label>
                    <select
                      value={ageDivision}
                      onChange={(e) => {
                        const div = e.target.value as AgeDivision;
                        setAgeDivision(div);
                        const preset = SGFI_AGE_DIVISIONS.find((p) => p.division === div);
                        if (preset) {
                          setMinAge(preset.minAge);
                          setMaxAge(preset.maxAge);
                        }
                      }}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {SGFI_AGE_DIVISIONS.map((d) => (
                        <option key={d.division} value={d.division}>
                          {d.division} ({d.minAge}–{d.maxAge} yrs)
                        </option>
                      ))}
                      <option value="Custom">Custom Age Bounds</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-600">
                    <strong className="text-slate-800">
                      {COMPETITION_LEVEL_GUIDE[competitionLevel].title}:
                    </strong>{' '}
                    {COMPETITION_LEVEL_GUIDE[competitionLevel].governingBodies} ·{' '}
                    {COMPETITION_LEVEL_GUIDE[competitionLevel].formatAndTiebreakers}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Gender Category
                    </label>
                    <select
                      value={genderCategory}
                      onChange={(e) => setGenderCategory(e.target.value as GenderCategory)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Open">Open</option>
                      <option value="Men">Men</option>
                      <option value="Women">Women</option>
                      <option value="Mixed">Mixed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tournament Format
                    </label>
                    <select
                      value={tournamentFormat}
                      onChange={(e) => setTournamentFormat(e.target.value as TournamentFormat)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Knockout">Knockout</option>
                      <option value="League">League</option>
                      <option value="Round Robin">Round Robin</option>
                      <option value="League-cum-Knockout">League-cum-Knockout</option>
                      <option value="Multi-Round">Multi-Round</option>
                      <option value="Finals">Finals</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Host Institution
                    </label>
                    <input
                      type="text"
                      value={eventInstitution}
                      onChange={(e) => setEventInstitution(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Event Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={eventDateStr}
                      onChange={(e) => setEventDateStr(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Registration Deadline
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={eventDeadlineStr}
                      onChange={(e) => setEventDeadlineStr(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Min Age</label>
                    <input
                      type="number"
                      min={10}
                      max={50}
                      value={minAge}
                      onChange={(e) => setMinAge(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Max Age</label>
                    <input
                      type="number"
                      min={10}
                      max={60}
                      value={maxAge}
                      onChange={(e) => setMaxAge(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Entry Type
                    </label>
                    <select
                      value={regType}
                      onChange={(e) => setRegType(e.target.value as RegistrationType)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Individual">Individual</option>
                      <option value="Team">Team</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Max Entries
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={500}
                      value={maxParticipants}
                      onChange={(e) => setMaxParticipants(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Venue</label>
                    <input
                      type="text"
                      required
                      value={eventVenue}
                      onChange={(e) => setEventVenue(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Summary Description
                    </label>
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.EVENT_DESC_MAX}
                      value={eventDesc}
                      onChange={(e) => setEventDesc(e.target.value)}
                      placeholder="Short meet description..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Event Rules
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={eventRules}
                      onChange={(e) => setEventRules(e.target.value)}
                      placeholder="Age rules, scoring format, and reporting time..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
                >
                  Publish Event
                </button>
              </form>
            )}

            {canDo('canManageFixtures') && (
              <form
                onSubmit={handleCreateFixture}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <h2 className="text-xl font-bold text-slate-900">Schedule Match / Heat Fixture</h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Event</label>
                  <select
                    value={fixtureEventId}
                    onChange={(e) => setFixtureEventId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {scopedEvents.map((evt) => (
                      <option key={evt.id} value={evt.id}>
                        {evt.name} ({evt.scoringEngine})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Round / Heat
                    </label>
                    <input
                      type="text"
                      required
                      value={fixtureRound}
                      onChange={(e) => setFixtureRound(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Match #
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={fixtureNumber}
                      onChange={(e) => setFixtureNumber(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isHeatEngine(
                      scopedEvents.find((x) => x.id === fixtureEventId)?.scoringEngine || 'POINTS',
                    )
                      ? 'Heat Title (e.g. Heat 1 — Final)'
                      : 'Competitor A / Team A'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fixtureCompA}
                    onChange={(e) => setFixtureCompA(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                {isHeatEngine(
                  scopedEvents.find((x) => x.id === fixtureEventId)?.scoringEngine || 'POINTS',
                ) ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Lane / Field Participants (comma-separated, max 12)
                    </label>
                    <input
                      type="text"
                      value={fixtureHeatList}
                      onChange={(e) => setFixtureHeatList(e.target.value)}
                      placeholder="e.g. Athlete A, Athlete B, Athlete C"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Competitor B / Team B
                    </label>
                    <input
                      type="text"
                      required
                      value={fixtureCompB}
                      onChange={(e) => setFixtureCompB(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Venue</label>
                  <input
                    type="text"
                    required
                    value={fixtureVenue}
                    onChange={(e) => setFixtureVenue(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || scopedEvents.length === 0}
                  className="w-full py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60"
                >
                  Create Fixture
                </button>
              </form>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900">Published Events &amp; Draws</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {scopedEvents.map((evt) => {
                const prof = getSportProfile(evt.sportKey, evt.scoringEngine);
                return (
                  <div
                    key={evt.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-base font-bold text-slate-900">{evt.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {evt.sportName} · {evt.scoringSystemLabel || prof.scoringSystemLabel} ·{' '}
                        {evt.competitionLevel}
                        {evt.ageDivision ? ` (${evt.ageDivision})` : ''} · {evt.genderCategory} ·{' '}
                        {evt.tournamentFormat} · Ages {evt.minAge}–{evt.maxAge}
                      </p>
                      <p className="text-[11px] font-medium text-blue-700 mt-0.5">
                        Indian Governing Body: {evt.governingBody || prof.governingBody}
                      </p>
                    </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Status for ${evt.name}`}
                      value={evt.status}
                      onChange={(e) =>
                        void handleUpdateEventStatus(evt.id, e.target.value as EventStatus)
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Open">Open</option>
                      <option value="Live">Live</option>
                      <option value="Completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        void handleTogglePublishResults(evt.id, evt.name, !evt.resultsPublished)
                      }
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                        evt.resultsPublished
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {evt.resultsPublished ? 'Results Published' : 'Publish Results'}
                    </button>
                    {canDo('canManageFixtures') && (
                      <button
                        type="button"
                        onClick={() => void handleGenerateBracket(evt.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        Generate Bracket
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          {meetData.brackets
            .filter((b) => isMainAdmin || subAssignedEvents.has(b.eventId))
            .map((brk) => (
              <BracketView
                key={brk.id}
                bracket={brk}
                canEdit={canDo('canManageFixtures')}
                onSelectWinner={(slotId, winner) => void handleAdvanceBracket(brk.id, slotId, winner)}
              />
            ))}
        </div>
      )}

      {/* TAB 4: Registrations Queue */}
      {activeTab === 'registrations' && canDo('canApproveRegistrations') && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900">Student Profile Verification Queue</h2>
              <p className="text-xs text-slate-500">
                New student accounts start as Pending / Unverified and must be approved before registering for events.
              </p>
            </div>
            {students.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-600">
                No student profiles submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {students.map((st) => {
                  const status = st.approvalStatus || 'Pending';
                  const verified = st.verificationStatus || 'Unverified';
                  return (
                    <div
                      key={st.uid}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-800">{st.role || 'Student'}</span>
                          <span>·</span>
                          <span
                            className={`font-bold ${
                              status === 'Approved'
                                ? 'text-emerald-700'
                                : status === 'Rejected'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {status} ({verified})
                          </span>
                        </div>
                        <p className="mt-1 text-base font-bold text-slate-900">
                          {st.fullName} ({st.rollNumber})
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {st.email} · {st.department} · {st.gender} · Age: {st.age} yrs
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          placeholder="Verification note..."
                          value={reviewNotes[`profile_${st.uid}`] ?? st.adminNote ?? ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({
                              ...prev,
                              [`profile_${st.uid}`]: e.target.value,
                            }))
                          }
                          className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg w-44"
                        />
                        <button
                          type="button"
                          onClick={() => void handleReviewStudentProfile(st, 'Approved')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewStudentProfile(st, 'Rejected')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-xl font-bold text-slate-900">Student Registrations Queue</h2>
            <p className="text-xs text-slate-500">
              Approving or rejecting notifies the student and logs the decision to the audit trail.
            </p>
          </div>
          {registrations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              No student registrations found.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {registrations.map((reg) => (
                <div
                  key={reg.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-800">{reg.eventName}</span>
                      <span>·</span>
                      <span>{reg.registrationType}</span>
                      <span>·</span>
                      <span
                        className={`font-bold ${
                          reg.status === 'Approved'
                            ? 'text-emerald-700'
                            : reg.status === 'Rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {reg.status}
                      </span>
                    </div>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      {reg.teamName ? `${reg.teamName} — ` : ''}
                      {reg.studentName} ({reg.rollNumber})
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {reg.department} · Verified Age: {reg.studentAge} yrs
                      {reg.teamMembers.length > 0 ? ` · Roster: ${reg.teamMembers.join(', ')}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Optional note..."
                      value={reviewNotes[reg.id] ?? reg.adminNote}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({...prev, [reg.id]: e.target.value}))
                      }
                      className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg w-44"
                    />
                    <button
                      type="button"
                      onClick={() => void handleReviewRegistration(reg, 'Approved')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReviewRegistration(reg, 'Rejected')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>
      )}

      {/* TAB 5: Expiring Scoring In-Charge Accounts (Main Admin) */}
      {activeTab === 'incharge' && isMainAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateInCharge}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-blue-700" />
              <h2 className="text-xl font-bold text-slate-900">Create In-Charge Account</h2>
            </div>
            <p className="text-xs text-slate-600">
              Scope officials by assigned events and optionally by specific matches. Access expires automatically after the scheduled window.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Official Name
              </label>
              <input
                type="text"
                required
                value={incName}
                onChange={(e) => setIncName(e.target.value)}
                placeholder="e.g. Coach Ramesh"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Google Email
              </label>
              <input
                type="email"
                required
                value={incEmail}
                onChange={(e) => setIncEmail(e.target.value)}
                placeholder="e.g. official@gmail.com"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Access Window (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={720}
                value={incHours}
                onChange={(e) => setIncHours(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Assign Events</p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-3">
                {meetData.events.map((evt) => (
                  <label key={evt.id} className="flex items-center gap-2 text-xs text-slate-800">
                    <input
                      type="checkbox"
                      checked={incEventIds.includes(evt.id)}
                      onChange={(e) =>
                        setIncEventIds((prev) =>
                          e.target.checked ? [...prev, evt.id] : prev.filter((x) => x !== evt.id),
                        )
                      }
                    />
                    <span>{evt.name}</span>
                  </label>
                ))}
              </div>
            </div>
            {incEventIds.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1">
                  Optional Match Scope (leave unchecked to allow all matches in assigned events)
                </p>
                <div className="space-y-1.5 max-h-32 overflow-y-auto border border-slate-200 rounded-lg p-3">
                  {meetData.matches
                    .filter((m) => incEventIds.includes(m.eventId))
                    .map((m) => (
                      <label key={m.id} className="flex items-center gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={incMatchIds.includes(m.id)}
                          onChange={(e) =>
                            setIncMatchIds((prev) =>
                              e.target.checked ? [...prev, m.id] : prev.filter((x) => x !== m.id),
                            )
                          }
                        />
                        <span>
                          #{m.matchNumber} {m.roundName}: {m.participantAName}
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              Issue Expiring Account
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900">
                In-Charge Accounts ({inChargeAccounts.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {inChargeAccounts.map((acct) => {
                const expired = acct.expiresAt.toMillis() <= getTrustedNowMs();
                return (
                  <div
                    key={acct.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-base font-bold text-slate-900">{acct.name}</p>
                      <p className="text-xs font-mono text-slate-600">{acct.assignedEmail}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Events: {acct.assignedEventIds.length} · Matches:{' '}
                        {acct.assignedMatchIds?.length ? acct.assignedMatchIds.length : 'All'} ·
                        Expires:{' '}
                        <span className="font-mono">
                          {formatDateTime(acct.expiresAt.toMillis())}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold mr-2 ${
                          !acct.isActive || expired ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {!acct.isActive ? 'Revoked' : expired ? 'Expired' : 'Active'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleExtendInCharge(acct)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200"
                      >
                        +24h
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleInCharge(acct)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                      >
                        {acct.isActive ? 'Revoke' : 'Activate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: Sub-Admins (Main Admin) */}
      {activeTab === 'subadmins' && isMainAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateSubAdmin}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-blue-700" />
              <h2 className="text-xl font-bold text-slate-900">Assign Sub-Administrator</h2>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g. Faculty Coordinator"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Google Email
              </label>
              <input
                type="email"
                required
                value={subEmail}
                onChange={(e) => setSubEmail(e.target.value)}
                placeholder="coordinator@gmail.com"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Granular Permissions</p>
              <div className="space-y-1.5 text-xs text-slate-800">
                {(
                  [
                    ['canManageEvents', 'Manage assigned events'],
                    ['canApproveRegistrations', 'Approve / Reject registrations'],
                    ['canManageFixtures', 'Create fixtures & advance brackets'],
                    ['canReviewAudit', 'Review event audit logs & alerts'],
                    ['canUploadCertificates', 'Upload winner certificate photos'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={subPerms[key]}
                      onChange={(e) =>
                        setSubPerms((prev) => ({...prev, [key]: e.target.checked}))
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Scoped Events</p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-3">
                {meetData.events.map((evt) => (
                  <label key={evt.id} className="flex items-center gap-2 text-xs text-slate-800">
                    <input
                      type="checkbox"
                      checked={subEventIds.includes(evt.id)}
                      onChange={(e) =>
                        setSubEventIds((prev) =>
                          e.target.checked ? [...prev, evt.id] : prev.filter((x) => x !== evt.id),
                        )
                      }
                    />
                    <span>{evt.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              Create Sub-Admin
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900">
                Configured Sub-Admins ({subAdmins.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {subAdmins.map((sa) => (
                <div
                  key={sa.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-base font-bold text-slate-900">{sa.name}</p>
                    <p className="text-xs font-mono text-slate-600">{sa.assignedEmail}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Events: {sa.assignedEventIds.length} · Perms:{' '}
                      {Object.entries(sa.permissions)
                        .filter(([, v]) => v)
                        .map(([k]) => k.replace('can', ''))
                        .join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleSubAdmin(sa)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                      sa.isActive
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'bg-emerald-700 text-white hover:bg-emerald-800'
                    }`}
                  >
                    {sa.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: Institutions (Main Admin) */}
      {activeTab === 'institutions' && isMainAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateInstitution}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-700" />
              <h2 className="text-xl font-bold text-slate-900">Add Participating Institution</h2>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Institution Name
              </label>
              <input
                type="text"
                required
                value={instName}
                onChange={(e) => setInstName(e.target.value)}
                placeholder="e.g. Govt. Polytechnic, Suryapet"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Code</label>
                <input
                  type="text"
                  required
                  value={instCode}
                  onChange={(e) => setInstCode(e.target.value)}
                  placeholder="GPT-SRY"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  required
                  value={instCity}
                  onChange={(e) => setInstCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              Register Institution
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900">
                Participating Institutions ({meetData.institutions.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {meetData.institutions.map((inst) => (
                <div key={inst.id} className="p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-mono font-semibold text-blue-700">{inst.code}</p>
                    <p className="text-base font-bold text-slate-900">{inst.name}</p>
                    <p className="text-xs text-slate-500">{inst.city}</p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">
                    {inst.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: Audit Trail, Alerts, Locking & Exceptional Corrections */}
      {activeTab === 'audit' && (isMainAdmin || canDo('canReviewAudit')) && (
        <div className="space-y-8">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              <h2 className="text-xl font-bold text-slate-900">Audit Alerts ({alerts.length})</h2>
            </div>
            {alerts.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                No post-submission score corrections or anomaly alerts detected.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {alerts.map((al) => (
                  <div
                    key={al.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs font-semibold text-red-700">
                        {al.alertType} · Severity: {al.severity} · Status: {al.status}
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{al.message}</p>
                      <p className="mt-1 text-xs font-mono text-slate-500">
                        Triggered by {al.triggeredByName} ·{' '}
                        {al.createdAt ? formatDateTime(al.createdAt.toMillis()) : ''}
                      </p>
                    </div>
                    {al.status !== 'Resolved' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleResolveAlert(al, 'Acknowledged')}
                          className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200"
                        >
                          Acknowledge
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResolveAlert(al, 'Resolved')}
                          className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800"
                        >
                          Resolve
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {isMainAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-xl font-bold text-slate-900">
                  Score Verification, Locking &amp; Exceptional Admin Corrections
                </h2>
              </div>
              {meetData.scores.length === 0 ? (
                <div className="p-6 text-sm text-slate-600">No scores recorded yet.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {meetData.scores.map((sc) => {
                    const match = meetData.matches.find((m) => m.id === sc.matchId);
                    return (
                      <div
                        key={sc.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-xs text-slate-500">
                            {match?.eventName || sc.eventId} · {match?.roundName || sc.matchId}
                          </p>
                          <p className="mt-1 text-base font-bold text-slate-900">
                            {match
                              ? isHeatEngine(sc.scoringEngine)
                                ? match.participantAName
                                : `${match.participantAName} (${sc.scoreA}) vs ${match.participantBName} (${sc.scoreB})`
                              : sc.matchId}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Status: <span className="font-semibold">{sc.status}</span> · Corrections:{' '}
                            {sc.correctionCount ?? 0} · Winner:{' '}
                            <span className="font-semibold">{sc.winnerName || 'Pending'}</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openAdminCorrectionModal(sc)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 rounded-lg hover:bg-amber-100"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Admin Override
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleLockOrUnlockScore(sc, sc.status !== 'Locked')}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg ${
                              sc.status === 'Locked'
                                ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                                : 'bg-emerald-700 text-white hover:bg-emerald-800'
                            }`}
                          >
                            {sc.status === 'Locked' ? (
                              <>
                                <Unlock className="w-3.5 h-3.5" />
                                Unlock Score
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                Lock Final Score
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500 font-medium">Draft Scores</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {meetData.scores.filter((s) => s.status === 'Draft').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500 font-medium">Submitted</p>
              <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
                {meetData.scores.filter((s) => s.status === 'Submitted').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500 font-medium">Corrected</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {meetData.scores.filter((s) => s.status === 'Corrected').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500 font-medium">Locked / Auto-Locked</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {meetData.scores.filter((s) => isScoreEffectivelyLocked(s)).length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-xl font-bold text-slate-900">Immutable Score &amp; Governance Audit Log</h2>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Filter action, actor, reason..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg w-56"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const payload = filteredAudits.map((a) => ({
                      id: a.id,
                      action: a.action,
                      eventId: a.eventId,
                      matchId: a.matchId,
                      previousSummary: a.previousSummary,
                      newSummary: a.newSummary,
                      reason: a.reason,
                      actorName: a.actorName,
                      actorRole: a.actorRole,
                      timestamp: a.createdAt?.toMillis?.()
                        ? new Date(a.createdAt.toMillis()).toISOString()
                        : null,
                    }));
                    const blob = new Blob([JSON.stringify(payload, null, 2)], {
                      type: 'application/json;charset=utf-8;',
                    });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `iSPORTS_audit_${new Date().toISOString().slice(0, 10)}.json`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
              </div>
            </div>
            {filteredAudits.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">No matching audit entries.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Action</th>
                      <th className="px-5 py-3">Change / Summary</th>
                      <th className="px-5 py-3">Actor</th>
                      <th className="px-5 py-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAudits.map((aud) => (
                      <tr key={aud.id}>
                        <td className="px-5 py-3 font-semibold text-slate-900">{aud.action}</td>
                        <td className="px-5 py-3 text-slate-700">
                          <div>{aud.newSummary}</div>
                          {aud.reason && (
                            <div className="text-amber-800 mt-0.5">Reason: {aud.reason}</div>
                          )}
                        </td>
                        <td className="px-5 py-3 text-slate-600">
                          {aud.actorName} ({aud.actorRole})
                        </td>
                        <td className="px-5 py-3 font-mono text-slate-500 tabular-nums">
                          {aud.createdAt ? formatDateTime(aud.createdAt.toMillis()) : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 9: Winner Certificates Upload */}
      {activeTab === 'certificates' && canDo('canUploadCertificates') && (
        <div className="space-y-8">
          <form
            onSubmit={handleUploadCertificate}
            className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4"
          >
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-600" />
              <h2 className="text-xl font-bold text-slate-900">
                Upload Winner Certificate Photo
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              Upload a photo of the physical winner certificate and publish it straight to the winning student&apos;s Achievements portal.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Winning Student
                </label>
                <select
                  required
                  value={certStudentUid}
                  onChange={(e) => setCertStudentUid(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {certificateStudentOptions.length === 0 && (
                    <option value="">No registered students found yet</option>
                  )}
                  {certificateStudentOptions.map((st) => (
                    <option key={st.uid} value={st.uid}>
                      {st.fullName} ({st.rollNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Event</label>
                <select
                  required
                  value={certEventId}
                  onChange={(e) => setCertEventId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {scopedEvents.map((evt) => (
                    <option key={evt.id} value={evt.id}>
                      {evt.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Position</label>
                <select
                  value={certPosition}
                  onChange={(e) => setCertPosition(e.target.value as CertificatePosition)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="1st Place">1st Place</option>
                  <option value="2nd Place">2nd Place</option>
                  <option value="3rd Place">3rd Place</option>
                  <option value="Participation">Participation</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Awarded Date
                </label>
                <input
                  type="date"
                  required
                  value={certDate}
                  onChange={(e) => setCertDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Certificate Photo (JPEG, PNG, WebP · max 4 MB)
                </label>
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setCertFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy || certificateStudentOptions.length === 0 || scopedEvents.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {busy ? 'Uploading...' : 'Upload & Publish Certificate'}
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {certificates.map((cert) => (
              <div key={cert.id} className="space-y-2">
                <CertificatePreview certificate={cert} />
                {isMainAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteCertificate(cert.id)}
                    className="text-xs font-semibold text-red-700 hover:underline"
                  >
                    Remove Certificate
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 10: Notifications Broadcast (Main Admin) */}
      {activeTab === 'notifications' && isMainAdmin && (
        <form
          onSubmit={handleSendNotification}
          className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4"
        >
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-700" />
            <h2 className="text-xl font-bold text-slate-900">Send Meet Notification</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Recipient</label>
              <select
                value={notifRecipient}
                onChange={(e) => setNotifRecipient(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="ALL">All Athletes &amp; Visitors (Broadcast)</option>
                {students.map((st) => (
                  <option key={st.uid} value={st.uid}>
                    {st.fullName} ({st.rollNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={notifCategory}
                onChange={(e) => setNotifCategory(e.target.value as NotificationCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Announcement">Announcement</option>
                <option value="Match">Match Update</option>
                <option value="Result">Result Update</option>
                <option value="Registration">Registration</option>
                <option value="Account">Account</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
            <input
              type="text"
              required
              maxLength={120}
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              placeholder="e.g. Reporting time updated for 100m Heats"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
            <textarea
              rows={3}
              required
              maxLength={400}
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              placeholder="Details for athletes and officials..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
          >
            Publish Notification
          </button>
        </form>
      )}

      {/* TAB 11: CSV & Print/PDF Reports */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="print:hidden bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <FileText className="w-5 h-5 text-blue-700 shrink-0" />
              <select
                aria-label="Select official report"
                value={reportKind}
                onChange={(e) => setReportKind(e.target.value as ReportKind)}
                className="px-3.5 py-2 text-sm font-medium border border-slate-200 rounded-lg bg-white"
              >
                <option value="events">1. Event Report</option>
                <option value="registrations">2. Registration List</option>
                <option value="participants">3. Approved Participants List</option>
                <option value="schedules">4. Match Schedules</option>
                <option value="scores">5. Official Score Sheets</option>
                <option value="results">6. Event Standings &amp; Results</option>
                <option value="medals">7. Gold / Silver / Bronze Medal Table</option>
                <option value="audit">8. Audit Trail Report</option>
                <option value="incharge">9. In-Charge Activity Report</option>
              </select>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportReportCsv(activeReport, reportKind)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200">
              <p className="text-xs font-semibold text-blue-700">
                iSPORTS Official Meet Report · {setInstitution}
              </p>
              <h2 className="text-2xl font-bold text-slate-900 mt-1">{activeReport.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{activeReport.subtitle}</p>
            </div>
            {activeReport.rows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-600">
                No rows available for this report yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <tr>
                      {activeReport.columns.map((col) => (
                        <th key={col} className="px-4 py-3 whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeReport.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-4 py-2.5 text-slate-800">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: Google Calendar & Drive Workspace */}
      {activeTab === 'workspace' && (
        <GoogleWorkspaceHub
          meetData={meetData}
          mode="admin"
          defaultEvents={scopedEvents}
        />
      )}

      {/* TAB 12: Platform Settings, GitHub Private Repo & Google Cloud Domain Deployment */}
      {activeTab === 'settings' && isMainAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-blue-700" />
              <h2 className="text-xl font-bold text-slate-900">Meet Settings &amp; Banner</h2>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Meet Title</label>
              <input
                type="text"
                required
                maxLength={120}
                value={setMeetTitle}
                onChange={(e) => setSetMeetTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Host Institution Name
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={setInstitution}
                onChange={(e) => setSetInstitution(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correction Window Display (Mins, server limit 45m)
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={setCorrWindow}
                  onChange={(e) => setSetCorrWindow(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={setAllowReg}
                    onChange={(e) => setSetAllowReg(e.target.checked)}
                  />
                  Allow Student Registrations
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Public Announcement Banner (optional)
              </label>
              <input
                type="text"
                maxLength={240}
                value={setBanner}
                onChange={(e) => setSetBanner(e.target.value)}
                placeholder="e.g. Track reporting starts at 8:00 AM at Main Ground."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              Save Meet Settings
            </button>
          </form>

          <div className="lg:col-span-6 space-y-6">
            {/* GitHub Private Repository Integration */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <GitBranch className="w-5 h-5 text-slate-900" />
                  <h2 className="text-xl font-bold text-slate-900">
                    GitHub Private Repository Push
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchGitHubStatus()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>

              <p className="text-xs text-slate-600">
                Connect your GitHub account via OAuth 2.0 and push the complete iSPORTS codebase into a strictly <strong>Private</strong> repository. Environment secrets, node_modules, and build artifacts are excluded automatically.
              </p>

              {ghStatus && !ghStatus.configured && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 space-y-2 text-xs text-amber-900">
                  <p className="font-bold">GitHub OAuth App Secrets Required</p>
                  <p>
                    Add{' '}
                    <code className="font-mono bg-white px-1 py-0.5 rounded border border-amber-200">
                      GITHUB_CLIENT_ID
                    </code>{' '}
                    and{' '}
                    <code className="font-mono bg-white px-1 py-0.5 rounded border border-amber-200">
                      GITHUB_CLIENT_SECRET
                    </code>{' '}
                    in AI Studio <strong>Settings &gt; Secrets</strong>, then register this Authorization Callback URL in your GitHub OAuth App:
                  </p>
                  <div className="flex items-center gap-2 bg-white border border-amber-200 rounded-lg p-2">
                    <code className="font-mono text-[11px] break-all flex-1 text-slate-900">
                      {ghStatus.callbackUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyValue(ghStatus.callbackUrl, 'Callback URL')}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-slate-100 text-slate-800 rounded hover:bg-slate-200 shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                  </div>
                </div>
              )}

              {ghStatus?.connected && ghStatus.user ? (
                <form onSubmit={handlePushPrivateGitHub} className="space-y-4">
                  <div className="flex items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      {ghStatus.user.avatarUrl && (
                        <img
                          src={ghStatus.user.avatarUrl}
                          alt={ghStatus.user.login}
                          className="w-9 h-9 rounded-full border border-emerald-300"
                        />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-emerald-800">Connected GitHub Account</p>
                        <p className="text-sm font-bold text-slate-900 font-mono">
                          @{ghStatus.user.login}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={ghBusy}
                      onClick={() => void handleDisconnectGitHub()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-60"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Disconnect
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Private Repository Name
                    </label>
                    <input
                      type="text"
                      required
                      value={ghRepoName}
                      onChange={(e) => setGhRepoName(e.target.value)}
                      pattern="[a-zA-Z0-9._-]{1,100}"
                      placeholder="isports-platform"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Repository Description
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={ghRepoDesc}
                      onChange={(e) => setGhRepoDesc(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={ghBusy}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {ghBusy ? 'Pushing files cleanly to Private Repo...' : 'Create & Push Private GitHub Repository'}
                  </button>

                  {ghPushResult && (
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                      <p className="font-bold text-emerald-800">
                        Private Snapshot Pushed ({ghPushResult.filesCount} files on branch{' '}
                        <span className="font-mono">{ghPushResult.branch}</span>)
                      </p>
                      <p className="font-mono text-[11px] text-slate-600 break-all">
                        Commit: {ghPushResult.commitSha}
                      </p>
                      <a
                        href={ghPushResult.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
                      >
                        Open Private Repository ({ghPushResult.fullName})
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </form>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={ghBusy}
                    onClick={() => void handleConnectGitHub()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60"
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    {ghBusy ? 'Opening GitHub...' : 'Connect GitHub Account'}
                  </button>
                  {ghStatus && (
                    <p className="text-[11px] text-slate-500">
                      Callback Endpoint:{' '}
                      <span className="font-mono break-all">{ghStatus.callbackUrl}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Google Cloud Deployment & Custom Domain Guide */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-indigo-700" />
                <h2 className="text-xl font-bold text-slate-900">
                  Google Cloud &amp; Custom Domain (www.isports.indian.in)
                </h2>
              </div>
              <p className="text-xs text-slate-600">
                Production server entry (<code className="font-mono">node server.ts</code>), SPA build output (<code className="font-mono">dist/</code>), and <code className="font-mono">/api/health</code> are configured cleanly for Google Cloud Run.
              </p>
              <ol className="space-y-2 text-xs text-slate-700 list-decimal list-inside">
                <li>
                  Click <strong>Deploy</strong> (Cloud Run) in AI Studio to publish the live container.
                </li>
                <li>
                  In Google Cloud Console &gt; <strong>Cloud Run &gt; Domain Mappings</strong>, map{' '}
                  <code className="font-mono font-semibold text-slate-900">www.isports.indian.in</code> to the deployed service.
                </li>
                <li>
                  At your DNS registrar for <code className="font-mono">indian.in</code> (or subdomain{' '}
                  <code className="font-mono">isports.indian.in</code>), add a{' '}
                  <strong>CNAME</strong> record for host <code className="font-mono">www</code> pointing to{' '}
                  <code className="font-mono font-semibold text-slate-900">ghs.googlehosted.com</code>.
                </li>
                <li>
                  Add <code className="font-mono">www.isports.indian.in</code> to Firebase Authentication &gt; Authorized Domains so Google Sign-In works on your live custom domain.
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Exceptional Admin Score Correction Modal */}
      {editingScore && isMainAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCommitAdminCorrection}
            className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 space-y-5 my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs font-semibold text-amber-700">
                  Exceptional Administrator Override
                </p>
                <h3 className="text-xl font-bold text-slate-900">
                  Correct Official Score ({editingScore.matchId})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingScore(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <SpecializedScoringEditor
              sportKey={editingScore.sportKey}
              scoringEngine={editingScore.scoringEngine}
              competitionLevel={
                meetData.events.find((e) => e.id === editingScore.eventId)?.competitionLevel
              }
              participantA={
                meetData.matches.find((m) => m.id === editingScore.matchId)?.participantAName ||
                'Participant A'
              }
              participantB={
                meetData.matches.find((m) => m.id === editingScore.matchId)?.participantBName ||
                'Participant B'
              }
              scoreA={editScoreA}
              scoreB={editScoreB}
              metricLabel={editMetricLabel}
              details={editDetails}
              heatEntries={editHeatEntries}
              onChangeScoreA={setEditScoreA}
              onChangeScoreB={setEditScoreB}
              onChangeMetricLabel={setEditMetricLabel}
              onChangeDetails={setEditDetails}
              onChangeHeatEntries={setEditHeatEntries}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mandatory Audit Reason (min 5 characters)
              </label>
              <input
                type="text"
                required
                minLength={5}
                maxLength={300}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Reason for post-window or locked score override..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingScore(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-700 rounded-lg hover:bg-amber-800 disabled:opacity-60"
              >
                Commit Admin Correction
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Admin Feedback Toast for long multi-tab views */}
      {adminMsg && (
        <div
          role="status"
          className={`print:hidden fixed bottom-5 right-5 z-40 max-w-md rounded-xl border shadow-lg px-4 py-3 text-xs font-semibold flex items-center gap-3 ${
            adminMsg.type === 'ok'
              ? 'bg-emerald-900 border-emerald-700 text-white'
              : 'bg-red-900 border-red-700 text-white'
          }`}
        >
          <span className="flex-1">{adminMsg.text}</span>
          <button
            type="button"
            onClick={() => setAdminMsg(null)}
            aria-label="Dismiss toast"
            className="p-1 rounded hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
