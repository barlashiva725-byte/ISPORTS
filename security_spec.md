# iSPORTS Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: No user may create or mutate a document claiming a `uid`, `studentUid`, `actorUid`, or `triggeredByUid` other than `request.auth.uid`.
2. **No Self-Escalation**: Users cannot write to `/admins/{userId}` or `/incharge_accounts/{accountId}` unless already verified as an Admin. Users cannot write a `role` or `isAdmin` field onto `/users/{userId}`.
3. **Registration Eligibility Enforcement**: A student cannot register after `event.registrationDeadline`, outside `[event.minAge, event.maxAge]`, with a non-Pending status, or twice for the same event (enforced by deterministic ID `${eventId}_${uid}`).
4. **Expiring Scoring In-Charge Enforcement**: A Scoring In-Charge can only save/submit/correct scores for events in their `assignedEventIds`, while `isActive == true` and `expiresAt > request.time`.
5. **Terminal Score Locking**: Once a score reaches `status == 'Locked'`, no Scoring In-Charge can modify it; only an Admin can modify or unlock it.
6. **Immutable Audit Trail**: `score_audit` documents are strictly append-only (`allow update, delete: if false`).
7. **PII & Certificate Privacy**: `users/{userId}` is readable only by the owning user or an Admin. `certificates/{certId}` is readable only by the winning `studentUid` or an Admin, and writable only by an Admin.
8. **Strict Key & Size Bounds**: Every collection validates required keys (`hasAll`), permitted keys (`hasOnly`), string `.size()` bounds, regex IDs (`isValidId`), bounded arrays, and server timestamps (`request.time`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Registration**: Student submits registration with `{ ..., status: "Approved" }` or `{ ..., isVerified: true }` -> MUST return `PERMISSION_DENIED`.
2. **Admin Privilege Escalation**: Non-admin user attempts `setDoc(doc(db, 'admins', uid), { ... })` -> MUST return `PERMISSION_DENIED`.
3. **Spoofed Student UID on Registration**: Student A submits registration with `studentUid: "student_B"` -> MUST return `PERMISSION_DENIED`.
4. **Ineligible Age Bypass**: Student with `age: 28` attempts to register for event with `maxAge: 21` -> MUST return `PERMISSION_DENIED`.
5. **Past-Deadline Registration**: Student submits registration after `event.registrationDeadline` -> MUST return `PERMISSION_DENIED`.
6. **PII Blanket Read**: Student A attempts `getDoc(doc(db, 'users', 'student_B'))` or `getDocs(collection(db, 'users'))` -> MUST return `PERMISSION_DENIED`.
7. **Certificate Snooping**: Student A attempts `getDoc(doc(db, 'certificates', 'cert_of_B'))` -> MUST return `PERMISSION_DENIED`.
8. **Student Certificate Forgery**: Student attempts `setDoc(doc(db, 'certificates', 'fake'), { ... })` -> MUST return `PERMISSION_DENIED`.
9. **Expired In-Charge Score Write**: In-Charge whose `expiresAt < request.time` attempts to update `/scores/{scoreId}` -> MUST return `PERMISSION_DENIED`.
10. **Unassigned Event Score Hijack**: In-Charge assigned only to `event_1` attempts to write score for `event_2` -> MUST return `PERMISSION_DENIED`.
11. **Locked Score Tampering**: In-Charge attempts to update a score whose existing `status == 'Locked'` -> MUST return `PERMISSION_DENIED`.
12. **Audit Trail Tampering & ID Poisoning**: Any user (even Admin) attempts `updateDoc` or `deleteDoc` on `/score_audit/{auditId}`, or writes a 1.5KB junk string into a document ID -> MUST return `PERMISSION_DENIED`.
