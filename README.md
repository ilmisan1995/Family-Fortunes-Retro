# Family Fortunes

Game kuis papan LED biru klasik bergaya Family Fortunes / Famili 100 dalam bahasa Indonesia.

## Aset Font & Papan (Board)

- **Font LED Dot-Matrix (5×7)**
  - File font installable (`.ttf`): `public/assets/font/Survei100LED.ttf` (siap pakai di Windows/Mac/Figma/Photoshop)
  - Generator `.ttf`: `scripts/generate-led-ttf.ts`
  - Kode TypeScript: `src/lib/ledFont.ts`
  - Export JSON: `public/assets/font/led-font-5x7.json` (berisi seluruh glyph `A–Z`, `0–9`, tanda baca, garis kosong, dan pola **X** besar)
  - Font UI studio (via Google Fonts di `index.html`): `Chakra Petch`, `Plus Jakarta Sans`, `JetBrains Mono`
- **Papan LED Klasik (Board)**
  - Papan utama: `src/components/LedBoard.tsx` (1–8 jawaban acak, skor 3 digit, 3× **X** kiri / 1× **X** kanan atau sebaliknya)
  - Papan Fast Money: `src/components/FastMoneyBoard.tsx` (2 kolom, timer 20d/25d, target 200 poin)
  - Gambar papan kosong (blank): `public/assets/board/classic-blue-board-blank.png` & `public/assets/board/classic-blue-board-blank.svg`
  - Generator papan kosong: `scripts/generate-blank-board.ts`
  - Gambar papan referensi: `public/assets/board/classic-blue-board.jpg`

## Fitur Utama

- **Mode Permainan**: Solo, 2 Tim (dengan fase Rebut Poin), dan Host Acara (pintasan `1–8`, `Q`/`E`, `R`, `A`, `B`).
- **Pengali Poin per Ronde**: Ronde 1–2 Single (1×), Ronde 3 Double (2×), Ronde 4–5 Triple (3×), Ronde 6 dst. Acak.
- **Jumlah Jawaban Acak**: Setiap ronde menampilkan 1–8 jawaban secara acak.
- **Aturan X**: Kiri 3× X / Kanan 1× X (atau sebaliknya).
- **Babak Fast Money**: Terbuka otomatis saat mencapai 300 poin atau lebih di Main Round.
- **Edit Soal & Jawaban**: Tambah, edit, dan hapus soal (1–8 jawaban, poin, sinonim) tanpa kategori langsung di menu Bank Soal.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```
