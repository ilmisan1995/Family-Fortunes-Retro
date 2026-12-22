# Family Fortunes

A classic *Family Fortunes* / *Famili 100*-style blue LED board quiz game in Indonesian.

## Font & Board Assets

- **LED Dot-Matrix Font (5×7)**
  - Installable font file (`.ttf`): `public/assets/font/Survei100LED.ttf` (ready for use in Windows/Mac/Figma/Photoshop)
  - `.ttf` generator: `scripts/generate-led-ttf.ts`
  - TypeScript code: `src/lib/ledFont.ts`
  - JSON export: `public/assets/font/led-font-5x7.json` (contains all glyphs: `A–Z`, `0–9`, punctuation, blank lines, and a large **X** pattern)
  - Studio UI fonts (via Google Fonts in `index.html`): `Chakra Petch`, `Plus Jakarta Sans`, `JetBrains Mono`
- **Classic LED Board**
  - Main board: `src/components/LedBoard.tsx` (1–8 randomized answers, 3-digit score display, 3× **X** on the left / 1× **X** on the right, or vice versa)
  - "Fast Money" board: `src/components/FastMoneyBoard.tsx` (2 columns, 20s/25s timer, 200-point target)
  - Blank board images: `public/assets/board/classic-blue-board-blank.png` & `public/assets/board/classic-blue-board-blank.svg`
  - Blank board generator: `scripts/generate-blank-board.ts`
  - Reference board image: `public/assets/board/classic-blue-board.jpg`

## Key Features

- **Game Modes**: Solo, 2-Team (including a "steal" phase), and Host Mode (with keyboard shortcuts: `1–8`, `Q`/`E`, `R`, `A`, `B`). - **Point Multiplier per Round**: Rounds 1–2: Single (1×); Round 3: Double (2×); Rounds 4–5: Triple (3×); Round 6 onwards: Randomized.
- **Randomized Number of Answers**: Each round displays between 1 and 8 answers, selected at random.
- **"X" (Strike) Rules**: 3 strikes for the left side / 1 strike for the right side (or vice versa).
- **Fast Money Round**: Automatically unlocked upon reaching a score of 300 points or more during the Main Round.
- **Edit Questions & Answers**: Add, edit, or delete questions (including 1–8 answers, point values, and synonyms)—without the need for categories—directly via the Question Bank menu.

## Running Locally

```bash
npm install
npm run dev
```
