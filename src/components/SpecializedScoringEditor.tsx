import React from 'react';
import {
  COMPETITION_LEVEL_GUIDE,
  computeSpecializedMatchOutcome,
  getSportProfile,
  isMultiCompetitorEngine,
  SCORING_ENGINE_META,
} from '../lib/sportProfiles';
import {VALIDATION_LIMITS} from '../lib/validation';
import type {CompetitionLevel, HeatEntry, ScoreDetailsMap, ScoringEngine} from '../types/isports';

interface SpecializedScoringEditorProps {
  sportKey: string;
  scoringEngine: ScoringEngine;
  competitionLevel?: CompetitionLevel;
  participantA: string;
  participantB: string;
  scoreA: number;
  scoreB: number;
  metricLabel: string;
  details: ScoreDetailsMap;
  heatEntries: HeatEntry[];
  disabled?: boolean;
  onChangeScoreA: (val: number) => void;
  onChangeScoreB: (val: number) => void;
  onChangeMetricLabel: (val: string) => void;
  onChangeDetails: (next: ScoreDetailsMap) => void;
  onChangeHeatEntries: (next: HeatEntry[]) => void;
}

export const SpecializedScoringEditor: React.FC<SpecializedScoringEditorProps> = ({
  sportKey,
  scoringEngine,
  competitionLevel,
  participantA,
  participantB,
  scoreA,
  scoreB,
  metricLabel,
  details,
  heatEntries,
  disabled = false,
  onChangeScoreA,
  onChangeScoreB,
  onChangeMetricLabel,
  onChangeDetails,
  onChangeHeatEntries,
}) => {
  const profile = getSportProfile(sportKey, scoringEngine);
  const engineMeta = SCORING_ENGINE_META[scoringEngine];
  const multiMode = isMultiCompetitorEngine(scoringEngine);
  const levelGuide = competitionLevel ? COMPETITION_LEVEL_GUIDE[competitionLevel] : undefined;

  const sharedFields = profile.fields.filter((f) => f.side === 'SHARED' || !f.side);
  const sideAFields = profile.fields.filter((f) => f.side === 'A');
  const sideBFields = profile.fields.filter((f) => f.side === 'B');

  const updateDetailField = (key: string, rawVal: string, type: 'number' | 'text' | 'select') => {
    const cleanedValue: string | number =
      type === 'number' ? (rawVal === '' ? 0 : Number(rawVal) || 0) : rawVal.slice(0, 64);
    const nextDetails: ScoreDetailsMap = {...details, [key]: cleanedValue};
    onChangeDetails(nextDetails);

    if (!multiMode) {
      const outcome = computeSpecializedMatchOutcome(
        profile.sportKey,
        scoringEngine,
        participantA,
        participantB,
        scoreA,
        scoreB,
        nextDetails,
      );
      onChangeScoreA(outcome.scoreA);
      onChangeScoreB(outcome.scoreB);
      if (outcome.summaryLabel) {
        onChangeMetricLabel(outcome.summaryLabel.slice(0, VALIDATION_LIMITS.METRIC_LABEL_MAX));
      }
    }
  };

  const renderFieldInput = (
    field: (typeof profile.fields)[number],
    keyPrefix: string,
  ) => {
    const val = details[field.key] ?? '';
    return (
      <div key={`${keyPrefix}_${field.key}`}>
        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
          {field.label}
        </label>
        {field.type === 'select' ? (
          <select
            disabled={disabled}
            value={String(val || field.options?.[0] || '')}
            onChange={(e) => updateDetailField(field.key, e.target.value, 'select')}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg disabled:bg-slate-100"
          >
            {(field.options ?? []).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={field.type === 'number' ? 'number' : 'text'}
            step={field.step || (field.type === 'number' ? '1' : undefined)}
            min={field.type === 'number' ? 0 : undefined}
            disabled={disabled}
            placeholder={field.placeholder}
            value={val === undefined || val === null ? '' : String(val)}
            onChange={(e) => updateDetailField(field.key, e.target.value, field.type)}
            className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg disabled:bg-slate-100"
          />
        )}
      </div>
    );
  };

  const unitLabel =
    sportKey === 'weightlifting'
      ? 'Total (kg)'
      : sportKey === 'gilli_danda'
        ? 'Distance (Danda)'
        : sportKey === 'equestrian'
          ? 'Faults / % Score'
          : sportKey === 'shooting'
            ? 'Ring / Hit Score'
            : sportKey === 'archery'
              ? 'Ring / Set Score'
              : sportKey === 'golf'
                ? 'Total Strokes'
                : scoringEngine === 'TIME'
                  ? 'Time (sec)'
                  : scoringEngine === 'DISTANCE'
                    ? 'Mark (m)'
                    : scoringEngine === 'MULTI_EVENT'
                      ? 'Total Points'
                      : scoringEngine === 'JUDGING'
                        ? 'Judge Score'
                        : 'Target Score';

  const tieBreakerHeader =
    sportKey === 'weightlifting'
      ? 'Bodyweight (kg)'
      : sportKey === 'equestrian'
        ? 'Time (sec)'
        : sportKey === 'shooting' || sportKey === 'archery'
          ? 'Inner 10s / Xs'
          : scoringEngine === 'DISTANCE'
            ? '2nd Best (m)'
            : scoringEngine === 'JUDGING'
              ? 'E-Score'
              : scoringEngine === 'PAR_STROKE'
                ? 'Back-9 / TB'
                : 'Tie-Break';

  const valueSuffix =
    sportKey === 'weightlifting'
      ? ' kg'
      : sportKey === 'gilli_danda'
        ? ' danda'
        : sportKey === 'equestrian'
          ? ' flts'
          : scoringEngine === 'TIME'
            ? 's'
            : scoringEngine === 'DISTANCE'
              ? 'm'
              : scoringEngine === 'MULTI_EVENT' || scoringEngine === 'JUDGING'
                ? ' pts'
                : '';

  return (
    <div className="space-y-5">
      {/* Sport Rule Context Bar */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 space-y-2 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-slate-900">
              {profile.name} · {profile.scoringSystemLabel} ({engineMeta.shortName})
            </p>
            <p className="text-[11px] font-medium text-blue-700 mt-0.5">
              Indian Governing Body: {profile.governingBody}
            </p>
          </div>
          <div className="text-slate-600 sm:text-right shrink-0">
            <span className="font-semibold text-slate-800">Tie-break:</span>{' '}
            {profile.tieBreakerRule}
          </div>
        </div>
        <p className="text-slate-700 leading-relaxed">{profile.detailedRules}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1 border-t border-slate-200/80">
          <span>
            <strong className="text-slate-700">Example:</strong> {profile.matchExample}
          </span>
          {levelGuide && (
            <span>
              <strong className="text-slate-700">{levelGuide.title}:</strong>{' '}
              {levelGuide.timingMeasurementTools}
            </span>
          )}
        </div>
      </div>

      {/* Shared Match Context Fields */}
      {sharedFields.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white border border-slate-200 rounded-lg p-3.5">
          {sharedFields.map((f) => renderFieldInput(f, 'shared'))}
        </div>
      )}

      {multiMode ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">
              {engineMeta.winningCondition} · {engineMeta.coreMechanism}
            </p>
            {!disabled && heatEntries.length < 12 && (
              <button
                type="button"
                onClick={() =>
                  onChangeHeatEntries([
                    ...heatEntries,
                    {
                      participantName: `Competitor ${heatEntries.length + 1}`,
                      numericValue: 0,
                      displayValue: '',
                      tieBreakerValue: 0,
                      statusFlag: 'OK',
                      rank: heatEntries.length + 1,
                    },
                  ])
                }
                className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
              >
                + Add Entry
              </button>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Participant / Lane</th>
                  <th className="px-3 py-2.5">{unitLabel}</th>
                  <th className="px-3 py-2.5">{tieBreakerHeader}</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Official Display</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {heatEntries.map((entry, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        disabled={disabled}
                        value={entry.participantName}
                        onChange={(e) => {
                          const next = [...heatEntries];
                          next[idx] = {...next[idx], participantName: e.target.value};
                          onChangeHeatEntries(next);
                        }}
                        className="w-full min-w-[140px] px-2.5 py-1.5 text-xs border border-slate-200 rounded disabled:bg-slate-50"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step="0.01"
                        disabled={disabled}
                        value={entry.numericValue}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          const next = [...heatEntries];
                          next[idx] = {
                            ...next[idx],
                            numericValue: val,
                            displayValue:
                              val !== 0 || sportKey === 'equestrian'
                                ? `${val}${valueSuffix}`
                                : '',
                          };
                          onChangeHeatEntries(next);
                        }}
                        className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded disabled:bg-slate-50"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step="0.01"
                        disabled={disabled}
                        value={entry.tieBreakerValue ?? 0}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          const next = [...heatEntries];
                          next[idx] = {...next[idx], tieBreakerValue: val};
                          onChangeHeatEntries(next);
                        }}
                        className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded disabled:bg-slate-50"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        disabled={disabled}
                        value={entry.statusFlag || 'OK'}
                        onChange={(e) => {
                          const flag = e.target.value;
                          const next = [...heatEntries];
                          next[idx] = {
                            ...next[idx],
                            statusFlag: flag,
                            displayValue: flag === 'OK' ? next[idx].displayValue : flag,
                          };
                          onChangeHeatEntries(next);
                        }}
                        className="px-2 py-1.5 text-xs border border-slate-200 rounded bg-white disabled:bg-slate-50"
                      >
                        <option value="OK">OK</option>
                        <option value="DQ">DQ</option>
                        <option value="DNF">DNF</option>
                        <option value="DNS">DNS</option>
                        <option value="FOUL">FOUL</option>
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        disabled={disabled}
                        value={entry.displayValue}
                        onChange={(e) => {
                          const next = [...heatEntries];
                          next[idx] = {...next[idx], displayValue: e.target.value};
                          onChangeHeatEntries(next);
                        }}
                        placeholder="e.g. 11.42s"
                        className="w-full min-w-[110px] px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded disabled:bg-slate-50"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Primary Scoreboard A vs B */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Competitor A</p>
                  <p className="text-base font-bold text-slate-900">{participantA}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChangeScoreA(Math.max(0, scoreA - 1))}
                    className="w-8 h-8 rounded-lg border border-slate-300 bg-white text-base font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    step={profile.sportKey === 'chess' ? '0.5' : '1'}
                    min="0"
                    disabled={disabled}
                    value={scoreA}
                    onChange={(e) => onChangeScoreA(Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 text-center font-mono text-2xl font-bold text-slate-900 tabular-nums bg-white border border-slate-200 rounded-lg py-1 disabled:bg-slate-100"
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChangeScoreA(scoreA + 1)}
                    className="w-8 h-8 rounded-lg border border-slate-300 bg-white text-base font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                  >
                    +
                  </button>
                </div>
              </div>

              {sideAFields.length > 0 && (
                <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2.5">
                  {sideAFields.map((f) => renderFieldInput(f, 'sideA'))}
                </div>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Competitor B</p>
                  <p className="text-base font-bold text-slate-900">{participantB}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChangeScoreB(Math.max(0, scoreB - 1))}
                    className="w-8 h-8 rounded-lg border border-slate-300 bg-white text-base font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    step={profile.sportKey === 'chess' ? '0.5' : '1'}
                    min="0"
                    disabled={disabled}
                    value={scoreB}
                    onChange={(e) => onChangeScoreB(Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 text-center font-mono text-2xl font-bold text-slate-900 tabular-nums bg-white border border-slate-200 rounded-lg py-1 disabled:bg-slate-100"
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChangeScoreB(scoreB + 1)}
                    className="w-8 h-8 rounded-lg border border-slate-300 bg-white text-base font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                  >
                    +
                  </button>
                </div>
              </div>

              {sideBFields.length > 0 && (
                <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2.5">
                  {sideBFields.map((f) => renderFieldInput(f, 'sideB'))}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Official Scoreline / Breakdown Summary
            </label>
            <input
              type="text"
              disabled={disabled}
              maxLength={VALIDATION_LIMITS.METRIC_LABEL_MAX}
              value={metricLabel}
              onChange={(e) => onChangeMetricLabel(e.target.value)}
              placeholder="Auto-computed from sport breakdown or enter custom summary..."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
        </div>
      )}
    </div>
  );
};
