import React from 'react';
import {Trophy} from 'lucide-react';
import type {TournamentBracket} from '../types/isports';

interface BracketViewProps {
  bracket: TournamentBracket;
  canEdit?: boolean;
  onSelectWinner?: (slotId: string, winnerName: string) => void;
}

export const BracketView: React.FC<BracketViewProps> = ({
  bracket,
  canEdit = false,
  onSelectWinner,
}) => {
  const rounds = Array.from({length: bracket.totalRounds}, (_, idx) => {
    const roundNodes = bracket.nodes
      .filter((n) => n.roundIndex === idx)
      .sort((a, b) => a.matchIndex - b.matchIndex);
    return {
      roundIndex: idx,
      roundName: roundNodes[0]?.roundName || `Round ${idx + 1}`,
      nodes: roundNodes,
    };
  });

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="h-1.5 bg-gradient-to-r from-amber-500 via-orange-600 to-blue-700" />
      <div className="p-6 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h3 className="text-xl font-bold text-slate-900">{bracket.eventName}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bracket.totalRounds}-Round Knockout Elimination
            </p>
          </div>
          {bracket.championName ? (
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900 bg-amber-50 border border-amber-300 px-4 py-2 rounded-lg">
              <Trophy className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              <span>Champion: {bracket.championName}</span>
            </div>
          ) : (
            <span className="text-xs font-semibold text-blue-700">Tournament in progress</span>
          )}
        </div>

        <div className="mt-6 flex items-stretch gap-8 min-w-[640px]">
          {rounds.map((round) => (
            <div key={round.roundIndex} className="flex-1 min-w-[210px] flex flex-col">
              <p className="text-xs font-semibold text-indigo-700 mb-4">{round.roundName}</p>
              <div className="flex-1 flex flex-col justify-around gap-4">
                {round.nodes.map((node) => {
                  const isAChosen = node.winnerName && node.winnerName === node.participantA;
                  const isBChosen = node.winnerName && node.winnerName === node.participantB;
                  const canAdvanceA =
                    canEdit &&
                    onSelectWinner &&
                    node.participantA !== 'TBD' &&
                    node.participantA !== 'BYE';
                  const canAdvanceB =
                    canEdit &&
                    onSelectWinner &&
                    node.participantB !== 'TBD' &&
                    node.participantB !== 'BYE';

                  return (
                    <div
                      key={node.slotId}
                      className="border border-slate-200 rounded-xl bg-slate-50/70 overflow-hidden"
                    >
                      <div
                        className={`px-3 py-2 flex items-center justify-between gap-2 text-sm border-b border-slate-200 ${
                          isAChosen
                            ? 'bg-emerald-50 text-emerald-900 font-semibold'
                            : 'text-slate-800 bg-white'
                        }`}
                      >
                        <span className="truncate">{node.participantA}</span>
                        {canAdvanceA && (
                          <button
                            type="button"
                            onClick={() => onSelectWinner(node.slotId, node.participantA)}
                            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                          >
                            {isAChosen ? 'Winner' : 'Advance'}
                          </button>
                        )}
                      </div>
                      <div
                        className={`px-3 py-2 flex items-center justify-between gap-2 text-sm ${
                          isBChosen
                            ? 'bg-emerald-50 text-emerald-900 font-semibold'
                            : 'text-slate-800 bg-white'
                        }`}
                      >
                        <span className="truncate">{node.participantB}</span>
                        {canAdvanceB && (
                          <button
                            type="button"
                            onClick={() => onSelectWinner(node.slotId, node.participantB)}
                            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                          >
                            {isBChosen ? 'Winner' : 'Advance'}
                          </button>
                        )}
                      </div>
                      {(node.scoreLabel || node.winnerName) && (
                        <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                          <span>{node.scoreLabel || 'Result recorded'}</span>
                          {node.winnerName && (
                            <span className="font-semibold text-emerald-700 truncate max-w-[120px]">
                              W: {node.winnerName}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
