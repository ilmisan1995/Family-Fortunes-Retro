import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Eye,
  EyeOff,
  Home,
  Play,
  RotateCcw,
  SkipForward,
  Users,
  Volume2,
  VolumeX,
  X as XIcon,
} from 'lucide-react';
import { FastMoneyGame } from './components/FastMoneyGame';
import { LedBoard } from './components/LedBoard';
import { QuestionEditor } from './components/QuestionEditor';
import { RoundSummary } from './components/RoundSummary';
import { matchSurveyAnswer } from './lib/matcher';
import {
  BUILT_IN_QUESTIONS,
  randomizeQuestionAnswers,
  shuffleQuestions,
  type SurveyQuestion,
} from './lib/questions';
import {
  playAlreadyGuessed,
  playClick,
  playCorrectChime,
  playRoundWinFanfare,
  playStealAlert,
  playStrikeBuzzer,
  playVictoryFanfare,
  setSoundMuted,
} from './lib/sound';

type GameMode = 'solo' | 'team' | 'host';
type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'STEAL_PHASE' | 'ROUND_SUMMARY' | 'GAME_OVER' | 'FAST_MONEY';
type TeamKey = 'A' | 'B';

const FAST_MONEY_THRESHOLD = 300;

const STORAGE_KEYS = {
  highScore: 'survei100_highscore_v1',
  questions: 'survei100_questions_v2',
  legacyCustomQuestions: 'survei100_custom_questions_v1',
  muted: 'survei100_muted_v1',
};

type PointMultiplier = 1 | 2 | 3;

interface RoundMultiplierInfo {
  value: PointMultiplier;
  label: string;
  isRandom: boolean;
}

function getRoundMultiplier(roundNumber: number): RoundMultiplierInfo {
  if (roundNumber <= 2) {
    return { value: 1, label: 'Single Point', isRandom: false };
  }
  if (roundNumber === 3) {
    return { value: 2, label: 'Double Points', isRandom: false };
  }
  if (roundNumber === 4 || roundNumber === 5) {
    return { value: 3, label: 'Triple Points', isRandom: false };
  }
  const choices: PointMultiplier[] = [1, 2, 3];
  const value = choices[Math.floor(Math.random() * choices.length)];
  const labelMap: Record<PointMultiplier, string> = {
    1: 'Single Point',
    2: 'Double Points',
    3: 'Triple Points',
  };
  return { value, label: `Acak · ${labelMap[value]}`, isRandom: true };
}

const CLASSIC_PREVIEW_QUESTION: SurveyQuestion = {
  ...BUILT_IN_QUESTIONS[0],
  answers: BUILT_IN_QUESTIONS[0].answers.slice(0, 7),
};

export default function App() {
  // Persistent preferences
  const [highScore, setHighScore] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(STORAGE_KEYS.highScore) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });
  const [questions, setQuestions] = useState<SurveyQuestion[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.questions);
      if (saved) {
        const parsed = JSON.parse(saved) as SurveyQuestion[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const legacy = localStorage.getItem(STORAGE_KEYS.legacyCustomQuestions);
      if (legacy) {
        const parsedLegacy = JSON.parse(legacy) as SurveyQuestion[];
        if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
          return [...parsedLegacy, ...BUILT_IN_QUESTIONS];
        }
      }
    } catch {
      // ignore storage errors
    }
    return BUILT_IN_QUESTIONS;
  });
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.muted) === 'true';
    } catch {
      return false;
    }
  });

  // Setup configuration
  const [mode, setMode] = useState<GameMode>('solo');
  const [roundCount, setRoundCount] = useState<number>(7);
  const [includeClassicFirst, setIncludeClassicFirst] = useState<boolean>(true);
  const [teamAName, setTeamAName] = useState<string>('TIM BIRU');
  const [teamBName, setTeamBName] = useState<string>('TIM MERAH');
  const [showEditor, setShowEditor] = useState<boolean>(false);

  // Active game state
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [deck, setDeck] = useState<SurveyQuestion[]>([]);
  const [roundMultipliers, setRoundMultipliers] = useState<RoundMultiplierInfo[]>([]);
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [revealed, setRevealed] = useState<boolean[]>([]);
  const [leftStrikes, setLeftStrikes] = useState<number>(0);
  const [rightStrikes, setRightStrikes] = useState<number>(0);
  const [activeTeam, setActiveTeam] = useState<TeamKey>('A');
  const [originalTeam, setOriginalTeam] = useState<TeamKey>('A');
  const [teamAScore, setTeamAScore] = useState<number>(0);
  const [teamBScore, setTeamBScore] = useState<number>(0);
  const [roundPointsAwarded, setRoundPointsAwarded] = useState<number>(0);
  const [roundWinnerLabel, setRoundWinnerLabel] = useState<string>('');
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
  const [fastMoneyQuestions, setFastMoneyQuestions] = useState<SurveyQuestion[]>([]);
  const [fastMoneyTeamName, setFastMoneyTeamName] = useState<string>('');

  // UX feedback
  const [guess, setGuess] = useState<string>('');
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'bad' | 'info' } | null>(
    null
  );
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [strikeFlashKey, setStrikeFlashKey] = useState<number>(0);
  const [strikeFlashCount, setStrikeFlashCount] = useState<number>(1);
  const [lastRevealedIndex, setLastRevealedIndex] = useState<number | null>(null);
  const [showHostKey, setShowHostKey] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const clearPendingTransition = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  }, []);

  const scheduleTransition = useCallback(
    (fn: () => void, delayMs: number) => {
      clearPendingTransition();
      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null;
        fn();
      }, delayMs);
    },
    [clearPendingTransition]
  );

  useEffect(() => {
    return () => clearPendingTransition();
  }, [clearPendingTransition]);

  useEffect(() => {
    setSoundMuted(muted);
    try {
      localStorage.setItem(STORAGE_KEYS.muted, String(muted));
    } catch {
      // ignore storage errors
    }
  }, [muted]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.questions, JSON.stringify(questions));
    } catch {
      // ignore storage errors
    }
  }, [questions]);

  const currentQuestion: SurveyQuestion | null = deck[roundIndex] ?? null;
  const currentMultiplier: RoundMultiplierInfo = roundMultipliers[roundIndex] ?? {
    value: 1,
    label: 'Single Point',
    isRandom: false,
  };

  const baseBoardPot = useMemo(() => {
    if (!currentQuestion) return 0;
    return currentQuestion.answers.reduce(
      (sum, ans, idx) => (revealed[idx] ? sum + ans.points : sum),
      0
    );
  }, [currentQuestion, revealed]);

  const boardPot = baseBoardPot * currentMultiplier.value;

  const allRevealed = useMemo(() => {
    if (!currentQuestion || revealed.length === 0) return false;
    return currentQuestion.answers.every((_, idx) => revealed[idx]);
  }, [currentQuestion, revealed]);

  const safeTeamA = teamAName.trim().toUpperCase() || 'TIM BIRU';
  const safeTeamB = teamBName.trim().toUpperCase() || 'TIM MERAH';

  // Keep input focused during active typing modes
  useEffect(() => {
    if ((phase === 'PLAYING' || phase === 'STEAL_PHASE') && mode !== 'host') {
      inputRef.current?.focus();
    }
  }, [phase, mode, roundIndex, activeTeam]);

  const buildDeck = useCallback((): SurveyQuestion[] => {
    const classic = questions.find((q) => q.isClassicReference) ?? questions[0];
    const others = classic ? questions.filter((q) => q.id !== classic.id) : [];
    const shuffled = shuffleQuestions(others);
    const ordered =
      includeClassicFirst && classic ? [classic, ...shuffled] : shuffleQuestions(questions);
    return ordered
      .slice(0, Math.min(roundCount, ordered.length))
      .map((q) => randomizeQuestionAnswers(q));
  }, [questions, includeClassicFirst, roundCount]);

  const startGame = useCallback(() => {
    clearPendingTransition();
    playClick();
    const newDeck = buildDeck();
    if (newDeck.length === 0) return;

    const newMultipliers = newDeck.map((_, idx) => getRoundMultiplier(idx + 1));

    setDeck(newDeck);
    setRoundMultipliers(newMultipliers);
    setRoundIndex(0);
    setRevealed(newDeck[0].answers.map(() => false));
    setLeftStrikes(0);
    setRightStrikes(0);
    setActiveTeam('A');
    setOriginalTeam('A');
    setTeamAScore(0);
    setTeamBScore(0);
    setRoundPointsAwarded(0);
    setRoundWinnerLabel('');
    setIsNewRecord(false);
    setGuess('');
    setLastRevealedIndex(null);
    const firstM = newMultipliers[0];
    setFeedback(
      mode === 'host'
        ? {
            text: `Ronde 1 · ${firstM.label} (${firstM.value}×) — Klik baris papan atau tekan angka 1–8.`,
            tone: 'info',
          }
        : mode === 'team'
        ? {
            text: `Ronde 1 · ${firstM.label} (${firstM.value}×) — Giliran ${safeTeamA} menebak.`,
            tone: 'info',
          }
        : {
            text: `Ronde 1 · ${firstM.label} (${firstM.value}×) — Tebak semua jawaban sebelum 3 tanda X!`,
            tone: 'info',
          }
    );
    setPhase('PLAYING');
  }, [clearPendingTransition, buildDeck, mode, safeTeamA]);

  const updateHighScoreIfNeeded = useCallback(
    (finalScore: number) => {
      if (mode !== 'solo') return;
      if (finalScore > highScore) {
        setHighScore(finalScore);
        setIsNewRecord(true);
        try {
          localStorage.setItem(STORAGE_KEYS.highScore, String(finalScore));
        } catch {
          // ignore
        }
      }
    },
    [mode, highScore]
  );

  const finishRound = useCallback(
    (pointsToAdd: number, winner: TeamKey | 'NONE', label: string) => {
      clearPendingTransition();
      let nextA = teamAScore;
      let nextB = teamBScore;
      if (winner === 'A') nextA += pointsToAdd;
      if (winner === 'B') nextB += pointsToAdd;
      setTeamAScore(nextA);
      setTeamBScore(nextB);
      setRoundPointsAwarded(pointsToAdd);
      setRoundWinnerLabel(label);

      const isFinal = roundIndex >= deck.length - 1;
      if (isFinal) {
        playVictoryFanfare();
        if (mode === 'solo') updateHighScoreIfNeeded(nextA);
        setPhase('GAME_OVER');
      } else {
        playRoundWinFanfare();
        setPhase('ROUND_SUMMARY');
    }
  },
  [clearPendingTransition, teamAScore, teamBScore, roundIndex, deck.length, mode, updateHighScoreIfNeeded]
);

  const triggerStrikeVisual = useCallback((newStrikeCount: number) => {
    playStrikeBuzzer();
    setShakeKey((k) => k + 1);
    setStrikeFlashCount(Math.min(3, Math.max(1, newStrikeCount)));
    setStrikeFlashKey((k) => k + 1);
  }, []);

  const handleNextRound = useCallback(() => {
    clearPendingTransition();
    playClick();
    const nextIdx = roundIndex + 1;
    if (nextIdx >= deck.length) {
      setPhase('GAME_OVER');
      return;
    }
    const nextQ = deck[nextIdx];
    const nextMult = roundMultipliers[nextIdx] ?? getRoundMultiplier(nextIdx + 1);
    const nextStartTeam: TeamKey = nextIdx % 2 === 0 ? 'A' : 'B';
    setRoundIndex(nextIdx);
    setRevealed(nextQ.answers.map(() => false));
    setLeftStrikes(0);
    setRightStrikes(0);
    setActiveTeam(nextStartTeam);
    setOriginalTeam(nextStartTeam);
    setGuess('');
    setLastRevealedIndex(null);
    setFeedback(
      mode === 'host'
        ? {
            text: `Ronde ${nextIdx + 1} · ${nextMult.label} (${nextMult.value}×) siap dimulai.`,
            tone: 'info',
          }
        : mode === 'team'
        ? {
            text: `Ronde ${nextIdx + 1} · ${nextMult.label} (${nextMult.value}×) — Giliran ${
              nextStartTeam === 'A' ? safeTeamA : safeTeamB
            }.`,
            tone: 'info',
          }
        : {
            text: `Ronde ${nextIdx + 1} · ${nextMult.label} (${nextMult.value}×) — Tebak semua jawaban!`,
            tone: 'info',
          }
    );
    setPhase('PLAYING');
  }, [clearPendingTransition, roundIndex, deck, roundMultipliers, mode, safeTeamA, safeTeamB]);

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || mode === 'host') return;
    if (phase !== 'PLAYING' && phase !== 'STEAL_PHASE') return;

    const trimmed = guess.trim();
    if (!trimmed) return;

    const result = matchSurveyAnswer(trimmed, currentQuestion.answers, revealed);
    setGuess('');

    if (result.alreadyRevealed) {
      playAlreadyGuessed();
      setFeedback({
        text: `"${currentQuestion.answers[result.matchedIndex].text}" sudah terbuka di papan!`,
        tone: 'info',
      });
      return;
    }

    if (result.matchedIndex >= 0) {
      const idx = result.matchedIndex;
      const ans = currentQuestion.answers[idx];
      const nextRevealed = revealed.map((r, i) => (i === idx ? true : r));
      setRevealed(nextRevealed);
      setLastRevealedIndex(idx);
      playCorrectChime(idx === 0);

      const newBasePot = currentQuestion.answers.reduce(
        (sum, a, i) => (nextRevealed[i] ? sum + a.points : sum),
        0
      );
      const mult = currentMultiplier.value;
      const newPot = newBasePot * mult;
      const gained = ans.points * mult;
      const gainText = mult > 1 ? `+${ans.points} × ${mult} = +${gained}` : `+${gained}`;

      // In 2-team Steal Phase: guessing any unrevealed answer steals the entire pot!
      if (phase === 'STEAL_PHASE') {
        const stealerName = activeTeam === 'A' ? safeTeamA : safeTeamB;
        setFeedback({
          text: `${ans.text} (${gainText}) — ${stealerName} berhasil merebut poin!`,
          tone: 'good',
        });
        scheduleTransition(() => {
          finishRound(newPot, activeTeam, `${stealerName} Berhasil Merebut Poin!`);
        }, 780);
        return;
      }

      setFeedback({
        text: `Tepat! ${ans.text} (${gainText} poin)`,
        tone: 'good',
      });

      const clearedAll = nextRevealed.every(Boolean);
      if (clearedAll) {
        const bonus = mode === 'solo' ? 50 : 0;
        const winnerName =
          mode === 'solo'
            ? 'Sapu Bersih! (+50 Bonus)'
            : `${activeTeam === 'A' ? safeTeamA : safeTeamB} Sapu Bersih!`;
        scheduleTransition(() => {
          finishRound(newPot + bonus, activeTeam, winnerName);
        }, 800);
      }
      return;
    }

    // Wrong answer
    if (phase === 'STEAL_PHASE') {
      // Opposing team gets exactly 1 X on their side (while controlling team has 3 X on theirs)
      if (activeTeam === 'B') {
        setRightStrikes(1);
      } else {
        setLeftStrikes(1);
      }
      triggerStrikeVisual(1);
      const ownerName = originalTeam === 'A' ? safeTeamA : safeTeamB;
      const stealerSide = activeTeam === 'A' ? 'Kiri' : 'Kanan';
      setFeedback({
        text: `1 tanda X di ${stealerSide}! Gagal merebut, poin tetap milik ${ownerName}.`,
        tone: 'bad',
      });
      scheduleTransition(() => {
        finishRound(boardPot, originalTeam, `${ownerName} Mempertahankan Poin!`);
      }, 950);
      return;
    }

    const isLeftTurn = mode === 'solo' || activeTeam === 'A';
    const currentTeamStrikes = isLeftTurn ? leftStrikes : rightStrikes;
    const nextStrikes = Math.min(3, currentTeamStrikes + 1);
    if (isLeftTurn) {
      setLeftStrikes(nextStrikes);
    } else {
      setRightStrikes(nextStrikes);
    }
    triggerStrikeVisual(nextStrikes);

    if (nextStrikes >= 3) {
      if (mode === 'solo') {
        setFeedback({ text: 'Tiga tanda X! Ronde berakhir.', tone: 'bad' });
        scheduleTransition(() => {
          finishRound(boardPot, 'A', boardPot > 0 ? 'Skor Ronde Diamankan' : 'Ronde Berakhir');
        }, 950);
      } else {
        // Enter Steal Phase: opposing side gets exactly 1 chance (max 1 X)
        const stealer: TeamKey = activeTeam === 'A' ? 'B' : 'A';
        setOriginalTeam(activeTeam);
        setActiveTeam(stealer);
        setPhase('STEAL_PHASE');
        scheduleTransition(() => playStealAlert(), 420);
        setFeedback({
          text: `3 tanda X di ${isLeftTurn ? 'Kiri' : 'Kanan'}! Kesempatan REBUT POIN untuk ${
            stealer === 'A' ? safeTeamA : safeTeamB
          } (maks. 1 X).`,
          tone: 'info',
        });
      }
    } else {
      setFeedback({
        text: `Bukan jawaban survei! Strike ${isLeftTurn ? 'Kiri' : 'Kanan'} ${nextStrikes}/3`,
        tone: 'bad',
      });
    }
  };

  // Host Mode controls
  const toggleHostRow = useCallback(
    (idx: number) => {
      if (!currentQuestion || idx < 0 || idx >= currentQuestion.answers.length) return;
      const willReveal = !revealed[idx];
      const next = revealed.map((r, i) => (i === idx ? willReveal : r));
      setRevealed(next);
      if (willReveal) {
        setLastRevealedIndex(idx);
        playCorrectChime(idx === 0);
        const mult = currentMultiplier.value;
        const pts = currentQuestion.answers[idx].points;
        const ptsLabel = mult > 1 ? `+${pts} × ${mult} = +${pts * mult}` : `+${pts}`;
        setFeedback({
          text: `Terbuka: #${idx + 1} ${currentQuestion.answers[idx].text} (${ptsLabel})`,
          tone: 'good',
        });
      } else {
        playClick();
      }
    },
    [currentQuestion, revealed, currentMultiplier.value]
  );

  const handleHostStrikeSide = useCallback(
    (side: TeamKey) => {
      if (side === 'A') {
        const maxLeft = rightStrikes >= 3 ? 1 : 3;
        const next = leftStrikes >= maxLeft ? maxLeft : leftStrikes + 1;
        setLeftStrikes(next);
        if (next >= 3 && rightStrikes > 1) {
          setRightStrikes(1);
        }
        triggerStrikeVisual(next);
        setFeedback({
          text:
            maxLeft === 1
              ? `Strike X Kiri (${next}/1) — Kanan sudah 3 X!`
              : `Strike X Kiri (${next}/3)`,
          tone: 'bad',
        });
      } else {
        const maxRight = leftStrikes >= 3 ? 1 : 3;
        const next = rightStrikes >= maxRight ? maxRight : rightStrikes + 1;
        setRightStrikes(next);
        if (next >= 3 && leftStrikes > 1) {
          setLeftStrikes(1);
        }
        triggerStrikeVisual(next);
        setFeedback({
          text:
            maxRight === 1
              ? `Strike X Kanan (${next}/1) — Kiri sudah 3 X!`
              : `Strike X Kanan (${next}/3)`,
          tone: 'bad',
        });
      }
    },
    [leftStrikes, rightStrikes, triggerStrikeVisual]
  );

  const handleHostResetStrikes = useCallback(() => {
    playClick();
    setLeftStrikes(0);
    setRightStrikes(0);
    setFeedback({ text: 'Semua tanda X dibersihkan.', tone: 'info' });
  }, []);

  const handleHostRevealAll = useCallback(() => {
    if (!currentQuestion) return;
    playCorrectChime(false);
    setRevealed(currentQuestion.answers.map(() => true));
    setFeedback({ text: 'Semua jawaban dibuka.', tone: 'info' });
  }, [currentQuestion]);

  const handleHostAwardPot = useCallback(
    (team: TeamKey) => {
      if (!currentQuestion) return;
      const teamLabel = team === 'A' ? safeTeamA : safeTeamB;
      finishRound(boardPot, team, `Poin Diberikan ke ${teamLabel}`);
    },
    [currentQuestion, boardPot, safeTeamA, safeTeamB, finishRound]
  );

  // Keyboard shortcuts for Host Mode
  useEffect(() => {
    if (mode !== 'host' || phase !== 'PLAYING' || showEditor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key >= '1' && e.key <= '8') {
        const idx = parseInt(e.key, 10) - 1;
        toggleHostRow(idx);
      } else if (e.key.toLowerCase() === 'q') {
        handleHostStrikeSide('A');
      } else if (e.key.toLowerCase() === 'e') {
        handleHostStrikeSide('B');
      } else if (e.key.toLowerCase() === 'x') {
        handleHostStrikeSide(activeTeam);
      } else if (e.key.toLowerCase() === 'r') {
        handleHostResetStrikes();
      } else if (e.key.toLowerCase() === 'a') {
        handleHostAwardPot('A');
      } else if (e.key.toLowerCase() === 'b') {
        handleHostAwardPot('B');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    phase,
    showEditor,
    activeTeam,
    toggleHostRow,
    handleHostStrikeSide,
    handleHostResetStrikes,
    handleHostAwardPot,
  ]);

  const handleSaveQuestion = (saved: SurveyQuestion, isEditing: boolean) => {
    if (isEditing) {
      setQuestions((prev) => prev.map((q) => (q.id === saved.id ? saved : q)));
      // Sync active deck if editing a question already in play
      const isCurrent = deck[roundIndex]?.id === saved.id;
      setDeck((prev) => prev.map((q) => (q.id === saved.id ? saved : q)));
      if (isCurrent) {
        setRevealed((prev) => saved.answers.map((_, i) => prev[i] ?? false));
      }
      playCorrectChime(false);
    } else {
      setQuestions((prev) => [saved, ...prev]);
      playCorrectChime(false);
    }
  };

  const handleDeleteQuestion = (id: string) => {
    setQuestions((prev) => (prev.length > 1 ? prev.filter((q) => q.id !== id) : prev));
    playClick();
  };

  const handleResetDefaultQuestions = () => {
    setQuestions(BUILT_IN_QUESTIONS);
    playClick();
  };

  const handleGoHome = () => {
    clearPendingTransition();
    playClick();
    setPhase('TITLE_MENU');
    setFeedback(null);
  };

  const canEnterFastMoney =
    mode === 'solo'
      ? teamAScore >= FAST_MONEY_THRESHOLD
      : teamAScore >= FAST_MONEY_THRESHOLD || teamBScore >= FAST_MONEY_THRESHOLD;

  const fastMoneyQualifierName = useMemo(() => {
    if (mode === 'solo') return 'KAMU';
    if (teamAScore >= FAST_MONEY_THRESHOLD && teamBScore >= FAST_MONEY_THRESHOLD) {
      return teamBScore > teamAScore ? safeTeamB : safeTeamA;
    }
    if (teamAScore >= FAST_MONEY_THRESHOLD) return safeTeamA;
    if (teamBScore >= FAST_MONEY_THRESHOLD) return safeTeamB;
    return '';
  }, [mode, teamAScore, teamBScore, safeTeamA, safeTeamB]);

  const startFastMoney = useCallback(() => {
    clearPendingTransition();
    playRoundWinFanfare();
    const usedIds = new Set(deck.map((q) => q.id));
    const fresh = shuffleQuestions(questions.filter((q) => !usedIds.has(q.id)));
    const fallback = shuffleQuestions(questions.filter((q) => usedIds.has(q.id)));
    const chosen = [...fresh, ...fallback].slice(0, 5);
    setFastMoneyQuestions(chosen);
    setFastMoneyTeamName(fastMoneyQualifierName || (mode === 'solo' ? 'KAMU' : safeTeamA));
    setPhase('FAST_MONEY');
  }, [clearPendingTransition, deck, questions, fastMoneyQualifierName, mode, safeTeamA]);

  const handleFastMoneyJackpot = useCallback(
    (bonusPoints: number) => {
      if (mode === 'solo') {
        const nextTotal = teamAScore + bonusPoints;
        setTeamAScore(nextTotal);
        updateHighScoreIfNeeded(nextTotal);
      } else if (fastMoneyTeamName === safeTeamB) {
        setTeamBScore((s) => s + bonusPoints);
      } else {
        setTeamAScore((s) => s + bonusPoints);
      }
    },
    [mode, teamAScore, fastMoneyTeamName, safeTeamB, updateHighScoreIfNeeded]
  );

  const totalPoolSize = questions.length;

  return (
    <div className="studio-backdrop min-h-screen flex flex-col text-slate-100">
      {/* Compact single-row top bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={handleGoHome}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-white hover:text-[#ffe600] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Survei 100
        </button>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {phase !== 'TITLE_MENU' && phase !== 'FAST_MONEY' && (
            <span className="hidden sm:inline text-xs font-medium text-slate-300 tabular-nums whitespace-nowrap">
              Ronde {roundIndex + 1} / {deck.length}
            </span>
          )}
          {phase === 'FAST_MONEY' && (
            <span className="hidden sm:inline text-xs font-semibold text-[#ffe600] whitespace-nowrap">
              Fast Money
            </span>
          )}
          {phase !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={handleGoHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playClick();
              setShowEditor(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Bank Soal ({totalPoolSize})</span>
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
            title={muted ? 'Nyalakan suara' : 'Matikan suara'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-8 pt-1 flex flex-col justify-center gap-5">
        {phase === 'TITLE_MENU' ? (
          <div className="flex flex-col items-center gap-6">
            {/* Title Hero */}
            <div className="text-center max-w-2xl">
              <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
                Tebak Jawaban Survei Teratas
              </h1>
              <p className="text-sm sm:text-base text-slate-300 mt-2">
                Papan LED klasik untuk main sendiri, duel dua tim dengan rebut poin, atau jadi pembawa acara.
              </p>
            </div>

            {/* Live Iconic Classic Board Preview reproducing the user's attached image */}
            <div className="w-full max-w-3xl">
              <LedBoard
                answers={CLASSIC_PREVIEW_QUESTION.answers}
                revealed={CLASSIC_PREVIEW_QUESTION.answers.map(() => true)}
                leftStrikes={3}
                rightStrikes={1}
                totalPoints={56}
                leftScore={null}
                leftLabel=""
                rightScore={56}
                rightLabel=""
                topScore={null}
                isPreview
              />
            </div>

            {/* Clean Streamlined Setup Control Panel */}
            <div className="w-full max-w-2xl rounded-xl bg-[#09152a]/90 border border-white/10 p-5 sm:p-6 space-y-4 shadow-xl">
              {/* Mode selector segmented buttons */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#040a16] border border-white/10 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setMode('solo');
                    }}
                    className={`px-3 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'solo'
                        ? 'bg-[#0066ff] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Solo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setMode('team');
                    }}
                    className={`px-3 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'team'
                        ? 'bg-[#0066ff] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    2 Tim
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setMode('host');
                    }}
                    className={`px-3 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'host'
                        ? 'bg-[#0066ff] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Host Acara
                  </button>
                </div>

                {/* Round selector */}
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#040a16] border border-white/10 shrink-0 justify-center">
                  {[3, 5, 7, 10].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        playClick();
                        setRoundCount(cnt);
                      }}
                      className={`px-2.5 py-2 rounded-md text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                        roundCount === cnt
                          ? 'bg-white/15 text-[#ffe600]'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {cnt}R
                    </button>
                  ))}
                </div>
              </div>

              {/* Team names input when 2 Tim or Host mode selected */}
              {mode !== 'solo' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Nama Tim Kiri</label>
                    <input
                      type="text"
                      value={teamAName}
                      maxLength={12}
                      onChange={(e) => setTeamAName(e.target.value)}
                      className="w-full rounded-lg bg-[#040a16] border border-white/12 px-3 py-2 text-sm font-semibold uppercase text-white focus:outline-none focus:border-[#ffe600]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Nama Tim Kanan</label>
                    <input
                      type="text"
                      value={teamBName}
                      maxLength={12}
                      onChange={(e) => setTeamBName(e.target.value)}
                      className="w-full rounded-lg bg-[#040a16] border border-white/12 px-3 py-2 text-sm font-semibold uppercase text-white focus:outline-none focus:border-[#ffe600]"
                    />
                  </div>
                </div>
              )}

              {/* Bottom options & CTA */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                <div className="space-y-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeClassicFirst}
                      onChange={(e) => setIncludeClassicFirst(e.target.checked)}
                      className="accent-[#ffe600] w-3.5 h-3.5 rounded"
                    />
                    Mulai dengan ronde klasik (gambar papan)
                  </label>
                  <p className="text-xs text-slate-400">
                    R1–2 Single · R3 Double · R4–5 Triple · R6+ Acak · ≥300 poin: Fast Money
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm sm:text-base font-bold hover:bg-[#ffed47] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_24px_rgba(255,230,0,0.28)]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Mulai Bermain
                </button>
              </div>
            </div>
          </div>
        ) : phase === 'FAST_MONEY' ? (
          <FastMoneyGame
            questions={fastMoneyQuestions}
            teamName={fastMoneyTeamName}
            mode={mode}
            onFinishJackpot={handleFastMoneyJackpot}
            onRestartGame={startGame}
            onBackToMenu={handleGoHome}
          />
        ) : (
          /* ACTIVE PLAY VIEW */
          currentQuestion && (
            <div className="flex flex-col gap-4">
              {/* Survey Question Header */}
              <div className="text-center max-w-3xl mx-auto px-2">
                <p className="text-xs font-medium text-slate-400 tabular-nums">
                  <span className={currentMultiplier.value > 1 ? 'text-[#ffe600] font-semibold' : 'text-slate-200'}>
                    {currentMultiplier.label} ({currentMultiplier.value}×)
                  </span>
                  <span aria-hidden="true"> · </span>
                  {currentQuestion.answers.length} jawaban
                  <span aria-hidden="true"> · </span>
                  {mode === 'solo'
                    ? `Strike ${leftStrikes}/3`
                    : `X Kiri ${leftStrikes}/${rightStrikes >= 3 ? 1 : 3} · X Kanan ${rightStrikes}/${leftStrikes >= 3 ? 1 : 3}`}
                  {phase === 'STEAL_PHASE' && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="text-[#ffe600] font-semibold">Rebut Poin</span>
                    </>
                  )}
                </p>
                <h2 className="font-display text-xl sm:text-2xl md:text-[28px] font-bold leading-snug text-white mt-1 [text-wrap:balance]">
                  {currentQuestion.question}
                </h2>
              </div>

              {/* Iconic Classic Blue LED Board */}
              <div className="w-full">
                <LedBoard
                  answers={currentQuestion.answers}
                  revealed={revealed}
                  leftStrikes={leftStrikes}
                  rightStrikes={rightStrikes}
                  totalPoints={boardPot}
                  leftScore={teamAScore}
                  leftLabel={mode === 'solo' ? 'SKOR' : safeTeamA}
                  leftActive={mode !== 'solo' && activeTeam === 'A'}
                  rightScore={mode === 'solo' ? highScore : teamBScore}
                  rightLabel={mode === 'solo' ? 'REKOR' : safeTeamB}
                  rightActive={mode !== 'solo' && activeTeam === 'B'}
                  topScore={boardPot}
                  topLabel={currentMultiplier.value > 1 ? `POT ×${currentMultiplier.value}` : 'POT'}
                  interactiveRows={mode === 'host'}
                  onRowClick={mode === 'host' ? toggleHostRow : undefined}
                  onLeftClick={
                    mode !== 'solo'
                      ? () => {
                          playClick();
                          setActiveTeam('A');
                        }
                      : undefined
                  }
                  onRightClick={
                    mode !== 'solo'
                      ? () => {
                          playClick();
                          setActiveTeam('B');
                        }
                      : undefined
                  }
                  shakeKey={shakeKey}
                  strikeFlashKey={strikeFlashKey}
                  strikeFlashCount={strikeFlashCount}
                  lastRevealedIndex={lastRevealedIndex}
                />
              </div>

              {/* Controls Dock */}
              {mode !== 'host' ? (
                <div className="w-full max-w-2xl mx-auto space-y-2.5">
                  <form onSubmit={handleGuessSubmit} className="flex items-stretch gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={guess}
                      onChange={(e) => setGuess(e.target.value)}
                      disabled={phase !== 'PLAYING' && phase !== 'STEAL_PHASE'}
                      placeholder={
                        phase === 'STEAL_PHASE'
                          ? `${activeTeam === 'A' ? safeTeamA : safeTeamB}: Masukkan 1 tebakan rebut poin...`
                          : mode === 'team'
                          ? `${activeTeam === 'A' ? safeTeamA : safeTeamB}: Ketik jawabanmu...`
                          : 'Ketik jawaban survei...'
                      }
                      className="flex-1 min-w-0 rounded-lg bg-[#09152a] border border-white/20 px-4 py-3 text-base text-white placeholder-slate-400 focus:outline-none focus:border-[#ffe600] focus:ring-1 focus:ring-[#ffe600]"
                    />
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm sm:text-base font-bold hover:bg-[#ffed47] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Tebak
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <p
                      className={`text-xs sm:text-sm font-medium ${
                        feedback?.tone === 'good'
                          ? 'text-[#ffe600]'
                          : feedback?.tone === 'bad'
                          ? 'text-rose-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {feedback?.text || ''}
                    </p>

                    <div className="flex items-center gap-2 ml-auto">
                      {mode === 'team' && phase === 'PLAYING' && (
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            const next: TeamKey = activeTeam === 'A' ? 'B' : 'A';
                            setActiveTeam(next);
                            setFeedback({
                              text: `Giliran dipindah ke ${next === 'A' ? safeTeamA : safeTeamB}.`,
                              tone: 'info',
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Users className="w-3.5 h-3.5" />
                          Ganti Tim
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          finishRound(
                            boardPot,
                            mode === 'solo' ? 'A' : activeTeam,
                            mode === 'solo'
                              ? 'Ronde Diakhiri'
                              : `Poin untuk ${activeTeam === 'A' ? safeTeamA : safeTeamB}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                        Akhiri Ronde
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* HOST / MC LIVE EVENT CONTROL PANEL */
                <div className="w-full rounded-xl bg-[#09152a]/92 border border-white/12 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`text-xs sm:text-sm font-medium ${
                        feedback?.tone === 'good'
                          ? 'text-[#ffe600]'
                          : feedback?.tone === 'bad'
                          ? 'text-rose-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {feedback?.text || 'Mode Host aktif'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowHostKey((s) => !s)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {showHostKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {showHostKey ? 'Sembunyikan Kunci' : 'Lihat Kunci Host'}
                    </button>
                  </div>

                  {/* Quick Reveal Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {currentQuestion.answers.map((ans, idx) => {
                      const isRev = revealed[idx];
                      return (
                        <button
                          key={ans.text}
                          type="button"
                          onClick={() => toggleHostRow(idx)}
                          className={`px-3 py-2 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                            isRev
                              ? 'bg-[#ffe600]/20 border-[#ffe600]/60 text-[#ffe600]'
                              : 'bg-[#040a16] border-white/12 text-slate-200 hover:border-[#ffe600]/60'
                          }`}
                        >
                          {idx + 1}. {isRev || showHostKey ? `${ans.text} (${ans.points})` : 'Buka Baris'}
                        </button>
                      );
                    })}
                  </div>

                  {/* Primary Host Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleHostStrikeSide('A')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs sm:text-sm font-bold hover:bg-rose-500 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <XIcon className="w-4 h-4" />
                        X Kiri ({leftStrikes}/{rightStrikes >= 3 ? 1 : 3})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleHostStrikeSide('B')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs sm:text-sm font-bold hover:bg-rose-500 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <XIcon className="w-4 h-4" />
                        X Kanan ({rightStrikes}/{leftStrikes >= 3 ? 1 : 3})
                      </button>
                      <button
                        type="button"
                        onClick={handleHostResetStrikes}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 text-slate-200 text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset X
                      </button>
                      {!allRevealed && (
                        <button
                          type="button"
                          onClick={handleHostRevealAll}
                          className="px-3 py-2 rounded-lg bg-white/8 text-slate-200 text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Buka Semua
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canEnterFastMoney && (
                        <button
                          type="button"
                          onClick={startFastMoney}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-[#050e1d] text-xs font-bold hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Fast Money
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleHostAwardPot('A')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0066ff] text-white text-xs font-semibold hover:bg-[#1a75ff] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Award className="w-3.5 h-3.5" />
                        Beri ke {safeTeamA}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleHostAwardPot('B')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#ffe600] text-[#050e1d] text-xs font-bold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Award className="w-3.5 h-3.5" />
                        Beri ke {safeTeamB}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        )}
      </main>

      {/* Round Summary / Game Over Modal */}
      {(phase === 'ROUND_SUMMARY' || phase === 'GAME_OVER') && currentQuestion && (
        <RoundSummary
          mode={mode}
          isGameOver={phase === 'GAME_OVER'}
          roundNumber={roundIndex + 1}
          totalRounds={deck.length}
          multiplierLabel={currentMultiplier.label}
          multiplierValue={currentMultiplier.value}
          question={currentQuestion}
          revealed={revealed}
          roundPointsAwarded={roundPointsAwarded}
          roundWinnerLabel={roundWinnerLabel}
          teamAName={safeTeamA}
          teamBName={safeTeamB}
          teamAScore={teamAScore}
          teamBScore={teamBScore}
          highScore={highScore}
          isNewRecord={isNewRecord}
          canEnterFastMoney={canEnterFastMoney}
          fastMoneyQualifierName={fastMoneyQualifierName}
          onStartFastMoney={startFastMoney}
          onNext={handleNextRound}
          onRestart={startGame}
          onBackToMenu={handleGoHome}
        />
      )}

      {/* Editable Question Bank Modal */}
      {showEditor && (
        <QuestionEditor
          questions={questions}
          onSave={handleSaveQuestion}
          onDelete={handleDeleteQuestion}
          onResetDefaults={handleResetDefaultQuestions}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}
