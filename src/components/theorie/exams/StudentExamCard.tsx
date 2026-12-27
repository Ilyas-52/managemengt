'use client';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Car, CheckCircle2, GraduationCap, LockIcon, Save, User } from 'lucide-react';
import { toLocalIsoDate } from '../core/dates';
import { parseHeavyExamData } from '../core/parsers';
import type { HeavyExamData, StudentRecord } from '../core/types';

interface StudentExamCardProps {
  student: any;
  onSave: (id: string, data: HeavyExamData) => Promise<void>;
}

export function StudentExamCard({ student, onSave }: StudentExamCardProps) {
  const examData = useMemo(() => parseHeavyExamData(student), [student]);

  const [theoryDate, setTheoryDate] = useState(examData.theory_date);
  const [theoryResult, setTheoryResult] = useState(examData.theory_result);
  const [theoryResult2, setTheoryResult2] = useState(examData.theory_result_2);
  const [practicalDate, setPracticalDate] = useState(examData.practical_date);
  const [practicalResult, setPracticalResult] = useState(examData.practical_result);
  const [practicalResult2, setPracticalResult2] = useState(examData.practical_result_2);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTheoryDate(examData.theory_date);
    setTheoryResult(examData.theory_result);
    setTheoryResult2(examData.theory_result_2);
    setPracticalDate(examData.practical_date);
    setPracticalResult(examData.practical_result);
    setPracticalResult2(examData.practical_result_2);
  }, [examData]);

  const hasChanges =
    theoryDate !== examData.theory_date ||
    theoryResult !== examData.theory_result ||
    theoryResult2 !== examData.theory_result_2 ||
    practicalDate !== examData.practical_date ||
    practicalResult !== examData.practical_result ||
    practicalResult2 !== examData.practical_result_2;

  const totalFailures =
    (theoryResult === 'echoue' ? 1 : 0) +
    (theoryResult2 === 'echoue' ? 1 : 0) +
    (practicalResult === 'echoue' ? 1 : 0) +
    (practicalResult2 === 'echoue' ? 1 : 0);

  const savedFailures =
    (examData.theory_result === 'echoue' ? 1 : 0) +
    (examData.theory_result_2 === 'echoue' ? 1 : 0) +
    (examData.practical_result === 'echoue' ? 1 : 0) +
    (examData.practical_result_2 === 'echoue' ? 1 : 0);

  const isTotalFailure = totalFailures >= 2;
  const isTheoryPassed = theoryResult === 'admis' || theoryResult2 === 'admis';
  const isPracticalPassed = practicalResult === 'admis' || practicalResult2 === 'admis';
  const isWinner = isTheoryPassed && isPracticalPassed;
  const isEliminatedTheory = theoryResult === 'echoue' && theoryResult2 === 'echoue';
  const isEliminatedPractical =
    theoryResult === 'echoue' && theoryResult2 === 'admis' && practicalResult === 'echoue';

  const isLocked = (field: keyof HeavyExamData) => savedFailures >= 2 || Boolean(examData[field]);

  const handleUpdate = (field: string, value: any) => {
    if (field === 'theory_date') return setTheoryDate(value);
    if (field === 'practical_date') return setPracticalDate(value);
    if (field === 'theory_result') {
      setTheoryResult(value);
      if (value !== 'echoue') setTheoryResult2('');
      if (value !== 'admis') {
        setPracticalDate('');
        setPracticalResult('');
        setPracticalResult2('');
      }
      return;
    }
    if (field === 'theory_result_2') {
      setTheoryResult2(value);
      if (value !== 'admis') {
        setPracticalDate('');
        setPracticalResult('');
        setPracticalResult2('');
      }
      return;
    }
   if (field === 'practical_result') {
      setPracticalResult(value);
      if (value !== 'echoue') setPracticalResult2('');
      if (value === 'admis' && !practicalDate) setPracticalDate(toLocalIsoDate());
      return;
    }
    if (field === 'practical_result_2') {
      setPracticalResult2(value);
      if (value === 'admis' && !practicalDate) setPracticalDate(toLocalIsoDate());
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(student.id, {
        theory_date: theoryDate,
        theory_result: theoryResult,
        theory_result_2: theoryResult2,
        practical_date: practicalDate || (isTheoryPassed ? toLocalIsoDate() : ''),
        practical_result: practicalResult,
        practical_result_2: practicalResult2,
      });
    } finally {
      setSaving(false);
    }
  };

  const renderChoiceButtons = (
    current: string,
    disabled: boolean,
    onSelect: (val: 'admis' | 'echoue') => void
  ) => (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelect('admis')}
        className={`flex-1 h-11 rounded-2xl text-[11px] font-black border-2 transition-all ${
          current === 'admis'
            ? 'bg-[#1dbf73] border-[#1dbf73] text-white'
            : 'bg-white border-slate-100 text-slate-400'
        }`}
      >
        ناجح
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelect('echoue')}
        className={`flex-1 h-11 rounded-2xl text-[11px] font-black border-2 transition-all ${
          current === 'echoue'
            ? 'bg-[#ef4444] border-[#ef4444] text-white'
            : 'bg-white border-slate-100 text-slate-400'
        }`}
      >
        راسب
      </button>
    </div>
  );

  return (
    <div
      dir="rtl"
      className={`bg-white border-2 rounded-[32px] overflow-hidden text-right transition-all ${
        isWinner
          ? 'border-emerald-500 shadow-xl'
          : isTotalFailure
          ? 'border-red-500 opacity-90'
          : 'border-slate-100 shadow-sm'
      }`}
    >
      <div
        className={`px-6 py-4 flex justify-between items-center ${
          isWinner ? 'bg-emerald-50' : isTotalFailure ? 'bg-red-50' : 'bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
              isWinner
                ? 'bg-emerald-500 text-white'
                : isTotalFailure
                ? 'bg-red-500 text-white'
                : 'bg-white text-slate-500'
            }`}
          >
            <User size={18} />
          </div>
          <div>
            <span className="text-sm font-black text-slate-800 block">
              {student.first_name} {student.last_name}
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="bg-slate-900 text-white text-[9px] px-2 py-0.5 rounded-md font-black">
                Permis {student.license_type || 'C'}
              </span>
              <span className="text-[10px] text-slate-500 font-bold">
                {theoryDate || 'غير محدد'}
              </span>
            </div>
          </div>
        </div>
        {isWinner && (
          <span className="bg-emerald-500 text-white px-3 py-1.5 rounded-xl text-[10px] font-black flex items-center gap-1">
            ناجح <CheckCircle2 size={14} />
          </span>
        )}
        {isTotalFailure && (
          <span className="bg-red-500 text-white px-3 py-1.5 rounded-xl text-[10px] font-black flex items-center gap-1">
            راسب <AlertCircle size={14} />
          </span>
        )}
      </div>

      <div className="p-6 space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <span className="flex items-center gap-1.5 text-[11px] font-black text-slate-700">
              <GraduationCap size={14} /> النظري
            </span>
            <input
              type="date"
              value={theoryDate}
              disabled={isLocked('theory_result')}
              onChange={(e) => handleUpdate('theory_date', e.target.value)}
              className="bg-slate-100 rounded-xl px-3 py-1 text-xs font-bold"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="text-[10px] font-black text-slate-400">الدورة 01</span>
              {renderChoiceButtons(theoryResult, isLocked('theory_result'), (v) =>
                handleUpdate('theory_result', v)
              )}
            </div>
            <div className={`space-y-2 ${theoryResult !== 'echoue' ? 'opacity-30' : ''}`}>
              <span className="text-[10px] font-black text-slate-400">الدورة 02</span>
              {renderChoiceButtons(
                theoryResult2,
                isLocked('theory_result_2') || theoryResult !== 'echoue',
                (v) => handleUpdate('theory_result_2', v)
              )}
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {!isTheoryPassed || isEliminatedTheory ? (
            <motion.div
              key="lock"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-6 bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl text-center space-y-2"
            >
              <LockIcon size={18} className="text-slate-300 mx-auto" />
              <p className="text-[10px] font-black text-slate-400">
                {isEliminatedTheory ? 'راسب نهائياً في النظري' : 'في انتظار النجاح في النظري'}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="practical"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="flex items-center gap-1.5 text-[11px] font-black text-slate-700">
                  <Car size={14} /> التطبيقي
                </span>
                <input
                  type="date"
                  value={practicalDate}
                  disabled={isLocked('practical_result')}
                  onChange={(e) => handleUpdate('practical_date', e.target.value)}
                  className="bg-slate-100 rounded-xl px-3 py-1 text-xs font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-[10px] font-black text-slate-400">الدورة 01</span>
                  {renderChoiceButtons(practicalResult, isLocked('practical_result'), (v) =>
                    handleUpdate('practical_result', v)
                  )}
                </div>
                <div
                  className={`space-y-2 ${
                    practicalResult !== 'echoue' || isEliminatedPractical ? 'opacity-30' : ''
                  }`}
                >
                  <span className="text-[10px] font-black text-slate-400">الدورة 02</span>
                  {renderChoiceButtons(
                    practicalResult2,
                    isLocked('practical_result_2') ||
                      practicalResult !== 'echoue' ||
                      isEliminatedPractical,
                    (v) => handleUpdate('practical_result_2', v)
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {hasChanges && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full h-14 rounded-2xl bg-[#0F5A3E] text-white font-black text-sm flex items-center justify-center gap-2 hover:bg-emerald-800 disabled:opacity-50"
          >
            <Save size={16} /> {saving ? 'جاري الحفظ...' : 'تأكيد وحفظ النتائج'}
          </button>
        )}
      </div>
    </div>
  );
}