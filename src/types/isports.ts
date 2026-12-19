import type {Timestamp} from 'firebase/firestore';

export type ScoringEngine =
  | 'TIME'
  | 'DISTANCE'
  | 'MULTI_EVENT'
  | 'GOALS'
  | 'POINTS'
  | 'RUNS'
  | 'SETS'
  | 'JUDGING'
  | 'COMBAT'
  | 'PAR_STROKE';

export type SportCategory =
  | 'Athletics'
  | 'Indigenous & Traditional Indian Games'
  | 'Combat & Martial Arts'
  | 'Outdoor & Indoor Team Sports'
  | 'Racquet, Paddle & Net Sports'
  | 'Indoor Board, Cue & Mind Sports'
  | 'Aquatics, Precision & Strength Sports';

export type CompetitionLevel =
  | 'Mandal'
  | 'District'
  | 'College'
  | 'Inter-Polytechnic'
  | 'State'
  | 'National'
  | 'International'
  | 'Open';
export type AgeDivision = 'U-14' | 'U-17' | 'U-19' | 'U-21' | 'Senior Open' | 'Custom';
export type GenderCategory = 'Open' | 'Men' | 'Women' | 'Mixed';
export type TournamentFormat =
  | 'Knockout'
  | 'League'
  | 'Round Robin'
  | 'League-cum-Knockout'
  | 'Multi-Round'
  | 'Finals';

export type EventStatus = 'Open' | 'Live' | 'Completed';
export type RegistrationType = 'Individual' | 'Team';
export type RegistrationStatus = 'Pending' | 'Approved' | 'Rejected';
export type MatchStatus = 'Scheduled' | 'Live' | 'Completed' | 'Walkover' | 'Withdrawn';
export type ScoreLifecycleStatus = 'Draft' | 'Submitted' | 'Corrected' | 'Locked';

export type AuditAction =
  | 'DRAFT_SAVED'
  | 'SUBMITTED'
  | 'CORRECTED'
  | 'LOCKED'
  | 'UNLOCKED'
  | 'ADMIN_CORRECTION'
  | 'REG_APPROVED'
  | 'REG_REJECTED'
  | 'ACCOUNT_CREATED'
  | 'ACCOUNT_TOGGLED'
  | 'EVENT_MODIFIED'
  | 'RESULTS_PUBLISHED'
  | 'CERTIFICATE_UPLOADED'
  | 'SETTINGS_UPDATED';

export type AlertType =
  | 'POST_SUBMIT_CORRECTION'
  | 'THREE_PLUS_CORRECTIONS_MATCH'
  | 'RAPID_CORRECTIONS_10M'
  | 'FIVE_PLUS_CORRECTIONS_INCHARGE';

export type AlertStatus = 'Open' | 'Acknowledged' | 'Resolved';
export type CertificatePosition = '1st Place' | '2nd Place' | '3rd Place' | 'Participation';
export type NotificationCategory = 'Registration' | 'Match' | 'Result' | 'Account' | 'Announcement';

export type ProfileApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type ProfileVerificationStatus = 'Unverified' | 'Verified';

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  rollNumber: string;
  dob: string;
  age: number;
  department: string;
  institutionName: string;
  gender: 'Male' | 'Female' | 'Other';
  phone: string;
  role: 'Student';
  approvalStatus: ProfileApprovalStatus;
  verificationStatus: ProfileVerificationStatus;
  reviewedBy: string;
  adminNote: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AdminRecord {
  uid: string;
  email: string;
  name: string;
  grantedBy: string;
  createdAt: Timestamp;
}

export interface SubAdminPermissions {
  canManageEvents: boolean;
  canApproveRegistrations: boolean;
  canManageFixtures: boolean;
  canReviewAudit: boolean;
  canUploadCertificates: boolean;
}

export interface SubAdminAccount {
  id: string;
  name: string;
  assignedEmail: string;
  assignedEventIds: string[];
  permissions: SubAdminPermissions;
  isActive: boolean;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SubAdminBinding {
  uid: string;
  accountId: string;
  email: string;
  createdAt: Timestamp;
}

export interface Institution {
  id: string;
  name: string;
  code: string;
  city: string;
  isActive: boolean;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Sport {
  id: string;
  sportKey: string;
  name: string;
  category: SportCategory;
  defaultScoringEngine: ScoringEngine;
  governingBody?: string;
  scoringSystemLabel?: string;
  teamSizeMin: number;
  teamSizeMax: number;
  description: string;
  detailedRules?: string;
  matchExample?: string;
  tieBreakerRule?: string;
  ruleVersion: string;
  isActive: boolean;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SportEvent {
  id: string;
  name: string;
  sportId: string;
  sportKey: string;
  sportName: string;
  governingBody?: string;
  scoringSystemLabel?: string;
  ageDivision?: string;
  matchExample?: string;
  institutionName: string;
  description: string;
  competitionLevel: CompetitionLevel;
  genderCategory: GenderCategory;
  tournamentFormat: TournamentFormat;
  eventDate: Timestamp;
  venue: string;
  rules: string;
  minAge: number;
  maxAge: number;
  registrationDeadline: Timestamp;
  registrationType: RegistrationType;
  scoringEngine: ScoringEngine;
  status: EventStatus;
  resultsPublished: boolean;
  maxParticipants: number;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Registration {
  id: string;
  eventId: string;
  eventName: string;
  studentUid: string;
  studentName: string;
  rollNumber: string;
  studentAge: number;
  department: string;
  registrationType: RegistrationType;
  teamName: string;
  teamMembers: string[];
  status: RegistrationStatus;
  adminNote: string;
  reviewedBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface InChargeAccount {
  id: string;
  name: string;
  assignedEmail: string;
  assignedEventIds: string[];
  assignedMatchIds: string[];
  expiresAt: Timestamp;
  isActive: boolean;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface InChargeBinding {
  uid: string;
  accountId: string;
  email: string;
  createdAt: Timestamp;
}

export interface Match {
  id: string;
  eventId: string;
  eventName: string;
  sportKey: string;
  roundName: string;
  matchNumber: number;
  scoringEngine: ScoringEngine;
  participantAName: string;
  participantBName: string;
  heatParticipants: string[];
  scheduledAt: Timestamp;
  venue: string;
  status: MatchStatus;
  winnerName: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface HeatEntry {
  participantName: string;
  numericValue: number;
  displayValue: string;
  tieBreakerValue?: number;
  statusFlag?: string;
  rank: number;
}

export type ScoreDetailsMap = Record<string, string | number | boolean>;

export interface ScoreRecord {
  id: string;
  matchId: string;
  eventId: string;
  sportKey: string;
  scoringEngine: ScoringEngine;
  scoreA: number;
  scoreB: number;
  metricLabel: string;
  details: ScoreDetailsMap;
  heatEntries: HeatEntry[];
  winnerName: string;
  status: ScoreLifecycleStatus;
  correctionCount: number;
  submittedAt: Timestamp | null;
  lockedAt: Timestamp | null;
  lastUpdatedByUid: string;
  lastUpdatedByName: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ScoreCorrection {
  id: string;
  scoreId: string;
  matchId: string;
  eventId: string;
  previousSummary: string;
  newSummary: string;
  reason: string;
  actorUid: string;
  actorName: string;
  actorRole: 'Admin' | 'SubAdmin' | 'InCharge';
  createdAt: Timestamp;
}

export interface ScoreAudit {
  id: string;
  scoreId: string;
  matchId: string;
  eventId: string;
  action: AuditAction;
  previousSummary: string;
  newSummary: string;
  reason: string;
  actorUid: string;
  actorName: string;
  actorRole: 'Admin' | 'SubAdmin' | 'InCharge';
  createdAt: Timestamp;
}

export interface AuditAlert {
  id: string;
  eventId: string;
  matchId: string;
  scoreId: string;
  alertType: AlertType;
  severity: 'Medium' | 'High' | 'Critical';
  message: string;
  triggeredByUid: string;
  triggeredByName: string;
  status: AlertStatus;
  resolvedBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BracketNode {
  slotId: string;
  roundIndex: number;
  roundName: string;
  matchIndex: number;
  participantA: string;
  participantB: string;
  scoreLabel: string;
  winnerName: string;
}

export interface TournamentBracket {
  id: string;
  eventId: string;
  eventName: string;
  totalRounds: number;
  championName: string;
  nodes: BracketNode[];
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Certificate {
  id: string;
  studentUid: string;
  studentName: string;
  rollNumber: string;
  eventId: string;
  eventName: string;
  sportName: string;
  position: CertificatePosition;
  imageUrl: string;
  awardedDate: string;
  uploadedBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  category: NotificationCategory;
  isRead: boolean;
  createdBy: string;
  createdAt: Timestamp;
}

export interface AppSettings {
  id: string;
  meetTitle: string;
  institutionName: string;
  correctionWindowMinutes: number;
  allowPublicRegistration: boolean;
  bannerAnnouncement: string;
  updatedBy: string;
  updatedAt: Timestamp;
}

export interface StandingRow {
  rank: number;
  participantName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  bestMetricLabel: string;
  sortMetric: number;
  isLocked: boolean;
}

export interface MedalRow {
  rank: number;
  participantName: string;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
}
