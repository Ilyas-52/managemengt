'use client';

import { BookOpen, FileSpreadsheet } from 'lucide-react';

interface TheoryRegistersPanelProps {
  registerBookCount: number;
  onOpenBookModal: () => void;
  onOpenRegisterModal: () => void;
}

export function TheoryRegistersPanel({
  registerBookCount,
  onOpenBookModal,
  onOpenRegisterModal,
}: TheoryRegistersPanelProps) {
  return (
    <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div>
        <h2 className="text-lg font-black text-slate-900">السجلات</h2>
        <p className="text-xs font-bold text-slate-400">
          سجل المؤسسة وسجل التكوين في بلاصة وحدة.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onOpenBookModal}
          className="h-12 px-4 rounded-xl bg-amber-50 border border-amber-200 text-slate-900 text-xs font-black flex items-center justify-center gap-2 hover:bg-amber-100"
        >
          <BookOpen size={16} /> سجل المؤسسة ({registerBookCount}/5)
        </button>

        <button
          type="button"
          onClick={onOpenRegisterModal}
          className="h-12 px-4 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-center gap-2 hover:bg-slate-800"
        >
          <FileSpreadsheet size={16} /> سجل التكوين
        </button>
      </div>
    </div>
  );
}