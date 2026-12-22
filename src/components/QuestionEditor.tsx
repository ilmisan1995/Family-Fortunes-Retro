import React, { useState } from 'react';
import { Pencil, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react';
import type { SurveyAnswer, SurveyQuestion } from '../lib/questions';

interface QuestionEditorProps {
  questions: SurveyQuestion[];
  onSave: (question: SurveyQuestion, isEditing: boolean) => void;
  onDelete: (id: string) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

interface AnswerRowDraft {
  text: string;
  points: string;
  synonyms: string;
}

const DEFAULT_POINTS = ['35', '22', '15', '10', '7', '5', '4', '2'];

function makeEmptyRows(): AnswerRowDraft[] {
  return DEFAULT_POINTS.map((pts) => ({ text: '', points: pts, synonyms: '' }));
}

function questionToRows(q: SurveyQuestion): AnswerRowDraft[] {
  return DEFAULT_POINTS.map((pts, idx) => {
    const existing = q.answers[idx];
    if (!existing) return { text: '', points: pts, synonyms: '' };
    return {
      text: existing.text,
      points: String(existing.points),
      synonyms: existing.synonyms.join(', '),
    };
  });
}

export const QuestionEditor: React.FC<QuestionEditorProps> = ({
  questions,
  onSave,
  onDelete,
  onResetDefaults,
  onClose,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [rows, setRows] = useState<AnswerRowDraft[]>(makeEmptyRows);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleRowChange = (idx: number, field: keyof AnswerRowDraft, val: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  const resetForm = () => {
    setEditingId(null);
    setQuestionText('');
    setRows(makeEmptyRows());
    setError('');
  };

  const handleStartEdit = (q: SurveyQuestion) => {
    setEditingId(q.id);
    setQuestionText(q.question);
    setRows(questionToRows(q));
    setError('');
    setNotice('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const trimmedQ = questionText.trim();
    if (trimmedQ.length < 5) {
      setError('Tulis pertanyaan minimal 5 karakter.');
      return;
    }

    const parsed: SurveyAnswer[] = rows
      .filter((r) => r.text.trim().length > 0)
      .map((r) => {
        const text = r.text.trim().toUpperCase().slice(0, 15);
        const pts = Math.max(1, Math.min(99, parseInt(r.points, 10) || 1));
        const syns = r.synonyms
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        return { text, points: pts, synonyms: syns };
      });

    if (parsed.length < 1) {
      setError('Isi minimal 1 jawaban agar pertanyaan dapat disimpan.');
      return;
    }

    parsed.sort((a, b) => b.points - a.points);

    const existing = editingId ? questions.find((q) => q.id === editingId) : undefined;
    const saved: SurveyQuestion = {
      id: editingId ?? `custom-${Date.now()}`,
      question: trimmedQ,
      category: existing?.category ?? '',
      answers: parsed.slice(0, 8),
      isCustom: existing ? existing.isCustom : true,
      isClassicReference: existing?.isClassicReference,
    };

    onSave(saved, Boolean(editingId));
    setNotice(editingId ? 'Perubahan soal berhasil disimpan.' : 'Soal baru berhasil ditambahkan.');
    resetForm();
  };

  const handleDelete = (id: string) => {
    if (questions.length <= 1) {
      setError('Minimal harus tersisa 1 soal di bank soal.');
      return;
    }
    if (editingId === id) resetForm();
    onDelete(id);
    setNotice('Soal dihapus.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Edit soal dan jawaban"
    >
      <div className="w-full max-w-2xl rounded-xl bg-[#0a162b] border border-white/12 shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="text-lg font-semibold text-white">Edit Soal & Jawaban</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[78vh] overflow-y-auto space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {editingId ? 'Edit Pertanyaan' : 'Pertanyaan Baru'}
              </label>
              <input
                type="text"
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Contoh: Makanan yang wajib ada saat ulang tahun?"
                className="w-full rounded-lg bg-[#050d1c] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#ffe600]"
              />
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-slate-400 px-1">
                <span className="col-span-1">#</span>
                <span className="col-span-5">Jawaban (maks 15 huruf)</span>
                <span className="col-span-2">Poin</span>
                <span className="col-span-4">Sinonim (pisah koma)</span>
              </div>
              {rows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <span className="col-span-1 text-xs font-mono tabular-nums text-slate-400 pl-1">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={row.text}
                    maxLength={15}
                    onChange={(e) => handleRowChange(idx, 'text', e.target.value)}
                    placeholder={`Jawaban ${idx + 1}`}
                    className="col-span-5 rounded-md bg-[#050d1c] border border-white/12 px-2.5 py-1.5 text-xs uppercase text-white placeholder-slate-600 focus:outline-none focus:border-[#ffe600]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={row.points}
                    onChange={(e) => handleRowChange(idx, 'points', e.target.value)}
                    className="col-span-2 rounded-md bg-[#050d1c] border border-white/12 px-2 py-1.5 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#ffe600]"
                  />
                  <input
                    type="text"
                    value={row.synonyms}
                    onChange={(e) => handleRowChange(idx, 'synonyms', e.target.value)}
                    placeholder="mis: kue, tart"
                    className="col-span-4 rounded-md bg-[#050d1c] border border-white/12 px-2.5 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-[#ffe600]"
                  />
                </div>
              ))}
            </div>

            {error && <p className="text-xs font-medium text-rose-300">{error}</p>}
            {notice && <p className="text-xs font-medium text-[#ffe600]">{notice}</p>}

            <div className="flex items-center justify-end gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 rounded-lg bg-white/8 text-slate-200 text-sm font-medium hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ffe600] text-[#050e1d] text-sm font-semibold hover:bg-[#ffed47] transition-colors cursor-pointer whitespace-nowrap"
              >
                {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {editingId ? 'Simpan Perubahan' : 'Simpan Soal'}
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Daftar Soal ({questions.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  onResetDefaults();
                  setNotice('Daftar soal dikembalikan ke bawaan.');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Bawaan
              </button>
            </div>

            <div className="space-y-2">
              {questions.map((q) => {
                const isEditing = editingId === q.id;
                return (
                  <div
                    key={q.id}
                    className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 ${
                      isEditing
                        ? 'bg-[#0066ff]/15 border-[#ffe600]/60'
                        : 'bg-[#050d1c] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{q.question}</p>
                      <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                        {q.answers.length} jawaban ·{' '}
                        {q.answers
                          .slice(0, 3)
                          .map((a) => `${a.text} (${a.points})`)
                          .join(', ')}
                        {q.answers.length > 3 ? '…' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(q)}
                        className="p-1.5 rounded-md text-slate-300 hover:text-[#ffe600] hover:bg-white/10 transition-colors cursor-pointer"
                        aria-label={`Edit ${q.question}`}
                        title="Edit soal"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(q.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
                        aria-label={`Hapus ${q.question}`}
                        title="Hapus soal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
