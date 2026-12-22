import React, { useEffect, useRef } from 'react';
import { GLYPH_DASH_CHAR, getGlyph } from '../lib/ledFont';
import { LedDigitPanel } from './LedBoard';

export interface FastMoneyEntry {
  rawAnswer: string; // What the player typed
  displayText: string; // Matched survey answer or typed text (uppercase)
  points: number; // 0 if unmatched
  revealed: boolean;
}

interface FastMoneyBoardProps {
  player1Entries: FastMoneyEntry[];
  player2Entries: FastMoneyEntry[];
  timerSeconds: number | null;
  activeTurn: 1 | 2 | 'REVEAL' | 'DONE';
  teamName: string;
  hidePlayer1Text?: boolean;
  totalPoints: number;
}

const FM_COLS = 34;
const FM_ROWS = 9;
const MAX_SLOT_CHARS = 12;

/**
 * Classic blue beveled Family Fortunes Fast Money LED board showing
 * two side-by-side columns (Pemain 1 & Pemain 2) for 5 rapid-fire questions,
 * top timer/pot slot, and combined TOTAL row at the bottom.
 */
export const FastMoneyBoard: React.FC<FastMoneyBoardProps> = ({
  player1Entries,
  player2Entries,
  timerSeconds,
  activeTurn,
  teamName,
  hidePlayer1Text = false,
  totalPoints,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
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

      ctx.fillStyle = '#020305';
      ctx.fillRect(0, 0, width, height);

      const cellW = width / FM_COLS;
      const cellH = height / FM_ROWS;

      // Subtle LED tile grid seams
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = Math.max(0.65, Math.min(cellW, cellH) * 0.032);
      for (let c = 0; c <= FM_COLS; c++) {
        const x = Math.round(c * cellW) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let r = 0; r <= FM_ROWS; r++) {
        const y = Math.round(r * cellH) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Center vertical divider separating Pemain 1 and Pemain 2
      ctx.strokeStyle = 'rgba(255, 230, 0, 0.25)';
      ctx.lineWidth = 1.5;
      const midX = Math.round(17 * cellW) + 0.5;
      ctx.beginPath();
      ctx.moveTo(midX, cellH * 0.4);
      ctx.lineTo(midX, cellH * 6.6);
      ctx.stroke();

      const drawCharCell = (
        gridCol: number,
        gridRow: number,
        glyph: string[],
        color = '#ffe600',
        glowAlpha = 0.28,
        alpha = 1
      ) => {
        const originX = gridCol * cellW + cellW * 0.08;
        const originY = gridRow * cellH + cellH * 0.08;
        const innerW = cellW * 0.84;
        const innerH = cellH * 0.84;
        const stepX = innerW / 5;
        const stepY = innerH / 7;
        const r = Math.max(0.65, Math.min(stepX, stepY) * 0.43);

        ctx.save();
        ctx.globalAlpha = alpha;

        if (glowAlpha > 0) {
          ctx.fillStyle = `rgba(255, 224, 0, ${glowAlpha})`;
          for (let py = 0; py < 7; py++) {
            const line = glyph[py];
            for (let px = 0; px < 5; px++) {
              if (line[px] === '1') {
                ctx.beginPath();
                ctx.arc(originX + (px + 0.5) * stepX, originY + (py + 0.5) * stepY, r * 1.4, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

        ctx.fillStyle = color;
        for (let py = 0; py < 7; py++) {
          const line = glyph[py];
          for (let px = 0; px < 5; px++) {
            if (line[px] === '1') {
              ctx.beginPath();
              ctx.arc(originX + (px + 0.5) * stepX, originY + (py + 0.5) * stepY, r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        ctx.restore();
      };

      const drawSlot = (
        entry: FastMoneyEntry | undefined,
        row: number,
        startCol: number,
        ptsCol: number,
        masked: boolean
      ) => {
        if (!entry || (!entry.rawAnswer && !entry.revealed)) {
          for (let c = 0; c < 9; c++) {
            drawCharCell(startCol + c, row, GLYPH_DASH_CHAR, '#ffe600', 0, 0.22);
          }
          drawCharCell(ptsCol, row, GLYPH_DASH_CHAR, '#ffe600', 0, 0.2);
          drawCharCell(ptsCol + 1, row, GLYPH_DASH_CHAR, '#ffe600', 0, 0.2);
          return;
        }

        if (masked) {
          const hidden = 'TERISI';
          for (let c = 0; c < hidden.length; c++) {
            drawCharCell(startCol + c, row, getGlyph(hidden[c]), '#ffe600', 0.14, 0.55);
          }
          drawCharCell(ptsCol, row, GLYPH_DASH_CHAR, '#ffe600', 0, 0.22);
          drawCharCell(ptsCol + 1, row, GLYPH_DASH_CHAR, '#ffe600', 0, 0.22);
          return;
        }

        const label = (entry.displayText || entry.rawAnswer || '---')
          .toUpperCase()
          .slice(0, MAX_SLOT_CHARS);
        for (let c = 0; c < label.length; c++) {
          if (label[c] !== ' ') {
            drawCharCell(
              startCol + c,
              row,
              getGlyph(label[c]),
              entry.revealed && entry.points === 0 ? '#ffd27d' : '#ffe600',
              entry.revealed ? 0.3 : 0.2
            );
          }
        }

        if (entry.revealed) {
          const ptsStr = String(entry.points).padStart(2, ' ');
          for (let p = 0; p < 2; p++) {
            if (ptsStr[p] !== ' ') {
              drawCharCell(ptsCol + p, row, getGlyph(ptsStr[p]), '#ffe600', 0.32);
            }
          }
        } else {
          drawCharCell(ptsCol, row, GLYPH_DASH_CHAR, '#ffe600', 0, 0.25);
          drawCharCell(ptsCol + 1, row, GLYPH_DASH_CHAR, '#ffe600', 0, 0.25);
        }
      };

      // Draw 5 rows (rows 1..5)
      for (let i = 0; i < 5; i++) {
        const row = i + 1;
        // Left column: Pemain 1 (cols 1..12 text, cols 14..15 points)
        drawSlot(player1Entries[i], row, 1, 14, hidePlayer1Text);
        // Right column: Pemain 2 (cols 18..29 text, cols 31..32 points)
        drawSlot(player2Entries[i], row, 18, 31, false);
      }

      // Draw bottom TOTAL row (row 7)
      const totalWord = 'TOTAL';
      for (let c = 0; c < totalWord.length; c++) {
        drawCharCell(12 + c, 7, getGlyph(totalWord[c]), '#ffe600', 0.32);
      }
      const totalStr = String(Math.max(0, Math.min(999, totalPoints))).padStart(3, ' ');
      for (let c = 0; c < 3; c++) {
        if (totalStr[c] !== ' ') {
          drawCharCell(19 + c, 7, getGlyph(totalStr[c]), '#ffe600', 0.36);
        }
      }

      // Target marker on row 7 right edge
      const targetStr = '/200';
      for (let c = 0; c < targetStr.length; c++) {
        drawCharCell(23 + c, 7, getGlyph(targetStr[c]), '#ffe600', 0.14, 0.55);
      }

      ctx.restore();
    };

    draw();
    const handleResize = () => draw();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [player1Entries, player2Entries, hidePlayer1Text, totalPoints]);

  return (
    <div className="classic-board-shell relative w-full rounded-[14px] p-3 sm:p-4 md:p-5 select-none">
      {/* Top Bar: Team Name / Timer Slot / Target */}
      <div className="flex items-center justify-between gap-3 mb-3 px-1">
        <span className="text-xs font-display font-bold tracking-wide text-white/95 truncate max-w-[160px]">
          {teamName}
        </span>

        <LedDigitPanel
          value={timerSeconds !== null ? timerSeconds : totalPoints}
          label={
            timerSeconds !== null
              ? activeTurn === 1
                ? 'DETIK P1'
                : 'DETIK P2'
              : 'TOTAL FM'
          }
          active={timerSeconds !== null && timerSeconds <= 5}
        />

        <span className="text-xs font-mono font-bold text-[#ffe600] whitespace-nowrap">
          TARGET 200
        </span>
      </div>

      {/* Central Recessed Black Dot-Matrix Fast Money Grid */}
      <div className="led-recess relative w-full rounded-[5px] overflow-hidden aspect-[34/9]">
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          aria-label="Papan skor Fast Money LED"
        />
      </div>

      {/* Quiet labels under left/right columns */}
      <div className="grid grid-cols-2 mt-2 px-2 text-center text-[11px] font-semibold tracking-wider text-white/90">
        <span className={activeTurn === 1 ? 'text-[#ffe600]' : ''}>PEMAIN 1</span>
        <span className={activeTurn === 2 ? 'text-[#ffe600]' : ''}>PEMAIN 2</span>
      </div>
    </div>
  );
};
