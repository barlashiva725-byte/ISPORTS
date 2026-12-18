import type {HeatEntry, Match, ScoreDetailsMap, ScoreRecord, ScoringEngine} from '../types/isports';

const DRAFTS_STORAGE_KEY = 'isports_offline_score_drafts_v1';
const MATCHES_CACHE_KEY = 'isports_cached_matches_v1';
const SCORES_CACHE_KEY = 'isports_cached_scores_v1';

export interface OfflineScoreDraft {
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
  targetStatus: 'Draft' | 'Submitted' | 'Corrected';
  correctionReason: string;
  baseUpdatedAtMs: number;
  savedAtMs: number;
}

export interface CachedMatchSummary {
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
  venue: string;
  status: Match['status'];
  winnerName: string;
}

export interface CachedScoreSummary {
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
  status: ScoreRecord['status'];
  correctionCount: number;
  updatedAtMs: number;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getOfflineDrafts(): OfflineScoreDraft[] {
  return readJson<OfflineScoreDraft[]>(DRAFTS_STORAGE_KEY, []);
}

export function getOfflineDraftForMatch(matchId: string): OfflineScoreDraft | null {
  return getOfflineDrafts().find((d) => d.matchId === matchId) ?? null;
}

export function saveOfflineDraft(draft: OfflineScoreDraft): OfflineScoreDraft[] {
  const all = getOfflineDrafts().filter((d) => d.matchId !== draft.matchId);
  const next = [draft, ...all];
  writeJson(DRAFTS_STORAGE_KEY, next);
  return next;
}

export function removeOfflineDraft(matchId: string): OfflineScoreDraft[] {
  const next = getOfflineDrafts().filter((d) => d.matchId !== matchId);
  writeJson(DRAFTS_STORAGE_KEY, next);
  return next;
}

export function hasDraftConflict(
  draft: OfflineScoreDraft,
  serverScore: ScoreRecord | null | undefined,
): boolean {
  if (!serverScore) return false;
  const serverUpdatedMs = serverScore.updatedAt?.toMillis?.() ?? 0;
  return serverUpdatedMs > draft.baseUpdatedAtMs && draft.baseUpdatedAtMs > 0;
}

export function cacheEventScoringSnapshot(
  matches: Match[],
  scores: ScoreRecord[],
): void {
  const compactMatches: CachedMatchSummary[] = matches.map((m) => ({
    id: m.id,
    eventId: m.eventId,
    eventName: m.eventName,
    sportKey: m.sportKey,
    roundName: m.roundName,
    matchNumber: m.matchNumber,
    scoringEngine: m.scoringEngine,
    participantAName: m.participantAName,
    participantBName: m.participantBName,
    heatParticipants: m.heatParticipants,
    venue: m.venue,
    status: m.status,
    winnerName: m.winnerName,
  }));

  const compactScores: CachedScoreSummary[] = scores.map((s) => ({
    id: s.id,
    matchId: s.matchId,
    eventId: s.eventId,
    sportKey: s.sportKey,
    scoringEngine: s.scoringEngine,
    scoreA: s.scoreA,
    scoreB: s.scoreB,
    metricLabel: s.metricLabel,
    details: s.details ?? {},
    heatEntries: s.heatEntries ?? [],
    winnerName: s.winnerName,
    status: s.status,
    correctionCount: s.correctionCount ?? 0,
    updatedAtMs: s.updatedAt?.toMillis?.() ?? 0,
  }));

  writeJson(MATCHES_CACHE_KEY, compactMatches);
  writeJson(SCORES_CACHE_KEY, compactScores);
}

export function getCachedMatchesForEvent(eventId: string): CachedMatchSummary[] {
  return readJson<CachedMatchSummary[]>(MATCHES_CACHE_KEY, []).filter(
    (m) => m.eventId === eventId,
  );
}

export function getCachedScoresForEvent(eventId: string): CachedScoreSummary[] {
  return readJson<CachedScoreSummary[]>(SCORES_CACHE_KEY, []).filter(
    (s) => s.eventId === eventId,
  );
}
