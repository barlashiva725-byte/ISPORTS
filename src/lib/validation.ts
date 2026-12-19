import type {User} from 'firebase/auth';
import type {Registration, SportEvent, UserProfile} from '../types/isports';

// Validation constants synchronized with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ROLL_PATTERN: /^[a-zA-Z0-9_\-/]+$/,
  DOB_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  NAME_MIN: 2,
  NAME_MAX: 100,
  SPORT_NAME_MAX: 64,
  ROLL_MIN: 2,
  ROLL_MAX: 32,
  DEPT_MAX: 64,
  PHONE_MIN: 7,
  PHONE_MAX: 20,
  VENUE_MAX: 100,
  RULES_MAX: 1000,
  DESC_MAX: 400,
  EVENT_DESC_MAX: 600,
  TEAM_NAME_MAX: 80,
  TEAM_MEMBERS_MAX: 15,
  ASSIGNED_EVENTS_MAX: 20,
  ADMIN_NOTE_MAX: 300,
  METRIC_LABEL_MAX: 240,
  AUDIT_SUMMARY_MAX: 240,
  REASON_MAX: 300,
  CORRECTION_WINDOW_MINUTES: 45,
};

export function computeAgeFromDob(dob: string): number {
  if (!VALIDATION_LIMITS.DOB_PATTERN.test(dob)) {
    return 0;
  }
  const birthDate = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) {
    return 0;
  }
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export function validateProfileForm(input: {
  fullName: string;
  rollNumber: string;
  dob: string;
  department: string;
  institutionName?: string;
  gender: string;
  phone: string;
}): string | null {
  const fullName = input.fullName.trim();
  const rollNumber = input.rollNumber.trim();
  const dob = input.dob.trim();
  const department = input.department.trim();
  const phone = input.phone.trim();

  if (fullName.length < VALIDATION_LIMITS.NAME_MIN || fullName.length > VALIDATION_LIMITS.NAME_MAX) {
    return 'Full name must be between 2 and 100 characters.';
  }
  if (
    rollNumber.length < VALIDATION_LIMITS.ROLL_MIN ||
    rollNumber.length > VALIDATION_LIMITS.ROLL_MAX ||
    !VALIDATION_LIMITS.ROLL_PATTERN.test(rollNumber)
  ) {
    return 'Roll number must be 2–32 characters (letters, numbers, -, _, /).';
  }
  if (!VALIDATION_LIMITS.DOB_PATTERN.test(dob)) {
    return 'Date of birth must follow YYYY-MM-DD format.';
  }
  const age = computeAgeFromDob(dob);
  if (age < 10 || age > 60) {
    return 'Computed student age must be between 10 and 60 years.';
  }
  if (department.length < 2 || department.length > VALIDATION_LIMITS.DEPT_MAX) {
    return 'Department must be between 2 and 64 characters.';
  }
  if (!['Male', 'Female', 'Other'].includes(input.gender)) {
    return 'Please select a valid gender category.';
  }
  if (phone.length < VALIDATION_LIMITS.PHONE_MIN || phone.length > VALIDATION_LIMITS.PHONE_MAX) {
    return 'Phone number must be between 7 and 20 characters.';
  }
  return null;
}

export interface EligibilityCheckResult {
  loggedInOk: boolean;
  profileOk: boolean;
  profileApprovedOk: boolean;
  deadlineOpenOk: boolean;
  ageWithinLimitsOk: boolean;
  genderOk: boolean;
  noDuplicateOk: boolean;
  eligible: boolean;
  blockingReason: string | null;
  existingRegistration?: Registration;
}

export function evaluateEligibility(
  user: User | null,
  profile: UserProfile | null,
  event: SportEvent,
  myRegistrations: Registration[],
  trustedNowMs: number = Date.now(),
): EligibilityCheckResult {
  const loggedInOk = Boolean(user && user.emailVerified);
  const profileOk = Boolean(profile && profile.age >= 10);
  const profileApprovedOk = Boolean(
    profileOk &&
      profile?.approvalStatus === 'Approved' &&
      profile?.verificationStatus === 'Verified',
  );
  const deadlineMs = event.registrationDeadline.toMillis();
  const deadlineOpenOk = deadlineMs > trustedNowMs && event.status !== 'Completed';

  const studentAge = profile?.age ?? 0;
  const ageWithinLimitsOk =
    profileOk && studentAge >= event.minAge && studentAge <= event.maxAge;

  const genderOk =
    !profileOk ||
    event.genderCategory === 'Open' ||
    event.genderCategory === 'Mixed' ||
    (event.genderCategory === 'Men' && profile?.gender === 'Male') ||
    (event.genderCategory === 'Women' && profile?.gender === 'Female');

  const existing = myRegistrations.find((reg) => reg.eventId === event.id);
  const noDuplicateOk = !existing;

  let blockingReason: string | null = null;
  if (!loggedInOk) {
    blockingReason = 'Sign in with a verified student account to register.';
  } else if (!profileOk) {
    blockingReason = 'Complete your student profile (Roll Number & Date of Birth) first.';
  } else if (!profileApprovedOk) {
    blockingReason =
      profile?.approvalStatus === 'Rejected'
        ? `Student profile rejected${profile.adminNote ? `: ${profile.adminNote}` : '. Update your details and ask an admin to re-review.'}`
        : 'Student profile is Pending admin verification. You can register after approval.';
  } else if (!deadlineOpenOk) {
    blockingReason = 'Registration closed — deadline has passed or event completed.';
  } else if (!ageWithinLimitsOk) {
    blockingReason = `Not eligible — age ${studentAge} is outside ${event.minAge}–${event.maxAge} years.`;
  } else if (!genderOk) {
    blockingReason = `Not eligible — event is restricted to ${event.genderCategory}.`;
  } else if (!noDuplicateOk) {
    blockingReason = `Duplicate entry blocked — already registered (${existing?.status}).`;
  }

  return {
    loggedInOk,
    profileOk,
    profileApprovedOk,
    deadlineOpenOk,
    ageWithinLimitsOk,
    genderOk,
    noDuplicateOk,
    eligible:
      loggedInOk &&
      profileOk &&
      profileApprovedOk &&
      deadlineOpenOk &&
      ageWithinLimitsOk &&
      genderOk &&
      noDuplicateOk,
    blockingReason,
    existingRegistration: existing,
  };
}
