import type {
  AgeDivision,
  CompetitionLevel,
  HeatEntry,
  ScoreDetailsMap,
  ScoringEngine,
  SportCategory,
} from '../types/isports';

export const SPORT_CATEGORIES: SportCategory[] = [
  'Athletics',
  'Indigenous & Traditional Indian Games',
  'Combat & Martial Arts',
  'Outdoor & Indoor Team Sports',
  'Racquet, Paddle & Net Sports',
  'Indoor Board, Cue & Mind Sports',
  'Aquatics, Precision & Strength Sports',
];

export interface CompetitionLevelAdaptation {
  level: CompetitionLevel;
  title: string;
  governingBodies: string;
  timingMeasurementTools: string;
  formatAndTiebreakers: string;
}

export const COMPETITION_LEVEL_GUIDE: Record<CompetitionLevel, CompetitionLevelAdaptation> = {
  Mandal: {
    level: 'Mandal',
    title: 'Mandal & Block Level',
    governingBodies: 'Mandal Education Officers, Local Youth Clubs, Panchayat Sports Committees',
    timingMeasurementTools: 'Manual stopwatches, fiberglass measuring tapes, visual line/touch calls by physical directors',
    formatAndTiebreakers: 'Shortened formats (8–10 over cricket, 15-pt games, 10-min halves) for 1–2 day knockouts; coin toss or sudden-death tiebreakers',
  },
  District: {
    level: 'District',
    title: 'District & School (SGFI)',
    governingBodies: 'District Sports Authorities (DSA), District Olympic Associations, SGFI',
    timingMeasurementTools: 'Certified stopwatches, steel tapes, manual scorebooks, basic electronic scoreboards',
    formatAndTiebreakers: 'U-14, U-17, U-19, Open age divisions; league-cum-knockout point tables (Win=2/3, Draw=1, Loss=0)',
  },
  College: {
    level: 'College',
    title: 'College / Intra-Department',
    governingBodies: 'College Sports Board, Dept. Physical Education Committee',
    timingMeasurementTools: 'Certified stopwatches, steel measuring tapes, official match scorebooks',
    formatAndTiebreakers: 'Inter-department league or knockout draws; 5-raid/penalty shootout or set-ratio tiebreakers',
  },
  'Inter-Polytechnic': {
    level: 'Inter-Polytechnic',
    title: 'Inter-Polytechnic / Zonal Meet',
    governingBodies: 'State Board of Technical Education & Training (SBTET) Sports Committee',
    timingMeasurementTools: 'Certified stopwatches, digital scoreboards, steel measuring tapes',
    formatAndTiebreakers: 'Shortened or full federation halves/sets; league-cum-knockout standings and official shootouts',
  },
  State: {
    level: 'State',
    title: 'State & University Level',
    governingBodies: 'State Olympic Associations, State Sports Authorities (e.g., SATS), AIU',
    timingMeasurementTools: 'Electronic timing gates, laser distance meters, digital combat scoring pads, official federation panels',
    formatAndTiebreakers: 'Full-length federation rules; multi-tier tiebreakers (Net Run Rate, Goal Difference, Head-to-Head, Execution scores)',
  },
  National: {
    level: 'National',
    title: 'National Championships & Khelo India',
    governingBodies: 'IOA, AFI, BCCI, Khelo India & Recognized National Sports Federations',
    timingMeasurementTools: 'Fully Automatic Timing (FAT to 0.001s), laser measurement, electronic fencing/taekwondo sensors',
    formatAndTiebreakers: 'Strict national federation regulations; extra time, Super Overs, penalty shootouts, golden-point & photo-finish',
  },
  International: {
    level: 'International',
    title: 'Asian / Commonwealth / Olympic Level',
    governingBodies: 'IOC, World Athletics, FIFA, BWF, ICC, FIH, UWW, FIDE',
    timingMeasurementTools: 'FAT (0.001s), Hawk-Eye, VAR, DRS, electronic PSS combat sensors',
    formatAndTiebreakers: 'Full international regulations; extra time, Super Overs, penalty shootouts, golden-point & photo-finish reviews',
  },
  Open: {
    level: 'Open',
    title: 'Open / Invitational Meet',
    governingBodies: 'Host Institution / Open Federation Panel',
    timingMeasurementTools: 'Standard certified timing & digital scoreboards',
    formatAndTiebreakers: 'Standard open-age format with published tie-breaker rules',
  },
};

export interface SgfAgeDivisionPreset {
  division: AgeDivision;
  label: string;
  minAge: number;
  maxAge: number;
  note: string;
}

export const SGFI_AGE_DIVISIONS: SgfAgeDivisionPreset[] = [
  {division: 'U-14', label: 'Under-14 (Sub-Junior / SGFI)', minAge: 10, maxAge: 14, note: 'Age-appropriate weights, hurdle heights & shortened halves'},
  {division: 'U-17', label: 'Under-17 (Junior / SGFI)', minAge: 14, maxAge: 17, note: 'Standard school & district SGFI junior rules'},
  {division: 'U-19', label: 'Under-19 (Senior School / SGFI)', minAge: 16, maxAge: 19, note: 'Higher secondary / junior college competition rules'},
  {division: 'U-21', label: 'Under-21 (Youth / Khelo India)', minAge: 17, maxAge: 21, note: 'Polytechnic, UG & Khelo India youth division'},
  {division: 'Senior Open', label: 'Senior Open Division', minAge: 16, maxAge: 40, note: 'Full senior federation regulations & open eligibility'},
];

export const SCORING_ENGINE_META: Record<
  ScoringEngine,
  {
    title: string;
    shortName: string;
    coreMechanism: string;
    winningCondition: string;
    standardTiebreaker: string;
    unit: string;
    rankingMode: 'lowest' | 'highest' | 'head2head';
    description: string;
  }
> = {
  TIME: {
    title: '1. Time-Based',
    shortName: 'Time-Based',
    coreMechanism: 'Elapsed time measured from start signal to finish line over a fixed distance.',
    winningCondition: 'Lowest total time wins.',
    standardTiebreaker: 'Photo-finish camera review (0.001s); identical times share rank.',
    unit: 'sec',
    rankingMode: 'lowest',
    description: 'Elapsed track/pool/water/road race timing in seconds. Lowest legal time wins; DQ/DNF sorted below finishers.',
  },
  DISTANCE: {
    title: '2. Distance & Height / Weight',
    shortName: 'Distance & Height',
    coreMechanism: 'Best single valid mark achieved across 3–6 attempts without fouling (or Snatch + C&J total kg).',
    winningCondition: 'Longest distance, highest bar cleared, or heaviest valid total lifted wins.',
    standardTiebreaker: '2nd-best valid mark (throws/long jump), fewest misses (high jump/pole vault), or lighter bodyweight (weightlifting).',
    unit: 'm / kg',
    rankingMode: 'highest',
    description: 'Best legal mark across attempts (meters or kg total) with countback/bodyweight tie-breaker.',
  },
  MULTI_EVENT: {
    title: '3. Multi-Event Points',
    shortName: 'Multi-Event Points',
    coreMechanism: 'Raw times/distances across 5–10 events converted into standardized points.',
    winningCondition: 'Highest cumulative point total across all events.',
    standardTiebreaker: 'Higher number of individual event wins or final event score.',
    unit: 'pts',
    rankingMode: 'highest',
    description: 'Cumulative standardized points across Decathlon (10), Heptathlon (7), or Pentathlon (5).',
  },
  GOALS: {
    title: '4. Goal-Based',
    shortName: 'Goal-Based',
    coreMechanism: '1 goal awarded each time ball/puck crosses goal line inside the frame.',
    winningCondition: 'Highest goal total when regulation time ends.',
    standardTiebreaker: 'Extra time periods followed by penalty shootout.',
    unit: 'goals',
    rankingMode: 'head2head',
    description: 'Regulation halves/quarters goals, extra time, and penalty shootout / 8-sec shootout.',
  },
  POINTS: {
    title: '5. Point-Based',
    shortName: 'Point-Based',
    coreMechanism: 'Varying point values (1, 2, 3, 4, 5+) awarded for specific actions, tags, raids, baskets, or zones.',
    winningCondition: 'Highest cumulative point total at end of play.',
    standardTiebreaker: 'Overtime periods, 5-raid tiebreakers, Buchholz, or single-shot shoot-offs.',
    unit: 'pts',
    rankingMode: 'head2head',
    description: 'Sport-specific point accumulation (Kabaddi, Kho-Kho, Basketball, Rugby, Chess, Carrom, Snooker, Fencing, Tug of War).',
  },
  RUNS: {
    title: '6. Run / Aggregate',
    shortName: 'Run / Aggregate',
    coreMechanism: 'Runs accumulated across batting innings via hits, boundaries, extras, and bases.',
    winningCondition: 'Highest total runs after scheduled overs/innings.',
    standardTiebreaker: 'Super Over (Cricket) or extra innings (Baseball/Softball).',
    unit: 'runs',
    rankingMode: 'head2head',
    description: 'Innings runs, wickets/outs, overs/innings played, and Super Over / extra-innings tie-breaker.',
  },
  SETS: {
    title: '7. Set & Rally',
    shortName: 'Set & Rally',
    coreMechanism: 'Points won per rally/serve up to a target (11, 15, 21, 25, or 6 games) to win sets.',
    winningCondition: 'Majority of sets won (usually 2-point lead required).',
    standardTiebreaker: 'Point caps (e.g., 30-pt cap in badminton) or 7/10-pt tiebreaks.',
    unit: 'sets',
    rankingMode: 'head2head',
    description: 'Best-of-N sets/games with individual set rally or game tallies (Volleyball, Badminton, TT, Tennis, Squash, Takraw, Throwball, Pickleball).',
  },
  JUDGING: {
    title: '8. Judging-Based',
    shortName: 'Judging-Based',
    coreMechanism: 'Judges score Difficulty (D) and Execution (E), dropping outlier high/low marks.',
    winningCondition: 'Highest averaged or summed panel score.',
    standardTiebreaker: 'Higher Execution (E-score) breaks the tie.',
    unit: 'score',
    rankingMode: 'highest',
    description: 'Panel evaluation of Difficulty + Execution minus penalties (Gymnastics, Mallakhamb, Yogasana, Diving).',
  },
  COMBAT: {
    title: '9. Round & Knockout',
    shortName: 'Round & Knockout',
    coreMechanism: 'Timed rounds scored via 10-Point Must System, Ippon/Waza-ari, or point strikes/throws.',
    winningCondition: 'Instant win via KO, TKO, Pin, Ippon, Tech Superiority, or Submission; else judge cards.',
    standardTiebreaker: 'Sudden-death golden point round or last-point-scored rule.',
    unit: 'pts',
    rankingMode: 'head2head',
    description: 'Combat rounds, martial arts forms/sparring, and instant-win KO/Pin/Ippon/Submission overrides.',
  },
  PAR_STROKE: {
    title: '10. Par & Stroke / Target Precision',
    shortName: 'Par & Stroke / Precision',
    coreMechanism: 'Strokes counted against Par (Golf), penalty faults + time (Equestrian), or target ring/set scores (Shooting/Archery).',
    winningCondition: 'Lowest strokes/faults (Golf/Equestrian) or highest target ring/set score (Shooting/Archery).',
    standardTiebreaker: 'Sudden-death hole playoff, inner-X count, or back-9 countback.',
    unit: 'score',
    rankingMode: 'lowest',
    description: 'Golf strokes-to-par, Equestrian faults, and Shooting/Archery precision ring scoring.',
  },
};

export interface SportProfileField {
  key: string;
  label: string;
  type: 'number' | 'text' | 'select';
  side?: 'A' | 'B' | 'SHARED';
  options?: string[];
  placeholder?: string;
  step?: string;
}

export interface SportProfile {
  sportKey: string;
  name: string;
  category: SportCategory;
  governingBody: string;
  scoringSystemLabel: string;
  engine: ScoringEngine;
  teamSizeMin: number;
  teamSizeMax: number;
  ruleVersion: string;
  summary: string;
  detailedRules: string;
  matchExample: string;
  tieBreakerRule: string;
  fields: SportProfileField[];
}

export const SPECIALIZED_SPORT_PROFILES: SportProfile[] = [
  // =========================================================================
  // SECTION 3: ATHLETICS (TRACK, FIELD & COMBINED EVENTS)
  // =========================================================================
  {
    sportKey: 'athletics_track',
    name: 'Sprints (100m, 200m, 400m)',
    category: 'Athletics',
    governingBody: 'AFI / SGFI',
    scoringSystemLabel: 'Time-Based',
    engine: 'TIME',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Timed lane sprints from starting gun to torso crossing finish line.',
    detailedRules: 'Timed from starting gun flash/smoke to torso crossing finish line; false start leads to disqualification.',
    matchExample: '100m Final: Athlete A clocks 10.38s vs Athlete B 10.49s (A wins).',
    tieBreakerRule: 'Photo-finish camera review (0.001s); identical times share rank.',
    fields: [
      {key: 'distanceSpec', label: 'Event Distance', type: 'select', side: 'SHARED', options: ['100m', '200m', '400m']},
      {key: 'windMps', label: 'Wind Reading (m/s)', type: 'text', side: 'SHARED', placeholder: '+0.8'},
      {key: 'heatRound', label: 'Round Type', type: 'select', side: 'SHARED', options: ['Heats', 'Semifinal', 'Final']},
    ],
  },
  {
    sportKey: 'distance_running',
    name: 'Middle & Long Distance (800m–Marathon)',
    category: 'Athletics',
    governingBody: 'AFI / SGFI',
    scoringSystemLabel: 'Time-Based',
    engine: 'TIME',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: '800m, 1500m, 3000m, 5000m, 10,000m track & road marathon.',
    detailedRules: 'Lowest cumulative elapsed time across laps or road course; chip timing used in road races.',
    matchExample: '5000m: Finishing in 13:42.15 beats 13:45.80.',
    tieBreakerRule: 'Photo-finish camera review (0.001s); chip net-time verification.',
    fields: [
      {key: 'distanceSpec', label: 'Distance', type: 'select', side: 'SHARED', options: ['800m', '1500m', '3000m', '5000m', '10,000m', 'Marathon']},
      {key: 'timingMethod', label: 'Timing System', type: 'select', side: 'SHARED', options: ['FAT / Transponder', 'Certified Stopwatch']},
    ],
  },
  {
    sportKey: 'hurdles',
    name: 'Hurdles & Steeplechase',
    category: 'Athletics',
    governingBody: 'AFI / SGFI',
    scoringSystemLabel: 'Time-Based',
    engine: 'TIME',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: '100mH, 110mH, 400mH & 3000m Steeplechase timed lane/track events.',
    detailedRules: 'Lowest time wins; knocking hurdles down accidentally is legal unless done deliberately with hands/feet.',
    matchExample: '110m Hurdles: 13.74s wins over 13.89s.',
    tieBreakerRule: 'Photo-finish thousandths of a second; hurdle violation check.',
    fields: [
      {key: 'distanceSpec', label: 'Event', type: 'select', side: 'SHARED', options: ['100mH', '110mH', '400mH', '3000m SC']},
      {key: 'windMps', label: 'Wind Reading (m/s)', type: 'text', side: 'SHARED', placeholder: '+0.4'},
    ],
  },
  {
    sportKey: 'relays',
    name: 'Relays (4×100m, 4×400m, Mixed)',
    category: 'Athletics',
    governingBody: 'AFI / SGFI',
    scoringSystemLabel: 'Time-Based',
    engine: 'TIME',
    teamSizeMin: 4,
    teamSizeMax: 6,
    ruleVersion: 'V2',
    summary: '4-runner team relay with strict 30m baton takeover zones.',
    detailedRules: 'Combined team time across 4 runners; baton exchange must occur strictly inside the 30m takeover zone.',
    matchExample: '4×100m Relay: Team Telangana finishes in 40.12s (1st place).',
    tieBreakerRule: 'Photo-finish anchor torso crossing (0.001s).',
    fields: [
      {key: 'relayType', label: 'Relay Format', type: 'select', side: 'SHARED', options: ['4x100m', '4x400m', 'Mixed 4x400m']},
      {key: 'heatRound', label: 'Round', type: 'select', side: 'SHARED', options: ['Heats', 'Final']},
    ],
  },
  {
    sportKey: 'race_walking',
    name: 'Race Walking (5km–35km)',
    category: 'Athletics',
    governingBody: 'AFI',
    scoringSystemLabel: 'Time-Based',
    engine: 'TIME',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: '5km, 10km, 20km & 35km endurance walk with judge card enforcement.',
    detailedRules: 'Lowest time wins; 3 red cards from judges for loss of contact or bent knee result in penalty zone time or DQ.',
    matchExample: '20km Walk: 1:20:45 with 1 red card wins gold.',
    tieBreakerRule: 'Elapsed road/track time after penalty-zone seconds.',
    fields: [
      {key: 'walkDistance', label: 'Distance', type: 'select', side: 'SHARED', options: ['5km', '10km', '20km', '35km']},
      {key: 'penaltyZoneMin', label: 'Penalty Zone Time', type: 'text', side: 'SHARED', placeholder: '2:00 min (at 3 cards)'},
    ],
  },
  {
    sportKey: 'athletics_field',
    name: 'Horizontal Jumps (Long & Triple Jump)',
    category: 'Athletics',
    governingBody: 'AFI / SGFI',
    scoringSystemLabel: 'Distance Measurement',
    engine: 'DISTANCE',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Long Jump & Triple Jump measured in meters across 3–6 trials.',
    detailedRules: 'Measured from take-off line to nearest sand impression; best single valid jump of 3–6 trials counts.',
    matchExample: 'Long Jump: Jumps of 7.60m, Foul, 7.88m -> 7.88m counts.',
    tieBreakerRule: '2nd-best valid mark breaks the tie.',
    fields: [
      {key: 'jumpType', label: 'Event', type: 'select', side: 'SHARED', options: ['Long Jump', 'Triple Jump']},
      {key: 'attemptsCount', label: 'Trials Allowed', type: 'number', side: 'SHARED', placeholder: '6'},
    ],
  },
  {
    sportKey: 'vertical_jumps',
    name: 'Vertical Jumps (High Jump, Pole Vault)',
    category: 'Athletics',
    governingBody: 'AFI / SGFI',
    scoringSystemLabel: 'Height Measurement',
    engine: 'DISTANCE',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Progressive bar clearance; 3 consecutive misses eliminate athlete.',
    detailedRules: 'Athletes clear progressively raised bar; 3 consecutive misses eliminate athlete; highest cleared height wins.',
    matchExample: 'High Jump: Clearing 2.21m on 1st try beats 2.21m on 2nd try.',
    tieBreakerRule: 'Fewest misses at winning height, then fewest total misses (or jump-off).',
    fields: [
      {key: 'jumpType', label: 'Event', type: 'select', side: 'SHARED', options: ['High Jump', 'Pole Vault']},
      {key: 'openingBarM', label: 'Opening Height (m)', type: 'text', side: 'SHARED', placeholder: '1.75m'},
    ],
  },
  {
    sportKey: 'throws',
    name: 'Throws (Shot Put, Discus, Javelin, Hammer)',
    category: 'Athletics',
    governingBody: 'AFI / SGFI',
    scoringSystemLabel: 'Distance Measurement',
    engine: 'DISTANCE',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Sector throws measured in meters across 3–6 valid trials.',
    detailedRules: 'Implement must land inside sector lines and athlete must exit back half of circle/runway after landing.',
    matchExample: 'Javelin: Throws of 82.10m, 85.40m, Foul -> 85.40m wins.',
    tieBreakerRule: '2nd-best legal throw distance breaks ties.',
    fields: [
      {key: 'throwEvent', label: 'Implement', type: 'select', side: 'SHARED', options: ['Shot Put', 'Discus Throw', 'Javelin Throw', 'Hammer Throw']},
      {key: 'implementWeight', label: 'Implement Weight', type: 'text', side: 'SHARED', placeholder: '7.26 kg / 800g'},
    ],
  },
  {
    sportKey: 'multi_event',
    name: 'Combined Events (Decathlon/Heptathlon/Pentathlon)',
    category: 'Athletics',
    governingBody: 'AFI / SGFI',
    scoringSystemLabel: 'Multi-Event Points',
    engine: 'MULTI_EVENT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Decathlon (10), Heptathlon (7) & Junior Pentathlon (5) scoring tables.',
    detailedRules: "Men's Decathlon (10 events), Women's Heptathlon (7 events), Junior Pentathlon (5 events); World Athletics tables convert marks to points.",
    matchExample: 'Decathlon: 10.85s in 100m = 894 pts; highest total across all events wins.',
    tieBreakerRule: 'Higher number of individual event wins or final event score.',
    fields: [
      {key: 'combinedType', label: 'Combined Division', type: 'select', side: 'SHARED', options: ['Decathlon (10)', 'Heptathlon (7)', 'Pentathlon (5)']},
      {key: 'subEventsCompleted', label: 'Events Completed', type: 'number', side: 'SHARED', placeholder: '10'},
    ],
  },

  // =========================================================================
  // SECTION 4: INDIGENOUS & TRADITIONAL INDIAN GAMES
  // =========================================================================
  {
    sportKey: 'kabaddi',
    name: 'Kabaddi (Standard & Circle Style)',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'AKFI / SGFI',
    scoringSystemLabel: 'Point-Based',
    engine: 'POINTS',
    teamSizeMin: 7,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: 'Raid, Tackle, Bonus (6+ defenders), Super Tackle (<=3) & All-Out (Lona).',
    detailedRules: '1 pt per defender touched/tackled; 1 bonus pt (with 6+ defenders); 2 pts for All-Out (Lona); 2 pts for Super Tackle (<=3 defenders).',
    matchExample: 'Match ends 41–34 (24 raid pts, 13 tackle pts, 4 all-out pts).',
    tieBreakerRule: '5-Raid shootout if scores level in knockout.',
    fields: [
      {key: 'raidA', label: 'Raid Pts (A)', type: 'number', side: 'A'},
      {key: 'tackleA', label: 'Tackle Pts (A)', type: 'number', side: 'A'},
      {key: 'allOutA', label: 'All-Outs Inflicted (A)', type: 'number', side: 'A'},
      {key: 'bonusA', label: 'Bonus / Super Tackle Pts (A)', type: 'number', side: 'A'},
      {key: 'raidB', label: 'Raid Pts (B)', type: 'number', side: 'B'},
      {key: 'tackleB', label: 'Tackle Pts (B)', type: 'number', side: 'B'},
      {key: 'allOutB', label: 'All-Outs Inflicted (B)', type: 'number', side: 'B'},
      {key: 'bonusB', label: 'Bonus / Super Tackle Pts (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'kho_kho',
    name: 'Kho-Kho',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'KKFI / SGFI',
    scoringSystemLabel: 'Point-Based',
    engine: 'POINTS',
    teamSizeMin: 9,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: 'Two 9-minute chasing & defending turns per side.',
    detailedRules: '1 pt (or 2 pts in Ultimate Kho-Kho) per defender tagged by active chaser within 9-minute turns (2 innings per side).',
    matchExample: 'Team A tags 15 defenders across 2 turns to win 15–12.',
    tieBreakerRule: 'Minimum time taken to score first touch point in sudden-death extra turn.',
    fields: [
      {key: 'inn1A', label: 'Turn 1 Tag Pts (A)', type: 'number', side: 'A'},
      {key: 'inn2A', label: 'Turn 2 Tag Pts (A)', type: 'number', side: 'A'},
      {key: 'inn1B', label: 'Turn 1 Tag Pts (B)', type: 'number', side: 'B'},
      {key: 'inn2B', label: 'Turn 2 Tag Pts (B)', type: 'number', side: 'B'},
      {key: 'defTimeA', label: 'Best Defense Time (A)', type: 'text', side: 'A', placeholder: '03:45'},
      {key: 'defTimeB', label: 'Best Defense Time (B)', type: 'text', side: 'B', placeholder: '03:12'},
    ],
  },
  {
    sportKey: 'mallakhamb',
    name: 'Mallakhamb (Pole, Hanging, Rope)',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'MFI / SGFI',
    scoringSystemLabel: 'Judging-Based',
    engine: 'JUDGING',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Acrobatic mounts, balance holds, catches & dismounts judged out of 10 or 50.',
    detailedRules: 'Judges score mounting, acrobatic elements, balance holds, catches, and dismount out of 10.00 or 50.00 points.',
    matchExample: 'Athlete scores 8.95 / 10.00 in Pole Mallakhamb final.',
    tieBreakerRule: 'Higher Execution (E-score) panel mark breaks ties.',
    fields: [
      {key: 'apparatus', label: 'Apparatus', type: 'select', side: 'SHARED', options: ['Pole Mallakhamb', 'Hanging Mallakhamb', 'Rope Mallakhamb']},
      {key: 'scaleMax', label: 'Max Scale', type: 'select', side: 'SHARED', options: ['10.00', '50.00']},
    ],
  },
  {
    sportKey: 'yogasana',
    name: 'Yogasana (Traditional, Artistic, Rhythmic)',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'Yogasana Bharat / SGFI',
    scoringSystemLabel: 'Judging-Based',
    engine: 'JUDGING',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: 'Compulsory & optional asanas evaluated on alignment, stability & grace.',
    detailedRules: 'Evaluated by panel on alignment, flexibility, stability during hold time, facial composure, and transition grace.',
    matchExample: 'Competitor scores 66.25 pts across compulsory & optional asanas.',
    tieBreakerRule: 'Higher posture-hold execution marks break ties.',
    fields: [
      {key: 'yogasanaType', label: 'Discipline', type: 'select', side: 'SHARED', options: ['Traditional Yogasana', 'Artistic Solo', 'Artistic Pair', 'Rhythmic Pair']},
    ],
  },
  {
    sportKey: 'tug_of_war',
    name: 'Tug of War (Indoor & Outdoor)',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'TWFI / SGFI',
    scoringSystemLabel: 'Pull / Elimination',
    engine: 'POINTS',
    teamSizeMin: 8,
    teamSizeMax: 10,
    ruleVersion: 'V2',
    summary: '8-a-side best-of-3 rope pulls by 4m center marker.',
    detailedRules: "Teams of 8 pull center rope mark 4 meters past opponent's marker; best of 3 pulls wins match in set weight class.",
    matchExample: 'Team wins 2–0 pulls in 600 kg Senior Men category.',
    tieBreakerRule: '3rd deciding pull wins match; fewest caution fouls in league.',
    fields: [
      {key: 'weightCategory', label: 'Weight Class', type: 'text', side: 'SHARED', placeholder: '600 kg Senior Men'},
      {key: 'pull1Winner', label: 'Pull 1', type: 'select', side: 'SHARED', options: ['Pending', 'Team A', 'Team B']},
      {key: 'pull2Winner', label: 'Pull 2', type: 'select', side: 'SHARED', options: ['Pending', 'Team A', 'Team B']},
      {key: 'pull3Winner', label: 'Pull 3', type: 'select', side: 'SHARED', options: ['N/A', 'Team A', 'Team B']},
    ],
  },
  {
    sportKey: 'atya_patya',
    name: 'Atya Patya',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'APFI / SGFI',
    scoringSystemLabel: 'Point-Based',
    engine: 'POINTS',
    teamSizeMin: 9,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: 'Two 7-minute innings crossing defended trenches without being tagged.',
    detailedRules: 'Attackers score points by crossing trenches without being tagged by defenders; 2 innings of 7 minutes each.',
    matchExample: 'Team A scores 18 trench-crossing points to win 18–14.',
    tieBreakerRule: 'Extra inning or golden trench point.',
    fields: [
      {key: 'inn1A', label: 'Innings 1 Pts (A)', type: 'number', side: 'A'},
      {key: 'inn2A', label: 'Innings 2 Pts (A)', type: 'number', side: 'A'},
      {key: 'inn1B', label: 'Innings 1 Pts (B)', type: 'number', side: 'B'},
      {key: 'inn2B', label: 'Innings 2 Pts (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'lagori',
    name: 'Lagori (Seven Stones) & Pittu',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'Amateur Lagori Fed.',
    scoringSystemLabel: 'Point-Based',
    engine: 'POINTS',
    teamSizeMin: 6,
    teamSizeMax: 9,
    ruleVersion: 'V2',
    summary: 'Knock down 7 stacked stones & rebuild them before ball hits attackers.',
    detailedRules: 'Attackers knock down 7 stacked stones and rebuild them before defenders hit them with ball; points awarded per stone/rebuild.',
    matchExample: 'Team completes 3 full rebuilds (21 pts) vs 14 pts.',
    tieBreakerRule: 'Sudden-death stone rebuild round.',
    fields: [
      {key: 'rebuildsA', label: 'Full Rebuilds (A)', type: 'number', side: 'A'},
      {key: 'stonePtsA', label: 'Total Stone Pts (A)', type: 'number', side: 'A'},
      {key: 'rebuildsB', label: 'Full Rebuilds (B)', type: 'number', side: 'B'},
      {key: 'stonePtsB', label: 'Total Stone Pts (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'gilli_danda',
    name: 'Gilli-Danda',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'Gilli-Danda Fed. India',
    scoringSystemLabel: 'Distance / Point',
    engine: 'DISTANCE',
    teamSizeMin: 1,
    teamSizeMax: 6,
    ruleVersion: 'V2',
    summary: 'Strike gilli with danda & measure valid distance in danda-lengths.',
    detailedRules: 'Batter strikes gilli with danda and measures distance from circle in danda-lengths; caught gilli results in out.',
    matchExample: 'Player scores 45 danda-lengths across 3 strikes.',
    tieBreakerRule: 'Single-strike distance playoff.',
    fields: [
      {key: 'strikesCount', label: 'Strikes Per Turn', type: 'number', side: 'SHARED', placeholder: '3'},
    ],
  },
  {
    sportKey: 'langdi',
    name: 'Langdi',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'Langdi Fed. India',
    scoringSystemLabel: 'Point-Based',
    engine: 'POINTS',
    teamSizeMin: 9,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: 'One-foot hopping chasers tag defenders across 9-minute turns.',
    detailedRules: 'Chasers hop on one foot to tag defenders inside court within 9-minute turns; 1 pt per defender tagged out.',
    matchExample: 'Team scores 16 tag points across two turns to win.',
    tieBreakerRule: 'Fastest first-tag extra turn.',
    fields: [
      {key: 'turn1A', label: 'Turn 1 Tag Pts (A)', type: 'number', side: 'A'},
      {key: 'turn2A', label: 'Turn 2 Tag Pts (A)', type: 'number', side: 'A'},
      {key: 'turn1B', label: 'Turn 1 Tag Pts (B)', type: 'number', side: 'B'},
      {key: 'turn2B', label: 'Turn 2 Tag Pts (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'kushti',
    name: 'Mallayuddha / Kushti (Mud Wrestling)',
    category: 'Indigenous & Traditional Indian Games',
    governingBody: 'Traditional Akharas',
    scoringSystemLabel: 'Pin / Submission',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Traditional clay-pit wrestling decided by Chit (shoulder pin) or forfeit.',
    detailedRules: 'Traditional clay-pit wrestling won by pinning both shoulders to ground (Chit) or opponent conceding.',
    matchExample: 'Pehlwani bout won via Chit (shoulder pin) in 4 minutes.',
    tieBreakerRule: 'Golden extra time / judges decision on aggression.',
    fields: [
      {key: 'boutTime', label: 'Bout Duration', type: 'text', side: 'SHARED', placeholder: '04:00 min'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Points', 'Chit Pin (A)', 'Chit Pin (B)', 'Conceded (A)', 'Conceded (B)']},
      {key: 'ptsA', label: 'Takedown / Control Pts (A)', type: 'number', side: 'A'},
      {key: 'ptsB', label: 'Takedown / Control Pts (B)', type: 'number', side: 'B'},
    ],
  },

  // =========================================================================
  // SECTION 5: COMBAT, BOXING & STRIKING MARTIAL ARTS (ALL 12 DISCIPLINES)
  // =========================================================================
  {
    sportKey: 'boxing',
    name: 'Boxing (Amateur & Professional)',
    category: 'Combat & Martial Arts',
    governingBody: 'BFI / SGFI / World Boxing',
    scoringSystemLabel: 'Round & Knockout',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: '10-Point Must System across 3 rounds by 5 judges; KO/TKO/RSC instant win.',
    detailedRules: '10-Point Must System per round (winner gets 10, opponent 9/8) scored by 5 judges; instant win via KO, TKO, or RSC.',
    matchExample: 'Boxer wins 5–0 Unanimous Decision (30–27 on all 5 cards).',
    tieBreakerRule: 'Decision type (KO/TKO/RSC/WP) & judge preference.',
    fields: [
      {key: 'r1A', label: 'Round 1 (Red)', type: 'number', side: 'A'},
      {key: 'r2A', label: 'Round 2 (Red)', type: 'number', side: 'A'},
      {key: 'r3A', label: 'Round 3 (Red)', type: 'number', side: 'A'},
      {key: 'r1B', label: 'Round 1 (Blue)', type: 'number', side: 'B'},
      {key: 'r2B', label: 'Round 2 (Blue)', type: 'number', side: 'B'},
      {key: 'r3B', label: 'Round 3 (Blue)', type: 'number', side: 'B'},
      {key: 'decision', label: 'Bout Decision', type: 'select', side: 'SHARED', options: ['Unanimous / Split WP', 'KO / TKO (A)', 'KO / TKO (B)', 'RSC (A)', 'RSC (B)']},
    ],
  },
  {
    sportKey: 'kickboxing',
    name: 'Kickboxing (Tatami & K-1 Ring)',
    category: 'Combat & Martial Arts',
    governingBody: 'WAKO India / SGFI',
    scoringSystemLabel: 'Point / 10-Pt Must',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Tatami: 1 pt punch/low kick, 2 pts body/jump, 3 pts head kick; Ring: 10-Pt Must.',
    detailedRules: 'Tatami styles award 1 pt (punch/low kick), 2 pts (body/jumping kick), 3 pts (head kick); Ring styles use 10-Point Must System.',
    matchExample: 'Point Fighting: 14–11 win; K-1 Ring: 29–28 split decision.',
    tieBreakerRule: 'Extra sudden-death extension round.',
    fields: [
      {key: 'style', label: 'Discipline', type: 'select', side: 'SHARED', options: ['Point Fighting', 'Light Contact', 'Kick Light', 'Full Contact / K-1']},
      {key: 'r1A', label: 'R1 / Points (A)', type: 'number', side: 'A'},
      {key: 'r2A', label: 'R2 / Points (A)', type: 'number', side: 'A'},
      {key: 'r3A', label: 'R3 / Points (A)', type: 'number', side: 'A'},
      {key: 'r1B', label: 'R1 / Points (B)', type: 'number', side: 'B'},
      {key: 'r2B', label: 'R2 / Points (B)', type: 'number', side: 'B'},
      {key: 'r3B', label: 'R3 / Points (B)', type: 'number', side: 'B'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Points Decision', 'KO / TKO (A)', 'KO / TKO (B)']},
    ],
  },
  {
    sportKey: 'muay_thai',
    name: 'Muay Thai',
    category: 'Combat & Martial Arts',
    governingBody: 'UMAI (Muay Thai India)',
    scoringSystemLabel: 'Round & Knockout',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: '3-round 10-Point Must scoring punches, kicks, knees, elbows & clinch.',
    detailedRules: '10-Point Must System across 3 rounds weighing effective punches, kicks, knees, elbows, clinch dominance, and balance; KO/TKO wins.',
    matchExample: 'Fighter wins 29–28 after scoring clean elbow & knee strikes.',
    tieBreakerRule: 'KO/TKO/RSC override or extra round.',
    fields: [
      {key: 'r1A', label: 'Round 1 (Red)', type: 'number', side: 'A'},
      {key: 'r2A', label: 'Round 2 (Red)', type: 'number', side: 'A'},
      {key: 'r3A', label: 'Round 3 (Red)', type: 'number', side: 'A'},
      {key: 'r1B', label: 'Round 1 (Blue)', type: 'number', side: 'B'},
      {key: 'r2B', label: 'Round 2 (Blue)', type: 'number', side: 'B'},
      {key: 'r3B', label: 'Round 3 (Blue)', type: 'number', side: 'B'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Points Decision', 'KO / TKO (A)', 'KO / TKO (B)', 'RSC (A)', 'RSC (B)']},
    ],
  },
  {
    sportKey: 'wrestling',
    name: 'Wrestling (Freestyle & Greco-Roman)',
    category: 'Combat & Martial Arts',
    governingBody: 'WFI / SGFI / UWW',
    scoringSystemLabel: 'Point & Pin',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: '1/2/4/5-pt holds & throws; Pin (Fall) or Technical Superiority (10 FS / 8 GR).',
    detailedRules: '1, 2, 4, or 5 pts for takedowns, gut wrenches, and throws; instant win by Pin (Fall) or Technical Superiority (10-pt lead FS / 8-pt GR).',
    matchExample: 'Wrestler wins 11–0 by Technical Superiority in Round 1.',
    tieBreakerRule: 'Highest single-action value, fewest cautions, last point scored.',
    fields: [
      {key: 'p1A', label: 'Period 1 Pts (A)', type: 'number', side: 'A'},
      {key: 'p2A', label: 'Period 2 Pts (A)', type: 'number', side: 'A'},
      {key: 'p1B', label: 'Period 1 Pts (B)', type: 'number', side: 'B'},
      {key: 'p2B', label: 'Period 2 Pts (B)', type: 'number', side: 'B'},
      {key: 'decision', label: 'Bout Verdict', type: 'select', side: 'SHARED', options: ['Points (VPO)', 'Fall VFA (A)', 'Fall VFA (B)', 'Tech Sup VSU (A)', 'Tech Sup VSU (B)']},
    ],
  },
  {
    sportKey: 'judo',
    name: 'Judo',
    category: 'Combat & Martial Arts',
    governingBody: 'JFI / SGFI / IJF',
    scoringSystemLabel: 'Ippon / Waza-ari',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Ippon (instant win / 20s hold / submission), Waza-ari (10s hold) & Shido.',
    detailedRules: 'Waza-ari (half-point) for partial throw or 10s hold; Ippon (full point, instant win) for clean back throw, submission, or 20s hold.',
    matchExample: 'Judoka wins by Ippon (Uchi-mata throw) at 1:50.',
    tieBreakerRule: 'Golden score sudden-death point or 3-Shido Hansoku-make.',
    fields: [
      {key: 'ipponA', label: 'Ippon (A)', type: 'number', side: 'A'},
      {key: 'wazaA', label: 'Waza-ari (A)', type: 'number', side: 'A'},
      {key: 'shidoA', label: 'Shido Penalties (A)', type: 'number', side: 'A'},
      {key: 'ipponB', label: 'Ippon (B)', type: 'number', side: 'B'},
      {key: 'wazaB', label: 'Waza-ari (B)', type: 'number', side: 'B'},
      {key: 'shidoB', label: 'Shido Penalties (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'taekwondo',
    name: 'Taekwondo (Kyorugi & Poomsae)',
    category: 'Combat & Martial Arts',
    governingBody: 'TFI / SGFI / WT',
    scoringSystemLabel: 'Point / Judging',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Kyorugi: 1 pt punch, 2 trunk, 3 head, 4–5 turning (best of 3); Poomsae: /10.',
    detailedRules: 'Kyorugi: 1 pt (punch), 2 pts (trunk kick), 3 pts (head kick), 4–5 pts (turning kicks), best of 3 rounds. Poomsae: accuracy & presentation out of 10.',
    matchExample: 'Kyorugi: 2–0 rounds (14–8, 12–5); Poomsae: 8.42 score.',
    tieBreakerRule: 'Golden round or highest Poomsae presentation score.',
    fields: [
      {key: 'mode', label: 'Format', type: 'select', side: 'SHARED', options: ['Kyorugi (Sparring)', 'Poomsae (Forms)']},
      {key: 'r1A', label: 'R1 / Accuracy (A)', type: 'number', side: 'A', step: '0.01'},
      {key: 'r2A', label: 'R2 / Presentation (A)', type: 'number', side: 'A', step: '0.01'},
      {key: 'r3A', label: 'R3 Bonus (A)', type: 'number', side: 'A', step: '0.01'},
      {key: 'r1B', label: 'R1 / Accuracy (B)', type: 'number', side: 'B', step: '0.01'},
      {key: 'r2B', label: 'R2 / Presentation (B)', type: 'number', side: 'B', step: '0.01'},
      {key: 'r3B', label: 'R3 Bonus (B)', type: 'number', side: 'B', step: '0.01'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Points / Score', 'RSC / Gap (A)', 'RSC / Gap (B)']},
    ],
  },
  {
    sportKey: 'karate',
    name: 'Karate (Kumite & Kata)',
    category: 'Combat & Martial Arts',
    governingBody: 'KIO / SGFI / WKF',
    scoringSystemLabel: 'Point / Judging',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Kumite: 1 Yuko, 2 Waza-ari, 3 Ippon (8-pt mercy); Kata panel score.',
    detailedRules: 'Kumite: 1 pt (Yuko punch), 2 pts (Waza-ari body kick), 3 pts (Ippon head kick/sweep); 8-pt lead wins early. Kata: panel point scoring.',
    matchExample: 'Kumite: 6–3 win; Kata: 41.6 pts vs 40.8 pts.',
    tieBreakerRule: 'Senshu (first unopposed point) or Hantei flag vote.',
    fields: [
      {key: 'karateMode', label: 'Division', type: 'select', side: 'SHARED', options: ['Kumite', 'Kata']},
      {key: 'ptsA', label: 'Aka Score (A)', type: 'number', side: 'A', step: '0.1'},
      {key: 'ptsB', label: 'Ao Score (B)', type: 'number', side: 'B', step: '0.1'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Points / Score', '8-Pt Lead (A)', '8-Pt Lead (B)', 'Senshu (A)', 'Senshu (B)']},
    ],
  },
  {
    sportKey: 'wushu',
    name: 'Wushu (Sanda & Taolu)',
    category: 'Combat & Martial Arts',
    governingBody: 'WAI / SGFI / IWUF',
    scoringSystemLabel: 'Point / Judging',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Sanda: 1–2 pt strikes/throws & platform push-offs (best of 3); Taolu: /10.00.',
    detailedRules: 'Sanda: 1–2 pts for strikes, throws, and pushing opponent off lei tai platform twice in a round (best of 3). Taolu: forms scored out of 10.00.',
    matchExample: 'Sanda: 2–0 round win; Taolu Changquan: 9.72 score.',
    tieBreakerRule: 'KO/Platform-out override or execution score in Taolu.',
    fields: [
      {key: 'wushuMode', label: 'Event', type: 'select', side: 'SHARED', options: ['Sanda', 'Taolu']},
      {key: 'r1A', label: 'Round 1 / Score (A)', type: 'number', side: 'A', step: '0.01'},
      {key: 'r2A', label: 'Round 2 (A)', type: 'number', side: 'A', step: '0.01'},
      {key: 'r1B', label: 'Round 1 / Score (B)', type: 'number', side: 'B', step: '0.01'},
      {key: 'r2B', label: 'Round 2 (B)', type: 'number', side: 'B', step: '0.01'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Points / Score', 'KO / Push-Out (A)', 'KO / Push-Out (B)']},
    ],
  },
  {
    sportKey: 'pencak_silat',
    name: 'Pencak Silat (Tanding & Seni)',
    category: 'Combat & Martial Arts',
    governingBody: 'IPSF / SGFI',
    scoringSystemLabel: 'Point / Judging',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Tanding: 1 pt punch, 2 kick, 3 takedown/sweep (3 rounds); Seni artistic forms.',
    detailedRules: 'Tanding: 1 pt (punch), 2 pts (kick), 3 pts (takedown/sweep) across 3 rounds. Seni: artistic weapon/empty-hand forms scored by judges.',
    matchExample: 'Fighter wins Tanding bout 28–19 on points.',
    tieBreakerRule: 'Lowest penalty deductions, then higher takedown points.',
    fields: [
      {key: 'silatMode', label: 'Category', type: 'select', side: 'SHARED', options: ['Tanding', 'Seni']},
      {key: 'ptsA', label: 'Red Corner Score (A)', type: 'number', side: 'A'},
      {key: 'ptsB', label: 'Blue Corner Score (B)', type: 'number', side: 'B'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Points Decision', 'KO / Submission (A)', 'KO / Submission (B)']},
    ],
  },
  {
    sportKey: 'mma',
    name: 'Mixed Martial Arts (MMA)',
    category: 'Combat & Martial Arts',
    governingBody: 'MMA India / GAMMA',
    scoringSystemLabel: 'Round & Knockout',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Unified Rules 10-Point Must over 3/5 rounds; KO, TKO or Tapout Submission.',
    detailedRules: 'Unified Rules 10-Point Must System over 3 or 5 rounds; instant win via KO, TKO, Tapout Submission, or Technical Submission.',
    matchExample: 'Fighter wins via Rear-Naked Choke submission in Round 2.',
    tieBreakerRule: 'KO/TKO/Submission instant finish; majority judge decision.',
    fields: [
      {key: 'r1A', label: 'Round 1 (Red)', type: 'number', side: 'A'},
      {key: 'r2A', label: 'Round 2 (Red)', type: 'number', side: 'A'},
      {key: 'r3A', label: 'Round 3 (Red)', type: 'number', side: 'A'},
      {key: 'r1B', label: 'Round 1 (Blue)', type: 'number', side: 'B'},
      {key: 'r2B', label: 'Round 2 (Blue)', type: 'number', side: 'B'},
      {key: 'r3B', label: 'Round 3 (Blue)', type: 'number', side: 'B'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Judge Decision', 'KO / TKO (A)', 'KO / TKO (B)', 'Submission (A)', 'Submission (B)']},
    ],
  },
  {
    sportKey: 'fencing',
    name: 'Fencing (Foil, Épée, Sabre)',
    category: 'Combat & Martial Arts',
    governingBody: 'FAI / SGFI / FIE',
    scoringSystemLabel: 'Touch / Point',
    engine: 'POINTS',
    teamSizeMin: 1,
    teamSizeMax: 4,
    ruleVersion: 'V2',
    summary: 'Electronic blade touches; first to 15 (3×3 min) or 5 touches (pool bout).',
    detailedRules: 'Electronic sensor registers valid blade touches; first to 15 touches (3×3 min periods) or 5 touches (pool bouts) wins.',
    matchExample: 'Épée fencer wins 15–13 in final period.',
    tieBreakerRule: '1-minute sudden-death priority touch.',
    fields: [
      {key: 'weapon', label: 'Weapon', type: 'select', side: 'SHARED', options: ['Foil', 'Épée', 'Sabre']},
      {key: 'touchesA', label: 'Touches Scored (A)', type: 'number', side: 'A'},
      {key: 'touchesB', label: 'Touches Scored (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'indian_martial_arts',
    name: 'Thang-Ta, Gatka, Silambam & Sqay',
    category: 'Combat & Martial Arts',
    governingBody: 'Respective Nat. Fed. / SGFI',
    scoringSystemLabel: 'Point / Judging',
    engine: 'COMBAT',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: 'Traditional Indian weapon & unarmed arts: clean touches, disarms & forms.',
    detailedRules: 'Traditional Indian weapon & unarmed arts: points awarded for clean touches with padded sticks/swords, disarms, plus judged solo display forms.',
    matchExample: 'Silambam sparring won 12–8 on valid stick touches.',
    tieBreakerRule: 'Sudden-death priority touch or form execution mark.',
    fields: [
      {key: 'artStyle', label: 'Discipline', type: 'select', side: 'SHARED', options: ['Thang-Ta', 'Gatka', 'Silambam', 'Sqay']},
      {key: 'ptsA', label: 'Score / Touches (A)', type: 'number', side: 'A', step: '0.1'},
      {key: 'ptsB', label: 'Score / Touches (B)', type: 'number', side: 'B', step: '0.1'},
      {key: 'decision', label: 'Verdict', type: 'select', side: 'SHARED', options: ['Points / Judges', 'Disarm / Stop (A)', 'Disarm / Stop (B)']},
    ],
  },

  // =========================================================================
  // SECTION 6: OUTDOOR & INDOOR TEAM BALL SPORTS
  // =========================================================================
  {
    sportKey: 'cricket',
    name: 'Cricket (Test, ODI, T20, T10)',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'BCCI / SGFI / ICC',
    scoringSystemLabel: 'Run / Aggregate',
    engine: 'RUNS',
    teamSizeMin: 11,
    teamSizeMax: 15,
    ruleVersion: 'V2',
    summary: '1/2/3 runs, 4/6 boundaries & extras across scheduled overs; Super Over tiebreak.',
    detailedRules: '1, 2, 3 runs by running; 4 runs (boundary bounce); 6 runs (over boundary); extras (wide/no-ball). Highest runs wins; Super Over breaks ties.',
    matchExample: 'T20: Team A 192/6 vs Team B 178/9 (A wins by 14 runs).',
    tieBreakerRule: 'Super Over runs; then boundary count / fewer wickets lost.',
    fields: [
      {key: 'format', label: 'Format', type: 'select', side: 'SHARED', options: ['T10 (Mandal/Local)', 'T20', 'ODI (50 Ov)', 'Test / Multi-Day']},
      {key: 'runsA', label: 'Runs (A)', type: 'number', side: 'A'},
      {key: 'wicketsA', label: 'Wickets (A)', type: 'number', side: 'A'},
      {key: 'oversA', label: 'Overs (A)', type: 'text', side: 'A', placeholder: '20.0'},
      {key: 'runsB', label: 'Runs (B)', type: 'number', side: 'B'},
      {key: 'wicketsB', label: 'Wickets (B)', type: 'number', side: 'B'},
      {key: 'oversB', label: 'Overs (B)', type: 'text', side: 'B', placeholder: '20.0'},
      {key: 'superOverWinner', label: 'Super Over Winner (if tied)', type: 'text', side: 'SHARED'},
    ],
  },
  {
    sportKey: 'football',
    name: 'Football & Futsal',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'AIFF / SGFI / FIFA',
    scoringSystemLabel: 'Goal-Based',
    engine: 'GOALS',
    teamSizeMin: 5,
    teamSizeMax: 16,
    ruleVersion: 'V2',
    summary: '90-min Football / 40-min Futsal; Extra Time & Penalty Shootout tie-breaker.',
    detailedRules: '1 goal per ball crossing goal line; Football (90 min), Futsal (40 min indoor). Knockout ties go to extra time & penalties.',
    matchExample: 'Match ends 2–2; Team B wins 5–4 on penalties.',
    tieBreakerRule: 'Extra time periods followed by penalty shootout.',
    fields: [
      {key: 'half1A', label: '1st Half Goals (A)', type: 'number', side: 'A'},
      {key: 'half2A', label: '2nd Half + ET Goals (A)', type: 'number', side: 'A'},
      {key: 'penA', label: 'Penalties (A)', type: 'number', side: 'A'},
      {key: 'half1B', label: '1st Half Goals (B)', type: 'number', side: 'B'},
      {key: 'half2B', label: '2nd Half + ET Goals (B)', type: 'number', side: 'B'},
      {key: 'penB', label: 'Penalties (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'hockey',
    name: 'Field Hockey',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'Hockey India / SGFI / FIH',
    scoringSystemLabel: 'Goal-Based',
    engine: 'GOALS',
    teamSizeMin: 11,
    teamSizeMax: 16,
    ruleVersion: 'V2',
    summary: 'Four 15-minute quarters: field goals, penalty corners & penalty strokes.',
    detailedRules: '1 goal for field goal, penalty corner, or penalty stroke struck inside the D across four 15-minute quarters.',
    matchExample: 'India wins 4–2 (2 penalty corners, 2 field goals).',
    tieBreakerRule: '8-second penalty shoot-out tally.',
    fields: [
      {key: 'q1q2A', label: 'H1 Goals (A)', type: 'number', side: 'A'},
      {key: 'q3q4A', label: 'H2 Goals (A)', type: 'number', side: 'A'},
      {key: 'shootoutA', label: 'Shootout (A)', type: 'number', side: 'A'},
      {key: 'q1q2B', label: 'H1 Goals (B)', type: 'number', side: 'B'},
      {key: 'q3q4B', label: 'H2 Goals (B)', type: 'number', side: 'B'},
      {key: 'shootoutB', label: 'Shootout (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'basketball',
    name: 'Basketball (5v5 & 3x3)',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'BFI / SGFI / FIBA',
    scoringSystemLabel: 'Point-Based',
    engine: 'POINTS',
    teamSizeMin: 3,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: '5v5: 1/2/3-pt shots across 4 quarters; 3x3: 1/2-pt shots to 21 pts or 10 min.',
    detailedRules: '5v5: 1 pt (free throw), 2 pts (inside arc), 3 pts (beyond arc). 3x3: 1 pt (inside arc), 2 pts (outside arc), first to 21 pts or 10 min.',
    matchExample: '5v5: 88–81 win; 3x3: 21–17 win at 8:40.',
    tieBreakerRule: '5-minute overtime (5v5) or first to +2 OT pts (3x3).',
    fields: [
      {key: 'format', label: 'Format', type: 'select', side: 'SHARED', options: ['5v5 Full Court', '3x3 Half Court']},
      {key: 'q1A', label: 'Q1 (A)', type: 'number', side: 'A'},
      {key: 'q2A', label: 'Q2 (A)', type: 'number', side: 'A'},
      {key: 'q3A', label: 'Q3 (A)', type: 'number', side: 'A'},
      {key: 'q4A', label: 'Q4+OT (A)', type: 'number', side: 'A'},
      {key: 'q1B', label: 'Q1 (B)', type: 'number', side: 'B'},
      {key: 'q2B', label: 'Q2 (B)', type: 'number', side: 'B'},
      {key: 'q3B', label: 'Q3 (B)', type: 'number', side: 'B'},
      {key: 'q4B', label: 'Q4+OT (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'volleyball',
    name: 'Volleyball & Beach Volleyball',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'VFI / SGFI / FIVB',
    scoringSystemLabel: 'Set & Rally',
    engine: 'SETS',
    teamSizeMin: 2,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: 'Indoor best-of-5 (25 pts, 5th to 15); Beach best-of-3 (21 pts, 3rd to 15).',
    detailedRules: 'Indoor: Best of 5 sets (sets 1–4 to 25 pts, 5th set to 15 pts, win by 2). Beach: Best of 3 sets (sets 1–2 to 21 pts, 3rd to 15 pts).',
    matchExample: 'Indoor: 3–1 win (25–20, 23–25, 25–18, 25–22).',
    tieBreakerRule: '2-point win margin in deciding 15-pt set; rally points ratio in league.',
    fields: [
      {key: 's1A', label: 'Set 1 (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Set 1 (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Set 2 (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Set 2 (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Set 3 (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Set 3 (B)', type: 'number', side: 'B'},
      {key: 's4A', label: 'Set 4 (A)', type: 'number', side: 'A'},
      {key: 's4B', label: 'Set 4 (B)', type: 'number', side: 'B'},
      {key: 's5A', label: 'Set 5 (A)', type: 'number', side: 'A'},
      {key: 's5B', label: 'Set 5 (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'handball',
    name: 'Handball',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'HFI / SGFI / IHF',
    scoringSystemLabel: 'Goal-Based',
    engine: 'GOALS',
    teamSizeMin: 7,
    teamSizeMax: 14,
    ruleVersion: 'V2',
    summary: '1 goal per shot thrown into net outside 6m D-line across two 30-min halves.',
    detailedRules: '1 goal per ball thrown into net from outside 6m D-line across two 30-minute halves.',
    matchExample: 'Team wins 31–28 in state championship final.',
    tieBreakerRule: 'Two 5-min extra halves followed by 7m penalty throws.',
    fields: [
      {key: 'half1A', label: '1st Half Goals (A)', type: 'number', side: 'A'},
      {key: 'half2A', label: '2nd Half Goals (A)', type: 'number', side: 'A'},
      {key: 'penA', label: '7m Throws (A)', type: 'number', side: 'A'},
      {key: 'half1B', label: '1st Half Goals (B)', type: 'number', side: 'B'},
      {key: 'half2B', label: '2nd Half Goals (B)', type: 'number', side: 'B'},
      {key: 'penB', label: '7m Throws (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'rugby',
    name: 'Rugby (7s & 15s)',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'Rugby India / SGFI',
    scoringSystemLabel: 'Point-Based',
    engine: 'POINTS',
    teamSizeMin: 7,
    teamSizeMax: 15,
    ruleVersion: 'V2',
    summary: 'Try (5 pts), Conversion (2 pts), Penalty Kick / Drop Goal (3 pts).',
    detailedRules: '5 pts (Try grounding ball in-goal), 2 pts (Conversion kick), 3 pts (Penalty kick or Drop goal).',
    matchExample: 'Rugby 7s: 3 tries + 2 conversions = 19–14 win.',
    tieBreakerRule: 'Sudden-death extra time (first score wins).',
    fields: [
      {key: 'triesA', label: 'Tries [5pt] (A)', type: 'number', side: 'A'},
      {key: 'convA', label: 'Conversions [2pt] (A)', type: 'number', side: 'A'},
      {key: 'kicksA', label: 'Pen/Drop Kicks [3pt] (A)', type: 'number', side: 'A'},
      {key: 'triesB', label: 'Tries [5pt] (B)', type: 'number', side: 'B'},
      {key: 'convB', label: 'Conversions [2pt] (B)', type: 'number', side: 'B'},
      {key: 'kicksB', label: 'Pen/Drop Kicks [3pt] (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'baseball_softball',
    name: 'Baseball & Softball',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'ABFI / SBAI / SGFI',
    scoringSystemLabel: 'Run / Aggregate',
    engine: 'RUNS',
    teamSizeMin: 9,
    teamSizeMax: 15,
    ruleVersion: 'V2',
    summary: '1 run per base-round; 9 innings (Baseball) or 7 innings (Softball), 3 outs.',
    detailedRules: '1 run per player rounding all 4 bases; 9 innings (Baseball) or 7 innings (Softball); 3 outs per half-inning.',
    matchExample: 'Baseball: Team wins 7–5 after 9 innings.',
    tieBreakerRule: 'Extra innings played until winner is decided.',
    fields: [
      {key: 'code', label: 'Code', type: 'select', side: 'SHARED', options: ['Baseball (9 Inn)', 'Softball (7 Inn)']},
      {key: 'runsA', label: 'Total Runs (A)', type: 'number', side: 'A'},
      {key: 'hitsA', label: 'Hits (A)', type: 'number', side: 'A'},
      {key: 'runsB', label: 'Total Runs (B)', type: 'number', side: 'B'},
      {key: 'hitsB', label: 'Hits (B)', type: 'number', side: 'B'},
      {key: 'inningsPlayed', label: 'Innings Played', type: 'number', side: 'SHARED', placeholder: '9'},
    ],
  },
  {
    sportKey: 'netball_korfball',
    name: 'Netball & Korfball',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'NFI / KFI / SGFI',
    scoringSystemLabel: 'Goal-Based',
    engine: 'GOALS',
    teamSizeMin: 7,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: '1 goal per shot through elevated ring across four quarters.',
    detailedRules: 'Netball: 1 goal per shot through ring (no backboard) across 4×15 min quarters. Korfball: mixed-gender teams score 1 pt per basket.',
    matchExample: 'Netball: 46–39 win; Korfball: 18–15 win.',
    tieBreakerRule: 'Extra time periods until clear lead.',
    fields: [
      {key: 'discipline', label: 'Sport', type: 'select', side: 'SHARED', options: ['Netball', 'Korfball']},
      {key: 'q1q2A', label: 'Q1–Q2 Goals (A)', type: 'number', side: 'A'},
      {key: 'q3q4A', label: 'Q3–Q4 Goals (A)', type: 'number', side: 'A'},
      {key: 'q1q2B', label: 'Q1–Q2 Goals (B)', type: 'number', side: 'B'},
      {key: 'q3q4B', label: 'Q3–Q4 Goals (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'throwball',
    name: 'Throwball',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'TFI / SGFI',
    scoringSystemLabel: 'Set & Rally',
    engine: 'SETS',
    teamSizeMin: 7,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: 'Indian school/college net sport; rally scoring to 25 pts (best of 3 sets).',
    detailedRules: 'Played mostly in Indian schools/colleges; rally scoring to 25 points per set (best of 3 sets), win by 2 points.',
    matchExample: 'Team wins 2–0 (25–19, 25–21).',
    tieBreakerRule: '2-point margin in 3rd set.',
    fields: [
      {key: 's1A', label: 'Set 1 (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Set 1 (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Set 2 (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Set 2 (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Set 3 (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Set 3 (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'roll_ball',
    name: 'Roll Ball & Roller Hockey',
    category: 'Outdoor & Indoor Team Sports',
    governingBody: 'RBFI / RSFI / SGFI',
    scoringSystemLabel: 'Goal-Based',
    engine: 'GOALS',
    teamSizeMin: 6,
    teamSizeMax: 12,
    ruleVersion: 'V2',
    summary: 'Roller-skate goal sport across two 20–25 minute halves.',
    detailedRules: 'Played on roller skates; 1 goal per ball thrown/struck into goal net across two 20–25 minute halves.',
    matchExample: 'Roll Ball: Team wins 6–4 in National School Games.',
    tieBreakerRule: 'Extra time & sudden-death penalty shootout.',
    fields: [
      {key: 'discipline', label: 'Code', type: 'select', side: 'SHARED', options: ['Roll Ball', 'Roller Hockey']},
      {key: 'half1A', label: '1st Half Goals (A)', type: 'number', side: 'A'},
      {key: 'half2A', label: '2nd Half Goals (A)', type: 'number', side: 'A'},
      {key: 'penA', label: 'Shootout (A)', type: 'number', side: 'A'},
      {key: 'half1B', label: '1st Half Goals (B)', type: 'number', side: 'B'},
      {key: 'half2B', label: '2nd Half Goals (B)', type: 'number', side: 'B'},
      {key: 'penB', label: 'Shootout (B)', type: 'number', side: 'B'},
    ],
  },

  // =========================================================================
  // SECTION 7: RACQUET, PADDLE & NET COURT SPORTS
  // =========================================================================
  {
    sportKey: 'badminton',
    name: 'Badminton',
    category: 'Racquet, Paddle & Net Sports',
    governingBody: 'BAI / SGFI / BWF',
    scoringSystemLabel: 'Set & Rally',
    engine: 'SETS',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: 'Best-of-3 rally games to 21 points (cap 30 sudden-death at 29–29).',
    detailedRules: 'Rally scoring to 21 points (best of 3 games); must lead by 2 points; capped at 30 points (29–29 sudden death).',
    matchExample: 'Player wins 21–17, 18–21, 21–19.',
    tieBreakerRule: '2-pt deuce up to 30-pt cap; game/point diff in groups.',
    fields: [
      {key: 's1A', label: 'Game 1 (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Game 1 (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Game 2 (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Game 2 (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Game 3 (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Game 3 (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'table_tennis',
    name: 'Table Tennis',
    category: 'Racquet, Paddle & Net Sports',
    governingBody: 'TTFI / SGFI / ITTF',
    scoringSystemLabel: 'Set & Rally',
    engine: 'SETS',
    teamSizeMin: 1,
    teamSizeMax: 4,
    ruleVersion: 'V2',
    summary: 'Best-of-5 or 7 games to 11 points; serve alternates every 2 points.',
    detailedRules: 'Rally scoring to 11 points (best of 5 or 7 games); serve alternates every 2 points; must win by 2 points.',
    matchExample: 'Player wins 4–1 (11–6, 9–11, 11–8, 11–7, 11–5).',
    tieBreakerRule: 'Alternate every 1 point after 10–10 deuce.',
    fields: [
      {key: 's1A', label: 'Game 1 (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Game 1 (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Game 2 (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Game 2 (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Game 3 (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Game 3 (B)', type: 'number', side: 'B'},
      {key: 's4A', label: 'Game 4 (A)', type: 'number', side: 'A'},
      {key: 's4B', label: 'Game 4 (B)', type: 'number', side: 'B'},
      {key: 's5A', label: 'Game 5 (A)', type: 'number', side: 'A'},
      {key: 's5B', label: 'Game 5 (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'lawn_tennis',
    name: 'Lawn Tennis',
    category: 'Racquet, Paddle & Net Sports',
    governingBody: 'AITA / SGFI / ITF',
    scoringSystemLabel: 'Game / Set',
    engine: 'SETS',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: '15-30-40-Game scoring; 6 games win a set (7-pt tiebreak at 6–6).',
    detailedRules: 'Points: 15, 30, 40, Game (Deuce at 40–40 requires 2 consecutive pts). 6 games win a set (7-pt tiebreak at 6–6); best of 3 or 5 sets.',
    matchExample: 'Player wins 6–3, 4–6, 7–6 (7–5).',
    tieBreakerRule: '7-pt tiebreak at 6–6 (10-pt super tiebreak in doubles/finals).',
    fields: [
      {key: 's1A', label: 'Set 1 Games (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Set 1 Games (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Set 2 Games (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Set 2 Games (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Set 3 Games (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Set 3 Games (B)', type: 'number', side: 'B'},
      {key: 'tbScore', label: 'Tiebreak Detail (e.g. 7-5)', type: 'text', side: 'SHARED', placeholder: '7-5'},
    ],
  },
  {
    sportKey: 'squash',
    name: 'Squash',
    category: 'Racquet, Paddle & Net Sports',
    governingBody: 'SRFI / SGFI / WSF',
    scoringSystemLabel: 'Set & Rally',
    engine: 'SETS',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: 'PAR scoring to 11 points (best of 5 games, win by 2).',
    detailedRules: 'Point-a-rally (PAR) scoring to 11 points (best of 5 games); must win by 2 points.',
    matchExample: 'Player wins 3–1 (11–8, 7–11, 11–9, 12–10).',
    tieBreakerRule: '2-point margin from 10–10 onwards.',
    fields: [
      {key: 's1A', label: 'Game 1 (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Game 1 (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Game 2 (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Game 2 (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Game 3 (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Game 3 (B)', type: 'number', side: 'B'},
      {key: 's4A', label: 'Game 4 (A)', type: 'number', side: 'A'},
      {key: 's4B', label: 'Game 4 (B)', type: 'number', side: 'B'},
      {key: 's5A', label: 'Game 5 (A)', type: 'number', side: 'A'},
      {key: 's5B', label: 'Game 5 (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'sepak_takraw',
    name: 'Sepak Takraw',
    category: 'Racquet, Paddle & Net Sports',
    governingBody: 'STFI / SGFI / ISTAF',
    scoringSystemLabel: 'Set & Rally',
    engine: 'SETS',
    teamSizeMin: 2,
    teamSizeMax: 5,
    ruleVersion: 'V2',
    summary: 'Kick volleyball (Regu/Double/Quadrant) to 21 pts (cap 25, best of 3).',
    detailedRules: 'Kick volleyball (Regu/Double/Quadrant); rally scoring to 21 points (best of 3 sets), win by 2 up to cap of 25.',
    matchExample: 'Team wins 21–16, 21–18.',
    tieBreakerRule: '3rd deciding set up to 25 cap.',
    fields: [
      {key: 'reguType', label: 'Event Type', type: 'select', side: 'SHARED', options: ['Regu (3v3)', 'Double (2v2)', 'Quadrant (4v4)']},
      {key: 's1A', label: 'Set 1 (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Set 1 (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Set 2 (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Set 2 (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Set 3 (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Set 3 (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'soft_tennis_tennikoit',
    name: 'Soft Tennis & Tennikoit',
    category: 'Racquet, Paddle & Net Sports',
    governingBody: 'ASTFI / TFI / SGFI',
    scoringSystemLabel: 'Game / Set',
    engine: 'SETS',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: 'Soft Tennis (best of 7/9 games) & Tennikoit Ring Tennis (to 21 pts, best of 3).',
    detailedRules: 'Soft Tennis: Best of 7 or 9 games (4 pts per game). Tennikoit (Ring Tennis): Rally scoring to 21 pts (best of 3 sets).',
    matchExample: 'Tennikoit: Player wins 21–15, 21–17.',
    tieBreakerRule: 'Final game/set tiebreak.',
    fields: [
      {key: 'sportVariant', label: 'Sport', type: 'select', side: 'SHARED', options: ['Tennikoit', 'Soft Tennis']},
      {key: 's1A', label: 'Set 1 (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Set 1 (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Set 2 (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Set 2 (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Set 3 (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Set 3 (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'pickleball_padel',
    name: 'Pickleball & Padel',
    category: 'Racquet, Paddle & Net Sports',
    governingBody: 'AIPA / IPA',
    scoringSystemLabel: 'Set & Rally',
    engine: 'SETS',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: 'Pickleball: games to 11 (win by 2, best of 3); Padel: 6-game tennis sets.',
    detailedRules: 'Pickleball: Games to 11 pts (win by 2), best of 3. Padel: Tennis scoring (15, 30, 40, Game, 6 games per set).',
    matchExample: 'Pickleball: 11–8, 11–6 win.',
    tieBreakerRule: 'Win by 2 margin or set tiebreak.',
    fields: [
      {key: 'code', label: 'Sport', type: 'select', side: 'SHARED', options: ['Pickleball', 'Padel']},
      {key: 's1A', label: 'Set/Game 1 (A)', type: 'number', side: 'A'},
      {key: 's1B', label: 'Set/Game 1 (B)', type: 'number', side: 'B'},
      {key: 's2A', label: 'Set/Game 2 (A)', type: 'number', side: 'A'},
      {key: 's2B', label: 'Set/Game 2 (B)', type: 'number', side: 'B'},
      {key: 's3A', label: 'Set/Game 3 (A)', type: 'number', side: 'A'},
      {key: 's3B', label: 'Set/Game 3 (B)', type: 'number', side: 'B'},
    ],
  },

  // =========================================================================
  // SECTION 8: INDOOR BOARD, CUE & MIND SPORTS
  // =========================================================================
  {
    sportKey: 'chess',
    name: 'Chess (Classical, Rapid, Blitz)',
    category: 'Indoor Board, Cue & Mind Sports',
    governingBody: 'AICF / SGFI / FIDE',
    scoringSystemLabel: 'Match Points',
    engine: 'POINTS',
    teamSizeMin: 1,
    teamSizeMax: 4,
    ruleVersion: 'V2',
    summary: 'Win = 1, Draw = 0.5, Loss = 0 across Swiss or Round-Robin rounds.',
    detailedRules: '1 point for win, 0.5 points for draw, 0 points for loss across Swiss-system or Round-Robin rounds; Buchholz/Sonneborn-Berger breaks ties.',
    matchExample: 'Player scores 8.0 / 9.0 points to win district/national title.',
    tieBreakerRule: 'Buchholz, Sonneborn-Berger, or Armageddon tiebreak game.',
    fields: [
      {key: 'timeControl', label: 'Format', type: 'select', side: 'SHARED', options: ['Classical', 'Rapid', 'Blitz']},
      {key: 'whiteScore', label: 'White Score (1 / 0.5 / 0)', type: 'number', side: 'A', step: '0.5'},
      {key: 'blackScore', label: 'Black Score (1 / 0.5 / 0)', type: 'number', side: 'B', step: '0.5'},
      {key: 'movesCount', label: 'Moves Played', type: 'number', side: 'SHARED'},
    ],
  },
  {
    sportKey: 'carrom',
    name: 'Carrom',
    category: 'Indoor Board, Cue & Mind Sports',
    governingBody: 'AICF (Carrom) / SGFI',
    scoringSystemLabel: 'Point-Based',
    engine: 'POINTS',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: '9 carrom men (1 pt each) + covered Queen (3 pts) to 25 pts or 8 boards.',
    detailedRules: 'Player pockets all 9 assigned carrom men (1 pt each) + Queen (3 pts if covered); first to 25 points or higher after 8 boards wins.',
    matchExample: 'Player wins 25–14 in 6 boards.',
    tieBreakerRule: 'Deciding 9th tie-breaker board.',
    fields: [
      {key: 'boardsWonA', label: 'Boards Won (A)', type: 'number', side: 'A'},
      {key: 'queenA', label: 'Queens Covered (A)', type: 'number', side: 'A'},
      {key: 'ptsA', label: 'Board Points (A)', type: 'number', side: 'A'},
      {key: 'boardsWonB', label: 'Boards Won (B)', type: 'number', side: 'B'},
      {key: 'queenB', label: 'Queens Covered (B)', type: 'number', side: 'B'},
      {key: 'ptsB', label: 'Board Points (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'billiards_snooker',
    name: 'Billiards & Snooker',
    category: 'Indoor Board, Cue & Mind Sports',
    governingBody: 'BSFI / IBSF',
    scoringSystemLabel: 'Frame / Point',
    engine: 'POINTS',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Snooker: Red (1) to Black (7) balls; Billiards: cannons & hazards to target.',
    detailedRules: 'Snooker: Red (1), Yellow (2), Green (3), Brown (4), Blue (5), Pink (6), Black (7); highest points wins frame. Billiards: cannons/pockets to target points (e.g., 150).',
    matchExample: 'Snooker: Player wins 4–2 frames (highest break 84).',
    tieBreakerRule: 'Re-spotted black ball in tied frame.',
    fields: [
      {key: 'cueCode', label: 'Cue Sport', type: 'select', side: 'SHARED', options: ['Snooker (Frames)', 'English Billiards (Pts)']},
      {key: 'framesA', label: 'Frames / Match Score (A)', type: 'number', side: 'A'},
      {key: 'highBreakA', label: 'Highest Break (A)', type: 'number', side: 'A'},
      {key: 'framesB', label: 'Frames / Match Score (B)', type: 'number', side: 'B'},
      {key: 'highBreakB', label: 'Highest Break (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'contract_bridge',
    name: 'Contract Bridge',
    category: 'Indoor Board, Cue & Mind Sports',
    governingBody: 'BFI (Bridge)',
    scoringSystemLabel: 'IMP / Matchpoints',
    engine: 'POINTS',
    teamSizeMin: 2,
    teamSizeMax: 6,
    ruleVersion: 'V2',
    summary: 'Tricks above 6-trick book scored via IMPs or Duplicate Matchpoints.',
    detailedRules: 'Tricks won above 6-trick book earn contract points; scored via International Match Points (IMPs) or Duplicate Matchpoints.',
    matchExample: 'Team wins final by +28 IMPs over 32 boards.',
    tieBreakerRule: 'Extra board tiebreak or carry-over IMP quotient.',
    fields: [
      {key: 'boardsCount', label: 'Boards Played', type: 'number', side: 'SHARED', placeholder: '32'},
      {key: 'impsA', label: 'IMPs / Matchpoints (A)', type: 'number', side: 'A'},
      {key: 'impsB', label: 'IMPs / Matchpoints (B)', type: 'number', side: 'B'},
    ],
  },

  // =========================================================================
  // SECTION 9: AQUATICS, PRECISION, STRENGTH, GYMNASTICS & WHEELED SPORTS
  // =========================================================================
  {
    sportKey: 'swimming',
    name: 'Swimming (Free, Back, Breast, Fly, Medley)',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'SFI / SGFI / World Aquatics',
    scoringSystemLabel: 'Time-Based',
    engine: 'TIME',
    teamSizeMin: 1,
    teamSizeMax: 4,
    ruleVersion: 'V2',
    summary: '50m to 1500m pool events timed from starting horn to touch-pad.',
    detailedRules: 'Lowest elapsed time from starting horn to electronic touch-pad contact across 50m to 1500m events.',
    matchExample: '100m Freestyle: 51.45s beats 51.82s.',
    tieBreakerRule: 'Hundredths of a second; swim-off if tied for advancing slot.',
    fields: [
      {key: 'stroke', label: 'Stroke & Distance', type: 'select', side: 'SHARED', options: ['50m/100m Freestyle', 'Backstroke', 'Breaststroke', 'Butterfly', 'Individual Medley', 'Freestyle Relay']},
    ],
  },
  {
    sportKey: 'water_polo',
    name: 'Water Polo',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'SFI / SGFI',
    scoringSystemLabel: 'Goal-Based',
    engine: 'GOALS',
    teamSizeMin: 7,
    teamSizeMax: 13,
    ruleVersion: 'V2',
    summary: '1 goal per ball entering net across four 8-minute quarters.',
    detailedRules: 'Water Polo: 1 goal per ball entering net (4×8 min quarters); penalty shootout breaks knockout ties.',
    matchExample: 'Water Polo: 11–9 win.',
    tieBreakerRule: '5-meter penalty shootout.',
    fields: [
      {key: 'q1q2A', label: 'H1 Goals (A)', type: 'number', side: 'A'},
      {key: 'q3q4A', label: 'H2 Goals (A)', type: 'number', side: 'A'},
      {key: 'penA', label: '5m Penalties (A)', type: 'number', side: 'A'},
      {key: 'q1q2B', label: 'H1 Goals (B)', type: 'number', side: 'B'},
      {key: 'q3q4B', label: 'H2 Goals (B)', type: 'number', side: 'B'},
      {key: 'penB', label: '5m Penalties (B)', type: 'number', side: 'B'},
    ],
  },
  {
    sportKey: 'diving',
    name: 'Diving (Springboard & Platform)',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'SFI / SGFI',
    scoringSystemLabel: 'Judging-Based',
    engine: 'JUDGING',
    teamSizeMin: 1,
    teamSizeMax: 2,
    ruleVersion: 'V2',
    summary: 'Judges score dive execution × degree of difficulty (DD).',
    detailedRules: 'Diving: Judges score degree of difficulty × execution sum across scheduled dive list.',
    matchExample: 'Diving: 385.40 total points.',
    tieBreakerRule: 'Higher execution-only panel marks break ties.',
    fields: [
      {key: 'boardHeight', label: 'Board / Platform', type: 'select', side: 'SHARED', options: ['1m Springboard', '3m Springboard', '10m Platform']},
    ],
  },
  {
    sportKey: 'shooting',
    name: 'Shooting (Air Rifle/Pistol, 25m, 50m, Shotgun)',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'NRAI / SGFI / ISSF',
    scoringSystemLabel: 'Point-Based',
    engine: 'PAR_STROKE',
    teamSizeMin: 1,
    teamSizeMax: 3,
    ruleVersion: 'V2',
    summary: 'Rifle/Pistol 1–10.9 decimal rings; Trap/Skeet 1 pt per clay hit.',
    detailedRules: 'Rifle/Pistol: Rings 1 to 10.9 (decimal scoring in finals). Trap/Skeet: 1 pt per clay target hit out of 125 (qual) + 50/60 (final).',
    matchExample: '10m Air Rifle Final: 252.4 pts wins gold.',
    tieBreakerRule: 'Single-shot shoot-off or highest inner-10x count.',
    fields: [
      {key: 'discipline', label: 'Discipline', type: 'select', side: 'SHARED', options: ['10m Air Rifle', '10m Air Pistol', '25m / 50m', 'Trap / Skeet Shotgun']},
      {key: 'seriesCount', label: 'Series Completed', type: 'number', side: 'SHARED', placeholder: '6'},
    ],
  },
  {
    sportKey: 'archery',
    name: 'Archery (Recurve, Compound, Indian Round)',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'AAI / SGFI / WA',
    scoringSystemLabel: 'Point / Set',
    engine: 'PAR_STROKE',
    teamSizeMin: 1,
    teamSizeMax: 3,
    ruleVersion: 'V2',
    summary: 'Recurve: 2 set pts/3-arrow set (first to 6); Compound/Indian: ring total (1–10).',
    detailedRules: 'Recurve: Set system (2 pts per 3-arrow set win, first to 6 pts). Compound & Indian Round: Cumulative ring score (1–10) across arrows.',
    matchExample: 'Recurve: 6–4 set win; Compound: 149 / 150.',
    tieBreakerRule: 'Single-arrow shoot-off closest to center; 10s then X-count.',
    fields: [
      {key: 'bowDivision', label: 'Bow Division', type: 'select', side: 'SHARED', options: ['Recurve (Set / Ranking)', 'Compound (1–10 Ring)', 'Indian Round']},
      {key: 'arrowsShot', label: 'Arrows / Ends Shot', type: 'number', side: 'SHARED', placeholder: '72'},
    ],
  },
  {
    sportKey: 'weightlifting',
    name: 'Weightlifting & Powerlifting',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'IWLF / PI / SGFI',
    scoringSystemLabel: 'Weight Measurement',
    engine: 'DISTANCE',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Weightlifting: Snatch + C&J total kg; Powerlifting: Squat + Bench + Deadlift.',
    detailedRules: 'Weightlifting: Highest Snatch + highest Clean & Jerk (3 attempts each) = Total kg. Powerlifting: Squat + Bench Press + Deadlift total.',
    matchExample: 'Weightlifting: 120 kg Snatch + 150 kg C&J = 270 kg.',
    tieBreakerRule: 'Lower athlete bodyweight wins; then earlier lift achieved.',
    fields: [
      {key: 'liftCode', label: 'Code', type: 'select', side: 'SHARED', options: ['Weightlifting (Snatch + C&J)', 'Powerlifting (S + B + D)']},
      {key: 'weightClass', label: 'Weight Class', type: 'text', side: 'SHARED', placeholder: '73 kg'},
    ],
  },
  {
    sportKey: 'gymnastics',
    name: 'Artistic & Rhythmic Gymnastics',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'GFI / SGFI / FIG',
    scoringSystemLabel: 'Judging-Based',
    engine: 'JUDGING',
    teamSizeMin: 1,
    teamSizeMax: 5,
    ruleVersion: 'V2',
    summary: 'D-score + E-score (/10.0 minus penalties); outlier high/low E-scores dropped.',
    detailedRules: 'Difficulty (D-score) + Execution (E-score out of 10.0 minus penalties); highest & lowest E-scores dropped.',
    matchExample: 'Vault: 5.6 (D) + 8.65 (E) = 14.250 pts.',
    tieBreakerRule: 'Higher Execution (E-score) wins.',
    fields: [
      {key: 'apparatus', label: 'Apparatus', type: 'text', side: 'SHARED', placeholder: 'Floor / Vault / Ribbon'},
    ],
  },
  {
    sportKey: 'cycling_skating',
    name: 'Cycling (Track & Road) & Roller Skating',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'CFI / RSFI / SGFI',
    scoringSystemLabel: 'Time / Points',
    engine: 'TIME',
    teamSizeMin: 1,
    teamSizeMax: 4,
    ruleVersion: 'V2',
    summary: 'Time Trials & Speed Skating (lowest time); Omnium/Points Race sprint points.',
    detailedRules: 'Time Trials & Speed Skating: Lowest time wins. Track Omnium/Points Race: Sprint & lap points accumulated.',
    matchExample: '1000m Speed Skating: 1:24.10 wins gold.',
    tieBreakerRule: 'Final sprint crossing order or 0.001s finish line.',
    fields: [
      {key: 'wheelDiscipline', label: 'Event Type', type: 'select', side: 'SHARED', options: ['Speed Skating (Time)', 'Road / Time Trial', 'Track Points / Omnium']},
    ],
  },
  {
    sportKey: 'rowing_canoeing',
    name: 'Rowing, Canoeing & Kayaking',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'RFI / IKCA',
    scoringSystemLabel: 'Time-Based',
    engine: 'TIME',
    teamSizeMin: 1,
    teamSizeMax: 8,
    ruleVersion: 'V2',
    summary: 'Parallel-lane 200m, 500m, 1000m & 2000m boat races; lowest time wins.',
    detailedRules: 'Boats race in parallel lanes over 200m, 500m, 1000m, or 2000m; lowest elapsed time across finish line wins.',
    matchExample: '2000m Single Sculls: 6:56.20 finishes 1st.',
    tieBreakerRule: 'Bow-ball photo-finish camera.',
    fields: [
      {key: 'boatClass', label: 'Distance / Boat', type: 'select', side: 'SHARED', options: ['200m Sprint', '500m', '1000m', '2000m Sculls']},
    ],
  },
  {
    sportKey: 'golf',
    name: 'Golf',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'IGU / IGF',
    scoringSystemLabel: 'Par & Stroke',
    engine: 'PAR_STROKE',
    teamSizeMin: 1,
    teamSizeMax: 4,
    ruleVersion: 'V2',
    summary: '18 or 72 holes counted against course Par (lowest total strokes wins).',
    detailedRules: 'Every swing counted over 18 or 72 holes relative to course Par (e.g., Par 72); lowest total strokes wins.',
    matchExample: '4-round total of 272 strokes (-16 under par).',
    tieBreakerRule: 'Sudden-death hole playoff or back-9 countback.',
    fields: [
      {key: 'coursePar', label: 'Course Par', type: 'number', side: 'SHARED', placeholder: '72'},
      {key: 'holesCount', label: 'Holes', type: 'select', side: 'SHARED', options: ['18 Holes', '36 Holes', '72 Holes']},
    ],
  },
  {
    sportKey: 'equestrian',
    name: 'Equestrian (Dressage, Show Jumping, Eventing)',
    category: 'Aquatics, Precision & Strength Sports',
    governingBody: 'EFI / FEI',
    scoringSystemLabel: 'Penalty / Judging',
    engine: 'PAR_STROKE',
    teamSizeMin: 1,
    teamSizeMax: 1,
    ruleVersion: 'V2',
    summary: 'Show Jumping: lowest penalty faults (4/rail) + fastest time; Dressage: % score.',
    detailedRules: 'Show Jumping: Lowest penalty faults (4 faults per knocked rail) + fastest time. Dressage: Percentage score from judges.',
    matchExample: 'Clear round (0 faults) in 64.20s wins.',
    tieBreakerRule: 'Jump-off round fastest time at lowest faults.',
    fields: [
      {key: 'eqDiscipline', label: 'Discipline', type: 'select', side: 'SHARED', options: ['Show Jumping (Faults)', 'Dressage (%)', 'Eventing']},
    ],
  },
];

export const HIGHER_IS_BETTER_PAR_KEYS = new Set(['archery', 'shooting']);

export function isParHigherBetter(sportKey: string | undefined): boolean {
  return Boolean(sportKey && HIGHER_IS_BETTER_PAR_KEYS.has(sportKey));
}

export function getSportProfile(sportKey: string | undefined, engine: ScoringEngine): SportProfile {
  const exact = SPECIALIZED_SPORT_PROFILES.find((p) => p.sportKey === sportKey);
  if (exact) return exact;
  return (
    SPECIALIZED_SPORT_PROFILES.find((p) => p.engine === engine) ??
    SPECIALIZED_SPORT_PROFILES[0]
  );
}

export function isMultiCompetitorEngine(engine: ScoringEngine): boolean {
  return (
    engine === 'TIME' ||
    engine === 'DISTANCE' ||
    engine === 'MULTI_EVENT' ||
    engine === 'JUDGING' ||
    engine === 'PAR_STROKE'
  );
}

export function sortMultiCompetitorEntries(
  entries: HeatEntry[],
  engine: ScoringEngine,
  sportKey?: string,
): HeatEntry[] {
  const valid = entries.filter((e) => e.participantName.trim().length > 0);
  // Archery & Shooting use PAR_STROKE engine slot, where higher ring/hit count wins;
  // Golf & Equestrian have lowest strokes/faults win!
  const lowestWins =
    engine === 'PAR_STROKE'
      ? !isParHigherBetter(sportKey)
      : SCORING_ENGINE_META[engine].rankingMode === 'lowest';

  const sorted = [...valid].sort((a, b) => {
    const aFlag = (a.statusFlag || 'OK').toUpperCase();
    const bFlag = (b.statusFlag || 'OK').toUpperCase();
    if (aFlag !== 'OK' && bFlag === 'OK') return 1;
    if (aFlag === 'OK' && bFlag !== 'OK') return -1;

    if (lowestWins) {
      const av = a.numericValue <= 0 && sportKey !== 'equestrian' ? Number.MAX_SAFE_INTEGER : a.numericValue;
      const bv = b.numericValue <= 0 && sportKey !== 'equestrian' ? Number.MAX_SAFE_INTEGER : b.numericValue;
      if (av !== bv) return av - bv;
      // For equestrian (lowest faults then fastest lower time tiebreaker) or golf (back-9)
      if (sportKey === 'equestrian') {
        return (a.tieBreakerValue ?? 0) - (b.tieBreakerValue ?? 0);
      }
      return (b.tieBreakerValue ?? 0) - (a.tieBreakerValue ?? 0);
    }
    if (b.numericValue !== a.numericValue) return b.numericValue - a.numericValue;
    if (sportKey === 'weightlifting') {
      // Lower bodyweight wins tiebreaker in weightlifting!
      const abw = a.tieBreakerValue && a.tieBreakerValue > 0 ? a.tieBreakerValue : Number.MAX_SAFE_INTEGER;
      const bbw = b.tieBreakerValue && b.tieBreakerValue > 0 ? b.tieBreakerValue : Number.MAX_SAFE_INTEGER;
      return abw - bbw;
    }
    return (b.tieBreakerValue ?? 0) - (a.tieBreakerValue ?? 0);
  });

  let rank = 1;
  return sorted.map((item, idx) => {
    if (
      idx > 0 &&
      (sorted[idx - 1].numericValue !== item.numericValue ||
        (sorted[idx - 1].tieBreakerValue ?? 0) !== (item.tieBreakerValue ?? 0))
    ) {
      rank = idx + 1;
    }
    return {...item, rank};
  });
}

export function computeSpecializedMatchOutcome(
  sportKey: string,
  engine: ScoringEngine,
  participantA: string,
  participantB: string,
  baseScoreA: number,
  baseScoreB: number,
  details: ScoreDetailsMap,
): {scoreA: number; scoreB: number; winnerName: string; summaryLabel: string} {
  let scoreA = baseScoreA;
  let scoreB = baseScoreB;
  let winnerName = '';
  let summaryLabel = '';

  const num = (k: string) => Number(details[k] ?? 0) || 0;
  const str = (k: string) => String(details[k] ?? '').trim();

  if (sportKey === 'kabaddi') {
    const calcA = num('raidA') + num('tackleA') + num('allOutA') * 2 + num('bonusA');
    const calcB = num('raidB') + num('tackleB') + num('allOutB') * 2 + num('bonusB');
    if (calcA > 0 || calcB > 0) {
      scoreA = calcA;
      scoreB = calcB;
    }
    summaryLabel = `A: ${num('raidA')}R/${num('tackleA')}T/${num('allOutA')}AO · B: ${num('raidB')}R/${num('tackleB')}T/${num('allOutB')}AO`;
  } else if (sportKey === 'kho_kho' || sportKey === 'atya_patya') {
    const calcA = num('inn1A') + num('inn2A');
    const calcB = num('inn1B') + num('inn2B');
    if (calcA > 0 || calcB > 0) {
      scoreA = calcA;
      scoreB = calcB;
    }
    summaryLabel = `Inn1 ${num('inn1A')}-${num('inn1B')} · Inn2 ${num('inn2A')}-${num('inn2B')}`;
  } else if (sportKey === 'langdi') {
    const calcA = num('turn1A') + num('turn2A');
    const calcB = num('turn1B') + num('turn2B');
    if (calcA > 0 || calcB > 0) {
      scoreA = calcA;
      scoreB = calcB;
    }
    summaryLabel = `T1 ${num('turn1A')}-${num('turn1B')} · T2 ${num('turn2A')}-${num('turn2B')}`;
  } else if (sportKey === 'lagori') {
    if (num('stonePtsA') > 0 || num('stonePtsB') > 0) {
      scoreA = num('stonePtsA');
      scoreB = num('stonePtsB');
    }
    summaryLabel = `Rebuilds ${num('rebuildsA')}-${num('rebuildsB')} (${scoreA}-${scoreB} pts)`;
  } else if (sportKey === 'tug_of_war') {
    const pulls = [str('pull1Winner'), str('pull2Winner'), str('pull3Winner')];
    const winsA = pulls.filter((p) => p === 'Team A').length;
    const winsB = pulls.filter((p) => p === 'Team B').length;
    if (winsA > 0 || winsB > 0) {
      scoreA = winsA;
      scoreB = winsB;
    }
    summaryLabel = `Pulls: ${scoreA}-${scoreB}${str('weightCategory') ? ` (${str('weightCategory')})` : ''}`;
  } else if (sportKey === 'fencing') {
    if (num('touchesA') > 0 || num('touchesB') > 0) {
      scoreA = num('touchesA');
      scoreB = num('touchesB');
    }
    summaryLabel = `${str('weapon') || 'Bout'}: ${scoreA}-${scoreB} touches`;
  } else if (sportKey === 'rugby') {
    const calcA = num('triesA') * 5 + num('convA') * 2 + num('kicksA') * 3;
    const calcB = num('triesB') * 5 + num('convB') * 2 + num('kicksB') * 3;
    if (calcA > 0 || calcB > 0) {
      scoreA = calcA;
      scoreB = calcB;
    }
    summaryLabel = `${num('triesA')}T/${num('convA')}C vs ${num('triesB')}T/${num('convB')}C`;
  } else if (sportKey === 'basketball') {
    const calcA = num('q1A') + num('q2A') + num('q3A') + num('q4A');
    const calcB = num('q1B') + num('q2B') + num('q3B') + num('q4B');
    if (calcA > 0 || calcB > 0) {
      scoreA = calcA;
      scoreB = calcB;
    }
    summaryLabel = `Q1 ${num('q1A')}-${num('q1B')}, Q2 ${num('q2A')}-${num('q2B')}, Q3 ${num('q3A')}-${num('q3B')}, Q4 ${num('q4A')}-${num('q4B')}`;
  } else if (sportKey === 'cricket' || sportKey === 'baseball_softball' || engine === 'RUNS') {
    const rA = num('runsA');
    const rB = num('runsB');
    if (rA > 0 || rB > 0) {
      scoreA = rA;
      scoreB = rB;
    }
    if (sportKey === 'baseball_softball') {
      summaryLabel = `${scoreA} (${num('hitsA')}H) vs ${scoreB} (${num('hitsB')}H)${num('inningsPlayed') ? ` in ${num('inningsPlayed')} inn` : ''}`;
    } else {
      const ovA = str('oversA') || '0.0';
      const ovB = str('oversB') || '0.0';
      summaryLabel = `${scoreA}/${num('wicketsA')} (${ovA} ov) vs ${scoreB}/${num('wicketsB')} (${ovB} ov)`;
      if (scoreA === scoreB && str('superOverWinner')) {
        winnerName = str('superOverWinner');
        summaryLabel += ` · Super Over: ${winnerName}`;
      }
    }
  } else if (engine === 'GOALS') {
    if (sportKey === 'football' || sportKey === 'handball' || sportKey === 'roll_ball') {
      const gA = num('half1A') + num('half2A');
      const gB = num('half1B') + num('half2B');
      if (gA > 0 || gB > 0) {
        scoreA = gA;
        scoreB = gB;
      }
      summaryLabel = `HT ${num('half1A')}-${num('half1B')} · FT ${scoreA}-${scoreB}`;
      if (scoreA === scoreB && (num('penA') > 0 || num('penB') > 0)) {
        winnerName = num('penA') > num('penB') ? participantA : num('penB') > num('penA') ? participantB : 'Draw';
        summaryLabel += ` (Pens ${num('penA')}-${num('penB')})`;
      }
    } else {
      const gA = num('q1q2A') + num('q3q4A');
      const gB = num('q1q2B') + num('q3q4B');
      if (gA > 0 || gB > 0) {
        scoreA = gA;
        scoreB = gB;
      }
      summaryLabel = `H1 ${num('q1q2A')}-${num('q1q2B')} · FT ${scoreA}-${scoreB}`;
      const soA = num('shootoutA') || num('penA');
      const soB = num('shootoutB') || num('penB');
      if (scoreA === scoreB && (soA > 0 || soB > 0)) {
        winnerName = soA > soB ? participantA : participantB;
        summaryLabel += ` (SO ${soA}-${soB})`;
      }
    }
  } else if (engine === 'SETS') {
    const setsPairs = [
      [num('s1A'), num('s1B')],
      [num('s2A'), num('s2B')],
      [num('s3A'), num('s3B')],
      [num('s4A'), num('s4B')],
      [num('s5A'), num('s5B')],
    ].filter(([a, b]) => a > 0 || b > 0);
    if (setsPairs.length > 0) {
      let wonA = 0;
      let wonB = 0;
      for (const [a, b] of setsPairs) {
        if (a > b) wonA++;
        else if (b > a) wonB++;
      }
      scoreA = wonA;
      scoreB = wonB;
      summaryLabel = setsPairs.map(([a, b]) => `${a}-${b}`).join(', ');
      if (str('tbScore')) summaryLabel += ` (${str('tbScore')})`;
    }
  } else if (engine === 'COMBAT') {
    if (sportKey === 'judo') {
      const ptsA = num('ipponA') * 100 + num('wazaA') * 10;
      const ptsB = num('ipponB') * 100 + num('wazaB') * 10;
      scoreA = ptsA;
      scoreB = ptsB;
      summaryLabel = `Ippon ${num('ipponA')}-${num('ipponB')} · Waza ${num('wazaA')}-${num('wazaB')} · Shido ${num('shidoA')}-${num('shidoB')}`;
      if (num('shidoA') >= 3) winnerName = participantB;
      else if (num('shidoB') >= 3) winnerName = participantA;
    } else if (
      sportKey === 'boxing' ||
      sportKey === 'kickboxing' ||
      sportKey === 'muay_thai' ||
      sportKey === 'taekwondo' ||
      sportKey === 'mma'
    ) {
      const totA = num('r1A') + num('r2A') + num('r3A');
      const totB = num('r1B') + num('r2B') + num('r3B');
      if (totA > 0 || totB > 0) {
        scoreA = Number(totA.toFixed(2));
        scoreB = Number(totB.toFixed(2));
      }
      const dec = str('decision') || 'Points';
      summaryLabel = `${dec} · R1–R3: ${scoreA}-${scoreB}`;
      if (dec.includes('(A)')) winnerName = participantA;
      else if (dec.includes('(B)')) winnerName = participantB;
    } else if (sportKey === 'wrestling') {
      const totA = num('p1A') + num('p2A');
      const totB = num('p1B') + num('p2B');
      if (totA > 0 || totB > 0) {
        scoreA = totA;
        scoreB = totB;
      }
      const dec = str('decision') || 'Points (VPO)';
      summaryLabel = `${dec} · Pts ${totA}-${totB}`;
      if (dec.includes('(A)')) winnerName = participantA;
      else if (dec.includes('(B)')) winnerName = participantB;
    } else if (sportKey === 'wushu') {
      const totA = num('r1A') + num('r2A');
      const totB = num('r1B') + num('r2B');
      if (totA > 0 || totB > 0) {
        scoreA = Number(totA.toFixed(2));
        scoreB = Number(totB.toFixed(2));
      }
      const dec = str('decision') || 'Points / Score';
      summaryLabel = `${dec} · ${scoreA}-${scoreB}`;
      if (dec.includes('(A)')) winnerName = participantA;
      else if (dec.includes('(B)')) winnerName = participantB;
    } else {
      const pA = num('ptsA');
      const pB = num('ptsB');
      if (pA > 0 || pB > 0) {
        scoreA = pA;
        scoreB = pB;
      }
      const dec = str('decision') || 'Points';
      summaryLabel = `${dec} · ${scoreA}-${scoreB}`;
      if (dec.includes('(A)')) winnerName = participantA;
      else if (dec.includes('(B)')) winnerName = participantB;
    }
  } else if (sportKey === 'chess') {
    const w = num('whiteScore');
    const b = num('blackScore');
    if (w > 0 || b > 0) {
      scoreA = w;
      scoreB = b;
    }
    summaryLabel = `${scoreA} - ${scoreB}${num('movesCount') ? ` (${num('movesCount')} moves)` : ''}`;
  } else if (sportKey === 'carrom') {
    if (num('ptsA') > 0 || num('ptsB') > 0) {
      scoreA = num('ptsA');
      scoreB = num('ptsB');
    }
    summaryLabel = `${scoreA}-${scoreB} (Boards ${num('boardsWonA')}-${num('boardsWonB')}, Queen ${num('queenA')}-${num('queenB')})`;
  } else if (sportKey === 'billiards_snooker') {
    if (num('framesA') > 0 || num('framesB') > 0) {
      scoreA = num('framesA');
      scoreB = num('framesB');
    }
    summaryLabel = `${scoreA}-${scoreB} (High break ${num('highBreakA')} vs ${num('highBreakB')})`;
  } else if (sportKey === 'contract_bridge') {
    if (num('impsA') > 0 || num('impsB') > 0) {
      scoreA = num('impsA');
      scoreB = num('impsB');
    }
    summaryLabel = `${scoreA} vs ${scoreB} IMPs (${num('boardsCount') || 32} boards)`;
  }

  if (!winnerName) {
    winnerName =
      scoreA > scoreB ? participantA : scoreB > scoreA ? participantB : 'Draw';
  }

  return {scoreA, scoreB, winnerName, summaryLabel};
}
