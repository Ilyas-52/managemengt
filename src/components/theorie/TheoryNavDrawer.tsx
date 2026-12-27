'use client';

import { useState } from 'react';
import {
  Bike,
  BookOpen,
  Car,
  CheckCircle2,
  FileBarChart2,
  Menu,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';

export type TheorySection =
  | 'registration'
  | 'reports'
  | 'registers'
  | 'fleet'
  | 'moto_a_reports'
  | 'heavy_reports'
  | 'exams';

interface TheoryNavDrawerProps {
  activeSection: TheorySection;
  onSelectSection: (section: TheorySection) => void;
  agenceName: string;
  instructorName: string;
  isOpen?: boolean;
  onClose?: () => void;
}

const SECTIONS: { id: TheorySection; label: string; icon: any }[] = [
  { id: 'registration', label: 'تسجيل المترشحين', icon: UserCheck },
  { id: 'reports', label: 'التقارير', icon: FileBarChart2 },
  { id: 'registers', label: 'السجلات', icon: BookOpen },
  { id: 'fleet', label: 'تسليم واستلام السيارات', icon: Car },
  { id: 'moto_a_reports', label: 'الدراجات', icon: Bike },
  { id: 'heavy_reports', label: 'الوزن الثقيل', icon: Truck },
  { id: 'exams', label: 'إدارة الامتحانات', icon: CheckCircle2 },
];

export function TheoryNavDrawer({
  activeSection,
  onSelectSection,
  agenceName,
  instructorName,
  isOpen,
  onClose,
}: TheoryNavDrawerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = typeof isOpen === 'boolean';
  const open = isControlled ? isOpen : internalOpen;

  const handleOpen = () => {
    if (!isControlled) setInternalOpen(true);
  };

  const handleClose = () => {
    if (!isControlled) setInternalOpen(false);
    onClose?.();
  };

  const currentLabel = SECTIONS.find((s) => s.id === activeSection)?.label || 'النظرية';

  return (
    <>
      {!isControlled && (
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3">
          <div className="max-w-6xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={handleOpen}
              aria-label="فتح القائمة"
              className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800"
            >
              <Menu size={18} />
            </button>
            <div>
              <p className="text-sm font-black text-slate-900">{currentLabel}</p>
              <p className="text-[11px] font-bold text-slate-400">
                {agenceName} · {instructorName}
              </p>
            </div>
          </div>
        </header>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={handleClose} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full shadow-2xl p-5 flex flex-col justify-between border-l border-slate-200">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-sm font-black text-slate-900">قائمة النظرية</p>
                  <p className="text-[11px] font-bold text-slate-400">{agenceName}</p>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="إغلاق القائمة"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              <nav className="space-y-1.5">
                {SECTIONS.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSelectSection(id);
                      handleClose();
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-black transition ${
                      activeSection === id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>
            </div>

            <div className="text-[11px] font-bold text-slate-400 border-t border-slate-100 pt-3">
              المؤطر: {instructorName}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}