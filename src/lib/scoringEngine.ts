import {
  isMultiCompetitorEngine,
  isParHigherBetter,
  SCORING_ENGINE_META,
  sortMultiCompetitorEntries,
} from './sportProfiles';
import type {
  BracketNode,
  Match,
  MedalRow,
  Registration,
  ScoreRecord,
  ScoringEngine,
  SportEvent,
  StandingRow,
} from '../types/isports';

export const SCORING_ENGINE_LABELS = SCORING_ENGINE_META;
export const CORRECTION_WINDOW_MS = 45 * 60 * 1000;

export function isScoreEffectivelyLocked(
  score: ScoreRecord | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!score) return false;
  if (score.status === 'Locked') return true;
  if (score.status !== 'Submitted' && score.status !== 'Corrected') return false;
  const submittedMs = score.submittedAt?.toMillis?.() ?? 0;
  return submittedMs > 0 && nowMs >= submittedMs + CORRECTION_WINDOW_MS;
}

export function isHeatEngine(engine: ScoringEngine): boolean {
  return isMultiCompetitorEngine(engine);
}

export function sortHeatEntries(
  entries: Parameters<typeof sortMultiCompetitorEntries>[0],
  engine: ScoringEngine,
  sportKey?: string,
) {
  return sortMultiCompetitorEntries(entries, engine, sportKey);
}

export function computeHeadToHeadWinner(
  participantA: string,
  participantB: string,
  scoreA: number,
  scoreB: number,
): string {
  if (scoreA > scoreB) return participantA;
  if (scoreB > scoreA) return participantB;
  return 'Draw';
}

export function computeEventStandings(
  event: SportEvent,
  matches: Match[],
  scores: ScoreRecord[],
  nowMs: number = Date.now(),
): StandingRow[] {
  const scoreMap = new Map<string, ScoreRecord>();
  for (const s of scores) {
    if (s.eventId === event.id && s.status !== 'Draft') {
      scoreMap.set(s.matchId, s);
    }
  }

  const eventMatches = matches.filter((m) => m.eventId === event.id);

  if (isHeatEngine(event.scoringEngine)) {
    const lowestWins =
      event.scoringEngine === 'PAR_STROKE'
        ? !isParHigherBetter(event.sportKey)
        : SCORING_ENGINE_META[event.scoringEngine].rankingMode === 'lowest';
    const bestMap = new Map<
      string,
      {bestValue: number; display: string; heats: number; wins: number; isLocked: boolean}
    >();

    for (const match of eventMatches) {
      const score = scoreMap.get(match.id);
      if (!score || !score.heatEntries.length) continue;
      const ranked = sortMultiCompetitorEntries(
        score.heatEntries,
        event.scoringEngine,
        event.sportKey,
      );
      const locked = isScoreEffectivelyLocked(score, nowMs);
      for (const entry of ranked) {
        const name = entry.participantName.trim();
        if (!name || (entry.statusFlag && entry.statusFlag !== 'OK')) continue;
        const prev = bestMap.get(name);
        const isBetter =
          !prev ||
          (lowestWins
            ? entry.numericValue < prev.bestValue
            : entry.numericValue > prev.bestValue);
        bestMap.set(name, {
          bestValue: isBetter ? entry.numericValue : prev!.bestValue,
          display: isBetter ? entry.displayValue : prev!.display,
          heats: (prev?.heats ?? 0) + 1,
          wins: (prev?.wins ?? 0) + (entry.rank === 1 ? 1 : 0),
          isLocked: Boolean(prev?.isLocked || locked),
        });
      }
    }

    const rows: StandingRow[] = Array.from(bestMap.entries()).map(([name, stats]) => ({
      rank: 0,
      participantName: name,
      played: stats.heats,
      won: stats.wins,
      drawn: 0,
      lost: Math.max(0, stats.heats - stats.wins),
      points: stats.wins * 10,
      bestMetricLabel: stats.display || String(stats.bestValue),
      sortMetric: stats.bestValue,
      isLocked: stats.isLocked,
    }));

    rows.sort((a, b) =>
      lowestWins ? a.sortMetric - b.sortMetric : b.sortMetric - a.sortMetric,
    );

    let currentRank = 1;
    return rows.map((row, idx) => {
      if (idx > 0 && rows[idx - 1].sortMetric !== row.sortMetric) {
        currentRank = idx + 1;
      }
      return {...row, rank: currentRank};
    });
  }

  // Head-to-head standings (Points / Sets / Goals / Runs / Combat)
  const table = new Map<
    string,
    {played: number; won: number; drawn: number; lost: number; points: number; diff: number; isLocked: boolean}
  >();

  const ensureTeam = (name: string) => {
    const clean = name.trim();
    if (!clean) return null;
    if (!table.has(clean)) {
      table.set(clean, {played: 0, won: 0, drawn: 0, lost: 0, points: 0, diff: 0, isLocked: false});
    }
    return table.get(clean)!;
  };

  for (const match of eventMatches) {
    const score = scoreMap.get(match.id);
    if (!score) continue;
    const teamA = ensureTeam(match.participantAName);
    const teamB = ensureTeam(match.participantBName);
    if (!teamA || !teamB) continue;

    teamA.played += 1;
    teamB.played += 1;
    teamA.diff += score.scoreA - score.scoreB;
    teamB.diff += score.scoreB - score.scoreA;
    if (isScoreEffectivelyLocked(score, nowMs)) {
      teamA.isLocked = true;
      teamB.isLocked = true;
    }

    if (score.winnerName === match.participantAName || (!score.winnerName && score.scoreA > score.scoreB)) {
      teamA.won += 1;
      teamA.points += 3;
      teamB.lost += 1;
    } else if (score.winnerName === match.participantBName || (!score.winnerName && score.scoreB > score.scoreA)) {
      teamB.won += 1;
      teamB.points += 3;
      teamA.lost += 1;
    } else {
      teamA.drawn += 1;
      teamB.drawn += 1;
      teamA.points += 1;
      teamB.points += 1;
    }
  }

  const rows: StandingRow[] = Array.from(table.entries()).map(([name, stats]) => ({
    rank: 0,
    participantName: name,
    played: stats.played,
    won: stats.won,
    drawn: stats.drawn,
    lost: stats.lost,
    points: stats.points,
    bestMetricLabel: `${stats.diff >= 0 ? '+' : ''}${Number(stats.diff.toFixed(1))} diff`,
    sortMetric: stats.diff,
    isLocked: stats.isLocked,
  }));

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.sortMetric !== a.sortMetric) return b.sortMetric - a.sortMetric;
    return b.won - a.won;
  });

  let currentRank = 1;
  return rows.map((row, idx) => {
    if (
      idx > 0 &&
      (rows[idx - 1].points !== row.points || rows[idx - 1].sortMetric !== row.sortMetric)
    ) {
      currentRank = idx + 1;
    }
    return {...row, rank: currentRank};
  });
}

export function computeMedalTable(
  events: SportEvent[],
  matches: Match[],
  scores: ScoreRecord[],
): MedalRow[] {
  const tally = new Map<string, {gold: number; silver: number; bronze: number}>();
  const addMedal = (name: string, medal: 'gold' | 'silver' | 'bronze') => {
    const clean = name.trim();
    if (!clean || clean === 'Draw' || clean === 'TBD' || clean === 'BYE') return;
    const prev = tally.get(clean) ?? {gold: 0, silver: 0, bronze: 0};
    prev[medal] += 1;
    tally.set(clean, prev);
  };

  for (const evt of events) {
    if (evt.status !== 'Completed' && !evt.resultsPublished) continue;
    const rows = computeEventStandings(evt, matches, scores);
    if (rows[0]) addMedal(rows[0].participantName, 'gold');
    if (rows[1]) addMedal(rows[1].participantName, 'silver');
    if (rows[2]) addMedal(rows[2].participantName, 'bronze');
  }

  const list: MedalRow[] = Array.from(tally.entries()).map(([participantName, m]) => ({
    rank: 0,
    participantName,
    gold: m.gold,
    silver: m.silver,
    bronze: m.bronze,
    total: m.gold + m.silver + m.bronze,
  }));

  list.sort((a, b) => {
    if (b.gold !== a.gold) return b.gold - a.gold;
    if (b.silver !== a.silver) return b.silver - a.silver;
    if (b.bronze !== a.bronze) return b.bronze - a.bronze;
    return b.total - a.total;
  });

  return list.map((row, i) => ({...row, rank: i + 1}));
}

export function generateKnockoutNodes(
  approvedRegistrations: Registration[],
): {totalRounds: number; nodes: BracketNode[]} {
  const names = approvedRegistrations.map((r) =>
    r.registrationType === 'Team' && r.teamName.trim()
      ? `${r.teamName.trim()} (${r.department})`
      : `${r.studentName} (${r.department})`,
  );

  const count = Math.min(8, Math.max(2, names.length));
  const bracketSize = count <= 2 ? 2 : count <= 4 ? 4 : 8;
  const totalRounds = Math.log2(bracketSize);
  const padded = [...names.slice(0, bracketSize)];
  while (padded.length < bracketSize) {
    padded.push('BYE');
  }

  const roundLabels =
    totalRounds === 1
      ? ['Final']
      : totalRounds === 2
        ? ['Semifinal', 'Final']
        : ['Quarterfinal', 'Semifinal', 'Final'];

  const nodes: BracketNode[] = [];
  let matchesInRound = bracketSize / 2;

  for (let r = 0; r < totalRounds; r++) {
    for (let m = 0; m < matchesInRound; m++) {
      const pA = r === 0 ? padded[m * 2] : 'TBD';
      const pB = r === 0 ? padded[m * 2 + 1] : 'TBD';
      const autoWinner =
        r === 0 && pB === 'BYE' && pA !== 'BYE'
          ? pA
          : r === 0 && pA === 'BYE' && pB !== 'BYE'
            ? pB
            : '';

      nodes.push({
        slotId: `r${r}_m${m}`,
        roundIndex: r,
        roundName: roundLabels[r] || `Round ${r + 1}`,
        matchIndex: m,
        participantA: pA,
        participantB: pB,
        scoreLabel: autoWinner ? 'Walkover' : '',
        winnerName: autoWinner,
      });
    }
    matchesInRound = Math.max(1, matchesInRound / 2);
  }

  for (let r = 0; r < totalRounds - 1; r++) {
    const currentRoundNodes = nodes.filter((n) => n.roundIndex === r);
    const nextRoundNodes = nodes.filter((n) => n.roundIndex === r + 1);
    currentRoundNodes.forEach((node, idx) => {
      if (node.winnerName) {
        const nextNode = nextRoundNodes[Math.floor(idx / 2)];
        if (nextNode) {
          if (idx % 2 === 0) nextNode.participantA = node.winnerName;
          else nextNode.participantB = node.winnerName;
        }
      }
    });
  }

  return {totalRounds, nodes};
}
