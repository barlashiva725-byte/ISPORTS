import React, {useMemo, useState} from 'react';
import {Award, Lock, Medal, RefreshCw, Trophy} from 'lucide-react';
import {ResilientPhoto} from '../components/ArenaGraphic';
import {BracketView} from '../components/BracketView';
import {
  computeEventStandings,
  computeMedalTable,
  isHeatEngine,
  isScoreEffectivelyLocked,
  SCORING_ENGINE_LABELS,
} from '../lib/scoringEngine';
import {useTrustedClock} from '../lib/serverTime';
import {COMPETITION_LEVEL_GUIDE, getSportProfile} from '../lib/sportProfiles';
import {APP_IMAGES, getCategoryTheme} from '../lib/sportTheme';
import {formatDateTime, type MeetDataState} from '../lib/useMeetData';

interface StandingsAndBracketsProps {
  mode: 'results' | 'brackets';
  meetData: MeetDataState;
}

export const StandingsAndBrackets: React.FC<StandingsAndBracketsProps> = ({mode, meetData}) => {
  const {events, matches, scores, brackets, sports, loading, refresh} = meetData;
  const trustedNow = useTrustedClock(15000);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'standings' | 'medals'>('standings');

  const sportById = useMemo(() => new Map(sports.map((s) => [s.id, s])), [sports]);

  const activeEvent = useMemo(() => {
    if (!events.length) return null;
    return events.find((e) => e.id === selectedEventId) ?? events[0];
  }, [events, selectedEventId]);

  const standings = useMemo(() => {
    if (!activeEvent) return [];
    return computeEventStandings(activeEvent, matches, scores, trustedNow);
  }, [activeEvent, matches, scores, trustedNow]);

  const medalTable = useMemo(() => {
    return computeMedalTable(events, matches, scores);
  }, [events, matches, scores]);

  const eventMatches = useMemo(() => {
    if (!activeEvent) return [];
    return matches.filter((m) => m.eventId === activeEvent.id);
  }, [activeEvent, matches]);

  const scoreByMatchId = useMemo(() => {
    return new Map(scores.map((s) => [s.matchId, s]));
  }, [scores]);

  if (mode === 'brackets') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <section className="relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800">
          <ResilientPhoto
            src={APP_IMAGES.championshipPodium}
            alt="Championship cup trophy and podium medals"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
            fallbackTitle="Tournament Brackets"
          />
          <div className="relative z-10 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-amber-950/60 p-6 sm:p-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-amber-300">Knockout Elimination Draws</p>
              <h1 className="mt-1 text-4xl font-bold text-white tracking-tight">
                Tournament Brackets
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Live round-by-round progression and crowned meet champions across events.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Draws
            </button>
          </div>
        </section>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 h-64 animate-pulse" />
        ) : brackets.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Trophy className="w-8 h-8 text-amber-500 mx-auto" aria-hidden="true" />
            <h2 className="mt-3 text-xl font-bold text-slate-900">
              No knockout brackets generated yet
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Once an Admin approves event entries and generates a knockout draw, rounds and winners appear here live.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {brackets.map((bracket) => (
              <BracketView key={bracket.id} bracket={bracket} />
            ))}
          </div>
        )}
      </div>
    );
  }

  const activeCategoryTheme = activeEvent
    ? getCategoryTheme(
        sportById.get(activeEvent.sportId)?.category ??
          getSportProfile(activeEvent.sportKey, activeEvent.scoringEngine).category,
      )
    : getCategoryTheme(undefined);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Podium & Championship Header */}
      <section className="relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800">
        <ResilientPhoto
          src={APP_IMAGES.championshipPodium}
          alt="Gold, silver, and bronze sports meet medals with trophy"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
          fallbackTitle="Standings & Medal Table"
        />
        <div className="relative z-10 bg-gradient-to-r from-slate-950/95 via-slate-950/85 to-amber-950/65 p-6 sm:p-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-amber-300">Official Podium &amp; Results</p>
            <h1 className="mt-1 text-4xl font-bold text-white tracking-tight">
              Standings, Medal Table &amp; Results
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Tie-aware event rankings (1,1,3), Gold / Silver / Bronze medal tally, and verified match sheets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-900/90 border border-slate-700 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('standings')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  viewMode === 'standings'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Event Standings
              </button>
              <button
                type="button"
                onClick={() => setViewMode('medals')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1 ${
                  viewMode === 'medals'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                Medal Table ({medalTable.length})
              </button>
            </div>

            {viewMode === 'standings' && events.length > 0 && (
              <select
                aria-label="Select event"
                value={activeEvent?.id ?? ''}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name} ({evt.sportName})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 h-64 animate-pulse" />
      ) : viewMode === 'medals' ? (
        <div className="space-y-6">
          {medalTable.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {medalTable.slice(0, 3).map((leader, idx) => {
                const medalColors = [
                  {
                    bar: 'bg-amber-500',
                    bg: 'bg-amber-50/70 border-amber-200',
                    label: 'Gold Leader',
                    text: 'text-amber-700',
                  },
                  {
                    bar: 'bg-slate-400',
                    bg: 'bg-slate-50 border-slate-200',
                    label: '2nd Place',
                    text: 'text-slate-700',
                  },
                  {
                    bar: 'bg-orange-700',
                    bg: 'bg-orange-50/70 border-orange-200',
                    label: '3rd Place',
                    text: 'text-orange-800',
                  },
                ][idx];
                return (
                  <div
                    key={leader.participantName}
                    className={`rounded-xl border overflow-hidden ${medalColors.bg}`}
                  >
                    <div className={`h-1.5 ${medalColors.bar}`} />
                    <div className="p-5 flex items-center justify-between gap-3">
                      <div>
                        <p className={`text-xs font-semibold ${medalColors.text}`}>
                          Rank #{leader.rank} · {medalColors.label}
                        </p>
                        <h2 className="mt-1 text-xl font-bold text-slate-900">
                          {leader.participantName}
                        </h2>
                        <p className="mt-1 text-xs font-mono text-slate-600 tabular-nums">
                          {leader.gold}G · {leader.silver}S · {leader.bronze}B
                        </p>
                      </div>
                      <div className="text-right">
                        <Medal className={`w-6 h-6 ml-auto ${medalColors.text}`} aria-hidden="true" />
                        <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                          {leader.total}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-amber-500 via-slate-400 to-orange-700" />
            <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Overall Meet Medal Table</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Computed from completed or result-published events across all sports
                </p>
              </div>
            </div>
            {medalTable.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-600">
                No completed events with published standings yet. Mark an event Completed or publish official results to update the medal tally.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-6 py-3">Rank</th>
                      <th className="px-6 py-3">Participant / Team</th>
                      <th className="px-6 py-3 text-right">Gold</th>
                      <th className="px-6 py-3 text-right">Silver</th>
                      <th className="px-6 py-3 text-right">Bronze</th>
                      <th className="px-6 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {medalTable.map((row) => (
                      <tr key={row.participantName} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-mono font-bold text-slate-900 tabular-nums">
                          #{row.rank}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-slate-900">
                          {row.participantName}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-amber-600 tabular-nums">
                          {row.gold}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-500 tabular-nums">
                          {row.silver}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-orange-800 tabular-nums">
                          {row.bronze}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {row.total}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : !activeEvent ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="text-xl font-bold text-slate-900">No events published yet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Standings and verified scores will appear as soon as events and match results are published.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Top 3 Podium Cards for Active Event */}
          {standings.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {standings.slice(0, 3).map((row) => {
                const isFirst = row.rank === 1;
                const isSecond = row.rank === 2;
                const barClass = isFirst
                  ? 'bg-amber-500'
                  : isSecond
                    ? 'bg-slate-400'
                    : 'bg-orange-700';
                const cardTint = isFirst
                  ? 'bg-amber-50/70 border-amber-200'
                  : isSecond
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-orange-50/70 border-orange-200';
                return (
                  <div key={row.participantName} className={`rounded-xl border overflow-hidden ${cardTint}`}>
                    <div className={`h-1.5 ${barClass}`} />
                    <div className="p-5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-600">
                          Rank #{row.rank} Podium
                        </p>
                        <h3 className="mt-1 text-lg font-bold text-slate-900">
                          {row.participantName}
                        </h3>
                        <p className="mt-0.5 text-xs font-mono text-slate-600 tabular-nums">
                          {row.bestMetricLabel}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-slate-500">Points</p>
                        <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                          {row.points}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tie-Aware Standings Table */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className={`h-1.5 ${activeCategoryTheme.topBarClass}`} />
            {(() => {
              const prof = getSportProfile(activeEvent.sportKey, activeEvent.scoringEngine);
              const engineMeta = SCORING_ENGINE_LABELS[activeEvent.scoringEngine];
              const levelGuide = COMPETITION_LEVEL_GUIDE[activeEvent.competitionLevel];
              const govBody = activeEvent.governingBody || prof.governingBody;
              const scoringLabel = activeEvent.scoringSystemLabel || prof.scoringSystemLabel;
              return (
                <div className="px-6 py-5 border-b border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900">
                        {activeEvent.name} — Standings
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {activeEvent.sportName} · {scoringLabel} ({engineMeta.shortName}) ·{' '}
                        {activeEvent.competitionLevel}
                        {activeEvent.ageDivision ? ` (${activeEvent.ageDivision})` : ''} ·{' '}
                        {activeEvent.genderCategory}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold ${activeCategoryTheme.accentTextClass}`}>
                      Status: {activeEvent.status}
                      {activeEvent.resultsPublished ? ' · Results Published' : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 pt-1">
                    <span className={`font-semibold ${activeCategoryTheme.accentTextClass}`}>
                      Indian Governing Body: {govBody}
                    </span>
                    <span>
                      <strong className="text-slate-800">Winning Rule:</strong>{' '}
                      {engineMeta.winningCondition}
                    </span>
                    <span>
                      <strong className="text-slate-800">Tiebreaker:</strong>{' '}
                      {prof.tieBreakerRule}
                    </span>
                    {levelGuide && (
                      <span>
                        <strong className="text-slate-800">{levelGuide.title}:</strong>{' '}
                        {levelGuide.timingMeasurementTools}
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

            {standings.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-600">
                No submitted or locked scores recorded for this event yet. Draft scores remain hidden until submitted.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-6 py-3">Rank</th>
                      <th className="px-6 py-3">Participant / Team</th>
                      <th className="px-6 py-3 text-right">Played</th>
                      {!isHeatEngine(activeEvent.scoringEngine) && (
                        <>
                          <th className="px-6 py-3 text-right">W</th>
                          <th className="px-6 py-3 text-right">D</th>
                          <th className="px-6 py-3 text-right">L</th>
                        </>
                      )}
                      <th className="px-6 py-3 text-right">
                        {isHeatEngine(activeEvent.scoringEngine) ? 'Best Mark' : 'Net Diff'}
                      </th>
                      <th className="px-6 py-3 text-right">Points</th>
                      <th className="px-6 py-3 text-right">Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {standings.map((row) => (
                      <tr key={row.participantName} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-mono font-bold text-slate-900 tabular-nums">
                          #{row.rank}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-slate-900">
                          {row.participantName}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                          {row.played}
                        </td>
                        {!isHeatEngine(activeEvent.scoringEngine) && (
                          <>
                            <td className="px-6 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                              {row.won}
                            </td>
                            <td className="px-6 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                              {row.drawn}
                            </td>
                            <td className="px-6 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                              {row.lost}
                            </td>
                          </>
                        )}
                        <td className="px-6 py-3.5 text-right font-mono text-slate-800 tabular-nums">
                          {row.bestMetricLabel}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-blue-700 tabular-nums">
                          {row.points}
                        </td>
                        <td className="px-6 py-3.5 text-right text-xs">
                          {row.isLocked ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Locked
                            </span>
                          ) : (
                            <span className="font-medium text-orange-700">Live</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Match-by-Match Results Feed */}
          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Match &amp; Heat Results</h2>
            {eventMatches.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
                No fixtures scheduled for {activeEvent.name} yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {eventMatches.map((match) => {
                  const score = scoreByMatchId.get(match.id);
                  const visibleScore = score && score.status !== 'Draft' ? score : null;
                  const scoreLocked = isScoreEffectivelyLocked(visibleScore, trustedNow);

                  return (
                    <div
                      key={match.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                    >
                      <div
                        className={`h-1 ${
                          scoreLocked
                            ? 'bg-emerald-600'
                            : visibleScore
                              ? 'bg-blue-700'
                              : 'bg-slate-300'
                        }`}
                      />
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>
                            Match #{match.matchNumber} · {match.roundName}
                          </span>
                          <span
                            className={`font-semibold ${
                              scoreLocked
                                ? 'text-emerald-700'
                                : visibleScore
                                  ? 'text-blue-700'
                                  : 'text-slate-600'
                            }`}
                          >
                            {visibleScore
                              ? visibleScore.status === 'Locked'
                                ? 'Locked'
                                : scoreLocked
                                  ? 'Locked (45m)'
                                  : visibleScore.status
                              : match.status}
                          </span>
                        </div>

                        {isHeatEngine(match.scoringEngine) ? (
                          <div>
                            <p className="text-base font-bold text-slate-900">
                              {match.participantAName}
                            </p>
                            {visibleScore && visibleScore.heatEntries.length > 0 ? (
                              <div className="mt-3 space-y-1.5">
                                {visibleScore.heatEntries.slice(0, 6).map((entry) => (
                                  <div
                                    key={entry.participantName}
                                    className="flex items-center justify-between text-xs border-b border-slate-100 pb-1"
                                  >
                                    <span className="font-medium text-slate-800">
                                      #{entry.rank} {entry.participantName}
                                    </span>
                                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                      {entry.displayValue}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="mt-2 text-xs text-slate-500">
                                Scheduled: {formatDateTime(match.scheduledAt.toMillis())} · {match.venue}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex-1">
                              <p className="text-base font-bold text-blue-900">
                                {match.participantAName}
                              </p>
                              <p className="text-xs text-slate-400 mt-0.5">vs</p>
                              <p className="text-base font-bold text-orange-900">
                                {match.participantBName}
                              </p>
                            </div>
                            {visibleScore ? (
                              <div className="text-right">
                                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                                  {visibleScore.scoreA} — {visibleScore.scoreB}
                                </p>
                                {visibleScore.metricLabel && (
                                  <p className="text-xs text-slate-500 mt-0.5 max-w-[220px] truncate">
                                    {visibleScore.metricLabel}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="text-right text-xs text-slate-500">
                                <p>{formatDateTime(match.scheduledAt.toMillis())}</p>
                                <p>{match.venue}</p>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span>
                            {match.venue} ·{' '}
                            {getSportProfile(match.sportKey, match.scoringEngine).scoringSystemLabel}
                          </span>
                          {visibleScore?.winnerName ? (
                            <span className="font-semibold text-emerald-700">
                              Winner: {visibleScore.winnerName}
                            </span>
                          ) : match.winnerName ? (
                            <span className="font-semibold text-slate-700">
                              {match.status}: {match.winnerName}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
