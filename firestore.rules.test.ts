/**
 * Comprehensive iSPORTS Firestore Security Rules Emulator Test Suite
 *
 * Run against the real Firebase Firestore Emulator:
 *   firebase emulators:exec --only firestore --project demo-isports-rules-test "npx tsx --test firestore.rules.test.ts"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {after, before, beforeEach, describe, it} from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actorRole: 'anonymous' | 'studentA' | 'inchargeExpired' | 'inchargeOtherEvent' | 'admin';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {id: 1, name: 'Shadow Field & Self-Approval on Registration', collection: 'registrations', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 2, name: 'Admin Privilege Escalation', collection: 'admins', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 3, name: 'Spoofed Student UID on Registration', collection: 'registrations', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 4, name: 'Ineligible Age Bypass', collection: 'registrations', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 5, name: 'Past-Deadline Registration', collection: 'registrations', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 6, name: 'PII Blanket Read on Users', collection: 'users', operation: 'list', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 7, name: 'Certificate Snooping on Another Student', collection: 'certificates', operation: 'get', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 8, name: 'Student Certificate Forgery', collection: 'certificates', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 9, name: 'Expired In-Charge Score Write', collection: 'scores', operation: 'update', actorRole: 'inchargeExpired', expectedResult: 'PERMISSION_DENIED'},
  {id: 10, name: 'Unassigned Event Score Hijack', collection: 'scores', operation: 'create', actorRole: 'inchargeOtherEvent', expectedResult: 'PERMISSION_DENIED'},
  {id: 11, name: 'Locked Score Tampering by In-Charge', collection: 'scores', operation: 'update', actorRole: 'inchargeOtherEvent', expectedResult: 'PERMISSION_DENIED'},
  {id: 12, name: 'Immutable Score Audit Deletion or Update', collection: 'score_audit', operation: 'delete', actorRole: 'admin', expectedResult: 'PERMISSION_DENIED'},
  {id: 13, name: 'Student Self-Assigned Admin Role on Profile Create', collection: 'users', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 14, name: 'Student Self-Approval on Profile Create', collection: 'users', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 15, name: 'Cross-User Student Profile Modification', collection: 'users', operation: 'update', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 16, name: 'Student Elevating Role or Approval Status on Profile Update', collection: 'users', operation: 'update', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
  {id: 17, name: 'Pending Student Attempting Event Registration', collection: 'registrations', operation: 'create', actorRole: 'studentA', expectedResult: 'PERMISSION_DENIED'},
];

const PROJECT_ID = 'demo-isports-rules-test';
const ADMIN_UID = 'admin_uid';
const ADMIN_EMAIL = 'barlashiva725@gmail.com';
const SUB_ADMIN_UID = 'subadmin_uid';
const SUB_ADMIN_EMAIL = 'subadmin@college.edu';
const INCHARGE_UID = 'incharge_uid';
const INCHARGE_EMAIL = 'incharge@college.edu';
const EXPIRED_INC_UID = 'incharge_expired_uid';
const EXPIRED_INC_EMAIL = 'expired.inc@college.edu';
const STUDENT_A_UID = 'student_a';
const STUDENT_A_EMAIL = 'student.a@college.edu';
const STUDENT_B_UID = 'student_b';
const STUDENT_B_EMAIL = 'student.b@college.edu';
const STUDENT_PENDING_UID = 'student_pending';
const STUDENT_PENDING_EMAIL = 'student.pending@college.edu';
const STUDENT_LEGACY_UID = 'student_legacy';
const STUDENT_LEGACY_EMAIL = 'student.legacy@college.edu';
const STUDENT_NEW_UID = 'student_new';
const STUDENT_NEW_EMAIL = 'student.new@college.edu';

const nowMs = () => Date.now();
const futureTs = (hoursFromNow: number) => Timestamp.fromMillis(nowMs() + hoursFromNow * 3600 * 1000);
const pastTs = (minutesAgo: number) => Timestamp.fromMillis(nowMs() - minutesAgo * 60 * 1000);

function baseStudentProfile(uid: string, email: string, overrides: Record<string, unknown> = {}) {
  return {
    uid,
    email,
    fullName: 'Test Athlete',
    rollNumber: 'CS2026-01',
    dob: '2006-05-10',
    age: 20,
    department: 'CSE',
    institutionName: 'GPC Nalgonda',
    gender: 'Male',
    phone: '9876543210',
    role: 'Student',
    approvalStatus: 'Pending',
    verificationStatus: 'Unverified',
    reviewedBy: '',
    adminNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

let testEnv: RulesTestEnvironment;

function ctx(uid: string, email: string, emailVerified = true) {
  return testEnv.authenticatedContext(uid, {email, email_verified: emailVerified}).firestore();
}

before(async () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (adminCtx) => {
    const db = adminCtx.firestore();

    await setDoc(doc(db, 'sports', 'sport_kabaddi'), {
      sportKey: 'kabaddi',
      name: 'Kabaddi',
      category: 'Indigenous & Traditional Indian Games',
      defaultScoringEngine: 'POINTS',
      teamSizeMin: 7,
      teamSizeMax: 12,
      description: 'Standard Kabaddi',
      ruleVersion: 'v1',
      isActive: true,
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'events', 'evt_assigned'), {
      name: 'Assigned Event',
      sportId: 'sport_kabaddi',
      sportKey: 'kabaddi',
      sportName: 'Kabaddi',
      institutionName: 'GPC Nalgonda',
      description: 'Open championship',
      competitionLevel: 'College',
      genderCategory: 'Open',
      tournamentFormat: 'Knockout',
      eventDate: futureTs(48),
      venue: 'Main Ground',
      rules: 'Standard rules apply',
      minAge: 16,
      maxAge: 25,
      registrationDeadline: futureTs(24),
      registrationType: 'Individual',
      scoringEngine: 'POINTS',
      status: 'Open',
      resultsPublished: false,
      maxParticipants: 64,
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'events', 'evt_other'), {
      name: 'Other Event',
      sportId: 'sport_kabaddi',
      sportKey: 'kabaddi',
      sportName: 'Kabaddi',
      institutionName: 'GPC Nalgonda',
      description: 'Unassigned championship',
      competitionLevel: 'College',
      genderCategory: 'Open',
      tournamentFormat: 'Knockout',
      eventDate: futureTs(48),
      venue: 'Court B',
      rules: 'Standard rules apply',
      minAge: 16,
      maxAge: 25,
      registrationDeadline: futureTs(24),
      registrationType: 'Individual',
      scoringEngine: 'POINTS',
      status: 'Open',
      resultsPublished: false,
      maxParticipants: 64,
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'events', 'evt_closed'), {
      name: 'Closed Event',
      sportId: 'sport_kabaddi',
      sportKey: 'kabaddi',
      sportName: 'Kabaddi',
      institutionName: 'GPC Nalgonda',
      description: 'Deadline passed',
      competitionLevel: 'College',
      genderCategory: 'Open',
      tournamentFormat: 'Knockout',
      eventDate: futureTs(48),
      venue: 'Court C',
      rules: 'Standard rules apply',
      minAge: 16,
      maxAge: 25,
      registrationDeadline: pastTs(60),
      registrationType: 'Individual',
      scoringEngine: 'POINTS',
      status: 'Open',
      resultsPublished: false,
      maxParticipants: 64,
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'matches', 'match_assigned'), {
      eventId: 'evt_assigned',
      eventName: 'Assigned Event',
      sportKey: 'kabaddi',
      roundName: 'Quarterfinal',
      matchNumber: 1,
      scoringEngine: 'POINTS',
      participantAName: 'Team Alpha',
      participantBName: 'Team Beta',
      heatParticipants: [],
      scheduledAt: futureTs(30),
      venue: 'Main Ground',
      status: 'Scheduled',
      winnerName: '',
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'matches', 'match_unassigned'), {
      eventId: 'evt_assigned',
      eventName: 'Assigned Event',
      sportKey: 'kabaddi',
      roundName: 'Quarterfinal',
      matchNumber: 2,
      scoringEngine: 'POINTS',
      participantAName: 'Team Gamma',
      participantBName: 'Team Delta',
      heatParticipants: [],
      scheduledAt: futureTs(31),
      venue: 'Main Ground',
      status: 'Scheduled',
      winnerName: '',
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'matches', 'match_other'), {
      eventId: 'evt_other',
      eventName: 'Other Event',
      sportKey: 'kabaddi',
      roundName: 'Final',
      matchNumber: 1,
      scoringEngine: 'POINTS',
      participantAName: 'Team X',
      participantBName: 'Team Y',
      heatParticipants: [],
      scheduledAt: futureTs(32),
      venue: 'Court B',
      status: 'Scheduled',
      winnerName: '',
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'users', STUDENT_A_UID), {
      ...baseStudentProfile(STUDENT_A_UID, STUDENT_A_EMAIL, {
        approvalStatus: 'Approved',
        verificationStatus: 'Verified',
        reviewedBy: ADMIN_UID,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }),
    });

    await setDoc(doc(db, 'users', STUDENT_B_UID), {
      ...baseStudentProfile(STUDENT_B_UID, STUDENT_B_EMAIL, {
        approvalStatus: 'Approved',
        verificationStatus: 'Verified',
        reviewedBy: ADMIN_UID,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }),
    });

    await setDoc(doc(db, 'users', STUDENT_PENDING_UID), {
      ...baseStudentProfile(STUDENT_PENDING_UID, STUDENT_PENDING_EMAIL, {
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }),
    });

    // Legacy 12-field student profile (no role/approvalStatus/verificationStatus/reviewedBy/adminNote)
    await setDoc(doc(db, 'users', STUDENT_LEGACY_UID), {
      uid: STUDENT_LEGACY_UID,
      email: STUDENT_LEGACY_EMAIL,
      fullName: 'Legacy Student',
      rollNumber: 'EC2024-12',
      dob: '2005-03-14',
      age: 21,
      department: 'ECE',
      institutionName: 'GPC Nalgonda',
      gender: 'Female',
      phone: '9988776655',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    // Sub-admin assigned strictly to evt_assigned
    await setDoc(doc(db, 'sub_admin_accounts', 'sub_acct_1'), {
      name: 'Event Sub-Admin',
      assignedEmail: SUB_ADMIN_EMAIL,
      assignedEventIds: ['evt_assigned'],
      permissions: {
        canManageEvents: true,
        canApproveRegistrations: true,
        canManageFixtures: true,
        canReviewAudit: true,
        canUploadCertificates: true,
      },
      isActive: true,
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'sub_admin_bindings', SUB_ADMIN_UID), {
      uid: SUB_ADMIN_UID,
      accountId: 'sub_acct_1',
      email: SUB_ADMIN_EMAIL,
      createdAt: Timestamp.now(),
    });

    // Active In-Charge assigned strictly to evt_assigned / match_assigned
    await setDoc(doc(db, 'incharge_accounts', 'inc_acct_active'), {
      name: 'Active Official',
      assignedEmail: INCHARGE_EMAIL,
      assignedEventIds: ['evt_assigned'],
      assignedMatchIds: ['match_assigned'],
      expiresAt: futureTs(12),
      isActive: true,
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'incharge_bindings', INCHARGE_UID), {
      uid: INCHARGE_UID,
      accountId: 'inc_acct_active',
      email: INCHARGE_EMAIL,
      createdAt: Timestamp.now(),
    });

    // Expired In-Charge
    await setDoc(doc(db, 'incharge_accounts', 'inc_acct_expired'), {
      name: 'Expired Official',
      assignedEmail: EXPIRED_INC_EMAIL,
      assignedEventIds: ['evt_assigned'],
      assignedMatchIds: ['match_assigned'],
      expiresAt: pastTs(30),
      isActive: true,
      createdBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'incharge_bindings', EXPIRED_INC_UID), {
      uid: EXPIRED_INC_UID,
      accountId: 'inc_acct_expired',
      email: EXPIRED_INC_EMAIL,
      createdAt: Timestamp.now(),
    });

    // Seed registrations
    await setDoc(doc(db, 'registrations', `evt_assigned_${STUDENT_A_UID}`), {
      eventId: 'evt_assigned',
      eventName: 'Assigned Event',
      studentUid: STUDENT_A_UID,
      studentName: 'Test Athlete',
      rollNumber: 'CS2026-01',
      studentAge: 20,
      department: 'CSE',
      registrationType: 'Individual',
      teamName: '',
      teamMembers: [],
      status: 'Pending',
      adminNote: '',
      reviewedBy: '',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'registrations', `evt_other_${STUDENT_B_UID}`), {
      eventId: 'evt_other',
      eventName: 'Other Event',
      studentUid: STUDENT_B_UID,
      studentName: 'Other Athlete',
      rollNumber: 'ME2026-02',
      studentAge: 20,
      department: 'MECH',
      registrationType: 'Individual',
      teamName: '',
      teamMembers: [],
      status: 'Pending',
      adminNote: '',
      reviewedBy: '',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    // Seed certificates
    await setDoc(doc(db, 'certificates', 'cert_b'), {
      studentUid: STUDENT_B_UID,
      studentName: 'Other Athlete',
      rollNumber: 'ME2026-02',
      eventId: 'evt_other',
      eventName: 'Other Event',
      sportName: 'Kabaddi',
      position: '1st Place',
      imageUrl: '/api/uploads/cert_b.jpg',
      awardedDate: '2026-12-19',
      uploadedBy: ADMIN_UID,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    // Seed scores & immutable audit doc
    await setDoc(doc(db, 'score_audit', 'aud_seed_1'), {
      scoreId: 'match_assigned',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'SUBMITTED',
      previousSummary: '',
      newSummary: '20 - 15 (Team Alpha)',
      reason: '',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'scores', 'score_submitted_fresh'), {
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      sportKey: 'kabaddi',
      scoringEngine: 'POINTS',
      scoreA: 20,
      scoreB: 15,
      metricLabel: '20 - 15',
      details: {lastAuditId: 'aud_seed_1'},
      heatEntries: [],
      winnerName: 'Team Alpha',
      status: 'Submitted',
      correctionCount: 0,
      submittedAt: pastTs(10),
      lockedAt: null,
      lastUpdatedByUid: INCHARGE_UID,
      lastUpdatedByName: 'Active Official',
      createdAt: pastTs(20),
      updatedAt: pastTs(10),
    });

    await setDoc(doc(db, 'scores', 'score_submitted_expired'), {
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      sportKey: 'kabaddi',
      scoringEngine: 'POINTS',
      scoreA: 18,
      scoreB: 14,
      metricLabel: '18 - 14',
      details: {lastAuditId: 'aud_seed_1'},
      heatEntries: [],
      winnerName: 'Team Alpha',
      status: 'Submitted',
      correctionCount: 0,
      submittedAt: pastTs(60),
      lockedAt: null,
      lastUpdatedByUid: INCHARGE_UID,
      lastUpdatedByName: 'Active Official',
      createdAt: pastTs(70),
      updatedAt: pastTs(60),
    });

    await setDoc(doc(db, 'scores', 'score_locked'), {
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      sportKey: 'kabaddi',
      scoringEngine: 'POINTS',
      scoreA: 30,
      scoreB: 22,
      metricLabel: '30 - 22',
      details: {lastAuditId: 'aud_seed_1'},
      heatEntries: [],
      winnerName: 'Team Alpha',
      status: 'Locked',
      correctionCount: 0,
      submittedAt: pastTs(90),
      lockedAt: pastTs(50),
      lastUpdatedByUid: ADMIN_UID,
      lastUpdatedByName: 'Admin',
      createdAt: pastTs(100),
      updatedAt: pastTs(50),
    });

    await setDoc(doc(db, 'audit_alerts', 'alert_assigned'), {
      eventId: 'evt_assigned',
      matchId: 'match_assigned',
      scoreId: 'score_submitted_fresh',
      alertType: 'POST_SUBMIT_CORRECTION',
      severity: 'High',
      message: 'Sample alert for assigned event',
      triggeredByUid: INCHARGE_UID,
      triggeredByName: 'Active Official',
      status: 'Open',
      resolvedBy: '',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  });
});

describe('1. Unauthenticated & Email Verification Spoofing', () => {
  it('allows public reads on catalog/schedule collections and denies private collections', async () => {
    const anon = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDocs(collection(anon, 'sports')));
    await assertSucceeds(getDocs(collection(anon, 'events')));
    await assertSucceeds(getDocs(collection(anon, 'matches')));
    await assertSucceeds(getDocs(collection(anon, 'scores')));

    await assertFails(getDocs(collection(anon, 'users')));
    await assertFails(getDocs(collection(anon, 'registrations')));
    await assertFails(getDocs(collection(anon, 'certificates')));
    await assertFails(getDocs(collection(anon, 'score_audit')));
    await assertFails(getDocs(collection(anon, 'score_corrections')));
    await assertFails(getDocs(collection(anon, 'audit_alerts')));
    await assertFails(getDocs(collection(anon, 'sub_admin_accounts')));
    await assertFails(getDocs(collection(anon, 'incharge_accounts')));
    await assertFails(
      setDoc(doc(anon, 'users', 'anon_uid'), baseStudentProfile('anon_uid', 'a@b.com')),
    );
  });

  it('denies unverified admin email spoofing', async () => {
    const spoofed = ctx('spoof_admin', ADMIN_EMAIL, false);
    await assertFails(getDocs(collection(spoofed, 'users')));
    await assertFails(
      setDoc(doc(spoofed, 'admins', 'spoof_admin'), {
        uid: 'spoof_admin',
        email: ADMIN_EMAIL,
        name: 'Spoofer',
        grantedBy: 'spoof_admin',
        createdAt: serverTimestamp(),
      }),
    );
  });
});

describe('2. Student Onboarding, Approval & Protected Fields', () => {
  it('allows first-time student profile creation with Student/Pending/Unverified', async () => {
    const db = ctx(STUDENT_NEW_UID, STUDENT_NEW_EMAIL);
    await assertSucceeds(
      setDoc(doc(db, 'users', STUDENT_NEW_UID), baseStudentProfile(STUDENT_NEW_UID, STUDENT_NEW_EMAIL)),
    );
  });

  it('blocks self-assigned Admin role and self-approval on create', async () => {
    const db = ctx(STUDENT_NEW_UID, STUDENT_NEW_EMAIL);
    await assertFails(
      setDoc(
        doc(db, 'users', STUDENT_NEW_UID),
        baseStudentProfile(STUDENT_NEW_UID, STUDENT_NEW_EMAIL, {role: 'Admin'}),
      ),
    );
    await assertFails(
      setDoc(
        doc(db, 'users', STUDENT_NEW_UID),
        baseStudentProfile(STUDENT_NEW_UID, STUDENT_NEW_EMAIL, {
          approvalStatus: 'Approved',
          verificationStatus: 'Verified',
        }),
      ),
    );
  });

  it('allows owner to edit ordinary fields and blocks cross-user edits and role/approval elevation', async () => {
    const dbA = ctx(STUDENT_A_UID, STUDENT_A_EMAIL);
    await assertSucceeds(
      updateDoc(doc(dbA, 'users', STUDENT_A_UID), {
        fullName: 'Updated Athlete Name',
        phone: '9123456789',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(dbA, 'users', STUDENT_B_UID), {
        fullName: 'Tampered Name',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(dbA, 'users', STUDENT_A_UID), {
        role: 'SubAdmin',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(dbA, 'users', STUDENT_PENDING_UID), {
        approvalStatus: 'Approved',
        verificationStatus: 'Verified',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(getDocs(collection(dbA, 'users')));
  });

  it('supports secure one-time legacy profile backfill and blocks elevated backfill', async () => {
    const db = ctx(STUDENT_LEGACY_UID, STUDENT_LEGACY_EMAIL);
    await assertFails(
      updateDoc(doc(db, 'users', STUDENT_LEGACY_UID), {
        role: 'Student',
        approvalStatus: 'Approved',
        verificationStatus: 'Verified',
        reviewedBy: '',
        adminNote: '',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', STUDENT_LEGACY_UID), {
        role: 'Student',
        approvalStatus: 'Pending',
        verificationStatus: 'Unverified',
        reviewedBy: '',
        adminNote: '',
        updatedAt: serverTimestamp(),
      }),
    );
    // Once backfilled, owner cannot change approvalStatus
    await assertFails(
      updateDoc(doc(db, 'users', STUDENT_LEGACY_UID), {
        approvalStatus: 'Approved',
        verificationStatus: 'Verified',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('allows authorized Admin and Sub-Admin to approve legacy and pending profiles', async () => {
    const adminDb = ctx(ADMIN_UID, ADMIN_EMAIL);
    await assertSucceeds(
      updateDoc(doc(adminDb, 'users', STUDENT_LEGACY_UID), {
        role: 'Student',
        approvalStatus: 'Approved',
        verificationStatus: 'Verified',
        reviewedBy: ADMIN_UID,
        adminNote: 'ID verified',
        updatedAt: serverTimestamp(),
      }),
    );

    const subDb = ctx(SUB_ADMIN_UID, SUB_ADMIN_EMAIL);
    const batch = writeBatch(subDb);
    batch.update(doc(subDb, 'users', STUDENT_PENDING_UID), {
      approvalStatus: 'Approved',
      verificationStatus: 'Verified',
      reviewedBy: SUB_ADMIN_UID,
      adminNote: 'Verified at desk',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(subDb, 'notifications', `ntf_prof__${STUDENT_PENDING_UID}__1700000000001`), {
      recipientUid: STUDENT_PENDING_UID,
      title: 'Student Profile Approved',
      message: 'Your athlete profile has been approved (Verified).',
      category: 'Account',
      isRead: false,
      createdBy: SUB_ADMIN_UID,
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());
  });
});

describe('3. Registrations, Certificates & Query Compatibility', () => {
  it('blocks pending student registration, shadow fields, spoofed UID, bad age, and past deadline', async () => {
    const pendingDb = ctx(STUDENT_PENDING_UID, STUDENT_PENDING_EMAIL);
    await assertFails(
      setDoc(doc(pendingDb, 'registrations', `evt_assigned_${STUDENT_PENDING_UID}`), {
        eventId: 'evt_assigned',
        eventName: 'Assigned Event',
        studentUid: STUDENT_PENDING_UID,
        studentName: 'Pending Athlete',
        rollNumber: 'CS2026-99',
        studentAge: 20,
        department: 'CSE',
        registrationType: 'Individual',
        teamName: '',
        teamMembers: [],
        status: 'Pending',
        adminNote: '',
        reviewedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    const dbB = ctx(STUDENT_B_UID, STUDENT_B_EMAIL);
    // Shadow field & self-approval
    await assertFails(
      setDoc(doc(dbB, 'registrations', `evt_assigned_${STUDENT_B_UID}`), {
        eventId: 'evt_assigned',
        eventName: 'Assigned Event',
        studentUid: STUDENT_B_UID,
        studentName: 'Student B',
        rollNumber: 'ME2026-02',
        studentAge: 20,
        department: 'MECH',
        registrationType: 'Individual',
        teamName: '',
        teamMembers: [],
        status: 'Approved',
        adminNote: '',
        reviewedBy: '',
        isVerified: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    // Past deadline
    await assertFails(
      setDoc(doc(dbB, 'registrations', `evt_closed_${STUDENT_B_UID}`), {
        eventId: 'evt_closed',
        eventName: 'Closed Event',
        studentUid: STUDENT_B_UID,
        studentName: 'Student B',
        rollNumber: 'ME2026-02',
        studentAge: 20,
        department: 'MECH',
        registrationType: 'Individual',
        teamName: '',
        teamMembers: [],
        status: 'Pending',
        adminNote: '',
        reviewedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    // Ineligible age
    await assertFails(
      setDoc(doc(dbB, 'registrations', `evt_assigned_${STUDENT_B_UID}`), {
        eventId: 'evt_assigned',
        eventName: 'Assigned Event',
        studentUid: STUDENT_B_UID,
        studentName: 'Student B',
        rollNumber: 'ME2026-02',
        studentAge: 35,
        department: 'MECH',
        registrationType: 'Individual',
        teamName: '',
        teamMembers: [],
        status: 'Pending',
        adminNote: '',
        reviewedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    // Spoofed student UID
    await assertFails(
      setDoc(doc(dbB, 'registrations', `evt_assigned_${STUDENT_A_UID}`), {
        eventId: 'evt_assigned',
        eventName: 'Assigned Event',
        studentUid: STUDENT_A_UID,
        studentName: 'Student A',
        rollNumber: 'CS2026-01',
        studentAge: 20,
        department: 'CSE',
        registrationType: 'Individual',
        teamName: '',
        teamMembers: [],
        status: 'Pending',
        adminNote: '',
        reviewedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('allows approved student registration with atomic self-notification and scoped queries', async () => {
    const dbB = ctx(STUDENT_B_UID, STUDENT_B_EMAIL);
    const regId = `evt_assigned_${STUDENT_B_UID}`;
    const batch = writeBatch(dbB);
    batch.set(doc(dbB, 'registrations', regId), {
      eventId: 'evt_assigned',
      eventName: 'Assigned Event',
      studentUid: STUDENT_B_UID,
      studentName: 'Student B',
      rollNumber: 'ME2026-02',
      studentAge: 20,
      department: 'MECH',
      registrationType: 'Individual',
      teamName: '',
      teamMembers: [],
      status: 'Pending',
      adminNote: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(dbB, 'notifications', `ntf_sreg__${regId}__1700000000002`), {
      recipientUid: STUDENT_B_UID,
      title: 'Registration Received: Assigned Event',
      message: 'Your entry is now Pending review.',
      category: 'Registration',
      isRead: false,
      createdBy: STUDENT_B_UID,
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());

    // Scoped queries succeed; unscoped list fails; other student's cert denied
    await assertSucceeds(
      getDocs(query(collection(dbB, 'registrations'), where('studentUid', '==', STUDENT_B_UID))),
    );
    await assertSucceeds(
      getDocs(query(collection(dbB, 'certificates'), where('studentUid', '==', STUDENT_B_UID))),
    );
    await assertSucceeds(
      getDocs(query(collection(dbB, 'notifications'), where('recipientUid', 'in', [STUDENT_B_UID, 'ALL']))),
    );
    await assertFails(getDocs(collection(dbB, 'registrations')));

    const dbA = ctx(STUDENT_A_UID, STUDENT_A_EMAIL);
    await assertFails(getDoc(doc(dbA, 'certificates', 'cert_b')));
    await assertFails(
      setDoc(doc(dbA, 'certificates', 'cert_fake'), {
        studentUid: STUDENT_A_UID,
        studentName: 'Test Athlete',
        rollNumber: 'CS2026-01',
        eventId: 'evt_assigned',
        eventName: 'Assigned Event',
        sportName: 'Kabaddi',
        position: '1st Place',
        imageUrl: '/api/uploads/fake.jpg',
        awardedDate: '2026-12-19',
        uploadedBy: STUDENT_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });
});

describe('4. Sub-Admin Event Scope, Audits & Notifications', () => {
  it('blocks Sub-Admin privilege escalation and cross-user binding tampering', async () => {
    const subDb = ctx(SUB_ADMIN_UID, SUB_ADMIN_EMAIL);
    await assertFails(
      updateDoc(doc(subDb, 'sub_admin_accounts', 'sub_acct_1'), {
        assignedEventIds: ['evt_assigned', 'evt_other'],
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(subDb, 'sub_admin_bindings', STUDENT_A_UID), {
        uid: STUDENT_A_UID,
        accountId: 'sub_acct_1',
        email: STUDENT_A_EMAIL,
        createdAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(subDb, 'admins', SUB_ADMIN_UID), {
        uid: SUB_ADMIN_UID,
        email: SUB_ADMIN_EMAIL,
        name: 'Attacker',
        grantedBy: SUB_ADMIN_UID,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('blocks Sub-Admin audits, registrations, and alerts outside assigned events', async () => {
    const subDb = ctx(SUB_ADMIN_UID, SUB_ADMIN_EMAIL);
    await assertFails(
      getDocs(query(collection(subDb, 'registrations'), where('eventId', '==', 'evt_other'))),
    );
    await assertFails(
      getDocs(query(collection(subDb, 'score_audit'), where('eventId', '==', 'evt_other'))),
    );
    await assertFails(
      setDoc(doc(subDb, 'score_audit', 'aud_sub_bad_evt'), {
        scoreId: 'evt_other',
        matchId: 'evt_other',
        eventId: 'evt_other',
        action: 'EVENT_MODIFIED',
        previousSummary: '',
        newSummary: 'Forged audit',
        reason: 'Sneaky edit',
        actorUid: SUB_ADMIN_UID,
        actorName: 'Event Sub-Admin',
        actorRole: 'SubAdmin',
        createdAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(subDb, 'score_audit', 'aud_sub_bad_action'), {
        scoreId: 'score_locked',
        matchId: 'match_assigned',
        eventId: 'evt_assigned',
        action: 'ADMIN_CORRECTION',
        previousSummary: '',
        newSummary: 'Forged admin action',
        reason: 'Unauthorized',
        actorUid: SUB_ADMIN_UID,
        actorName: 'Event Sub-Admin',
        actorRole: 'SubAdmin',
        createdAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(subDb, 'score_corrections', 'cor_sub_forbidden'), {
        scoreId: 'score_submitted_fresh',
        matchId: 'match_assigned',
        eventId: 'evt_assigned',
        previousSummary: '20 - 15',
        newSummary: '21 - 15',
        reason: 'Sub-Admin should not write score corrections',
        actorUid: SUB_ADMIN_UID,
        actorName: 'Event Sub-Admin',
        actorRole: 'SubAdmin',
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('allows Sub-Admin registration approval, event-scoped audit, certificate upload, and event creation atomically', async () => {
    const subDb = ctx(SUB_ADMIN_UID, SUB_ADMIN_EMAIL);
    const regId = `evt_assigned_${STUDENT_A_UID}`;
    const regBatch = writeBatch(subDb);
    regBatch.update(doc(subDb, 'registrations', regId), {
      status: 'Approved',
      adminNote: 'Eligible',
      reviewedBy: SUB_ADMIN_UID,
      updatedAt: serverTimestamp(),
    });
    regBatch.set(doc(subDb, 'notifications', `ntf_reg__${regId}__1700000000003`), {
      recipientUid: STUDENT_A_UID,
      title: 'Registration Approved: Assigned Event',
      message: 'Status updated to Approved.',
      category: 'Registration',
      isRead: false,
      createdBy: SUB_ADMIN_UID,
      createdAt: serverTimestamp(),
    });
    regBatch.set(doc(subDb, 'score_audit', 'aud_sub_reg_ok'), {
      scoreId: regId,
      matchId: regId,
      eventId: 'evt_assigned',
      action: 'REG_APPROVED',
      previousSummary: 'Pending',
      newSummary: 'Approved: Test Athlete',
      reason: 'Eligible',
      actorUid: SUB_ADMIN_UID,
      actorName: 'Event Sub-Admin',
      actorRole: 'SubAdmin',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(regBatch.commit());

    const certBatch = writeBatch(subDb);
    certBatch.set(doc(subDb, 'certificates', 'cert_ok_1'), {
      studentUid: STUDENT_A_UID,
      studentName: 'Test Athlete',
      rollNumber: 'CS2026-01',
      eventId: 'evt_assigned',
      eventName: 'Assigned Event',
      sportName: 'Kabaddi',
      position: '1st Place',
      imageUrl: '/api/uploads/cert_ok_1.jpg',
      awardedDate: '2026-12-19',
      uploadedBy: SUB_ADMIN_UID,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    certBatch.set(doc(subDb, 'notifications', 'ntf_cert__cert_ok_1'), {
      recipientUid: STUDENT_A_UID,
      title: 'Certificate Awarded: 1st Place',
      message: 'Your certificate is ready.',
      category: 'Result',
      isRead: false,
      createdBy: SUB_ADMIN_UID,
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(certBatch.commit());

    const evtBatch = writeBatch(subDb);
    evtBatch.set(doc(subDb, 'events', 'evt_sub_new'), {
      name: 'New Sub-Admin Event',
      sportId: 'sport_kabaddi',
      sportKey: 'kabaddi',
      sportName: 'Kabaddi',
      institutionName: 'GPC Nalgonda',
      description: 'Created by authorized Sub-Admin',
      competitionLevel: 'College',
      genderCategory: 'Open',
      tournamentFormat: 'Knockout',
      eventDate: futureTs(72),
      venue: 'Court D',
      rules: 'Standard rules apply',
      minAge: 16,
      maxAge: 25,
      registrationDeadline: futureTs(48),
      registrationType: 'Individual',
      scoringEngine: 'POINTS',
      status: 'Open',
      resultsPublished: false,
      maxParticipants: 32,
      createdBy: SUB_ADMIN_UID,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    evtBatch.set(doc(subDb, 'score_audit', 'aud_sub_new_evt'), {
      scoreId: 'evt_sub_new',
      matchId: 'evt_sub_new',
      eventId: 'evt_sub_new',
      action: 'EVENT_MODIFIED',
      previousSummary: '',
      newSummary: 'Event published: New Sub-Admin Event',
      reason: 'Event created',
      actorUid: SUB_ADMIN_UID,
      actorName: 'Event Sub-Admin',
      actorRole: 'SubAdmin',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(evtBatch.commit());
  });

  it('blocks arbitrary Sub-Admin broadcast and unlinked notifications', async () => {
    const subDb = ctx(SUB_ADMIN_UID, SUB_ADMIN_EMAIL);
    await assertFails(
      setDoc(doc(subDb, 'notifications', 'ntf_spam_all'), {
        recipientUid: 'ALL',
        title: 'Fake Announcement',
        message: 'Unauthorized broadcast',
        category: 'Announcement',
        isRead: false,
        createdBy: SUB_ADMIN_UID,
        createdAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(subDb, 'notifications', 'ntf_cert__cert_nonexistent'), {
        recipientUid: STUDENT_B_UID,
        title: 'Fake Result',
        message: 'No certificate uploaded',
        category: 'Result',
        isRead: false,
        createdBy: SUB_ADMIN_UID,
        createdAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(subDb, 'notifications', `ntf_reg__evt_other_${STUDENT_B_UID}__1700000000004`), {
        recipientUid: STUDENT_B_UID,
        title: 'Unauthorized Event Notification',
        message: 'Should be blocked',
        category: 'Registration',
        isRead: false,
        createdBy: SUB_ADMIN_UID,
        createdAt: serverTimestamp(),
      }),
    );
  });
});

describe('5. In-Charge Access, 45m Window, Atomic Audits & Main Admin Corrections', () => {
  it('blocks expired In-Charge and unassigned match/event score writes', async () => {
    const expDb = ctx(EXPIRED_INC_UID, EXPIRED_INC_EMAIL);
    const expBatch = writeBatch(expDb);
    expBatch.update(doc(expDb, 'scores', 'score_submitted_fresh'), {
      scoreA: 25,
      scoreB: 15,
      details: {lastAuditId: 'aud_exp_1'},
      winnerName: 'Team Alpha',
      status: 'Corrected',
      correctionCount: 1,
      submittedAt: pastTs(10),
      lockedAt: null,
      lastUpdatedByUid: EXPIRED_INC_UID,
      lastUpdatedByName: 'Expired Official',
      updatedAt: serverTimestamp(),
    });
    expBatch.set(doc(expDb, 'score_audit', 'aud_exp_1'), {
      scoreId: 'score_submitted_fresh',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'CORRECTED',
      previousSummary: '20 - 15',
      newSummary: '25 - 15',
      reason: 'Late fix attempt',
      actorUid: EXPIRED_INC_UID,
      actorName: 'Expired Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    expBatch.set(doc(expDb, 'score_corrections', 'cor_exp_1'), {
      scoreId: 'score_submitted_fresh',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      previousSummary: '20 - 15',
      newSummary: '25 - 15',
      reason: 'Late fix attempt',
      actorUid: EXPIRED_INC_UID,
      actorName: 'Expired Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    await assertFails(expBatch.commit());

    const incDb = ctx(INCHARGE_UID, INCHARGE_EMAIL);
    const unassignedBatch = writeBatch(incDb);
    unassignedBatch.set(doc(incDb, 'scores', 'match_unassigned'), {
      matchId: 'match_unassigned',
      eventId: 'evt_assigned',
      sportKey: 'kabaddi',
      scoringEngine: 'POINTS',
      scoreA: 10,
      scoreB: 5,
      metricLabel: '10 - 5',
      details: {lastAuditId: 'aud_unassigned_1'},
      heatEntries: [],
      winnerName: 'Team Gamma',
      status: 'Draft',
      correctionCount: 0,
      submittedAt: null,
      lockedAt: null,
      lastUpdatedByUid: INCHARGE_UID,
      lastUpdatedByName: 'Active Official',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    unassignedBatch.set(doc(incDb, 'score_audit', 'aud_unassigned_1'), {
      scoreId: 'match_unassigned',
      matchId: 'match_unassigned',
      eventId: 'evt_assigned',
      action: 'DRAFT_SAVED',
      previousSummary: '',
      newSummary: '10 - 5',
      reason: '',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    await assertFails(unassignedBatch.commit());
  });

  it('blocks score writes without atomic audit or correction records', async () => {
    const incDb = ctx(INCHARGE_UID, INCHARGE_EMAIL);
    // Draft create without score_audit
    await assertFails(
      setDoc(doc(incDb, 'scores', 'match_assigned'), {
        matchId: 'match_assigned',
        eventId: 'evt_assigned',
        sportKey: 'kabaddi',
        scoringEngine: 'POINTS',
        scoreA: 12,
        scoreB: 10,
        metricLabel: '12 - 10',
        details: {lastAuditId: 'aud_missing'},
        heatEntries: [],
        winnerName: 'Team Alpha',
        status: 'Draft',
        correctionCount: 0,
        submittedAt: null,
        lockedAt: null,
        lastUpdatedByUid: INCHARGE_UID,
        lastUpdatedByName: 'Active Official',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    // Main Admin silent score modification without audit record
    const adminDb = ctx(ADMIN_UID, ADMIN_EMAIL);
    await assertFails(
      updateDoc(doc(adminDb, 'scores', 'score_locked'), {
        scoreA: 99,
        scoreB: 0,
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('allows legitimate In-Charge Draft -> Submit and 45m Correction with atomic audit, correction, and alert', async () => {
    const incDb = ctx(INCHARGE_UID, INCHARGE_EMAIL);
    // 1. Draft save with audit
    const draftBatch = writeBatch(incDb);
    draftBatch.set(doc(incDb, 'scores', 'match_assigned'), {
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      sportKey: 'kabaddi',
      scoringEngine: 'POINTS',
      scoreA: 10,
      scoreB: 8,
      metricLabel: '10 - 8',
      details: {lastAuditId: 'aud_inc_draft_1'},
      heatEntries: [],
      winnerName: 'Team Alpha',
      status: 'Draft',
      correctionCount: 0,
      submittedAt: null,
      lockedAt: null,
      lastUpdatedByUid: INCHARGE_UID,
      lastUpdatedByName: 'Active Official',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    draftBatch.set(doc(incDb, 'score_audit', 'aud_inc_draft_1'), {
      scoreId: 'match_assigned',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'DRAFT_SAVED',
      previousSummary: '',
      newSummary: '10 - 8',
      reason: '',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(draftBatch.commit());

    // 2. Draft -> Submitted with audit
    const submitBatch = writeBatch(incDb);
    submitBatch.update(doc(incDb, 'scores', 'match_assigned'), {
      scoreA: 24,
      scoreB: 19,
      details: {lastAuditId: 'aud_inc_sub_1'},
      status: 'Submitted',
      submittedAt: serverTimestamp(),
      lastUpdatedByUid: INCHARGE_UID,
      lastUpdatedByName: 'Active Official',
      updatedAt: serverTimestamp(),
    });
    submitBatch.set(doc(incDb, 'score_audit', 'aud_inc_sub_1'), {
      scoreId: 'match_assigned',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'SUBMITTED',
      previousSummary: '10 - 8',
      newSummary: '24 - 19',
      reason: '',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(submitBatch.commit());

    // 3. Correction within 45 minutes with atomic audit + correction + alert
    const freshSnap = await getDoc(doc(incDb, 'scores', 'score_submitted_fresh'));
    const submittedAt = freshSnap.data()!.submittedAt;
    const corrBatch = writeBatch(incDb);
    corrBatch.update(doc(incDb, 'scores', 'score_submitted_fresh'), {
      scoreA: 21,
      scoreB: 15,
      details: {lastAuditId: 'aud_inc_cor_1', lastCorrectionId: 'cor_inc_1'},
      status: 'Corrected',
      correctionCount: 1,
      submittedAt,
      lockedAt: null,
      lastUpdatedByUid: INCHARGE_UID,
      lastUpdatedByName: 'Active Official',
      updatedAt: serverTimestamp(),
    });
    corrBatch.set(doc(incDb, 'score_audit', 'aud_inc_cor_1'), {
      scoreId: 'score_submitted_fresh',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'CORRECTED',
      previousSummary: '20 - 15',
      newSummary: '21 - 15',
      reason: 'Bonus point verified by line referee',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    corrBatch.set(doc(incDb, 'score_corrections', 'cor_inc_1'), {
      scoreId: 'score_submitted_fresh',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      previousSummary: '20 - 15',
      newSummary: '21 - 15',
      reason: 'Bonus point verified by line referee',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    corrBatch.set(doc(incDb, 'audit_alerts', 'alt_inc_cor_1'), {
      eventId: 'evt_assigned',
      matchId: 'match_assigned',
      scoreId: 'score_submitted_fresh',
      alertType: 'POST_SUBMIT_CORRECTION',
      severity: 'High',
      message: 'Post-submit correction by Active Official',
      triggeredByUid: INCHARGE_UID,
      triggeredByName: 'Active Official',
      status: 'Open',
      resolvedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(corrBatch.commit());
  });

  it('blocks In-Charge corrections after 45m, on Locked scores, and blocks unauthorized audit actions', async () => {
    const incDb = ctx(INCHARGE_UID, INCHARGE_EMAIL);
    const expSnap = await getDoc(doc(incDb, 'scores', 'score_submitted_expired'));
    const lateBatch = writeBatch(incDb);
    lateBatch.update(doc(incDb, 'scores', 'score_submitted_expired'), {
      scoreA: 19,
      scoreB: 14,
      details: {lastAuditId: 'aud_late_1', lastCorrectionId: 'cor_late_1'},
      status: 'Corrected',
      correctionCount: 1,
      submittedAt: expSnap.data()!.submittedAt,
      lockedAt: null,
      lastUpdatedByUid: INCHARGE_UID,
      lastUpdatedByName: 'Active Official',
      updatedAt: serverTimestamp(),
    });
    lateBatch.set(doc(incDb, 'score_audit', 'aud_late_1'), {
      scoreId: 'score_submitted_expired',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'CORRECTED',
      previousSummary: '18 - 14',
      newSummary: '19 - 14',
      reason: 'Too late after 45 minutes',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    lateBatch.set(doc(incDb, 'score_corrections', 'cor_late_1'), {
      scoreId: 'score_submitted_expired',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      previousSummary: '18 - 14',
      newSummary: '19 - 14',
      reason: 'Too late after 45 minutes',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    await assertFails(lateBatch.commit());

    // In-Charge cannot create orphan or forged audit record
    await assertFails(
      setDoc(doc(incDb, 'score_audit', 'aud_inc_orphan'), {
        scoreId: 'score_locked',
        matchId: 'match_assigned',
        eventId: 'evt_assigned',
        action: 'LOCKED',
        previousSummary: '',
        newSummary: 'Spoofed lock',
        reason: 'Fake',
        actorUid: INCHARGE_UID,
        actorName: 'Active Official',
        actorRole: 'InCharge',
        createdAt: serverTimestamp(),
      }),
    );

    // Locked score modification by In-Charge denied
    const lockSnap = await getDoc(doc(incDb, 'scores', 'score_locked'));
    const lockTamper = writeBatch(incDb);
    lockTamper.update(doc(incDb, 'scores', 'score_locked'), {
      scoreA: 99,
      details: {lastAuditId: 'aud_lock_tamper', lastCorrectionId: 'cor_lock_tamper'},
      status: 'Corrected',
      correctionCount: 1,
      submittedAt: lockSnap.data()!.submittedAt,
      lockedAt: null,
      lastUpdatedByUid: INCHARGE_UID,
      lastUpdatedByName: 'Active Official',
      updatedAt: serverTimestamp(),
    });
    lockTamper.set(doc(incDb, 'score_audit', 'aud_lock_tamper'), {
      scoreId: 'score_locked',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'CORRECTED',
      previousSummary: '30 - 22',
      newSummary: '99 - 22',
      reason: 'Tampering locked score',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    lockTamper.set(doc(incDb, 'score_corrections', 'cor_lock_tamper'), {
      scoreId: 'score_locked',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      previousSummary: '30 - 22',
      newSummary: '99 - 22',
      reason: 'Tampering locked score',
      actorUid: INCHARGE_UID,
      actorName: 'Active Official',
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });
    await assertFails(lockTamper.commit());
  });

  it('enforces traced Main Admin lock, unlock, and locked score corrections, and blocks score/audit deletion', async () => {
    const adminDb = ctx(ADMIN_UID, ADMIN_EMAIL);

    // Lock with score change MUST fail
    const badLock = writeBatch(adminDb);
    badLock.update(doc(adminDb, 'scores', 'score_submitted_fresh'), {
      scoreA: 99,
      status: 'Locked',
      lockedAt: serverTimestamp(),
      details: {lastAuditId: 'aud_bad_lock'},
      lastUpdatedByUid: ADMIN_UID,
      lastUpdatedByName: 'Admin',
      updatedAt: serverTimestamp(),
    });
    badLock.set(doc(adminDb, 'score_audit', 'aud_bad_lock'), {
      scoreId: 'score_submitted_fresh',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'LOCKED',
      previousSummary: 'Submitted',
      newSummary: 'Locked',
      reason: 'Official final verification',
      actorUid: ADMIN_UID,
      actorName: 'Admin',
      actorRole: 'Admin',
      createdAt: serverTimestamp(),
    });
    await assertFails(badLock.commit());

    // Valid Lock
    const goodLock = writeBatch(adminDb);
    goodLock.update(doc(adminDb, 'scores', 'score_submitted_fresh'), {
      status: 'Locked',
      lockedAt: serverTimestamp(),
      details: {lastAuditId: 'aud_good_lock'},
      lastUpdatedByUid: ADMIN_UID,
      lastUpdatedByName: 'Admin',
      updatedAt: serverTimestamp(),
    });
    goodLock.set(doc(adminDb, 'score_audit', 'aud_good_lock'), {
      scoreId: 'score_submitted_fresh',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'LOCKED',
      previousSummary: 'Submitted: Team Alpha',
      newSummary: 'Locked Final by Admin',
      reason: 'Official final verification',
      actorUid: ADMIN_UID,
      actorName: 'Admin',
      actorRole: 'Admin',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(goodLock.commit());

    // Admin correction on Locked score with atomic audit + correction succeeds and preserves lockedAt
    const lockedSnap = await getDoc(doc(adminDb, 'scores', 'score_locked'));
    const adminCorr = writeBatch(adminDb);
    adminCorr.update(doc(adminDb, 'scores', 'score_locked'), {
      scoreA: 31,
      scoreB: 22,
      metricLabel: '31 - 22',
      details: {lastAuditId: 'aud_adm_cor_1', lastCorrectionId: 'cor_adm_1'},
      winnerName: 'Team Alpha',
      status: 'Corrected',
      correctionCount: 1,
      submittedAt: lockedSnap.data()!.submittedAt,
      lockedAt: lockedSnap.data()!.lockedAt,
      lastUpdatedByUid: ADMIN_UID,
      lastUpdatedByName: 'Admin',
      updatedAt: serverTimestamp(),
    });
    adminCorr.set(doc(adminDb, 'score_audit', 'aud_adm_cor_1'), {
      scoreId: 'score_locked',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      action: 'ADMIN_CORRECTION',
      previousSummary: '30 - 22 (Team Alpha)',
      newSummary: '31 - 22 (Team Alpha)',
      reason: 'Referee appeal upheld by jury',
      actorUid: ADMIN_UID,
      actorName: 'Admin',
      actorRole: 'Admin',
      createdAt: serverTimestamp(),
    });
    adminCorr.set(doc(adminDb, 'score_corrections', 'cor_adm_1'), {
      scoreId: 'score_locked',
      matchId: 'match_assigned',
      eventId: 'evt_assigned',
      previousSummary: '30 - 22 (Team Alpha)',
      newSummary: '31 - 22 (Team Alpha)',
      reason: 'Referee appeal upheld by jury',
      actorUid: ADMIN_UID,
      actorName: 'Admin',
      actorRole: 'Admin',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(adminCorr.commit());

    // Score deletion and immutable audit/correction/alert deletion MUST fail even for Admin
    await assertFails(deleteDoc(doc(adminDb, 'scores', 'score_submitted_expired')));
    await assertFails(
      updateDoc(doc(adminDb, 'score_audit', 'aud_seed_1'), {reason: 'Tampered'}),
    );
    await assertFails(deleteDoc(doc(adminDb, 'score_audit', 'aud_seed_1')));
    await assertFails(
      updateDoc(doc(adminDb, 'score_corrections', 'cor_adm_1'), {reason: 'Tampered'}),
    );
    await assertFails(deleteDoc(doc(adminDb, 'score_corrections', 'cor_adm_1')));
    await assertFails(deleteDoc(doc(adminDb, 'audit_alerts', 'alert_assigned')));
  });
});

describe('6. Suite Metadata Integrity', () => {
  it('retains all 17 documented adversarial Dirty Dozen cases', () => {
    assert.equal(DIRTY_DOZEN_PAYLOADS.length, 17);
  });
});
