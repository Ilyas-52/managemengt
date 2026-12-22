'use client';
import { useState, useEffect } from 'react';
import {
    User, CheckCircle2, Save,
    GraduationCap, Car, LockIcon,
    AlertCircle, Trash2, Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { Student, ExamResult } from '@/types/dashboard';

interface Props {
    students: Student[];
    examResults: ExamResult[];
    updateResult: (studentId: string, studentName: string, field: string, value: any) => Promise<void>;
    selectedAgency: any;
}

const HIDDEN_RESULTS_STORAGE_KEY = 'hamza_results_hidden_ids_v1';

export default function HamzaResults({ students, examResults, updateResult, selectedAgency }: Props) {
    const [localChanges, setLocalChanges] = useState<Record<string, Partial<ExamResult> & { success_date?: string }>>({});
    const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState<string | null>(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const raw = window.localStorage.getItem(HIDDEN_RESULTS_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    setHiddenIds(parsed);
                }
            }
        } catch (err) {
            console.error('Error loading hidden results ids:', err);
        }
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            window.localStorage.setItem(HIDDEN_RESULTS_STORAGE_KEY, JSON.stringify(hiddenIds));
        } catch (err) {
            console.error('Error saving hidden results ids:', err);
        }
    }, [hiddenIds]);

    const handleLocalUpdate = (studentId: string, field: string, value: any) => {
        setLocalChanges((prev) => ({
            ...prev,
            [studentId]: {
                ...(prev[studentId] || {}),
                [field]: value
            }
        }));
    };

    // ✅ حذف/إخفاء من صفحة HamzaResults فقط بدون المساس بقاعدة البيانات أو باقي الصفحات
    const handleDeleteWinnerResult = (studentId: string, studentName: string) => {
        if (!window.confirm(`هل أنت متأكد من إخفاء المترشح "${studentName}" من صفحة النتائج؟`)) return;

        setHiddenIds((prev) => ({ ...prev, [String(studentId)]: true }));
        setLocalChanges((prev) => {
            const copy = { ...prev };
            delete copy[String(studentId)];
            return copy;
        });
    };

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 pb-24 italic text-right" dir="rtl">

            {students
                .filter(student =>
                    !hiddenIds[String(student.id)] &&
                    (student.exam_date && student.exam_date.trim() !== '') &&
                    (student.agence_id === selectedAgency?.id)
                )
                .sort((a, b) => new Date(b.exam_date!).getTime() - new Date(a.exam_date!).getTime())
                .map((student) => {
                    const name = `${student.first_name} ${student.last_name}`;
                    const dbRecord = (examResults.find(r => r.student_id === student.id) || {}) as Partial<ExamResult> & { success_date?: string };
                    const currentChanges = localChanges[student.id] || {};
                    const record = { ...dbRecord, ...currentChanges };

                    const isTheory1Passed = record.theory_result === 'admis';
                    const isTheory1Failed = record.theory_result === 'echoue';
                    const isTheory2Passed = record.theory_result_2 === 'admis';
                    const isTheory2Failed = record.theory_result_2 === 'echoue';

                    const isEliminatedTheory = isTheory1Failed && isTheory2Failed;
                    const usedLifeInTheory = isTheory1Failed && isTheory2Passed;
                    const isEliminatedPractical = usedLifeInTheory && record.practical_result_2 === 'echoue';
                    const isTotalFailure = isEliminatedTheory || isEliminatedPractical;

                    const isTheoryPassed = isTheory1Passed || isTheory2Passed;
                    const isPracticalPassed = record.practical_result === 'admis' || record.practical_result_2 === 'admis';
                    const isWinner = isTheoryPassed && isPracticalPassed;

                    const isLocked = (field: string) => !!(dbRecord as any)[field];

                    const successDateValue = record.success_date
                        ? String(record.success_date).split('T')[0]
                        : '';

                    return (
                        <div key={student.id}
                            className={`bg-white border-2 rounded-[35px] overflow-hidden transition-all duration-500 
                        ${isWinner ? 'border-emerald-500 shadow-xl' : isTotalFailure ? 'border-red-500 opacity-90' : 'border-slate-100 shadow-sm'}`}>

                            {/* ── HEADER ── */}
                            <div className={`px-6 py-5 flex justify-between items-center gap-3 ${isWinner ? 'bg-emerald-50' : isTotalFailure ? 'bg-red-50' : 'bg-slate-50'}`}>
                                <div className="flex items-center gap-4">
                                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm ${isWinner ? 'bg-emerald-500 text-white' : isTotalFailure ? 'bg-red-500 text-white' : 'bg-white text-slate-400'}`}>
                                        <User size={18} />
                                    </div>
                                    <div className="flex flex-col text-right">
                                        <span className="text-base font-black text-slate-800 tracking-tight uppercase leading-none mb-1">
                                            {name}
                                        </span>
                                        <div className="flex items-center gap-1.5 opacity-60">
                                            <span className="text-[10px] font-bold italic text-slate-500">
                                                موعد الامتحان: {student.exam_date}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                {isWinner ? (
                                    <div className="flex items-center gap-2 flex-wrap justify-end">
                                        <div className="bg-emerald-500 text-white px-5 py-2 rounded-2xl flex items-center gap-2 shadow-lg">
                                            <span className="text-[11px] font-black italic">نـاجـح نـهـائـيـاً</span>
                                            <CheckCircle2 size={18} className="animate-pulse" />
                                        </div>
                                        <button
                                            type="button"
                                            disabled={loading === student.id}
                                            onClick={() => handleDeleteWinnerResult(student.id, name)}
                                            className="bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white px-4 py-2 rounded-2xl flex items-center gap-1.5 shadow-lg transition-all active:scale-95 text-[11px] font-black italic cursor-pointer"
                                            title="حذف المترشح من هذه الصفحة فقط"
                                        >
                                            <Trash2 size={15} />
                                            <span>حذف</span>
                                        </button>
                                    </div>
                                ) : isTotalFailure ? (
                                    <div className="bg-red-500 text-white px-5 py-2 rounded-2xl flex items-center gap-2 shadow-lg">
                                        <span className="text-[11px] font-black italic">راسب نهائياً</span>
                                        <AlertCircle size={18} />
                                    </div>
                                ) : null}
                            </div>

                            <div className="p-6 space-y-10">
                                {/* ── 🎓 SECTION 01: THEORY ── */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 bg-slate-100/80 w-fit px-4 py-1.5 rounded-full border border-slate-200/50">
                                        <GraduationCap size={14} className="text-slate-600" />
                                        <span className="text-[11px] text-slate-700 font-black uppercase tracking-wider">الامتحان النظري</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-6">
                                        {['theory_result', 'theory_result_2'].map((field, i) => (
                                            <div key={field} className={`space-y-3 ${(i === 1 && record.theory_result !== 'echoue') ? 'opacity-30' : ''}`}>
                                                <span className="text-[10px] text-slate-400 font-black uppercase pr-2">الدورة 0{i + 1}</span>
                                                <div className="flex gap-2">
                                                    <button onClick={() => handleLocalUpdate(student.id, field, 'admis')} disabled={isLocked(field) || (i === 1 && record.theory_result !== 'echoue') || (i === 1 && isLocked('theory_result_2'))}
                                                        className={`flex-1 h-12 rounded-2xl text-[11px] font-black transition-all border-2 ${record[field as keyof typeof record] === 'admis' ? 'bg-[#1dbf73] border-[#1dbf73] text-white' : 'bg-white border-slate-100 text-slate-300'}`}>ناجح</button>
                                                    <button onClick={() => handleLocalUpdate(student.id, field, 'echoue')} disabled={isLocked(field) || (i === 1 && record.theory_result !== 'echoue') || (i === 1 && isLocked('theory_result_2'))}
                                                        className={`flex-1 h-12 rounded-2xl text-[11px] font-black transition-all border-2 ${record[field as keyof typeof record] === 'echoue' ? 'bg-[#ef4444] border-[#ef4444] text-white' : 'bg-white border-slate-100 text-slate-300'}`}>راسب</button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* 🛡️ القفل 1: فتح التطبيقي */}
                                <AnimatePresence mode="wait">
                                    {!isTheoryPassed || isEliminatedTheory ? (
                                        <motion.div key="lock1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-8 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[30px] flex flex-col items-center justify-center gap-3">
                                            <LockIcon size={20} className="text-slate-300" />
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">
                                                {isEliminatedTheory ? "المرشح رسب نهائياً في النظري" : "في انتظار النجاح في النظري لفتح التطبيقي"}
                                            </p>
                                        </motion.div>
                                    ) : (
                                        <motion.div key="section2" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="space-y-10">

                                            {/* ── 🚗 SECTION 02: PRACTICAL ── */}
                                            <div className="space-y-4">
                                                <div className="flex items-center gap-2 bg-slate-100/80 w-fit px-4 py-1.5 rounded-full border border-slate-200/50">
                                                    <Car size={14} className="text-slate-600" />
                                                    <span className="text-[11px] text-slate-700 font-black uppercase tracking-wider">الامتحان التطبيقي</span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-6">
                                                    <div className={`space-y-3 ${usedLifeInTheory ? 'opacity-30' : ''}`}>
                                                        <span className="text-[10px] text-slate-400 font-black uppercase pr-2">الدورة 01</span>
                                                        <div className="flex gap-2">
                                                            <button onClick={() => handleLocalUpdate(student.id, 'practical_result', 'admis')} disabled={isLocked('practical_result') || usedLifeInTheory}
                                                                className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${record.practical_result === 'admis' ? 'bg-[#1dbf73] border-[#1dbf73] text-white' : 'bg-white border-slate-100 text-slate-300'}`}>ناجح</button>
                                                            <button onClick={() => handleLocalUpdate(student.id, 'practical_result', 'echoue')} disabled={isLocked('practical_result') || usedLifeInTheory}
                                                                className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${record.practical_result === 'echoue' ? 'bg-[#ef4444] border-[#ef4444] text-white' : 'bg-white border-slate-100 text-slate-300'}`}>راسب</button>
                                                        </div>
                                                        {usedLifeInTheory && (
                                                            <p className="text-[9px] text-amber-600 font-bold mt-1 text-center">⚠️ تم الانتقال للدورة 2 (حق الخطأ مستهلك)</p>
                                                        )}
                                                    </div>

                                                    <div className={`space-y-3 ${(!usedLifeInTheory && record.practical_result !== 'echoue') ? 'opacity-30' : ''}`}>
                                                        <span className="text-[10px] text-slate-400 font-black uppercase pr-2">الدورة 02</span>
                                                        <div className="flex gap-2">
                                                            <button onClick={() => handleLocalUpdate(student.id, 'practical_result_2', 'admis')} disabled={isLocked('practical_result_2') || (!usedLifeInTheory && record.practical_result !== 'echoue')}
                                                                className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${record.practical_result_2 === 'admis' ? 'bg-[#1dbf73] border-[#1dbf73] text-white' : 'bg-white border-slate-100 text-slate-300'}`}>ناجح</button>
                                                            <button onClick={() => handleLocalUpdate(student.id, 'practical_result_2', 'echoue')} disabled={isLocked('practical_result_2') || (!usedLifeInTheory && record.practical_result !== 'echoue')}
                                                                className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${record.practical_result_2 === 'echoue' ? 'bg-[#ef4444] border-[#ef4444] text-white' : 'bg-white border-slate-100 text-slate-300'}`}>راسب</button>
                                                        </div>
                                                        {usedLifeInTheory && record.practical_result_2 === 'echoue' && (
                                                            <p className="text-[9px] text-red-500 font-bold mt-1 text-center">⚠️ مقصي نهائياً</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* ── 📅 SECTION 03: MANUAL SUCCESS DATE (تظهر عند النجاح النهائي) ── */}
                                            {isWinner && (
                                                <div className="p-4 bg-emerald-50/80 border-2 border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                    <div className="flex items-center gap-2 text-emerald-800">
                                                        <Calendar size={16} className="text-emerald-600 shrink-0" />
                                                        <span className="text-xs font-black">تاريخ النجاح (يُعتمد في السجلات):</span>
                                                    </div>
                                                    <input
                                                        type="date"
                                                        value={successDateValue}
                                                        onChange={(e) => handleLocalUpdate(student.id, 'success_date', e.target.value)}
                                                        className="h-11 px-4 rounded-xl border border-emerald-300 bg-white text-slate-900 font-black text-sm outline-none focus:border-emerald-600 text-center"
                                                        style={{ direction: 'ltr' }}
                                                    />
                                                </div>
                                            )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {localChanges[student.id] && (
                                    <motion.button
                                        disabled={loading === student.id}
                                        onClick={async () => {
                                            setLoading(student.id);
                                            try {
                                                const rawData = { ...localChanges[student.id] };
                                                const { exam_date, ...dataToSave } = rawData;

                                                await updateResult(
                                                    student.id,
                                                    name,
                                                    'bulk_update',
                                                    dataToSave
                                                );

                                                setLocalChanges(prev => {
                                                    const newChanges = { ...prev };
                                                    delete newChanges[student.id];
                                                    return newChanges;
                                                });
                                            } catch (err: any) {
                                                console.error("❌ Error:", err.message);
                                            } finally {
                                                setLoading(null);
                                            }
                                        }}
                                        className={`w-full h-16 rounded-[25px] font-black text-sm flex items-center justify-center gap-3 shadow-2xl transition-all
            ${loading === student.id ? 'bg-slate-400 cursor-not-allowed' : 'bg-slate-900 text-white hover:bg-[#1dbf73]'}`}
                                    >
                                        {loading === student.id ? (
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                            <Save size={18} />
                                        )}
                                        {loading === student.id ? 'جـاري الـحـفـظ...' : 'تـأكـيـد وحـفـظ الـنـتـائـج'}
                                    </motion.button>
                                )}
                            </div>
                        </div>
                    );
                })}
        </motion.div>
    );
}