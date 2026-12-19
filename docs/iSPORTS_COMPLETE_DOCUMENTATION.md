# iSPORTS — Complete Technical & Functional Documentation

> **One Platform. Every Sport. Every Score. Every Result.**  
> **Organization:** Govt. Polytechnic College, Nalgonda  
> **Platform:** Sports Event Management, Athlete Registration, Live Scoring, Brackets, Certificates & Audit Platform  
> **Document Version:** 1.0 (Generated directly from the current codebase)

---

## Table of Contents

1. [Executive Overview & Key Links](#1-executive-overview--key-links)
2. [How the Application Works (System Architecture)](#2-how-the-application-works-system-architecture)
3. [User Roles, Access Control & Portals](#3-user-roles-access-control--portals)
4. [End-to-End Workflows](#4-end-to-end-workflows)
5. [Complete Features & Sports Catalogue (7 Categories, 65 Sports, 10 Engines)](#5-complete-features--sports-catalogue)
6. [Total `iSPORTS_ER_Diagram` (All 19 Firestore Collections)](#6-total-isports_er_diagram)
7. [Database Details (Cloud Firestore & Security Rules)](#7-database-details-cloud-firestore--security-rules)
8. [Complete Files & Folders Reference](#8-complete-files--folders-reference)
9. [Backend Server & API Reference (`server.ts`)](#9-backend-server--api-reference-serverts)
10. [Application Building, Local Development & Testing](#10-application-building-local-development--testing)
11. [Deployments & Servers](#11-deployments--servers)
12. [GitHub `ISPORTS` Repository & CI/CD Workflows](#12-github-isports-repository--cicd-workflows)
13. [Advantages & Disadvantages](#13-advantages--disadvantages)
14. [Security Limitations & Operational Checklist](#14-security-limitations--operational-checklist)

---

## 1. Executive Overview & Key Links

**iSPORTS** is a full-stack, mobile-first Progressive Web App (PWA) and companion native Android application built for managing multi-sport institutional meets — from athlete onboarding and automated eligibility checks to live scoring, tie-aware standings, knockout brackets, immutable score auditing, certificate uploads, and Google Workspace integration.

| Item | Value |
| :--- | :--- |
| **Application Name** | iSPORTS |
| **Android Package ID** | `com.indian.isports` |
| **Android Version** | `1.0.0` (`versionCode = 1`) |
| **GitHub Repository** | `https://github.com/barlashiva725-byte/ISPORTS` (branch: `main`) |
| **Production Web (GitHub Pages)** | `https://barlashiva725-byte.github.io/ISPORTS/` |
| **AI Studio Dev URL** | `https://ais-dev-67tj3pm7jwsoicu2zrenyv-436628555920.asia-east1.run.app` |
| **AI Studio Shared Preview URL** | `https://ais-pre-67tj3pm7jwsoicu2zrenyv-436628555920.asia-east1.run.app` |
| **Latest Android Release (Direct APK)** | `https://github.com/barlashiva725-byte/ISPORTS/releases/latest` |
| **Production Firebase Project** | `isports-8f1c9` (Firestore DB: `(default)`, Auth Domain: `isports-8f1c9.firebaseapp.com`) |
| **AI Studio Preview Firebase Project** | `smooth-streamer-2c43l` (Firestore DB: `ai-studio-a5fcb547-c97b-4090-9ea0-13a2a7c1f4f1`) |
| **Bootstrap Main Admin Email** | `barlashiva725@gmail.com` |

---

## 2. How the Application Works (System Architecture)

iSPORTS uses a **Client-First Serverless + Optional Express Backend** architecture so the web app works both on **AI Studio / Cloud Run (full-stack)** and on **GitHub Pages (static frontend-only)**:

```mermaid
flowchart TB
  subgraph Clients
    WEB["React 19 + Vite 8 + Tailwind v4 SPA/PWA"]
    AND["Native Android App (Kotlin + Jetpack Compose)"]
  end

  subgraph Hosting
    GHP["GitHub Pages (Static dist/ only)"]
    CR["Express Server (server.ts on Port 3000)"]
  end

  subgraph Firebase["Google Firebase"]
    AUTH["Firebase Authentication (Google + Email/Pass)"]
    FS["Cloud Firestore (19 Collections + Security Rules)"]
  end

  subgraph External["External Integrations"]
    GW["Google Calendar & Google Drive APIs (Client OAuth)"]
    GH["GitHub REST API & OAuth App (via server.ts)"]
  end

  WEB --> GHP
  WEB --> CR
  WEB -->|Primary SDK / Direct HTTPS REST| FS
  WEB -->|Fallback only on non-github.io hosts| CR
  CR -->|Forwards caller ID token verbatim| FS
  WEB --> AUTH
  WEB --> GW
  CR --> GH
  AND --> AUTH
  AND --> FS
```

### Key Architectural Behaviors

1. **Resilient Multi-Transport Firestore Reads (`src/lib/firebase.ts`)**:
   - **Firestore Client Configuration**: Uses `experimentalAutoDetectLongPolling: true`, `experimentalLongPollingOptions: { timeoutSeconds: 25 }`, `useFetchStreams: false`, and `memoryLocalCache()` to avoid WebChannel stalls and IndexedDB lock errors inside sandboxed iframes and mobile browsers.
   - **3-Tier Read Cascade**:
     1. Firebase JS SDK (`getDoc` / `getDocs`) raced against a `7.5s` timeout.
     2. Direct HTTPS Firestore REST API (`firestore.googleapis.com/v1/...`) with caller's Bearer ID token.
     3. Same-origin Express proxy (`/api/firestore-read/*`) — **automatically skipped on `*.github.io` hosts**, forwarding the caller's Firebase ID token verbatim so Firestore Security Rules apply identically (no Admin SDK bypass).
2. **Resilient Auth Persistence**:
   - Uses `[browserLocalPersistence, browserSessionPersistence, inMemoryPersistence]` with `browserPopupRedirectResolver` and automatic fallback retry on `DB_TIMEOUT` / `auth/internal-error`.
   - `AuthContext.tsx` uses a monotonic **session generation guard (`roleLoadGenRef`)** and checks `auth.currentUser?.uid === currentUser?.uid` + valid ID token before every read and error report, preventing stale post-signout permission errors.
3. **Trusted Server Clock (`src/lib/serverTime.ts`)**:
   - Syncs client clock offset against `GET /api/server-time` so countdowns, In-Charge expiry, and the 45-minute score correction window stay consistent on client UI (final enforcement is always performed server-side by `request.time` in `firestore.rules`).
4. **Dynamic Firebase Config Resolution (`vite.config.ts` & `src/lib/firebase.ts`)**:
   - When `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` are all present (production / GitHub Pages builds), they take precedence and Firestore defaults to `(default)` (or `VITE_FIREBASE_DATABASE_ID`).
   - Otherwise, Vite injects `firebase-applet-config.json` via the virtual module `virtual:firebase-applet-config` (AI Studio preview environment).
5. **Custom Client-Side SPA Routing (`src/App.tsx`)**:
   - Uses `window.history.pushState` and `popstate` (zero external router overhead) with `404.html` SPA fallback copy on GitHub Pages.

### Web Application Routes

| Route | Component | Purpose |
| :--- | :--- | :--- |
| `/` | `PublicPortal` | Public meet hub, live overview, events, schedules, announcements |
| `/results` | `StandingsAndBrackets` (`results`) | Tie-aware event standings, medal table, locked/official results |
| `/brackets` | `StandingsAndBrackets` (`brackets`) | Knockout tournament brackets viewer |
| `/login` | `AuthPortal` | Student sign-in (Google / Email) |
| `/signup`, `/student/signup` | `AuthPortal` | Student account creation |
| `/admin/login` | `AuthPortal` | Admin / Sub-Admin login |
| `/incharge/login` | `AuthPortal` | Scoring In-Charge login |
| `/student` | `StudentPortal` | Profile onboarding, eligibility check, registration, certificates, notifications |
| `/incharge`, `/scoring`, `/scoring/:eventId` | `InChargePortal` | Assigned match scoring, offline queue, 45m correction window |
| `/admin`, `/admin/sports`, `/admin/event/new`, `/admin/settings` | `AdminPortal` | Full admin/sub-admin console, audits, alerts, certificates, settings, GitHub sync |
| `/workspace` | `WorkspacePortal` | Google Calendar & Google Drive hub |

---

## 3. User Roles, Access Control & Portals

iSPORTS enforces **4-Tier Role-Based Access Control (RBAC)** directly inside Cloud Firestore Security Rules:

| Role | How Identity Is Verified | Scope & Capabilities |
| :--- | :--- | :--- |
| **Public / Anonymous** | No auth required | Read-only access to public meet data: `sports`, `events`, `matches`, `scores`, `brackets`, `institutions`, `app_settings`, and broadcast notifications (`recipientUid == 'ALL'`). |
| **Student Athlete** | Verified email (`email_verified == true`) + `users/{uid}` | Create own initial profile (`role: 'Student'`, `Pending`, `Unverified`). Once **Approved + Verified** by Admin/Sub-Admin, register for eligible events, view own registrations/certificates/notifications, withdraw `Pending` registrations, create linked self-registration notification (`ntf_sreg__...`). |
| **Scoring In-Charge** | Verified email + `incharge_bindings/{uid}` → active, unexpired `incharge_accounts/{id}` (`assignedEmail == token.email`, `expiresAt > request.time`) | View `Approved` registrations for assigned events, read event `score_audit`/`score_corrections`/`audit_alerts`, update assigned match `status`/`winnerName`, update bracket results for assigned events, save Draft / Submit / Correct scores (within **45 minutes** of submission, before locking) with **mandatory atomic `score_audit` + `score_corrections`**, and raise `audit_alerts`. |
| **Sub-Administrator** | Verified email + `sub_admin_bindings/{uid}` → active `sub_admin_accounts/{id}` (`assignedEmail == token.email`) | Scoped by **5 granular boolean permissions** and `assignedEventIds`:<br>• `canManageEvents` — create new events; edit/publish results on assigned events.<br>• `canApproveRegistrations` — approve/reject student profiles and assigned-event registrations.<br>• `canManageFixtures` — create/edit matches and brackets for assigned events.<br>• `canReviewAudit` — read audits/corrections/alerts and acknowledge/resolve alerts for assigned events.<br>• `canUploadCertificates` — upload/update winner certificates for assigned events and notify recipients. |
| **Main Administrator** | Bootstrap email (`barlashiva725@gmail.com`) OR doc in `admins/{uid}` | Full platform control: manage `admins`, `sub_admin_accounts`, `incharge_accounts`, `institutions`, `sports`, `events`, `matches`, `brackets`, `certificates`, `app_settings`, broadcast notifications, lock/unlock scores, perform traced `ADMIN_CORRECTION` on Locked/Submitted/Corrected scores (min 5-char reason + atomic audit + correction), resolve alerts, and use GitHub private push / certificate uploads. |

> **Critical Invariant:** No user can self-assign `Admin`, `SubAdmin`, or `InCharge`, self-approve their student profile, extend an expired In-Charge account, delete `scores`, or update/delete `score_audit` / `score_corrections` records.

---

## 4. End-to-End Workflows

### 4.1 Authentication & Role Resolution Workflow
1. User signs in via **Google Popup** (recommended for preview iframes) or **Email/Password** (with email verification link and password reset support).
2. `AuthContext.onAuthStateChanged` increments `roleLoadGenRef`, syncs trusted server time, checks `emailVerified`, fetches an ID token, and checks:
   - `users/{uid}` (student profile)
   - `admins/{uid}` (or bootstrap email check)
   - `sub_admin_accounts` where `assignedEmail == currentUser.email` (exact case-sensitive match to satisfy rules) → auto-creates/updates `sub_admin_bindings/{uid}`
   - `incharge_accounts` where `assignedEmail == currentUser.email` → auto-creates/updates `incharge_bindings/{uid}`
   - Unread count from `notifications` (`recipientUid in [uid, 'ALL']`)
3. If `signOut()` or a newer auth event fires mid-flight, `isSessionActive()` immediately aborts stale reads and suppresses spurious post-signout error logs.

### 4.2 First-Time Student Onboarding & Profile Approval
1. Authenticated, email-verified user opens `/student`.
2. Submits profile form (`fullName`, `rollNumber`, `dob`, `age`, `department`, `institutionName`, `gender`, `phone`).
3. Rules strictly enforce initial values: `role = 'Student'`, `approvalStatus = 'Pending'`, `verificationStatus = 'Unverified'`, `reviewedBy = ''`, `adminNote = ''`, `createdAt == updatedAt == request.time`.
4. Legacy 12-field profiles missing the 5 protected workflow fields are supported via a **one-time safe backfill** that locks them to `Student`/`Pending`/`Unverified`.
5. Main Admin or Sub-Admin (`canApproveRegistrations`) reviews and sets `Approved` + `Verified` (or `Rejected` + `Unverified`) along with an optional `adminNote`, and optionally creates a linked notification (`ntf_prof__<uid>__<ts>`).

### 4.3 Event Registration & 6-Point Eligibility Check
Client validation (`src/lib/validation.ts`) + Firestore Rules jointly verify:
1. User email is verified.
2. Student profile exists and is `approvalStatus == 'Approved'` **and** `verificationStatus == 'Verified'`.
3. Event exists, `status != 'Completed'`, and `registrationDeadline > request.time`.
4. Athlete age satisfies `minAge <= studentAge <= maxAge`.
5. `registrationType` matches the event (`Individual` or `Team`).
6. Deterministic document ID `eventId + '_' + studentUid` prevents duplicate registrations.
7. Created with `status: 'Pending'`, `adminNote: ''`, `reviewedBy: ''`. Student may also batch a linked confirmation notification (`ntf_sreg__<regId>__<ts>`).

### 4.4 Live Scoring Lifecycle, 45-Minute Window & Atomic Audits

```mermaid
stateDiagram-v2
  [*] --> Draft: create + atomic DRAFT_SAVED audit
  Draft --> Draft: update + atomic DRAFT_SAVED audit
  Draft --> Submitted: update (sets submittedAt = request.time) + atomic SUBMITTED audit
  Submitted --> Corrected: In-Charge <= 45m OR Main Admin<br/>+ atomic CORRECTED / ADMIN_CORRECTION audit<br/>+ atomic score_corrections record<br/>(+ optional audit_alerts)
  Corrected --> Corrected: In-Charge <= 45m OR Main Admin<br/>(correctionCount + 1, same atomic bundle)
  Submitted --> Locked: Main Admin (reason >= 5 chars)<br/>+ atomic LOCKED audit (no score value change)
  Corrected --> Locked: Main Admin (reason >= 5 chars)<br/>+ atomic LOCKED audit (no score value change)
  Locked --> Submitted: Main Admin unlock (reason >= 5 chars)<br/>+ atomic UNLOCKED audit (no score value change)
  Locked --> Corrected: Main Admin ADMIN_CORRECTION (reason >= 5 chars)<br/>+ preserves lockedAt<br/>+ atomic audit + score_corrections
```

- **Bidirectional Atomicity**: `scores.details.lastAuditId` points to the brand-new `score_audit/{id}` created in the same Firestore `WriteBatch`; `score_audit` checks `existsAfter` / `getAfter` on `scores` (and vice versa). Corrections additionally bind `scores.details.lastCorrectionId` ↔ `score_corrections/{id}`.
- **Auto-Lock Calculation**: `isScoreEffectivelyLocked(score, nowMs)` returns `true` when `status === 'Locked'` OR when `nowMs >= submittedAt + 45 minutes`.
- **No Silent Deletion**: `allow delete: if false` on `scores`, `score_corrections`, `score_audit`, and `audit_alerts`.
- **Anomaly Alert Types**: `POST_SUBMIT_CORRECTION`, `THREE_PLUS_CORRECTIONS_MATCH`, `RAPID_CORRECTIONS_10M`, `FIVE_PLUS_CORRECTIONS_INCHARGE`.

### 4.5 Offline Scoring Queue (`src/lib/offlineQueue.ts`)
- When connectivity drops during live matches, Scoring In-Charge drafts are stored in `localStorage` with a `baseUpdatedAtMs` timestamp.
- When back online, the queue detects **conflicts** if the server document's `updatedAt` exceeds `baseUpdatedAtMs`, preventing accidental silent overwrites.

### 4.6 Certificate Upload & Distribution Workflow
- **Upload Endpoint**: `POST /api/certificates/upload` verifies caller Firebase ID token, confirms Main Admin OR Sub-Admin with `canUploadCertificates`, checks real binary magic bytes (`.jpg`, `.png`, `.webp`), stores safely under `/uploads/`, and returns `/api/uploads/:filename`.
- **Firestore Record**: Writes `certificates/{certId}` referencing the image URL and atomically notifies the student via `ntf_cert__<certId>`.

### 4.7 Google Workspace Sync Workflow (`src/lib/googleWorkspace.ts`)
- Uses **client-side-only Google OAuth popup** (`workspaceGoogleProvider`) with Google Calendar & Google Drive scopes; access token stays **in-memory only** (never persisted to `localStorage`/`sessionStorage` and never handled with server secrets).
- Accessible from Student Portal, Admin Console, and `/workspace` to add match events to Google Calendar and manage Drive files.

### 4.8 GitHub Private Repository Push Workflow (`server.ts`)
- Main Admin connects GitHub via server-side OAuth (`/api/auth/url` → `/auth/callback`), storing the session token in an `HttpOnly`, `SameSite=None`, `Secure` cookie.
- `POST /api/github/push-private` packages the project using `server/workspaceFiles.ts` (automatically excluding secrets, `.env`, `node_modules`, `dist`, `uploads`, and build artifacts) and pushes to GitHub via the GitHub REST API.

---

## 5. Complete Features & Sports Catalogue

### Core Platform Features
- **Public Meet Hub**: Live banner announcements, event directory, schedules, venue/level/division badges, rules modal.
- **Standings, Rankings & Medals**: Tie-aware **1, 1, 3, 4** competition ranking (`computeEventStandings`), automatically excludes `Draft` scores, medal tally (`Gold`/`Silver`/`Bronze`) by institution/athlete.
- **Knockout Brackets**: Automatic power-of-2 bracket generation with `BYE` auto-advancement (`generateKnockoutNodes`) and interactive `BracketView`.
- **CSV Report Export**: Structured downloadable reports (`src/lib/reports.ts`) with auto-lock state.
- **Notifications Center**: Category-typed notifications (`Registration`, `Match`, `Result`, `Account`, `Announcement`) with per-user read state and `localStorage` tracking for `ALL` broadcasts.
- **PWA Installability & Offline Caching**: `vite-plugin-pwa` with Workbox (`autoUpdate`, caches app shell + Google Fonts, `5 MB` max precache limit), `PWAInstallButton`, and `OfflineIndicator`.
- **Error Handling & Diagnostics**: Global `ErrorBoundary`, structured `OperationType` + `FirestoreErrorInfo` logger (`handleFirestoreError` / `reportFirestoreActionError`), user-friendly error mapping (permissions, quota, offline, timeout).

### All 10 Core Scoring Engines
1. `TIME` — Fastest time wins (track, swimming, cycling, rowing, race walking)
2. `DISTANCE` — Highest mark/weight wins (jumps, throws, weightlifting, gilli-danda)
3. `MULTI_EVENT` — Combined multi-discipline points (Decathlon, Heptathlon, Pentathlon)
4. `GOALS` — Head-to-head goals (Football, Field Hockey, Handball, Water Polo, Netball, Roll Ball)
5. `POINTS` — Head-to-head points (Kabaddi, Kho-Kho, Basketball, Rugby, Chess, Carrom, Snooker, Tug of War, etc.)
6. `RUNS` — Innings/runs with Super Over support (Cricket, Baseball, Softball)
7. `SETS` — Set/game-based scoring (Badminton, Table Tennis, Tennis, Volleyball, Squash, Sepak Takraw, Pickleball)
8. `JUDGING` — Panel scores (Mallakhamb, Yogasana, Diving, Gymnastics)
9. `COMBAT` — Rounds/bouts/penalties/ippon (Boxing, Wrestling, Judo, Taekwondo, Karate, MMA, Kickboxing, etc.)
10. `PAR_STROKE` — Precision/target/par-stroke scoring (Shooting, Archery, Golf, Equestrian)

### All 7 Sport Categories & 65 Sport Profiles (`src/lib/sportProfiles.ts`)

| # | Category | Count | Sports Included |
| :- | :--- | :-: | :--- |
| 1 | **Athletics** | 9 | Sprints (100m, 200m, 400m), Middle & Long Distance (800m–Marathon), Hurdles & Steeplechase, Relays (4×100m, 4×400m, Mixed), Race Walking (5km–35km), Horizontal Jumps (Long & Triple), Vertical Jumps (High Jump, Pole Vault), Throws (Shot Put, Discus, Javelin, Hammer), Combined Events (Decathlon/Heptathlon/Pentathlon) |
| 2 | **Indigenous & Traditional Indian Games** | 10 | Kabaddi (Standard & Circle), Kho-Kho, Mallakhamb (Pole, Hanging, Rope), Yogasana (Traditional, Artistic, Rhythmic), Tug of War, Atya Patya, Lagori (Seven Stones) & Pittu, Gilli-Danda, Langdi, Mallayuddha / Kushti |
| 3 | **Combat & Martial Arts** | 12 | Boxing, Kickboxing, Muay Thai, Wrestling (Freestyle & Greco-Roman), Judo, Taekwondo (Kyorugi & Poomsae), Karate (Kumite & Kata), Wushu (Sanda & Taolu), Pencak Silat, MMA, Fencing (Foil, Épée, Sabre), Thang-Ta / Gatka / Silambam / Sqay |
| 4 | **Outdoor & Indoor Team Sports** | 11 | Cricket (Test, ODI, T20, T10), Football & Futsal, Field Hockey, Basketball (5v5 & 3×3), Volleyball & Beach Volleyball, Handball, Rugby (7s & 15s), Baseball & Softball, Netball & Korfball, Throwball, Roll Ball & Roller Hockey |
| 5 | **Racquet, Paddle & Net Sports** | 7 | Badminton, Table Tennis, Lawn Tennis, Squash, Sepak Takraw, Soft Tennis & Tennikoit, Pickleball & Padel |
| 6 | **Indoor Board, Cue & Mind Sports** | 4 | Chess (Classical, Rapid, Blitz), Carrom, Billiards & Snooker, Contract Bridge |
| 7 | **Aquatics, Precision & Strength Sports** | 12 | Swimming, Water Polo, Diving, Shooting (Air Rifle/Pistol, 25m, 50m, Shotgun), Archery (Recurve, Compound, Indian Round), Weightlifting & Powerlifting, Artistic & Rhythmic Gymnastics, Cycling & Roller Skating, Rowing / Canoeing / Kayaking, Golf, Equestrian — **Total: 65 profiles** |

*(Note: Competition levels supported: `Mandal`, `District`, `College`, `Inter-Polytechnic`, `State`, `National`, `International`, `Open`. Formats: `Knockout`, `League`, `Round Robin`, `League-cum-Knockout`, `Multi-Round`, `Finals`. Gender categories: `Open`, `Men`, `Women`, `Mixed`.)*

---

## 6. Total `iSPORTS_ER_Diagram`

Complete Entity-Relationship Diagram covering **all 19 Cloud Firestore collections** (plus the `test/connection` health-check document):

```mermaid
erDiagram
  ADMINS {
    string uid PK
    string email
    string name
    string grantedBy FK
    timestamp createdAt
  }

  USERS {
    string uid PK
    string email
    string fullName
    string rollNumber
    string dob
    int age
    string department
    string institutionName
    string gender "Male|Female|Other"
    string phone
    string role "Student"
    string approvalStatus "Pending|Approved|Rejected"
    string verificationStatus "Unverified|Verified"
    string reviewedBy FK
    string adminNote
    timestamp createdAt
    timestamp updatedAt
  }

  SUB_ADMIN_ACCOUNTS {
    string accountId PK
    string name
    string assignedEmail
    string[] assignedEventIds FK
    map permissions "5 boolean flags"
    bool isActive
    string createdBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  SUB_ADMIN_BINDINGS {
    string uid PK
    string accountId FK
    string email
    timestamp createdAt
  }

  INCHARGE_ACCOUNTS {
    string accountId PK
    string name
    string assignedEmail
    string[] assignedEventIds FK
    string[] assignedMatchIds FK
    timestamp expiresAt
    bool isActive
    string createdBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  INCHARGE_BINDINGS {
    string uid PK
    string accountId FK
    string email
    timestamp createdAt
  }

  INSTITUTIONS {
    string institutionId PK
    string name
    string code
    string city
    bool isActive
    string createdBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  SPORTS {
    string sportId PK
    string sportKey
    string name
    string category "7 categories"
    string defaultScoringEngine "10 engines"
    string governingBody
    string scoringSystemLabel
    int teamSizeMin
    int teamSizeMax
    string description
    string detailedRules
    string matchExample
    string tieBreakerRule
    string ruleVersion
    bool isActive
    string createdBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  EVENTS {
    string eventId PK
    string name
    string sportId FK
    string sportKey
    string sportName
    string governingBody
    string scoringSystemLabel
    string ageDivision
    string matchExample
    string institutionName
    string description
    string competitionLevel "8 levels"
    string genderCategory "Open|Men|Women|Mixed"
    string tournamentFormat "6 formats"
    timestamp eventDate
    string venue
    string rules
    int minAge
    int maxAge
    timestamp registrationDeadline
    string registrationType "Individual|Team"
    string scoringEngine "10 engines (locked)"
    string status "Open|Live|Completed"
    bool resultsPublished
    int maxParticipants
    string createdBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  REGISTRATIONS {
    string registrationId PK "eventId_studentUid"
    string eventId FK
    string eventName
    string studentUid FK
    string studentName
    string rollNumber
    int studentAge
    string department
    string registrationType "Individual|Team"
    string teamName
    string[] teamMembers
    string status "Pending|Approved|Rejected"
    string adminNote
    string reviewedBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  MATCHES {
    string matchId PK
    string eventId FK
    string eventName
    string sportKey
    string roundName
    int matchNumber
    string scoringEngine "10 engines (locked)"
    string participantAName
    string participantBName
    string[] heatParticipants
    timestamp scheduledAt
    string venue
    string status "Scheduled|Live|Completed|Walkover|Withdrawn"
    string winnerName
    string createdBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  SCORES {
    string scoreId PK
    string matchId FK
    string eventId FK
    string sportKey
    string scoringEngine "10 engines (locked)"
    number scoreA
    number scoreB
    string metricLabel
    map details "includes lastAuditId, lastCorrectionId"
    map[] heatEntries
    string winnerName
    string status "Draft|Submitted|Corrected|Locked"
    int correctionCount
    timestamp submittedAt
    timestamp lockedAt
    string lastUpdatedByUid FK
    string lastUpdatedByName
    timestamp createdAt
    timestamp updatedAt
  }

  SCORE_CORRECTIONS {
    string correctionId PK
    string scoreId FK
    string matchId FK
    string eventId FK
    string previousSummary
    string newSummary
    string reason "min 5 chars"
    string actorUid FK
    string actorName
    string actorRole "Admin|SubAdmin|InCharge"
    timestamp createdAt
  }

  SCORE_AUDIT {
    string auditId PK
    string scoreId FK "or eventId/regId/certId"
    string matchId FK
    string eventId FK
    string action "14 audit actions"
    string previousSummary
    string newSummary
    string reason
    string actorUid FK
    string actorName
    string actorRole "Admin|SubAdmin|InCharge"
    timestamp createdAt
  }

  AUDIT_ALERTS {
    string alertId PK
    string eventId FK
    string matchId FK
    string scoreId FK
    string alertType "4 alert types"
    string severity "Medium|High|Critical"
    string message
    string triggeredByUid FK
    string triggeredByName
    string status "Open|Acknowledged|Resolved"
    string resolvedBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  BRACKETS {
    string bracketId PK
    string eventId FK
    string eventName
    int totalRounds "1..5"
    string championName
    map[] nodes "max 32"
    string createdBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  CERTIFICATES {
    string certId PK
    string studentUid FK
    string studentName
    string rollNumber
    string eventId FK
    string eventName
    string sportName
    string position "1st|2nd|3rd|Participation"
    string imageUrl
    string awardedDate
    string uploadedBy FK
    timestamp createdAt
    timestamp updatedAt
  }

  NOTIFICATIONS {
    string notificationId PK "ntf_reg__|ntf_prof__|ntf_cert__|ntf_sreg__"
    string recipientUid "uid or ALL"
    string title
    string message
    string category "Registration|Match|Result|Account|Announcement"
    bool isRead
    string createdBy FK
    timestamp createdAt
  }

  APP_SETTINGS {
    string settingId PK "default"
    string meetTitle
    string institutionName
    int correctionWindowMinutes "5..180"
    bool allowPublicRegistration
    string bannerAnnouncement
    string updatedBy FK
    timestamp updatedAt
  }

  ADMINS ||--o{ SUB_ADMIN_ACCOUNTS : "creates/manages"
  ADMINS ||--o{ INCHARGE_ACCOUNTS : "creates/manages"
  ADMINS ||--o{ INSTITUTIONS : "creates/manages"
  ADMINS ||--o{ SPORTS : "creates/manages"
  ADMINS ||--o{ APP_SETTINGS : "configures"
  ADMINS ||--o{ NOTIFICATIONS : "broadcasts/sends"

  SUB_ADMIN_ACCOUNTS ||--o| SUB_ADMIN_BINDINGS : "binds email to UID"
  INCHARGE_ACCOUNTS ||--o| INCHARGE_BINDINGS : "binds email to UID"

  SUB_ADMIN_ACCOUNTS }o--o{ EVENTS : "assignedEventIds"
  INCHARGE_ACCOUNTS }o--o{ EVENTS : "assignedEventIds"
  INCHARGE_ACCOUNTS }o--o{ MATCHES : "assignedMatchIds"

  INSTITUTIONS ||--o{ USERS : "institutionName (logical)"
  SPORTS ||--o{ EVENTS : "defines rules & engine"

  EVENTS ||--o{ REGISTRATIONS : "receives entries"
  USERS ||--o{ REGISTRATIONS : "submits"

  EVENTS ||--o{ MATCHES : "schedules"
  EVENTS ||--o| BRACKETS : "generates knockout tree"

  MATCHES ||--o{ SCORES : "scored by"
  EVENTS ||--o{ SCORES : "aggregates"

  SCORES ||--o{ SCORE_AUDIT : "details.lastAuditId (atomic)"
  SCORES ||--o{ SCORE_CORRECTIONS : "details.lastCorrectionId (atomic)"
  SCORES ||--o{ AUDIT_ALERTS : "triggers anomaly alerts"

  EVENTS ||--o{ SCORE_AUDIT : "event-scoped audit"
  EVENTS ||--o{ AUDIT_ALERTS : "event-scoped alerts"
  EVENTS ||--o{ CERTIFICATES : "awards"
  USERS ||--o{ CERTIFICATES : "earns"

  USERS ||--o{ NOTIFICATIONS : "receives"
  REGISTRATIONS ||--o{ NOTIFICATIONS : "ntf_reg / ntf_sreg"
  CERTIFICATES ||--o| NOTIFICATIONS : "ntf_cert"
  USERS ||--o{ NOTIFICATIONS : "ntf_prof"
```

---

## 7. Database Details (Cloud Firestore & Security Rules)

### Environments
- **Production Database**: Firebase Project `isports-8f1c9`, database `(default)`.
- **AI Studio Preview Database**: Firebase Project `smooth-streamer-2c43l`, database `ai-studio-a5fcb547-c97b-4090-9ea0-13a2a7c1f4f1`.
- **Schema Source of Truth**: `firebase-blueprint.json` (19 entities & collection paths).
- **Security Rules File**: `firestore.rules` (rules version `'2'`, strict global default deny `match /{document=**} { allow read, write: if false; }`).

### Summary of All 19 Collections & Permissions

| Collection | `get` / `list` | `create` | `update` | `delete` |
| :--- | :--- | :--- | :--- | :--- |
| `users/{uid}` | Owner, Main Admin, Sub-Admin (`canApproveRegistrations`) | Owner only (forced `Student`/`Pending`/`Unverified`) | Owner (profile fields or legacy 12-field backfill), or Admin/Sub-Admin (approve/reject only) | Main Admin |
| `admins/{uid}` | Owner, Main Admin | Main Admin | Denied | Main Admin (not self) |
| `sub_admin_accounts/{id}` | Main Admin, or matching `assignedEmail` | Main Admin | Main Admin | Main Admin |
| `sub_admin_bindings/{uid}` | Owner, Main Admin | Owner (active matching email account) | Owner (`accountId` only) | Owner, Main Admin |
| `incharge_accounts/{id}` | Main Admin, or matching `assignedEmail` | Main Admin | Main Admin | Main Admin |
| `incharge_bindings/{uid}` | Owner, Main Admin | Owner (active, unexpired matching email account) | Owner (`accountId` only) | Owner, Main Admin |
| `institutions/{id}` | Public | Main Admin | Main Admin | Main Admin |
| `sports/{id}` | Public | Main Admin | Main Admin | Main Admin |
| `events/{id}` | Public | Main Admin, active Sub-Admin (`canManageEvents`) | Main Admin, assigned Sub-Admin (`canManageEvents`); `scoringEngine` locked | Main Admin |
| `registrations/{id}` | Main Admin, assigned Sub-Admin (`canApproveRegistrations` or `canUploadCertificates`+`Approved`), student owner, assigned In-Charge (`Approved`) | Verified, Approved student only; ID = `eventId_uid`; age/deadline/type checked | Main Admin, assigned Sub-Admin (`canApproveRegistrations`) | Main Admin, or student owner if `Pending` |
| `matches/{id}` | Public | Main Admin, assigned Sub-Admin (`canManageFixtures`) | Admin/Sub-Admin (fixture fields) or assigned In-Charge (`status`, `winnerName`) | Main Admin |
| `scores/{id}` | Public | Main Admin or assigned In-Charge + atomic `DRAFT_SAVED`/`SUBMITTED` audit | Traced paths only (no blanket admin bypass) + atomic `score_audit` (+ `score_corrections` on correction); 45m window for In-Charge | **Denied (`false`)** |
| `score_corrections/{id}` | Main Admin, assigned Sub-Admin (`canReviewAudit`), assigned In-Charge | Atomic with `scores` update (`lastCorrectionId` linked, reason ≥ 5 chars) | **Denied (`false`)** | **Denied (`false`)** |
| `score_audit/{id}` | Main Admin, assigned Sub-Admin (`canReviewAudit`), assigned In-Charge | Admin (traced), event-scoped Sub-Admin (`existsAfter`/`getAfter`), In-Charge (atomic `lastAuditId`) | **Denied (`false`)** | **Denied (`false`)** |
| `audit_alerts/{id}` | Main Admin, assigned Sub-Admin (`canReviewAudit`), assigned In-Charge | Main Admin, or atomic with `scores` `Corrected` update | Main Admin, assigned Sub-Admin (`canReviewAudit`) | **Denied (`false`)** |
| `brackets/{id}` | Public | Main Admin, assigned Sub-Admin (`canManageFixtures`) | Admin/Sub-Admin or assigned In-Charge (`championName`, `nodes`) | Main Admin |
| `certificates/{id}` | Main Admin, assigned Sub-Admin (`canUploadCertificates`), student owner | Main Admin, assigned Sub-Admin (`canUploadCertificates`) | Main Admin, assigned Sub-Admin (`position`, `imageUrl`, `awardedDate`) | Main Admin |
| `notifications/{id}` | Main Admin, `recipientUid == 'ALL'`, owner | Main Admin (any), or atomic ID-linked (`ntf_reg__`, `ntf_prof__`, `ntf_cert__`, `ntf_sreg__`) with `isRead == false` | Main Admin or recipient (`isRead` only) | Main Admin or recipient |
| `app_settings/{id}` | Public | Main Admin | Main Admin | **Denied (`false`)** |

*(Plus `test/connection`: public `get` only for startup connectivity validation.)*

### Query Compatibility & Security Engineering Highlights
- **List Rule Compatibility**: Every `allow list` expression aligns with the app's Firestore queries (`eventId` for Sub-Admin/In-Charge, `studentUid` for Student registrations/certificates, `recipientUid in [uid, 'ALL']` for notifications, exact `assignedEmail` for account discovery, and unscoped queries for Main Admin).
- **Expression Limit Optimization**: Role/lookup helpers use `let` bindings and single-evaluation helper functions; exact-key checks use `hasExactKeys(data, keys)` (`data.size() == keys.size() && data.keys().hasOnly(keys)`) instead of redundant `hasAll && hasOnly`; bidirectional `lastAuditId`/`lastCorrectionId` links eliminate repeated role lookups across 4-document atomic batches so every legitimate operation passes cleanly under Firestore's 1,000-expression evaluation limit.
- **No Ternary Operators**: Rules strictly avoid `?:` (unsupported in Firestore Rules v2 grammar).
- **Emulator Verified**: Tested against the **real Firebase Firestore Rules Emulator** (`firestore.rules.test.ts` — **19/19 tests passed, 0 failed**, covering 6 suites + 17 Dirty Dozen cases).
- **Rules ESLint**: `npx eslint firestore.rules` passes cleanly with `@firebase/eslint-plugin-security-rules`.

### Production Rules Deployment Note
> Updated `firestore.rules` have **NOT** been automatically deployed to production `isports-8f1c9`. Deploy manually after review:
> ```bash
> npx firebase-tools deploy --only firestore:rules --project isports-8f1c9
> ```

---

## 8. Complete Files & Folders Reference

```text
/
├── .env.example                    # Environment variable template (no real secrets)
├── .gitignore                      # Excludes node_modules, dist, uploads, secrets
├── .github/
│   └── workflows/
│       ├── android-apk.yml         # Primary native Kotlin + Compose APK build & direct release
│       ├── build-android-apk.yml   # Legacy Capacitor APK builder (manual only)
│       └── deploy-web.yml          # GitHub Pages CI/CD build, checks & deploy
├── android/                        # Native Android project (Kotlin + Jetpack Compose)
│   ├── build.gradle.kts            # Top-level Gradle config
│   ├── settings.gradle.kts         # Gradle settings
│   ├── gradle.properties           # Gradle JVM & Android flags
│   ├── gradle/wrapper/
│   │   └── gradle-wrapper.properties
│   └── app/
│       ├── build.gradle.kts        # com.indian.isports, SDK 24..35, Java 21, Compose & Firebase BoM
│       ├── proguard-rules.pro      # Release shrinking/obfuscation rules
│       └── src/main/
│           ├── AndroidManifest.xml
│           ├── java/com/indian/isports/
│           │   ├── ISportsApplication.kt
│           │   └── MainActivity.kt
│           └── res/                # Launcher icons, drawables, strings, themes
├── capacitor.config.json           # Legacy Capacitor metadata (com.indian.isports, iSPORTS)
├── docs/
│   └── iSPORTS_COMPLETE_DOCUMENTATION.md  # This document
├── eslint.config.js                # ESLint config (includes Firestore security rules plugin)
├── firebase-applet-config.json     # AI Studio preview Firebase client config
├── firebase-blueprint.json         # Complete JSON Schema & Firestore collection blueprint
├── firebase.json                   # Firebase CLI config (points to firestore.rules)
├── firestore.rules                 # Hardened production-grade Firestore security rules
├── firestore.rules.test.ts         # Real Firestore Rules Emulator test suite (19 tests)
├── index.html                      # HTML entry point & SEO metadata
├── metadata.json                   # App name, description & capabilities metadata
├── package.json                    # Dependencies and npm scripts
├── public/                         # Static PWA assets (icons, apple-touch-icon, assets/)
├── security_spec.md                # Security threat model & test specification
├── server/
│   └── workspaceFiles.ts           # Repo packager (excludes secrets/dist/node_modules/uploads)
├── server.ts                       # Express full-stack server (port 3000) & Vite middleware
├── src/
│   ├── App.tsx                     # Root router, layout shell, error banner & ErrorBoundary
│   ├── main.tsx                    # React DOM entry point
│   ├── index.css                   # Tailwind CSS v4 (@import "tailwindcss")
│   ├── vite-env.d.ts               # Vite TypeScript declarations
│   ├── assets/                     # Bundled/unbundled visual assets
│   ├── context/
│   │   └── AuthContext.tsx         # Auth state, role/binding loader, session generation guard
│   ├── components/
│   │   ├── ArenaGraphic.tsx        # Arena/sport header graphics
│   │   ├── BracketView.tsx         # Knockout tournament bracket renderer
│   │   ├── CertificatePreview.tsx  # Winner certificate card/preview
│   │   ├── ErrorBoundary.tsx       # React crash boundary
│   │   ├── Footer.tsx              # Site footer with navigation
│   │   ├── GoogleSignInButton.tsx  # Google sign-in button
│   │   ├── GoogleWorkspaceHub.tsx  # Google Calendar & Drive sync UI
│   │   ├── Navbar.tsx              # Top navigation & role switcher
│   │   ├── OfflineIndicator.tsx    # Network offline indicator banner
│   │   ├── PWAInstallButton.tsx    # Install-to-device prompt trigger
│   │   ├── PortalAuthCard.tsx      # Shared auth card for portals
│   │   └── SpecializedScoringEditor.tsx  # Sport-specific score entry forms
│   ├── lib/
│   │   ├── firebase.ts             # Resilient Firebase Auth/Firestore + 3-tier read fallback
│   │   ├── googleWorkspace.ts      # Client-side Calendar & Drive API helpers
│   │   ├── offlineQueue.ts         # Offline score draft queue with conflict detection
│   │   ├── reports.ts              # Structured CSV report builder & exporter
│   │   ├── scoringEngine.ts        # Standings (1,1,3,4), medals, brackets, 45m auto-lock
│   │   ├── serverTime.ts           # Trusted server clock offset helper
│   │   ├── sportProfiles.ts        # 65 sport profiles across 7 categories & 10 engines
│   │   ├── sportTheme.ts           # Category colors, icons & APP_IMAGES
│   │   ├── useMeetData.ts          # Public 7-collection loader hook
│   │   ├── usePWAInstall.ts        # beforeinstallprompt hook
│   │   └── validation.ts           # Student profile & 6-point eligibility validation
│   ├── pages/
│   │   ├── AdminPortal.tsx         # Main Admin & Sub-Admin dashboard (events/audits/certs/GitHub)
│   │   ├── AuthPortal.tsx          # Unified login/signup/reset flows
│   │   ├── InChargePortal.tsx      # Live scoring, offline queue & 45m correction console
│   │   ├── PublicPortal.tsx        # Public landing & meet overview
│   │   ├── StandingsAndBrackets.tsx # Results, rankings, medals & brackets views
│   │   ├── StudentPortal.tsx       # Student onboarding, registrations, certificates, alerts
│   │   └── WorkspacePortal.tsx     # Dedicated Google Calendar & Drive workspace page
│   └── types/
│       └── isports.ts              # Shared TypeScript interfaces & enums
├── tests/
│   └── isports.test.ts             # Automated unit test suite (9 tests)
├── tsconfig.json                   # TypeScript config
├── uploads/                        # Local uploaded certificate images (runtime, excluded from git)
└── vite.config.ts                  # Vite, Tailwind v4, React, virtual Firebase config & PWA setup
```

---

## 9. Backend Server & API Reference (`server.ts`)

Runs Express on **Port 3000** with `vite.middlewares` mounted in development (`npm run dev`). Static GitHub Pages deployments do **not** have these endpoints — the web client degrades gracefully when hosted on `*.github.io`.

| Method | Endpoint | Auth / Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Liveness probe (`{ status: 'ok' }`) |
| `GET` | `/api/server-time` | Public (`no-store`) | Returns `{ serverTimeMs }` for clock synchronization |
| `GET` | `/api/firestore-read/health` | Public | Checks reachability of Firestore REST endpoint |
| `GET` | `/api/firestore-read/doc/:collection/:docId` | Allowlisted (`users`, `admins`, `sub_admin_bindings`, `incharge_bindings`, `sub_admin_accounts`, `incharge_accounts`) | Same-origin read-only Firestore doc proxy forwarding caller Bearer token verbatim |
| `POST` | `/api/firestore-read/query` | Public allowlist (7 public collections) / Auth allowlist (`sub_admin_accounts`, `incharge_accounts`) | Same-origin read-only Firestore query proxy forwarding caller Bearer token verbatim |
| `GET` | `/api/auth/status` | Main Admin / Cookie session | Returns GitHub OAuth configuration & connection status |
| `GET` | `/api/auth/url` | Main Admin | Starts GitHub OAuth authorization popup flow |
| `GET` | `/auth/callback` (and `/auth/callback/`) | OAuth state + CSRF cookie | Exchanges GitHub OAuth code and stores token in `HttpOnly`, `SameSite=None`, `Secure` cookie |
| `POST` | `/api/auth/logout` | Cookie session | Clears GitHub OAuth session cookie |
| `POST` | `/api/github/push-private` | GitHub OAuth cookie | Packages clean source files via `server/workspaceFiles.ts` and pushes to GitHub |
| `POST` | `/api/certificates/upload` | Firebase ID Token (Main Admin or Sub-Admin with `canUploadCertificates`) | Validates image magic bytes (`.jpg`/`.png`/`.webp`), saves to `/uploads/`, returns URL |
| `GET` | `/api/uploads/:filename` | Public (safe filename validation) | Serves uploaded certificate image files |
| `GET` | `/*` | Public | SPA fallback serving `index.html` / built `dist/index.html` |

---

## 10. Application Building, Local Development & Testing

### Prerequisites
- **Web / Backend**: Node.js `22+`, npm (or bun)
- **Android (Native)**: JDK `21` (Temurin), Android SDK API `35`, Build-Tools `35.0.0`, Gradle `8.11.1`
- **Firestore Emulator Testing**: `firebase-tools` CLI + Java JRE/JDK `21+` (Note: `firebase-tools@16+` will require Java `25+`)

### Environment Variables (`.env.example`)
| Variable | Required For | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | AI Studio runtime | Server-side Gemini API key (configured via Secrets) |
| `APP_URL` | Full-stack server | Cloud Run / hosted base URL for OAuth callbacks |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional backend | GitHub OAuth App credentials for Admin Portal private push |
| `VITE_FIREBASE_API_KEY` | Production / GitHub Pages | Firebase Web App API key (`isports-8f1c9`) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Production / GitHub Pages | `isports-8f1c9.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Production / GitHub Pages | `isports-8f1c9` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Optional | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Optional | Firebase sender ID |
| `VITE_FIREBASE_APP_ID` | Production / GitHub Pages | `1:876310472673:web:1fb40ba228e21a63b8d4a0` |
| `VITE_FIREBASE_MEASUREMENT_ID` | Optional | Analytics measurement ID |
| `VITE_FIREBASE_DATABASE_ID` | Optional | Defaults to `(default)` when env overrides are active |

### NPM Scripts (`package.json`)
| Script | Command | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | `tsx server.ts` | Start Express + Vite dev server on port 3000 |
| `npm run build` | `vite build` | Production SPA/PWA build to `dist/` (also copies `src/assets` → `dist/src/assets`) |
| `npm start` | `node server.ts` | Run server in production mode |
| `npm run preview` | `vite preview` | Preview built `dist/` locally |
| `npm run lint` | `tsc --noEmit` | TypeScript static type check |
| `npm test` | `tsx --test tests/isports.test.ts` | Run 9 unit tests (scoring, rankings, eligibility, offline conflicts, reports, push packager) |
| `npm run clean` | `rm -rf dist server.js` | Remove build outputs |

### Verification Commands & Latest Verified Status
| Check | Command | Status |
| :--- | :--- | :--- |
| **TypeScript** | `npm run lint` (`tsc --noEmit`) | Passed (0 errors) |
| **Unit Tests** | `npm test` | **9 passed, 0 failed** |
| **Production Build** | `npm run build` (`vite build`) | Succeeded |
| **Security Rules ESLint** | `npx eslint firestore.rules` | Clean (0 errors) |
| **Firestore Rules Emulator** | `firebase emulators:exec --only firestore --project demo-isports-rules-test "npx tsx --test firestore.rules.test.ts"` | **19 passed, 0 failed** (6 suites) |

### Building the Native Android APK Locally
```bash
cd android
gradle clean --no-daemon
gradle assembleDebug --no-daemon --stacktrace
```
Output APK path: `android/app/build/outputs/apk/debug/app-debug.apk` (package `com.indian.isports`, `versionName = 1.0.0`, `versionCode = 1`).  
*(Supply `android/app/google-services.json` if enabling full Firebase integration in the native build; `build.gradle.kts` auto-applies `com.google.gms.google-services` only when present.)*

---

## 11. Deployments & Servers

| Environment | Hosting / Server | Firebase Project / DB | What Runs |
| :--- | :--- | :--- | :--- |
| **AI Studio Dev / Shared Preview** | Cloud Run + Express (`server.ts`, port 3000) | `smooth-streamer-2c43l` / `ai-studio-a5fcb547-c97b-4090-9ea0-13a2a7c1f4f1` | Full-stack: React SPA/PWA + `/api/*` routes (server time, Firestore read proxy, certificate upload, GitHub OAuth push) |
| **Production Web** | GitHub Pages (`barlashiva725-byte.github.io/ISPORTS/`) | `isports-8f1c9` / `(default)` | Static frontend only (`dist/` + `404.html`). Firebase Auth, Firestore, and Google Calendar/Drive run directly from browser. |
| **Native Android App** | GitHub Releases (`iSPORTS-v1.0.0-debug.apk`) | Configured via `google-services.json` secret (`GOOGLE_SERVICES_JSON_B64`) or `BuildConfig` | Kotlin + Jetpack Compose APK (`minSdk 24`, `targetSdk 35`, `compileSdk 35`) |

### Important Hosting Differences
- **Authorized Domains**: Add `barlashiva725-byte.github.io` under **Firebase Console (`isports-8f1c9`) → Authentication → Settings → Authorized domains** for production Google Sign-In.
- **Certificate Uploads on GitHub Pages**: `/api/certificates/upload` requires the Express backend (`server.ts`); on static GitHub Pages deployments, certificate images must be hosted externally or uploaded via the Cloud Run/Express deployment.
- **Server-Time Endpoint**: On GitHub Pages, `GET /api/server-time` is unavailable, so the client falls back cleanly to device time while Firestore Security Rules still enforce authoritative `request.time`.

---

## 12. GitHub `ISPORTS` Repository & CI/CD Workflows

- **Repository**: `https://github.com/barlashiva725-byte/ISPORTS`
- **Default Branch**: `main`
- **GitHub Pages URL**: `https://barlashiva725-byte.github.io/ISPORTS/` (Settings → Pages → Source → **GitHub Actions**)
- **Direct APK Release URL**: `https://github.com/barlashiva725-byte/ISPORTS/releases/latest`

### All 3 GitHub Actions Workflows

#### 1. `.github/workflows/deploy-web.yml` — Web App to GitHub Pages
- **Triggers**: Push to `main`, manual `workflow_dispatch`.
- **Concurrency**: Group `pages`, `cancel-in-progress: false`.
- **Key Steps**:
  1. Checkout + Node.js 22 + `npm install --no-audit --no-fund --legacy-peer-deps`.
  2. **Validate production Firebase config**: Fails early if `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, or `VITE_FIREBASE_APP_ID` are missing, or if `VITE_FIREBASE_PROJECT_ID` is still set to the preview project `smooth-streamer-2c43l`.
  3. **Quality Gate**: Runs `npm run lint` (`tsc --noEmit`) and `npm test` (9 unit tests).
  4. **Build**: `npx vite build --base="/ISPORTS/"` and copies `src/assets/` to `dist/src/assets/`.
  5. **Bundle Guard**: Verifies `dist/assets/` embeds the target `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_AUTH_DOMAIN` and contains **zero** references to `smooth-streamer-2c43l`.
  6. **SPA Fallback**: Copies `dist/index.html` → `dist/404.html`.
  7. Uploads artifact and deploys via `actions/deploy-pages@v4`.

#### 2. `.github/workflows/android-apk.yml` — Native Android APK (Primary)
- **Triggers**: Push to `main` touching `android/**` or `.github/workflows/android-apk.yml`, plus manual `workflow_dispatch`.
- **Concurrency**: Group `android-apk-release`, `cancel-in-progress: false`.
- **Job 1 — `build-debug-apk`**:
  - Java 21 (Temurin), Android SDK API 35, Build-Tools `35.0.0`, Gradle `8.11.1`.
  - Decodes optional `GOOGLE_SERVICES_JSON_B64` secret and validates it contains package `com.indian.isports`.
  - Verifies clean package layout (fails if stale reserved-keyword `in/indian/isports` exists).
  - Runs `gradle clean --no-daemon` and `gradle assembleDebug --no-daemon --stacktrace`.
  - Copies `android/app/build/outputs/apk/debug/app-debug.apk` → **`iSPORTS-v1.0.0-debug.apk`**, computes SHA-256, and verifies via `aapt2 dump badging` (`name='com.indian.isports'`, `versionName='1.0.0'`, `versionCode='1'`).
  - Publishes the **direct `.apk` file (NO ZIP)** to GitHub Release tag **`v1.0.0-debug`** (title: `iSPORTS v1.0.0 – Android Debug APK`), deletes any stale `.zip/.ZIP/.apk/.APK` assets, fails if any `.zip` remains, and only claims `--latest` if `v1.0.0` doesn't already exist.
- **Job 2 — `build-signed-release`** (`workflow_dispatch` only, gated on signing secrets):
  - Runs only if `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` are all set.
  - Builds `gradle assembleRelease --no-daemon --stacktrace`, publishes `iSPORTS-v1.0.0-release.apk` under tag `v1.0.0` with `--latest`, and deletes the temporary keystore in `if: always()`.

#### 3. `.github/workflows/build-android-apk.yml` — Legacy Capacitor Wrapper
- **Trigger**: Manual `workflow_dispatch` **only** (never runs on push and never overwrites `android/` in git).
- Builds web bundle with `--base=./`, installs Capacitor 7 temporarily in CI, builds `iSPORTS-app.apk` under tag `latest-apk`, and passes `--latest=false` if `v1.0.0` or `v1.0.0-debug` already exists so it never hijacks `/releases/latest`.

### Required GitHub Repository Variables / Secrets
- **Required for GitHub Pages (`Settings → Secrets and variables → Actions`)**:
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN` (`isports-8f1c9.firebaseapp.com`)
  - `VITE_FIREBASE_PROJECT_ID` (`isports-8f1c9`)
  - `VITE_FIREBASE_APP_ID` (`1:876310472673:web:1fb40ba228e21a63b8d4a0`)
  - Optional: `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_MEASUREMENT_ID`, `VITE_FIREBASE_DATABASE_ID` (`(default)`)
- **Optional for Native Android**:
  - `GOOGLE_SERVICES_JSON_B64` (base64-encoded `google-services.json` for `com.indian.isports`)
  - Signing release secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`

---

## 13. Advantages & Disadvantages

### Advantages
1. **Comprehensive Sport Coverage**: 65 preconfigured sport profiles across 7 categories and 10 specialized scoring engines with Indian governing-body terminology and SGFI age divisions.
2. **Defense-in-Depth Security**: Server-enforced Firestore Security Rules covering 19 collections, atomic immutable audit logs (`score_audit` & `score_corrections`), no score/audit deletion, event-scoped Sub-Admin permissions, expiring In-Charge assignments, and verified via real Firestore Rules Emulator tests (19/19 passing).
3. **Offline Resilience & Network Fallback**: 3-tier read cascade (`SDK → direct HTTPS REST → same-origin proxy`), local offline scoring queue with conflict detection, and Workbox PWA asset caching.
4. **Dual Hosting Flexibility**: Works as a full-stack Express + Cloud Run app and as a zero-cost static GitHub Pages frontend, plus installable PWA and direct-download native Android APK (no ZIP extraction required).
5. **Automated CI/CD Guardrails**: GitHub Actions validate production Firebase config, run TypeScript checks and unit tests before Pages deploy, verify APK badging & SHA-256, and enforce direct `.apk` releases with zero ZIP clutter.
6. **Zero-Cost Client Integrations**: Google Calendar & Drive OAuth runs strictly client-side with in-memory tokens (no secrets stored).

### Disadvantages / Trade-offs
1. **Static GitHub Pages Limitations**: No Express backend on `*.github.io`, so `/api/server-time`, `/api/firestore-read/*`, `/api/certificates/upload`, and `/api/github/push-private` are unavailable there.
2. **Firestore Client-Only Architecture**: Complex rules (atomic cross-document checks and role lookups) require careful expression-count management to stay below Firestore's 1,000-expression limit; no server-side Cloud Functions or Admin SDK aggregation jobs run automatically.
3. **Split Preview vs Production Config**: Maintaining both `smooth-streamer-2c43l` (AI Studio preview) and `isports-8f1c9` (production) requires keeping `VITE_FIREBASE_*` GitHub variables, authorized domains, and deployed `firestore.rules` in sync.
4. **Native Android Feature Lag**: `android/app/build.gradle.kts` currently points `BuildConfig` defaults to the AI Studio preview Firebase identifiers and minimal starter Kotlin files (`ISportsApplication.kt`, `MainActivity.kt`) rather than full parity with the React web app.
5. **Quota & Scaling Considerations**: Public unfiltered reads (such as `useMeetData.ts` loading 7 collections on mount) consume Firestore read units per visitor — free-tier quotas (Spark/Enterprise caps) apply during high-traffic meets.
6. **Debug-Signed APK Warning**: Without keystore signing secrets configured, `iSPORTS-v1.0.0-debug.apk` is debug-signed, so Android prompts users to allow installs from unknown sources.

---

## 14. Security Limitations & Operational Checklist

### Known Remaining Security Limitations
1. **`scores` `allow list: if true`**: Exposes `Draft` score documents if queried directly (kept public to support unfiltered public `scores` queries in web and Android listeners).
2. **Sub-Admin `canApproveRegistrations` Profile Scope**: Can view/approve/reject student profiles (`users/{uid}`) and send linked `ntf_prof__<uid>__<ts>` notifications platform-wide because student profiles are not scoped to a single event.
3. **Sub-Admin `canManageEvents` Create**: Can create a brand-new event before its ID exists in `assignedEventIds` (subsequent edits and audits are strictly event-scoped).
4. **Android Write Alignment**: Any future Android direct Firestore writes against production `isports-8f1c9` must include all 5 protected student onboarding fields and atomic `details.lastAuditId` / `details.lastCorrectionId` links for score writes.
5. **No Automated Production Rules Deploy**: Rules must be reviewed and manually deployed to `isports-8f1c9` (`(default)`).

### Production Go-Live Checklist
- [ ] Review and deploy `firestore.rules` to production: `npx firebase-tools deploy --only firestore:rules --project isports-8f1c9`
- [ ] Confirm `barlashiva725-byte.github.io` is listed under **Firebase Authentication → Settings → Authorized domains** in `isports-8f1c9`
- [ ] Verify GitHub Actions Variables/Secrets (`VITE_FIREBASE_*`) point to `isports-8f1c9` (not `smooth-streamer-2c43l`)
- [ ] Confirm **Settings → Pages → Source** is set to **GitHub Actions**
- [ ] Verify **Actions → Native Android APK** succeeds and `https://github.com/barlashiva725-byte/ISPORTS/releases/latest` serves `iSPORTS-v1.0.0-debug.apk` directly (no `.zip`)
- [ ] Optional: Add Android release keystore secrets (`ANDROID_KEYSTORE_*`) and `GOOGLE_SERVICES_JSON_B64` for signed production APK builds
- [ ] Monitor Firestore daily read/write quota during large college or inter-polytechnic meets
