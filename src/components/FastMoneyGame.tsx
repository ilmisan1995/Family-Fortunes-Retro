import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Pause, Play, RotateCcw, SkipForward, Trophy } from 'lucide-react';
import { matchSurveyAnswer } from '../lib/matcher';
import type { SurveyQuestion } from '../lib/questions';
import {
  playAlreadyGuessed,
  playClick,
  playCorrectChime,
  playRoundWinFanfare,
  playStrikeBuzzer,
  playTimerTick,
  playVictoryFanfare,
} from '../lib/sound';
import { FastMoneyBoard, type FastMoneyEntry } from './FastMoneyBoard';

type FmStage = 'INTRO' | 'P1_PLAY' | 'P1_REVEAL' | 'P2_PLAY' | 'P2_REVEAL' | 'RESULT';

const P1_SECONDS = 20;
const P2_SECONDS = 25;
const FM_TARGET = 200;

interface FastMoneyGameProps {
  questions: SurveyQuestion[];
  teamName: string;
  mode: 'solo' | 'team' | 'host';
  onFinishJackpot?: (bonusPoints: number) => void;
  onRestartGame: () => void;
  onBackToMenu: () => void;
}

function emptyEntries(count: number): FastMoneyEntry[] {
  return Array.from({ length: count }, () => ({
    rawAnswer: '',
    displayText: '',
    points: 0,
    revealed: false,
  }));
}

export const FastMoneyGame: React.FC<FastMoneyGameProps> = ({
  questions,
  teamName,
  mode,
  onFinishJackpot,
  onRestartGame,
  onBackToMenu,
}) => {
  const fmQuestions = useMemo(() => questions.slice(0, 5), [questions]);
  const [stage, setStage] = useState<FmStage>('INTRO');
  const [qIndex, setQIndex] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [feedback, setFeedback] = useState<string>('');
  const [timer, setTimer] = useState(P1_SECONDS);
  const [paused, setPaused] = useState(false);

  const [p1Entries, setP1Entries] = useState<FastMoneyEntry[]>(() => emptyEntries(5));
  const [p2Entries, setP2Entries] = useState<FastMoneyEntry[]>(() => emptyEntries(5));

  const [revealCursor, setRevealCursor] = useState(0);
  const jackpotReportedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Focus input during active play
  useEffect(() => {
    if (stage === 'P1_PLAY' || stage === 'P2_PLAY') {
      inputRef.current?.focus();
    }
  }, [stage, qIndex]);

  // Countdown timer for P1_PLAY and P2_PLAY
  useEffect(() => {
    if ((stage !== 'P1_PLAY' && stage !== 'P2_PLAY') || paused) return;
    if (timer <= 0) {
      playStrikeBuzzer();
      if (stage === 'P1_PLAY') {
        setStage('P1_REVEAL');
        setRevealCursor(0);
      } else {
        setStage('P2_REVEAL');
        setRevealCursor(0);
      }
      return;
    }

    const id = window.setTimeout(() => {
      const next = timer - 1;
      setTimer(next);
      if (next <= 5 && next > 0) {
        playTimerTick(next <= 3);
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [stage, timer, paused]);

  // Automatic sequential reveal of answers and points
  useEffect(() => {
    if (stage !== 'P1_REVEAL' && stage !== 'P2_REVEAL') return;

    if (revealCursor >= fmQuestions.length) {
      return;
    }

    const delay = revealCursor === 0 ? 450 : 750;
    const t = window.setTimeout(() => {
      if (stage === 'P1_REVEAL') {
        setP1Entries((prev) =>
          prev.map((e, i) => (i === revealCursor ? { ...e, revealed: true } : e))
        );
        const pts = p1Entries[revealCursor]?.points ?? 0;
        if (pts > 0) playCorrectChime(pts >= 30);
        else playAlreadyGuessed();
      } else {
        setP2Entries((prev) =>
          prev.map((e, i) => (i === revealCursor ? { ...e, revealed: true } : e))
        );
        const pts = p2Entries[revealCursor]?.points ?? 0;
        if (pts > 0) playCorrectChime(pts >= 30);
        else playAlreadyGuessed();
      }
      setRevealCursor((c) => c + 1);
    }, delay);

    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, revealCursor, fmQuestions.length]);

  const totalRevealedPoints = useMemo(() => {
    const p1Sum = p1Entries.reduce((s, e) => (e.revealed ? s + e.points : s), 0);
    const p2Sum = p2Entries.reduce((s, e) => (e.revealed ? s + e.points : s), 0);
    return p1Sum + p2Sum;
  }, [p1Entries, p2Entries]);

  const finalTotalPoints = useMemo(() => {
    const p1Sum = p1Entries.reduce((s, e) => s + e.points, 0);
    const p2Sum = p2Entries.reduce((s, e) => s + e.points, 0);
    return p1Sum + p2Sum;
  }, [p1Entries, p2Entries]);

  // Trigger win/finish chime once P2 reveal completes
  useEffect(() => {
    if (stage === 'P2_REVEAL' && revealCursor >= fmQuestions.length) {
      const t = window.setTimeout(() => {
        const won = finalTotalPoints >= FM_TARGET;
        if (won) {
          playVictoryFanfare();
          if (!jackpotReportedRef.current && onFinishJackpot) {
            jackpotReportedRef.current = true;
            onFinishJackpot(finalTotalPoints);
          }
        } else {
          playRoundWinFanfare();
        }
        setStage('RESULT');
      }, 950);
      return () => window.clearTimeout(t);
    }
  }, [stage, revealCursor, fmQuestions.length, finalTotalPoints, onFinishJackpot]);

  const startPlayer1 = useCallback(() => {
    playClick();
    setQIndex(0);
    setInputValue('');
    setFeedback('');
    setTimer(P1_SECONDS);
    setPaused(false);
    setStage('P1_PLAY');
  }, []);

  const startPlayer2 = useCallback(() => {
    playClick();
    setQIndex(0);
    setInputValue('');
    setFeedback('');
    setTimer(P2_SECONDS);
    setPaused(false);
    setStage('P2_PLAY');
  }, []);

  const evaluateAnswer = (q: SurveyQuestion, raw: string): { displayText: string; points: number; matchedIdx: number } => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { displayText: '---', points: 0, matchedIdx: -1 };
    }
    const res = matchSurveyAnswer(
      trimmed,
      q.answers,
      q.answers.map(() => false)
    );
    if (res.matchedIndex >= 0) {
      const ans = q.answers[res.matchedIndex];
      return { displayText: ans.text, points: ans.points, matchedIdx: res.matchedIndex };
    }
    return { displayText: trimmed.toUpperCase().slice(0, 12), points: 0, matchedIdx: -1 };
  };

  const commitAnswer = (raw: string) => {
    const q = fmQuestions[qIndex];
    if (!q) return;

    const evaluated = evaluateAnswer(q, raw);

    // Classic Fast Money duplicate check for Pemain 2!
    if (stage === 'P2_PLAY' && raw.trim().length > 0) {
      const p1 = p1Entries[qIndex];
      const p1Matched =
        p1 && p1.rawAnswer
          ? evaluateAnswer(q, p1.rawAnswer).matchedIdx
          : -1;
      const isSameText =
        p1 &&
        p1.rawAnswer &&
        p1.rawAnswer.trim().toLowerCase() === raw.trim().toLowerCase();
      if (isSameText || (evaluated.matchedIdx >= 0 && evaluated.matchedIdx === p1Matched)) {
        playStrikeBuzzer();
        setFeedback('SAMA dengan Pemain 1! Sebutkan jawaban lain!');
        setInputValue('');
        return;
      }
    }

    setFeedback('');
    setInputValue('');

    const entry: FastMoneyEntry = {
      rawAnswer: raw.trim(),
      displayText: evaluated.displayText,
      points: evaluated.points,
      revealed: false,
    };

    if (stage === 'P1_PLAY') {
      setP1Entries((prev) => prev.map((item, i) => (i === qIndex ? entry : item)));
    } else {
      setP2Entries((prev) => prev.map((item, i) => (i === qIndex ? entry : item)));
    }

    playClick();

    if (qIndex < fmQuestions.length - 1) {
      setQIndex((i) => i + 1);
    } else {
      if (stage === 'P1_PLAY') {
        setStage('P1_REVEAL');
        setRevealCursor(0);
      } else {
        setStage('P2_REVEAL');
        setRevealCursor(0);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (stage !== 'P1_PLAY' && stage !== 'P2_PLAY') return;
    commitAnswer(inputValue);
  };

  const isWon = finalTotalPoints >= FM_TARGET;
  const activeTurnLabel =
    stage === 'P1_PLAY' ? 1 : stage === 'P2_PLAY' ? 2 : stage === 'RESULT' ? 'DONE' : 'REVEAL';
  const showTimer = stage === 'P1_PLAY' || stage === 'P2_PLAY' ? timer : null;
  const currentQ = fmQuestions[qIndex];

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto px-2">
        <p className="text-xs font-semibold text-[#ffe600] tracking-wide">
          BABAK FAST MONEY · TARGET {FM_TARGET} POIN
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1 [text-wrap:balance]">
          {stage === 'INTRO' && `${teamName} Lolos ke Fast Money!`}
          {(stage === 'P1_PLAY' || stage === 'P2_PLAY') && currentQ
            ? `${qIndex + 1}. ${currentQ.question}`
            : null}
          {stage === 'P1_REVEAL' && 'Membuka Jawaban Pemain 1'}
          {stage === 'P2_REVEAL' && 'Membuka Jawaban Pemain 2'}
          {stage === 'RESULT' && (isWon ? 'JACKPOT FAST MONEY!' : 'Fast Money Selesai')}
        </h2>
      </div>

      {/* Classic Blue LED Fast Money Board */}
      <FastMoneyBoard
        player1Entries={p1Entries}
        player2Entries={p2Entries}
        timerSeconds={showTimer}
        activeTurn={activeTurnLabel}
        teamName={teamName}
        hidePlayer1Text={stage === 'P2_PLAY'}
        totalPoints={totalRevealedPoints}
      />

      {/* Interactive Panel */}
      {stage === 'INTRO' && (
        <div className="w-full max-w-2xl mx-auto rounded-xl bg-[#09152a]/92 border border-white/12 p-5 sm:p-6 text-center space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            Karena berhasil mencapai <strong>300+ poin</strong> di babak utama, {teamName} berhak main babak <strong>Fast Money</strong>! Jawab <strong>5 pertanyaan cepat</strong> dalam <strong>20 detik</strong> (Pemain 1) dan <strong>25 detik</strong> (Pemain 2). Kumpulkan total <strong>200 poin</strong> untuk memenangkan Jackpot!
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onBackToMenu}
              className="px-4 py-2.5 rounded-lg bg-white/8 text-sm font-medium text-slate-300 hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              Menu Utama
            </button>
            <button
              type="button"
              onClick={startPlayer1}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm font-bold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Mulai Pemain 1 ({P1_SECONDS}d)
            </button>
          </div>
        </div>
      )}

      {(stage === 'P1_PLAY' || stage === 'P2_PLAY') && (
        <div className="w-full max-w-2xl mx-auto space-y-2.5">
          <form onSubmit={handleSubmit} className="flex items-stretch gap-2">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={`Pertanyaan ${qIndex + 1}/5 — ketik jawaban cepat...`}
              className="flex-1 min-w-0 rounded-lg bg-[#09152a] border border-white/20 px-4 py-3 text-base text-white placeholder-slate-400 focus:outline-none focus:border-[#ffe600]"
            />
            <button
              type="submit"
              className="px-6 py-3 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm sm:text-base font-bold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Kirim
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-xs sm:text-sm font-medium text-rose-300">
              {feedback || `Pertanyaan ${qIndex + 1} dari 5 · Sisa waktu ${timer} detik`}
            </p>
            <div className="flex items-center gap-2 ml-auto">
              {mode === 'host' && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {paused ? 'Lanjut Timer' : 'Jeda Timer'}
                </button>
              )}
              <button
                type="button"
                onClick={() => commitAnswer('')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Lewat
              </button>
            </div>
          </div>
        </div>
      )}

      {stage === 'P1_REVEAL' && revealCursor >= fmQuestions.length && (
        <div className="w-full max-w-2xl mx-auto rounded-xl bg-[#09152a]/92 border border-white/12 p-5 text-center space-y-3">
          <p className="text-sm text-slate-200">
            Total sementara Pemain 1:{' '}
            <strong className="font-mono text-[#ffe600] text-lg tabular-nums">
              {totalRevealedPoints}
            </strong>{' '}
            poin.
          </p>
          <p className="text-xs text-slate-400">
            Pemain 2 harus menjawab 5 pertanyaan yang sama tanpa mengulang jawaban Pemain 1.
          </p>
          <button
            type="button"
            onClick={startPlayer2}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm font-bold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap"
          >
            Mulai Pemain 2 ({P2_SECONDS}d)
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {stage === 'RESULT' && (
        <div className="w-full max-w-2xl mx-auto rounded-xl bg-[#09152a]/95 border border-white/15 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isWon && <Trophy className="w-6 h-6 text-[#ffe600]" />}
              <div>
                <h3 className="font-display text-xl font-bold text-white">
                  {isWon ? `${teamName} Memenangkan Jackpot!` : 'Hampir Berhasil!'}
                </h3>
                <p className="text-xs text-slate-300">
                  {isWon
                    ? `Target ${FM_TARGET} poin berhasil tercapai!`
                    : `Kurang ${FM_TARGET - finalTotalPoints} poin untuk mencapai ${FM_TARGET}.`}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">Total Fast Money</p>
              <p className="text-3xl font-mono font-bold tabular-nums text-[#ffe600]">
                {finalTotalPoints}
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-[#050d1c] border border-white/10 divide-y divide-white/8 overflow-hidden text-xs sm:text-sm">
            {fmQuestions.map((q, i) => (
              <div key={q.id} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <span className="text-slate-300 truncate sm:max-w-[46%]">
                  {i + 1}. {q.question}
                </span>
                <div className="flex items-center gap-4 font-mono tabular-nums shrink-0">
                  <span className="text-[#ffe600]">
                    {p1Entries[i]?.displayText || '---'} ({p1Entries[i]?.points ?? 0})
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-white">
                    {p2Entries[i]?.displayText || '---'} ({p2Entries[i]?.points ?? 0})
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onBackToMenu}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              Menu Utama
            </button>
            <button
              type="button"
              onClick={onRestartGame}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm font-bold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Main Lagi
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
