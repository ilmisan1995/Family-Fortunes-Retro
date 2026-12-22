import React, { useEffect, useRef, useState } from 'react';
import { GIANT_X_PATTERN, GLYPH_DASH_CHAR, getGlyph } from '../lib/ledFont';
import type { SurveyAnswer } from '../lib/questions';

interface LedDigitPanelProps {
  value: number | null;
  label?: string;
  active?: boolean;
  dimColor?: string;
  onClick?: () => void;
  title?: string;
  className?: string;
}

/**
 * 3-slot recessed black LED numeric score display matching the top/left/right
 * numeric boxes on the classic Family Fortunes blue housing.
 */
export const LedDigitPanel: React.FC<LedDigitPanelProps> = ({
  value,
  label,
  active = false,
  onClick,
  title,
  className = '',
}) => {
  const digits =
    value === null
      ? [' ', ' ', ' ']
      : (() => {
          const rounded = Math.max(0, Math.round(value));
          const str = String(rounded);
          return str.length > 3 ? str.slice(-4).split('') : str.padStart(3, ' ').split('');
        })();

  return (
    <div
      className={`flex flex-col items-center gap-1 select-none ${onClick ? 'cursor-pointer group' : ''} ${className}`}
      onClick={onClick}
      title={title}
    >
      <div
        className={`flex items-center gap-[3px] p-[4px] rounded-[4px] bg-[#04060b] transition-shadow duration-150 ${
          active
            ? 'ring-2 ring-[#ffe600] shadow-[0_0_20px_rgba(255,230,0,0.45),inset_0_2px_6px_rgba(0,0,0,0.95)]'
            : 'shadow-[inset_0_3px_8px_rgba(0,0,0,0.95),0_1px_0_rgba(170,218,255,0.52)] border border-[#0b1930]'
        }`}
      >
        {digits.map((ch, idx) => (
          <LedSingleDigit key={idx} char={ch} />
        ))}
      </div>
      {label && (
        <span
          className={`text-[11px] font-semibold tracking-wider leading-none truncate max-w-[116px] px-1 transition-colors ${
            active
              ? 'text-[#ffe600] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
              : 'text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]'
          }`}
        >
          {label}
        </span>
      )}
    </div>
  );
};

const LedSingleDigit: React.FC<{ char: string }> = ({ char }) => {
  const glyph = getGlyph(char);
  return (
    <div className="led-digit-slot rounded-[2px] w-[24px] h-[34px] sm:w-[32px] sm:h-[44px] md:w-[38px] md:h-[52px] lg:w-[44px] lg:h-[60px] flex items-center justify-center p-[3px] sm:p-[4px]">
      <svg viewBox="0 0 50 70" className="w-full h-full overflow-visible" aria-hidden="true">
        {glyph.map((rowStr, r) =>
          rowStr.split('').map((bit, c) => {
            const cx = c * 10 + 5;
            const cy = r * 10 + 5;
            if (bit === '1') {
              return (
                <g key={`${r}-${c}`}>
                  <circle cx={cx} cy={cy} r={4.1} fill="rgba(255,230,0,0.28)" />
                  <circle cx={cx} cy={cy} r={3.65} fill="#ffe600" />
                  <circle cx={cx - 0.8} cy={cy - 0.8} r={1.2} fill="#fffad1" opacity={0.85} />
                </g>
              );
            }
            return (
              <circle
                key={`${r}-${c}`}
                cx={cx}
                cy={cy}
                r={3.2}
                fill="rgba(255,255,255,0.032)"
              />
            );
          })
        )}
      </svg>
    </div>
  );
};

interface LedBoardProps {
  answers: SurveyAnswer[];
  revealed: boolean[];
  leftStrikes: number; // 0..3
  rightStrikes: number; // 0..3
  totalPoints: number;
  leftScore: number | null;
  leftLabel: string;
  leftActive?: boolean;
  rightScore: number | null;
  rightLabel: string;
  rightActive?: boolean;
  topScore: number | null;
  topLabel?: string;
  interactiveRows?: boolean;
  onRowClick?: (index: number) => void;
  onLeftClick?: () => void;
  onRightClick?: () => void;
  shakeKey?: number;
  strikeFlashKey?: number;
  strikeFlashCount?: number;
  isPreview?: boolean;
  lastRevealedIndex?: number | null;
  showAllHint?: boolean;
}

const GRID_COLS = 26;
const GRID_ROWS = 12;
const MAX_ANSWERS = 8;
const MAX_ANSWER_CHARS = 15;

export const LedBoard: React.FC<LedBoardProps> = ({
  answers,
  revealed,
  leftStrikes,
  rightStrikes,
  totalPoints,
  leftScore,
  leftLabel,
  leftActive = false,
  rightScore,
  rightLabel,
  rightActive = false,
  topScore,
  topLabel = 'POT',
  interactiveRows = false,
  onRowClick,
  onLeftClick,
  onRightClick,
  shakeKey = 0,
  strikeFlashKey = 0,
  strikeFlashCount = 1,
  isPreview = false,
  lastRevealedIndex = null,
}) => {
  const visibleAnswers = answers.slice(0, MAX_ANSWERS);
  const startRow = Math.max(1, Math.floor((MAX_ANSWERS - visibleAnswers.length) / 2) + 1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const [showStrikeOverlay, setShowStrikeOverlay] = useState(false);

  // Track left-to-right reveal progress per answer row (0..1)
  const revealAnimRef = useRef<number[]>(answers.map((_, i) => (revealed[i] ? 1 : 0)));
  const animStartTimesRef = useRef<number[]>(answers.map(() => 0));
  const prevRevealedRef = useRef<boolean[]>(revealed);
  const rafRef = useRef<number | null>(null);

  // Trigger transient giant X overlay on wrong answer
  useEffect(() => {
    if (strikeFlashKey <= 0) return;
    setShowStrikeOverlay(true);
    const t = window.setTimeout(() => setShowStrikeOverlay(false), 900);
    return () => window.clearTimeout(t);
  }, [strikeFlashKey]);

  // Reset reveal progress whenever answers list changes (new round)
  const answersKey = answers.map((a) => a.text).join('|');
  useEffect(() => {
    revealAnimRef.current = answers.map((_, i) => (revealed[i] ? 1 : 0));
    animStartTimesRef.current = answers.map(() => 0);
    prevRevealedRef.current = [...revealed];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answersKey]);

  // Detect newly revealed rows to animate them left-to-right like the classic LED sweep
  useEffect(() => {
    const now = performance.now();
    for (let i = 0; i < answers.length; i++) {
      if (revealed[i] && !prevRevealedRef.current[i]) {
        animStartTimesRef.current[i] = now;
        revealAnimRef.current[i] = 0;
      } else if (!revealed[i] && prevRevealedRef.current[i]) {
        animStartTimesRef.current[i] = 0;
        revealAnimRef.current[i] = 0;
      }
    }
    prevRevealedRef.current = [...revealed];
  }, [revealed, answers.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const width = rect.width;
      const height = rect.height;

      // Deep matte black backing
      ctx.fillStyle = '#020305';
      ctx.fillRect(0, 0, width, height);

      const cellW = width / GRID_COLS;
      const cellH = height / GRID_ROWS;
      const dotGapX = cellW / 5;
      const dotGapY = cellH / 7;
      const dotR = Math.max(0.85, Math.min(dotGapX, dotGapY) * 0.42);

      // Draw subtle physical LED module tile seams (matching the photo's dark grid squares)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.085)';
      ctx.lineWidth = Math.max(0.75, Math.min(cellW, cellH) * 0.032);
      for (let c = 0; c <= GRID_COLS; c++) {
        const x = Math.round(c * cellW) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let r = 0; r <= GRID_ROWS; r++) {
        const y = Math.round(r * cellH) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Highlight hovered row in interactive/Host mode
      if (interactiveRows && hoveredRow !== null && hoveredRow >= 0 && hoveredRow < visibleAnswers.length) {
        const gy = (startRow + hoveredRow) * cellH;
        ctx.fillStyle = 'rgba(255, 230, 0, 0.08)';
        ctx.fillRect(cellW * 2.5, gy, cellW * 20.5, cellH);
        ctx.strokeStyle = 'rgba(255, 230, 0, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cellW * 2.5 + 1, gy + 1, cellW * 20.5 - 2, cellH - 2);
      }

      // Highlight recently revealed row briefly with warm glow
      let anyAnimating = false;
      const sweepDuration = prefersReduced ? 1 : 460;

      for (let i = 0; i < visibleAnswers.length; i++) {
        if (revealed[i]) {
          if (animStartTimesRef.current[i] > 0 && revealAnimRef.current[i] < 1) {
            const elapsed = now - animStartTimesRef.current[i];
            const progress = Math.min(1, elapsed / sweepDuration);
            revealAnimRef.current[i] = progress;
            if (progress < 1) {
              anyAnimating = true;
            }
            // Subtle incandescent sweep wash
            if (progress < 1) {
              const rowY = (startRow + i) * cellH;
              ctx.fillStyle = `rgba(255, 230, 0, ${(1 - progress) * 0.14})`;
              ctx.fillRect(cellW * 5, rowY, cellW * MAX_ANSWER_CHARS * progress, cellH);
            }
          } else {
            revealAnimRef.current[i] = 1;
          }
        }
      }

      // Helper to render a single 5x7 dot-matrix character cell
      const drawCharCell = (
        gridCol: number,
        gridRow: number,
        glyph: string[],
        color = '#ffe600',
        glowAlpha = 0.34,
        alpha = 1
      ) => {
        const originX = gridCol * cellW + cellW * 0.08;
        const originY = gridRow * cellH + cellH * 0.08;
        const innerW = cellW * 0.84;
        const innerH = cellH * 0.84;
        const stepX = innerW / 5;
        const stepY = innerH / 7;
        const r = Math.max(0.7, Math.min(stepX, stepY) * 0.43);

        ctx.save();
        ctx.globalAlpha = alpha;

        // Soft LED bloom behind character
        for (let py = 0; py < 7; py++) {
          const line = glyph[py];
          for (let px = 0; px < 5; px++) {
            if (line[px] === '1') {
              const cx = originX + (px + 0.5) * stepX;
              const cy = originY + (py + 0.5) * stepY;
              ctx.fillStyle = glowAlpha > 0 ? `rgba(255, 224, 0, ${glowAlpha})` : color;
              ctx.beginPath();
              ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Crisp yellow bulb face
        ctx.fillStyle = color;
        for (let py = 0; py < 7; py++) {
          const line = glyph[py];
          for (let px = 0; px < 5; px++) {
            if (line[px] === '1') {
              const cx = originX + (px + 0.5) * stepX;
              const cy = originY + (py + 0.5) * stepY;
              ctx.beginPath();
              ctx.arc(cx, cy, r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        ctx.restore();
      };

      // Helper to render a giant flared dot-matrix X spanning 2.5 cols x 3.6 rows (matching photo!)
      const drawGiantX = (startX: number, startY: number, boxW: number, boxH: number, color = '#ffe600') => {
        const rows = GIANT_X_PATTERN.length;
        const cols = GIANT_X_PATTERN[0].length;
        const stepX = boxW / cols;
        const stepY = boxH / rows;
        const r = Math.max(0.85, Math.min(stepX, stepY) * 0.44);

        // Glow pass
        ctx.fillStyle = 'rgba(255, 224, 0, 0.25)';
        for (let py = 0; py < rows; py++) {
          const rowStr = GIANT_X_PATTERN[py];
          for (let px = 0; px < cols; px++) {
            if (rowStr[px] === '1') {
              ctx.beginPath();
              ctx.arc(startX + (px + 0.5) * stepX, startY + (py + 0.5) * stepY, r * 1.38, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Core pass
        ctx.fillStyle = color;
        for (let py = 0; py < rows; py++) {
          const rowStr = GIANT_X_PATTERN[py];
          for (let px = 0; px < cols; px++) {
            if (rowStr[px] === '1') {
              ctx.beginPath();
              ctx.arc(startX + (px + 0.5) * stepX, startY + (py + 0.5) * stepY, r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      };

      // Draw each answer row (up to 8 rows, vertically centered within rows 1..8)
      visibleAnswers.forEach((answer, idx) => {
        const gridRow = startRow + idx;
        const isRev = revealed[idx];
        const progress = isRev ? revealAnimRef.current[idx] : 0;
        const isLast = lastRevealedIndex === idx && isRev;

        // Rank number (always visible in yellow, column 3)
        drawCharCell(3, gridRow, getGlyph(String(idx + 1)), isLast ? '#fff266' : '#ffe600', 0.32);

        if (isRev) {
          const text = answer.text.toUpperCase().slice(0, MAX_ANSWER_CHARS);
          const charsToShow = Math.ceil(text.length * progress);
          for (let c = 0; c < charsToShow; c++) {
            const ch = text[c];
            if (ch !== ' ') {
              drawCharCell(
                5 + c,
                gridRow,
                getGlyph(ch),
                isLast ? '#fff266' : '#ffe600',
                isLast ? 0.42 : 0.32
              );
            }
          }

          // Points appear once sweep reaches 65%
          if (progress >= 0.65) {
            const ptsStr = String(answer.points).padStart(2, ' ');
            for (let p = 0; p < 2; p++) {
              if (ptsStr[p] !== ' ') {
                drawCharCell(
                  21 + p,
                  gridRow,
                  getGlyph(ptsStr[p]),
                  isLast ? '#fff266' : '#ffe600',
                  isLast ? 0.42 : 0.32
                );
              }
            }
          }
        } else {
          // Subtle dimmed unrevealed dot-matrix dashes
          const barLen = 10;
          for (let c = 0; c < barLen; c++) {
            drawCharCell(5 + c, gridRow, GLYPH_DASH_CHAR, '#ffe600', 0, interactiveRows ? 0.36 : 0.24);
          }
          // Subtle dim points dashes
          drawCharCell(21, gridRow, GLYPH_DASH_CHAR, '#ffe600', 0, 0.22);
          drawCharCell(22, gridRow, GLYPH_DASH_CHAR, '#ffe600', 0, 0.22);
        }
      });

      // Draw bottom TOTAL row (row 10)
      const totalWord = 'TOTAL';
      for (let c = 0; c < totalWord.length; c++) {
        drawCharCell(14 + c, 10, getGlyph(totalWord[c]), '#ffe600', 0.34);
      }
      const totalStr = String(Math.max(0, Math.min(999, totalPoints))).padStart(3, ' ');
      for (let c = 0; c < 3; c++) {
        if (totalStr[c] !== ' ') {
          drawCharCell(20 + c, 10, getGlyph(totalStr[c]), '#ffe600', 0.34);
        }
      }

      // Helper to draw 0..3 giant yellow X strikes vertically along either side lane
      const drawSideStrikes = (side: 'left' | 'right', count: number) => {
        const clamped = Math.max(0, Math.min(3, count));
        if (clamped === 0) return;

        const baseX = side === 'left' ? cellW * 0.12 : cellW * 23.12;
        const boxW = cellW * 2.75;

        if (clamped === 1) {
          drawGiantX(baseX, cellH * 4.15, boxW, cellH * 3.7);
        } else if (clamped === 2) {
          drawGiantX(baseX, cellH * 2.15, boxW, cellH * 3.25);
          drawGiantX(baseX, cellH * 6.6, boxW, cellH * 3.25);
        } else {
          // 3 stacked X marks filling the side column cleanly
          drawGiantX(baseX, cellH * 0.65, boxW, cellH * 3.15);
          drawGiantX(baseX, cellH * 4.42, boxW, cellH * 3.15);
          drawGiantX(baseX, cellH * 8.2, boxW, cellH * 3.15);
        }
      };

      drawSideStrikes('left', leftStrikes);
      drawSideStrikes('right', rightStrikes);

      // Subtle glass sheen across the entire screen
      const sheen = ctx.createLinearGradient(0, 0, width * 0.4, height);
      sheen.addColorStop(0, 'rgba(255,255,255,0.04)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, width, height);

      ctx.restore();

      if (anyAnimating) {
        rafRef.current = window.requestAnimationFrame(draw);
      }
    };

    rafRef.current = window.requestAnimationFrame(draw);

    const handleResize = () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = window.requestAnimationFrame(draw);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [answers, visibleAnswers, startRow, revealed, leftStrikes, rightStrikes, totalPoints, interactiveRows, hoveredRow, lastRevealedIndex]);

  const getRowFromPointer = (e: React.MouseEvent<HTMLCanvasElement>): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    const relX = e.clientX - rect.left;
    const gridCol = (relX / rect.width) * GRID_COLS;
    const gridRow = Math.floor((relY / rect.height) * GRID_ROWS);
    const answerIndex = gridRow - startRow;
    if (gridCol >= 2.2 && gridCol <= 23.2 && answerIndex >= 0 && answerIndex < visibleAnswers.length) {
      return answerIndex;
    }
    return null;
  };

  return (
    <div
      key={shakeKey}
      className={`classic-board-shell relative w-full rounded-[14px] p-2.5 sm:p-4 md:p-5 select-none ${
        shakeKey > 0 ? 'animate-board-shake' : ''
      }`}
    >
      {/* Top Centered 3-Digit Round Pot Slot */}
      <div className="flex justify-center mb-2 sm:mb-3 md:mb-4">
        <LedDigitPanel
          value={topScore}
          label={isPreview ? '' : topLabel}
        />
      </div>

      {/* Middle Row: Left Team Score | Central Matrix | Right Team Score */}
      <div className="flex items-center gap-2 sm:gap-4 md:gap-6">
        {/* Left Team Score Slot */}
        <div className="hidden sm:flex shrink-0 items-center justify-center">
          <LedDigitPanel
            value={leftScore}
            label={isPreview ? '' : leftLabel}
            active={leftActive}
            onClick={onLeftClick}
            title={onLeftClick ? 'Klik untuk pilih giliran' : undefined}
          />
        </div>

        {/* Central Recessed Black Dot-Matrix Board */}
        <div className="led-recess relative flex-1 rounded-[5px] overflow-hidden aspect-[26/12] min-w-0">
          <canvas
            ref={canvasRef}
            className={`w-full h-full block ${interactiveRows ? 'cursor-pointer' : ''}`}
            onMouseMove={(e) => {
              if (!interactiveRows) return;
              setHoveredRow(getRowFromPointer(e));
            }}
            onMouseLeave={() => setHoveredRow(null)}
            onClick={(e) => {
              if (!interactiveRows || !onRowClick) return;
              const idx = getRowFromPointer(e);
              if (idx !== null) onRowClick(idx);
            }}
            aria-label="Papan skor survei LED"
          />

          {/* Dramatic transient strike X banner overlay matching TV game show buzzer */}
          {showStrikeOverlay && (
            <div
              key={strikeFlashKey}
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 animate-strike-pop"
            >
              <div className="flex items-center gap-3 sm:gap-6 px-5 py-3 rounded-lg bg-[#020305]/92 border-2 border-[#ffe600] shadow-[0_0_48px_rgba(255,230,0,0.55)]">
                {Array.from({ length: Math.min(3, Math.max(1, strikeFlashCount)) }).map((_, i) => (
                  <svg
                    key={i}
                    viewBox="0 0 14 14"
                    className="w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20"
                    aria-hidden="true"
                  >
                    {GIANT_X_PATTERN.map((rowStr, r) =>
                      rowStr.split('').map((bit, c) =>
                        bit === '1' ? (
                          <circle
                            key={`${r}-${c}`}
                            cx={c + 0.5}
                            cy={r + 0.5}
                            r={0.42}
                            fill="#ffe600"
                          />
                        ) : null
                      )
                    )}
                  </svg>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Team Score Slot */}
        <div className="hidden sm:flex shrink-0 items-center justify-center">
          <LedDigitPanel
            value={rightScore}
            label={isPreview ? '' : rightLabel}
            active={rightActive}
            onClick={onRightClick}
            title={onRightClick ? 'Klik untuk pilih giliran' : undefined}
          />
        </div>
      </div>

      {/* Mobile compact score panels below the main matrix */}
      {!isPreview && (
        <div className="flex sm:hidden items-center justify-around mt-3 pt-2 border-t border-white/15">
          <LedDigitPanel
            value={leftScore}
            label={leftLabel}
            active={leftActive}
            onClick={onLeftClick}
          />
          <LedDigitPanel
            value={rightScore}
            label={rightLabel}
            active={rightActive}
            onClick={onRightClick}
          />
        </div>
      )}
    </div>
  );
};
