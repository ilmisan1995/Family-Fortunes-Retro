import React from 'react';
import { ArrowRight, RotateCcw, Trophy } from 'lucide-react';
import type { SurveyQuestion } from '../lib/questions';

interface RoundSummaryProps {
  mode: 'solo' | 'team' | 'host';
  isGameOver: boolean;
  roundNumber: number;
  totalRounds: number;
  multiplierLabel?: string;
  multiplierValue?: number;
  question: SurveyQuestion;
  revealed: boolean[];
  roundPointsAwarded: number;
  roundWinnerLabel: string;
  teamAName: string;
  teamBName: string;
  teamAScore: number;
  teamBScore: number;
  highScore: number;
  isNewRecord: boolean;
  canEnterFastMoney?: boolean;
  fastMoneyQualifierName?: string;
  onStartFastMoney?: () => void;
  onNext: () => void;
  onRestart: () => void;
  onBackToMenu: () => void;
}

export const RoundSummary: React.FC<RoundSummaryProps> = ({
  mode,
  isGameOver,
  roundNumber,
  totalRounds,
  multiplierLabel,
  multiplierValue,
  question,
  revealed,
  roundPointsAwarded,
  roundWinnerLabel,
  teamAName,
  teamBName,
  teamAScore,
  teamBScore,
  highScore,
  isNewRecord,
  canEnterFastMoney = false,
  fastMoneyQualifierName = '',
  onStartFastMoney,
  onNext,
  onRestart,
  onBackToMenu,
}) => {
  const isTie = mode !== 'solo' && teamAScore === teamBScore;
  const championName =
    teamAScore > teamBScore ? teamAName : teamBScore > teamAScore ? teamBName : 'Seri';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isGameOver ? 'Hasil akhir permainan' : 'Ringkasan ronde'}
    >
      <div className="w-full max-w-xl rounded-xl bg-[#0a162b] border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-400">
              {isGameOver
                ? `Selesai · ${totalRounds} Ronde`
                : `Ronde ${roundNumber} dari ${totalRounds}${
                    multiplierLabel ? ` · ${multiplierLabel}${multiplierValue ? ` (${multiplierValue}×)` : ''}` : ''
                  }`}
            </p>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-white mt-0.5 flex items-center gap-2">
              {isGameOver && <Trophy className="w-5 h-5 text-[#ffe600]" />}
              {isGameOver
                ? mode === 'solo'
                  ? isNewRecord
                    ? 'Rekor Baru!'
                    : 'Permainan Selesai'
                  : isTie
                  ? 'Skor Akhir Seri!'
                  : `${championName} Menang!`
                : roundWinnerLabel}
            </h2>
          </div>
          {!isGameOver && (
            <div className="text-right shrink-0">
              <p className="text-xs text-slate-400">Poin Ronde</p>
              <p className="text-2xl font-mono font-bold tabular-nums text-[#ffe600]">
                +{roundPointsAwarded}
              </p>
            </div>
          )}
        </div>

        <div className="p-6 space-y-5">
          {/* Scoreboard summary */}
          {mode === 'solo' ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#050d1c] border border-white/10 px-4 py-3">
                <p className="text-xs text-slate-400">Skor Kamu</p>
                <p className="text-2xl font-mono font-bold tabular-nums text-[#ffe600] mt-0.5">
                  {teamAScore}
                </p>
              </div>
              <div className="rounded-lg bg-[#050d1c] border border-white/10 px-4 py-3">
                <p className="text-xs text-slate-400">Skor Terbaik</p>
                <p className="text-2xl font-mono font-bold tabular-nums text-white mt-0.5">
                  {highScore}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div
                className={`rounded-lg px-4 py-3 border ${
                  teamAScore >= teamBScore && isGameOver
                    ? 'bg-[#0066ff]/20 border-[#ffe600]/60'
                    : 'bg-[#050d1c] border-white/10'
                }`}
              >
                <p className="text-xs text-slate-300 truncate">{teamAName}</p>
                <p className="text-2xl font-mono font-bold tabular-nums text-[#ffe600] mt-0.5">
                  {teamAScore}
                </p>
              </div>
              <div
                className={`rounded-lg px-4 py-3 border ${
                  teamBScore >= teamAScore && isGameOver
                    ? 'bg-[#0066ff]/20 border-[#ffe600]/60'
                    : 'bg-[#050d1c] border-white/10'
                }`}
              >
                <p className="text-xs text-slate-300 truncate">{teamBName}</p>
                <p className="text-2xl font-mono font-bold tabular-nums text-[#ffe600] mt-0.5">
                  {teamBScore}
                </p>
              </div>
            </div>
          )}

          {/* Complete answer key table */}
          <div>
            <p className="text-xs font-medium text-slate-400 mb-2">{question.question}</p>
            <div className="rounded-lg bg-[#050d1c] border border-white/10 divide-y divide-white/8 overflow-hidden">
              {question.answers.map((ans, idx) => {
                const wasFound = revealed[idx];
                return (
                  <div
                    key={ans.text}
                    className="flex items-center justify-between px-3.5 py-2 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs tabular-nums text-slate-500 w-4">
                        {idx + 1}
                      </span>
                      <span
                        className={`font-mono font-semibold truncate ${
                          wasFound ? 'text-[#ffe600]' : 'text-slate-300'
                        }`}
                      >
                        {ans.text}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-slate-500">
                        {wasFound ? 'Tertebak' : 'Terlewat'}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-white w-7 text-right">
                        {ans.points}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {canEnterFastMoney && (
            <div className="rounded-lg bg-[#0066ff]/20 border border-[#ffe600]/60 px-4 py-3 text-xs sm:text-sm text-[#ffe600] font-medium">
              {fastMoneyQualifierName ? `${fastMoneyQualifierName} mencapai 300+ poin!` : 'Target 300+ poin tercapai!'} Babak <strong>Fast Money</strong> siap dimainkan.
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onBackToMenu}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              Menu Utama
            </button>
            <div className="flex flex-wrap items-center gap-2">
              {canEnterFastMoney && onStartFastMoney ? (
                <>
                  {!isGameOver && (
                    <button
                      type="button"
                      onClick={onNext}
                      className="px-3.5 py-2 rounded-lg bg-white/10 text-slate-200 text-xs sm:text-sm font-medium hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Ronde Berikutnya
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onStartFastMoney}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm font-bold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Lanjut ke Fast Money
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              ) : isGameOver ? (
                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm font-bold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  Main Lagi
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm font-bold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Ronde Berikutnya
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
