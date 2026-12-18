import {computeEventStandings, computeMedalTable, isScoreEffectivelyLocked} from './scoringEngine';
import {getSportProfile} from './sportProfiles';
import type {
  InChargeAccount,
  Match,
  Registration,
  ScoreAudit,
  ScoreRecord,
  SportEvent,
} from '../types/isports';

export type ReportKind =
  | 'events'
  | 'registrations'
  | 'participants'
  | 'schedules'
  | 'scores'
  | 'results'
  | 'medals'
  | 'audit'
  | 'incharge';

export interface ReportTableData {
  title: string;
  subtitle: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

function fmtDate(ts: {toMillis?: () => number} | null | undefined): string {
  const ms = ts?.toMillis?.();
  if (!ms) return '';
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildReportTable(
  kind: ReportKind,
  data: {
    events: SportEvent[];
    registrations: Registration[];
    matches: Match[];
    scores: ScoreRecord[];
    audits: ScoreAudit[];
    inChargeAccounts: InChargeAccount[];
  },
): ReportTableData {
  const {events, registrations, matches, scores, audits, inChargeAccounts} = data;

  switch (kind) {
    case 'events':
      return {
        title: 'Event Report',
        subtitle: `${events.length} configured events`,
        columns: [
          'Event',
          'Sport',
          'Indian Governing Body',
          'Scoring System',
          'Level',
          'Division',
          'Category',
          'Format',
          'Date',
          'Venue',
          'Status',
        ],
        rows: events.map((e) => {
          const prof = getSportProfile(e.sportKey, e.scoringEngine);
          return [
            e.name,
            e.sportName,
            e.governingBody || prof.governingBody,
            e.scoringSystemLabel || prof.scoringSystemLabel,
            e.competitionLevel,
            e.ageDivision || `${e.minAge}-${e.maxAge}`,
            e.genderCategory,
            e.tournamentFormat,
            fmtDate(e.eventDate),
            e.venue,
            e.status,
          ];
        }),
      };

    case 'registrations':
      return {
        title: 'Registration List Report',
        subtitle: `${registrations.length} total entries`,
        columns: ['Event', 'Applicant', 'Roll Number', 'Department', 'Age', 'Type', 'Team', 'Status'],
        rows: registrations.map((r) => [
          r.eventName,
          r.studentName,
          r.rollNumber,
          r.department,
          r.studentAge,
          r.registrationType,
          r.teamName || '—',
          r.status,
        ]),
      };

    case 'participants': {
      const approved = registrations.filter((r) => r.status === 'Approved');
      return {
        title: 'Approved Participants Report',
        subtitle: `${approved.length} approved competitors & teams`,
        columns: ['Event', 'Participant / Team', 'Roll Number', 'Department', 'Age', 'Squad Roster'],
        rows: approved.map((r) => [
          r.eventName,
          r.registrationType === 'Team' && r.teamName ? `${r.teamName} (${r.studentName})` : r.studentName,
          r.rollNumber,
          r.department,
          r.studentAge,
          r.teamMembers.length > 0 ? r.teamMembers.join('; ') : 'Individual',
        ]),
      };
    }

    case 'schedules':
      return {
        title: 'Match Schedule Report',
        subtitle: `${matches.length} scheduled matches and heats`,
        columns: ['Event', 'Match #', 'Round', 'Participant A / Heat', 'Participant B', 'Scheduled', 'Venue', 'Status'],
        rows: matches.map((m) => [
          m.eventName,
          m.matchNumber,
          m.roundName,
          m.participantAName,
          m.participantBName || (m.heatParticipants.length ? `${m.heatParticipants.length} lanes` : '—'),
          fmtDate(m.scheduledAt),
          m.venue,
          m.status,
        ]),
      };

    case 'scores':
      return {
        title: 'Official Score Sheet Report',
        subtitle: `${scores.length} match score records`,
        columns: ['Event', 'Match', 'Engine', 'Score A', 'Score B', 'Summary / Metric', 'Winner', 'Status', 'Corrections'],
        rows: scores.map((s) => {
          const m = matches.find((x) => x.id === s.matchId);
          const lockedLabel =
            s.status !== 'Locked' && isScoreEffectivelyLocked(s) ? 'Auto-Locked (45m)' : s.status;
          return [
            m?.eventName || s.eventId,
            m ? `#${m.matchNumber} ${m.roundName}` : s.matchId,
            s.scoringEngine,
            s.scoreA,
            s.scoreB,
            s.metricLabel || s.heatEntries.slice(0, 3).map((h) => `#${h.rank} ${h.participantName}: ${h.displayValue}`).join(' | '),
            s.winnerName || 'Pending',
            lockedLabel,
            s.correctionCount ?? 0,
          ];
        }),
      };

    case 'results': {
      const rows: Array<Array<string | number>> = [];
      for (const evt of events) {
        const prof = getSportProfile(evt.sportKey, evt.scoringEngine);
        const govBody = evt.governingBody || prof.governingBody;
        const scoringSystem = evt.scoringSystemLabel || prof.scoringSystemLabel;
        const st = computeEventStandings(evt, matches, scores);
        for (const r of st) {
          rows.push([
            evt.name,
            evt.sportName,
            govBody,
            scoringSystem,
            r.rank,
            r.participantName,
            r.played,
            r.won,
            r.drawn,
            r.lost,
            r.bestMetricLabel,
            r.points,
            r.isLocked ? 'Locked' : 'Live',
          ]);
        }
      }
      return {
        title: 'Official Results & Standings Report',
        subtitle: `${rows.length} ranked standings rows`,
        columns: [
          'Event',
          'Sport',
          'Governing Body',
          'Scoring System',
          'Rank',
          'Participant / Team',
          'Played',
          'W',
          'D',
          'L',
          'Best / Diff',
          'Points',
          'State',
        ],
        rows,
      };
    }

    case 'medals': {
      const medals = computeMedalTable(events, matches, scores);
      return {
        title: 'Meet Medal Table Report',
        subtitle: `${medals.length} medal-winning participants / teams`,
        columns: ['Rank', 'Participant / Team', 'Gold', 'Silver', 'Bronze', 'Total Medals'],
        rows: medals.map((m) => [m.rank, m.participantName, m.gold, m.silver, m.bronze, m.total]),
      };
    }

    case 'audit':
      return {
        title: 'Immutable Score & Governance Audit Report',
        subtitle: `${audits.length} logged audit events`,
        columns: ['Action', 'Event ID', 'Match ID', 'Previous Summary', 'New Summary', 'Reason', 'Actor', 'Role', 'Timestamp'],
        rows: audits.map((a) => [
          a.action,
          a.eventId,
          a.matchId,
          a.previousSummary || '—',
          a.newSummary,
          a.reason || '—',
          a.actorName,
          a.actorRole,
          fmtDate(a.createdAt),
        ]),
      };

    case 'incharge':
      return {
        title: 'Scoring In-Charge Activity Report',
        subtitle: `${inChargeAccounts.length} official accounts`,
        columns: ['Official Name', 'Assigned Email', 'Events Assigned', 'Matches Scoped', 'Status', 'Expires At', 'Actions Logged'],
        rows: inChargeAccounts.map((acct) => {
          const actionsCount = audits.filter(
            (a) => a.actorRole === 'InCharge' && a.actorName === acct.name,
          ).length;
          const expired = acct.expiresAt.toMillis() <= Date.now();
          return [
            acct.name,
            acct.assignedEmail,
            acct.assignedEventIds.length,
            acct.assignedMatchIds?.length ? acct.assignedMatchIds.length : 'All in event',
            !acct.isActive ? 'Revoked' : expired ? 'Expired' : 'Active',
            fmtDate(acct.expiresAt),
            actionsCount,
          ];
        }),
      };
  }
}

export function exportReportCsv(report: ReportTableData, fileSlug: string): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    report.columns.map(escapeCell).join(','),
    ...report.rows.map((row) => row.map(escapeCell).join(',')),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `iSPORTS_${fileSlug}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
