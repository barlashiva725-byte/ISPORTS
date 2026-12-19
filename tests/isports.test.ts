import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import type {Timestamp} from 'firebase/firestore';
import type {User} from 'firebase/auth';
import {collectWorkspaceFiles, isSafeRepoRelativePath} from '../server/workspaceFiles';
import {buildReportTable} from '../src/lib/reports';
import {
  computeEventStandings,
  computeHeadToHeadWinner,
  computeMedalTable,
  CORRECTION_WINDOW_MS,
  generateKnockoutNodes,
  isScoreEffectivelyLocked,
  sortHeatEntries,
} from '../src/lib/scoringEngine';
import {
  computeSpecializedMatchOutcome,
  getSportProfile,
  SCORING_ENGINE_META,
  SPECIALIZED_SPORT_PROFILES,
} from '../src/lib/sportProfiles';
import {
  computeAgeFromDob,
  evaluateEligibility,
  validateProfileForm,
} from '../src/lib/validation';
import {
  getOfflineDrafts,
  hasDraftConflict,
  removeOfflineDraft,
  saveOfflineDraft,
  type OfflineScoreDraft,
} from '../src/lib/offlineQueue';
import type {
  Match,
  Registration,
  ScoreRecord,
  ScoringEngine,
  SportEvent,
  UserProfile,
} from '../src/types/isports';

function ts(ms: number): Timestamp {
  return {
    toMillis: () => ms,
    seconds: Math.floor(ms / 1000),
    nanoseconds: 0,
  } as unknown as Timestamp;
}

function makeEvent(overrides: Partial<SportEvent> = {}): SportEvent {
  return {
    id: 'evt_test',
    name: 'Test Event',
    sportId: 'sport_test',
    sportKey: 'kabaddi',
    sportName: 'Kabaddi',
    institutionName: 'Govt. Polytechnic College, Nalgonda',
    description: 'Test meet event',
    competitionLevel: 'Inter-Polytechnic',
    genderCategory: 'Open',
    tournamentFormat: 'League',
    eventDate: ts(Date.now() + 86400000),
    venue: 'Main Ground',
    rules: 'Standard SGFI rules',
    minAge: 15,
    maxAge: 24,
    registrationDeadline: ts(Date.now() + 3600000),
    registrationType: 'Team',
    scoringEngine: 'POINTS',
    status: 'Live',
    resultsPublished: true,
    maxParticipants: 16,
    createdBy: 'admin_1',
    createdAt: ts(1000),
    updatedAt: ts(1000),
    ...overrides,
  };
}

function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'match_1',
    eventId: 'evt_test',
    eventName: 'Test Event',
    sportKey: 'kabaddi',
    roundName: 'League',
    matchNumber: 1,
    scoringEngine: 'POINTS',
    participantAName: 'CSE Warriors',
    participantBName: 'ECE Titans',
    heatParticipants: [],
    scheduledAt: ts(2000),
    venue: 'Court 1',
    status: 'Completed',
    winnerName: '',
    createdBy: 'admin_1',
    createdAt: ts(1000),
    updatedAt: ts(1000),
    ...overrides,
  };
}

function makeScore(overrides: Partial<ScoreRecord> = {}): ScoreRecord {
  return {
    id: 'match_1',
    matchId: 'match_1',
    eventId: 'evt_test',
    sportKey: 'kabaddi',
    scoringEngine: 'POINTS',
    scoreA: 0,
    scoreB: 0,
    metricLabel: '',
    details: {},
    heatEntries: [],
    winnerName: '',
    status: 'Submitted',
    correctionCount: 0,
    submittedAt: ts(1000),
    lockedAt: null,
    lastUpdatedByUid: 'inc_1',
    lastUpdatedByName: 'Official',
    createdAt: ts(1000),
    updatedAt: ts(1000),
    ...overrides,
  };
}

test('Scoring Manual V2 sport profiles cover all 10 engines with valid metadata', () => {
  assert.ok(SPECIALIZED_SPORT_PROFILES.length >= 40);
  const enginesSeen = new Set<ScoringEngine>();
  for (const profile of SPECIALIZED_SPORT_PROFILES) {
    enginesSeen.add(profile.engine);
    assert.ok(profile.sportKey.length >= 2);
    assert.ok(profile.governingBody.length >= 2);
    assert.ok(profile.tieBreakerRule.length >= 4);
    assert.ok(SCORING_ENGINE_META[profile.engine]);
  }
  const allEngines: ScoringEngine[] = [
    'TIME',
    'DISTANCE',
    'MULTI_EVENT',
    'GOALS',
    'POINTS',
    'RUNS',
    'SETS',
    'JUDGING',
    'COMBAT',
    'PAR_STROKE',
  ];
  for (const engine of allEngines) {
    assert.ok(enginesSeen.has(engine), `Missing engine profile for ${engine}`);
    assert.ok(getSportProfile(undefined, engine));
  }
});

test('Specialized match outcome accurately computes Kabaddi, Rugby, Sets, Judo, and Cricket Super Over', () => {
  const kabaddi = computeSpecializedMatchOutcome('kabaddi', 'POINTS', 'Team A', 'Team B', 0, 0, {
    raidA: 18,
    tackleA: 10,
    allOutA: 2,
    bonusA: 3,
    raidB: 15,
    tackleB: 9,
    allOutB: 1,
    bonusB: 2,
  });
  assert.equal(kabaddi.scoreA, 35);
  assert.equal(kabaddi.scoreB, 28);
  assert.equal(kabaddi.winnerName, 'Team A');

  const rugby = computeSpecializedMatchOutcome('rugby', 'POINTS', 'Red', 'Blue', 0, 0, {
    triesA: 3,
    convA: 2,
    kicksA: 1,
    triesB: 2,
    convB: 1,
    kicksB: 2,
  });
  assert.equal(rugby.scoreA, 22);
  assert.equal(rugby.scoreB, 18);
  assert.equal(rugby.winnerName, 'Red');

  const badminton = computeSpecializedMatchOutcome('badminton', 'SETS', 'Player 1', 'Player 2', 0, 0, {
    s1A: 21,
    s1B: 18,
    s2A: 19,
    s2B: 21,
    s3A: 21,
    s3B: 15,
  });
  assert.equal(badminton.scoreA, 2);
  assert.equal(badminton.scoreB, 1);
  assert.equal(badminton.winnerName, 'Player 1');

  const judoShido = computeSpecializedMatchOutcome('judo', 'COMBAT', 'Judoka A', 'Judoka B', 0, 0, {
    ipponA: 0,
    wazaA: 1,
    shidoA: 3,
    ipponB: 0,
    wazaB: 0,
    shidoB: 1,
  });
  assert.equal(judoShido.winnerName, 'Judoka B');

  const cricketSuperOver = computeSpecializedMatchOutcome('cricket', 'RUNS', 'CSE', 'ECE', 0, 0, {
    runsA: 145,
    wicketsA: 7,
    oversA: '20.0',
    runsB: 145,
    wicketsB: 8,
    oversB: '20.0',
    superOverWinner: 'ECE',
  });
  assert.equal(cricketSuperOver.winnerName, 'ECE');
  assert.ok(cricketSuperOver.summaryLabel.includes('Super Over: ECE'));
});

test('Multi-competitor tie-aware ranking handles TIME, DISTANCE, WEIGHTLIFTING, SHOOTING, GOLF, and DQ', () => {
  // Sprint lowest time wins, DQ pushed to bottom
  const sprintRanked = sortHeatEntries(
    [
      {participantName: 'Runner A', numericValue: 10.45, displayValue: '10.45s', statusFlag: 'OK', rank: 0},
      {participantName: 'Runner B', numericValue: 10.45, displayValue: '10.45s', statusFlag: 'OK', rank: 0},
      {participantName: 'Runner C', numericValue: 10.62, displayValue: '10.62s', statusFlag: 'OK', rank: 0},
      {participantName: 'Runner D', numericValue: 10.2, displayValue: 'DQ', statusFlag: 'DQ', rank: 0},
    ],
    'TIME',
    'athletics_track',
  );
  assert.deepEqual(
    sprintRanked.map((r) => [r.participantName, r.rank]),
    [
      ['Runner A', 1],
      ['Runner B', 1],
      ['Runner C', 3],
      ['Runner D', 4],
    ],
  );

  // Weightlifting lighter bodyweight breaks ties
  const weightliftingRanked = sortHeatEntries(
    [
      {participantName: 'Lifter Heavy', numericValue: 220, displayValue: '220 kg', tieBreakerValue: 72.5, rank: 0},
      {participantName: 'Lifter Light', numericValue: 220, displayValue: '220 kg', tieBreakerValue: 69.8, rank: 0},
    ],
    'DISTANCE',
    'weightlifting',
  );
  assert.equal(weightliftingRanked[0].participantName, 'Lifter Light');
  assert.equal(weightliftingRanked[0].rank, 1);
  assert.equal(weightliftingRanked[1].rank, 2);

  // Archery/Shooting higher ring score wins; Golf lowest strokes wins
  const archeryRanked = sortHeatEntries(
    [
      {participantName: 'Archer 1', numericValue: 650, displayValue: '650', tieBreakerValue: 22, rank: 0},
      {participantName: 'Archer 2', numericValue: 668, displayValue: '668', tieBreakerValue: 29, rank: 0},
    ],
    'PAR_STROKE',
    'archery',
  );
  assert.equal(archeryRanked[0].participantName, 'Archer 2');

  const golfRanked = sortHeatEntries(
    [
      {participantName: 'Golfer 1', numericValue: 74, displayValue: '74', rank: 0},
      {participantName: 'Golfer 2', numericValue: 69, displayValue: '69', rank: 0},
    ],
    'PAR_STROKE',
    'golf',
  );
  assert.equal(golfRanked[0].participantName, 'Golfer 2');
});

test('Tie-aware standings compute 1,1,3,4 ranking, exclude Draft scores, and enforce 45-minute auto-lock', () => {
  const now = 1_700_000_000_000;
  const expiredSubmitMs = now - CORRECTION_WINDOW_MS - 1000;
  const recentSubmitMs = now - 5 * 60 * 1000;

  assert.equal(
    isScoreEffectivelyLocked(makeScore({status: 'Submitted', submittedAt: ts(expiredSubmitMs)}), now),
    true,
  );
  assert.equal(
    isScoreEffectivelyLocked(makeScore({status: 'Submitted', submittedAt: ts(recentSubmitMs)}), now),
    false,
  );
  assert.equal(
    isScoreEffectivelyLocked(makeScore({status: 'Draft', submittedAt: null}), now),
    false,
  );

  const event = makeEvent({scoringEngine: 'JUDGING', sportKey: 'yogasana'});
  const match = makeMatch({
    id: 'm_yoga',
    scoringEngine: 'JUDGING',
    sportKey: 'yogasana',
    participantAName: 'Final Heat',
  });
  const draftMatch = makeMatch({
    id: 'm_yoga_draft',
    scoringEngine: 'JUDGING',
    sportKey: 'yogasana',
    participantAName: 'Draft Heat',
  });

  const standings = computeEventStandings(
    event,
    [match, draftMatch],
    [
      makeScore({
        id: 'm_yoga',
        matchId: 'm_yoga',
        scoringEngine: 'JUDGING',
        status: 'Submitted',
        submittedAt: ts(expiredSubmitMs),
        heatEntries: [
          {participantName: 'A', numericValue: 100, displayValue: '100 pts', rank: 1},
          {participantName: 'B', numericValue: 100, displayValue: '100 pts', rank: 1},
          {participantName: 'C', numericValue: 90, displayValue: '90 pts', rank: 3},
          {participantName: 'D', numericValue: 80, displayValue: '80 pts', rank: 4},
        ],
      }),
      makeScore({
        id: 'm_yoga_draft',
        matchId: 'm_yoga_draft',
        scoringEngine: 'JUDGING',
        status: 'Draft',
        submittedAt: null,
        heatEntries: [{participantName: 'Hidden Draft', numericValue: 999, displayValue: '999', rank: 1}],
      }),
    ],
    now,
  );

  assert.deepEqual(
    standings.map((r) => [r.participantName, r.rank, r.isLocked]),
    [
      ['A', 1, true],
      ['B', 1, true],
      ['C', 3, true],
      ['D', 4, true],
    ],
  );
  assert.equal(computeHeadToHeadWinner('CSE', 'ECE', 20, 20), 'Draw');
});

test('Medal table and knockout bracket generator produce expected gold/silver/bronze and BYE advances', () => {
  const evt = makeEvent({id: 'evt_kb', status: 'Completed', resultsPublished: true});
  const matches = [makeMatch({id: 'm1', eventId: 'evt_kb', participantAName: 'Team A', participantBName: 'Team B'})];
  const scores = [
    makeScore({
      id: 'm1',
      matchId: 'm1',
      eventId: 'evt_kb',
      scoreA: 30,
      scoreB: 22,
      winnerName: 'Team A',
      status: 'Locked',
    }),
  ];
  const medals = computeMedalTable([evt], matches, scores);
  assert.equal(medals[0].participantName, 'Team A');
  assert.equal(medals[0].gold, 1);
  assert.equal(medals[1].participantName, 'Team B');
  assert.equal(medals[1].silver, 1);

  const regs: Registration[] = [1, 2, 3].map((i) => ({
    id: `r_${i}`,
    eventId: 'evt_kb',
    eventName: 'Kabaddi',
    studentUid: `u_${i}`,
    studentName: `Athlete ${i}`,
    rollNumber: `23CSE0${i}`,
    studentAge: 19,
    department: 'CSE',
    registrationType: 'Individual',
    teamName: '',
    teamMembers: [],
    status: 'Approved',
    adminNote: '',
    reviewedBy: 'admin_1',
    createdAt: ts(1000),
    updatedAt: ts(1000),
  }));
  const bracket = generateKnockoutNodes(regs);
  assert.equal(bracket.totalRounds, 2);
  const sfWithBye = bracket.nodes.find((n) => n.roundIndex === 0 && n.participantB === 'BYE');
  assert.ok(sfWithBye);
  assert.equal(sfWithBye.winnerName, 'Athlete 3 (CSE)');
  const finalNode = bracket.nodes.find((n) => n.roundIndex === 1);
  assert.equal(finalNode?.participantB, 'Athlete 3 (CSE)');
});

test('Student profile validation and 6-point eligibility checks block ineligible or duplicate entries', () => {
  assert.equal(computeAgeFromDob('2006-01-15') >= 18, true);
  assert.equal(
    validateProfileForm({
      fullName: 'K. Jashwanth',
      rollNumber: '23CM001',
      dob: '2006-05-10',
      department: 'CSE',
      gender: 'Male',
      phone: '9876543210',
    }),
    null,
  );
  assert.ok(
    validateProfileForm({
      fullName: 'A',
      rollNumber: '23CM001',
      dob: '2006-05-10',
      department: 'CSE',
      gender: 'Male',
      phone: '9876543210',
    }),
  );

  const user = {uid: 'u_1', emailVerified: true} as User;
  const profile: UserProfile = {
    uid: 'u_1',
    email: 'student@example.com',
    fullName: 'Student One',
    rollNumber: '23CSE01',
    dob: '2006-05-10',
    age: 20,
    department: 'CSE',
    institutionName: 'Govt. Polytechnic College, Nalgonda',
    gender: 'Male',
    phone: '9876543210',
    role: 'Student',
    approvalStatus: 'Approved',
    verificationStatus: 'Verified',
    reviewedBy: 'admin_1',
    adminNote: '',
    createdAt: ts(1000),
    updatedAt: ts(1000),
  };

  const openEvt = makeEvent({id: 'evt_open', minAge: 16, maxAge: 24, genderCategory: 'Men'});
  assert.equal(evaluateEligibility(user, profile, openEvt, [], 1000).eligible, true);

  const pendingProfile: UserProfile = {
    ...profile,
    approvalStatus: 'Pending',
    verificationStatus: 'Unverified',
    reviewedBy: '',
  };
  const pendingRes = evaluateEligibility(user, pendingProfile, openEvt, [], 1000);
  assert.equal(pendingRes.eligible, false);
  assert.equal(pendingRes.profileApprovedOk, false);

  const rejectedProfile: UserProfile = {
    ...profile,
    approvalStatus: 'Rejected',
    verificationStatus: 'Unverified',
    adminNote: 'Invalid roll number',
  };
  const rejectedRes = evaluateEligibility(user, rejectedProfile, openEvt, [], 1000);
  assert.equal(rejectedRes.eligible, false);
  assert.ok(rejectedRes.blockingReason?.includes('Invalid roll number'));

  const womenEvt = makeEvent({id: 'evt_women', genderCategory: 'Women'});
  const genderRes = evaluateEligibility(user, profile, womenEvt, [], 1000);
  assert.equal(genderRes.eligible, false);
  assert.equal(genderRes.genderOk, false);

  const dupReg: Registration = {
    id: 'reg_1',
    eventId: 'evt_open',
    eventName: 'Open Event',
    studentUid: 'u_1',
    studentName: 'Student One',
    rollNumber: '23CSE01',
    studentAge: 20,
    department: 'CSE',
    registrationType: 'Individual',
    teamName: '',
    teamMembers: [],
    status: 'Pending',
    adminNote: '',
    reviewedBy: '',
    createdAt: ts(1000),
    updatedAt: ts(1000),
  };
  const dupRes = evaluateEligibility(user, profile, openEvt, [dupReg], 1000);
  assert.equal(dupRes.eligible, false);
  assert.equal(dupRes.noDuplicateOk, false);
});

test('Offline sync queue detects conflicts when server updatedAt exceeds draft baseUpdatedAtMs', () => {
  const store = new Map<string, string>();
  (globalThis as unknown as {window: unknown}).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  };

  const draft: OfflineScoreDraft = {
    matchId: 'm_offline',
    eventId: 'evt_test',
    sportKey: 'kabaddi',
    scoringEngine: 'POINTS',
    scoreA: 24,
    scoreB: 19,
    metricLabel: '24-19',
    details: {},
    heatEntries: [],
    winnerName: 'CSE Warriors',
    targetStatus: 'Submitted',
    correctionReason: '',
    baseUpdatedAtMs: 5000,
    savedAtMs: 6000,
  };

  saveOfflineDraft(draft);
  assert.equal(getOfflineDrafts().length, 1);

  assert.equal(hasDraftConflict(draft, makeScore({updatedAt: ts(5000)})), false);
  assert.equal(hasDraftConflict(draft, makeScore({updatedAt: ts(9000)})), true);

  removeOfflineDraft('m_offline');
  assert.equal(getOfflineDrafts().length, 0);
});

test('Report builder outputs structured columns & auto-lock state for scores', () => {
  const now = Date.now();
  const report = buildReportTable('scores', {
    events: [makeEvent({id: 'evt_1'})],
    registrations: [],
    matches: [makeMatch({id: 'm_1', eventId: 'evt_1'})],
    scores: [
      makeScore({
        id: 'm_1',
        matchId: 'm_1',
        eventId: 'evt_1',
        scoreA: 31,
        scoreB: 25,
        winnerName: 'CSE Warriors',
        status: 'Submitted',
        submittedAt: ts(now - CORRECTION_WINDOW_MS - 10_000),
      }),
    ],
    audits: [],
    inChargeAccounts: [],
  });

  assert.equal(report.rows.length, 1);
  assert.equal(report.rows[0][7], 'Auto-Locked (45m)');
});

test('GitHub private push packager excludes secrets, node_modules, dist, uploads, and includes core source files', () => {
  assert.equal(isSafeRepoRelativePath('.env'), false);
  assert.equal(isSafeRepoRelativePath('.env.local'), false);
  assert.equal(isSafeRepoRelativePath('.env.production'), false);
  assert.equal(isSafeRepoRelativePath('.env.example'), true);
  assert.equal(isSafeRepoRelativePath('node_modules/express/index.js'), false);
  assert.equal(isSafeRepoRelativePath('dist/index.html'), false);
  assert.equal(isSafeRepoRelativePath('uploads/certificates/cert.png'), false);
  assert.equal(isSafeRepoRelativePath('../secret.txt'), false);
  assert.equal(isSafeRepoRelativePath('server.ts'), true);
  assert.equal(isSafeRepoRelativePath('src/App.tsx'), true);

  const files = collectWorkspaceFiles(path.resolve(process.cwd()));
  const paths = new Set(files.map((f) => f.repoPath));
  assert.equal(paths.has('server.ts'), true);
  assert.equal(paths.has('src/App.tsx'), true);
  assert.equal(paths.has('.env.example'), true);
  assert.equal(paths.has('README.md'), true);
  assert.equal(paths.has('capacitor.config.json'), true);
  assert.equal(paths.has('.github/workflows/deploy-web.yml'), true);
  assert.equal(paths.has('.github/workflows/build-android-apk.yml'), true);
  assert.equal(paths.has('.env'), false);
  for (const p of paths) {
    assert.equal(p.startsWith('node_modules/'), false);
    assert.equal(p.startsWith('dist/'), false);
    assert.equal(p.startsWith('uploads/'), false);
  }
});
