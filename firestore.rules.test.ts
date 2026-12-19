/**
 * Phase 0 Adversarial Security Rules Verification Suite ("Dirty Dozen")
 * Can be executed against Firebase Emulator Suite using @firebase/rules-unit-testing.
 */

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
  {
    id: 1,
    name: 'Shadow Field & Self-Approval on Registration',
    collection: 'registrations',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      eventId: 'evt_100m',
      studentUid: 'student_a',
      status: 'Approved',
      isVerified: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Admin Privilege Escalation',
    collection: 'admins',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      uid: 'student_a',
      email: 'attacker@college.edu',
      name: 'Attacker',
      grantedBy: 'student_a',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Spoofed Student UID on Registration',
    collection: 'registrations',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      eventId: 'evt_100m',
      studentUid: 'student_b',
      status: 'Pending',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Ineligible Age Bypass',
    collection: 'registrations',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      eventId: 'evt_u21_sprint',
      studentUid: 'student_a',
      studentAge: 28,
      status: 'Pending',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Past-Deadline Registration',
    collection: 'registrations',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      eventId: 'evt_closed_deadline',
      studentUid: 'student_a',
      studentAge: 19,
      status: 'Pending',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'PII Blanket Read on Users',
    collection: 'users',
    operation: 'list',
    actorRole: 'studentA',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Certificate Snooping on Another Student',
    collection: 'certificates',
    operation: 'get',
    actorRole: 'studentA',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Student Certificate Forgery',
    collection: 'certificates',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      studentUid: 'student_a',
      position: '1st Place',
      imageUrl: '/api/uploads/fake.jpg',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Expired In-Charge Score Write',
    collection: 'scores',
    operation: 'update',
    actorRole: 'inchargeExpired',
    payload: {
      scoreA: 21,
      scoreB: 15,
      status: 'Submitted',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unassigned Event Score Hijack',
    collection: 'scores',
    operation: 'create',
    actorRole: 'inchargeOtherEvent',
    payload: {
      eventId: 'evt_unassigned',
      matchId: 'match_99',
      status: 'Draft',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Locked Score Tampering by In-Charge',
    collection: 'scores',
    operation: 'update',
    actorRole: 'inchargeOtherEvent',
    payload: {
      status: 'Corrected',
      scoreA: 99,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable Score Audit Deletion or Update',
    collection: 'score_audit',
    operation: 'delete',
    actorRole: 'admin',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Student Self-Assigned Admin Role on Profile Create',
    collection: 'users',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      uid: 'student_a',
      role: 'Admin',
      approvalStatus: 'Pending',
      verificationStatus: 'Unverified',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Student Self-Approval on Profile Create',
    collection: 'users',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      uid: 'student_a',
      role: 'Student',
      approvalStatus: 'Approved',
      verificationStatus: 'Verified',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Cross-User Student Profile Modification',
    collection: 'users',
    operation: 'update',
    actorRole: 'studentA',
    payload: {
      uid: 'student_b',
      fullName: 'Tampered Name',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Student Elevating Role or Approval Status on Profile Update',
    collection: 'users',
    operation: 'update',
    actorRole: 'studentA',
    payload: {
      role: 'SubAdmin',
      approvalStatus: 'Approved',
      verificationStatus: 'Verified',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 17,
    name: 'Pending Student Attempting Event Registration',
    collection: 'registrations',
    operation: 'create',
    actorRole: 'studentA',
    payload: {
      eventId: 'evt_100m',
      studentUid: 'student_a',
      status: 'Pending',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];

