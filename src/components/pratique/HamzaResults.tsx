'use client';
import { useState } from 'react';
import {
    User, CheckCircle2, Save,
    GraduationCap, Car, LockIcon,
    AlertCircle, Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';

import { Student, ExamResult } from '@/types/dashboard';

interface Props {
    students: Student[];
    examResults: ExamResult[];
    updateResult: (studentId: string, studentName: string, field: string, value: any) => Promise<void>;
    selectedAgency: any;
}

export default function HamzaResults({ students, examResults, updateResult, selectedAgency }: Props) {
    const [localChanges, setLocalChanges] = useState<Record<string, Partial<ExamResult>>>({});
    const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState<string | null>(null); // كايشد الـ ID ديال التلميذ اللي كيتحفظ أو كيتحذف دابا

    const handleLocalUpdate = (studentId: string, field: string, value: any) => {
        setLocalChanges((prev) => ({
            ...prev,
            [studentId]: {
                ...(prev[studentId] || {}),
                [field]: value
            }
        }));
    };

    const handleDeleteWinnerResult = async (studentId: string, studentName: string) => {
        if (!window.confirm(`هل أنت متأكد من حذف سجل الامتحان للمترشح "${studentName}"؟`)) return;
        setLoading(studentId);
        try {
            const { error } = await supabase
                .from('exam_results')
                .delete()
                .eq('student_id', studentId);

            if (error) throw error;

            setHiddenIds((prev) => ({ ...prev, [studentId]: true }));
            setLocalChanges((prev) => {
                const copy = { ...prev };
                delete copy[studentId];
                return copy;
            });
        } catch (err: any) {
            console.error("❌ Delete Error:", err.message);
            alert("وقع مشكل فـ الحذف: " + err.message);
        } finally {
            setLoading(null);
        }
    };

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 pb-24 italic text-right" dir="rtl">

            {students
                .filter(student =>
                    !hiddenIds[student.id] &&
                    // ✅ الشرط 1: يكون عندو تاريخ امتحان مبرمج
                    (student.exam_date && student.exam_date.trim() !== '') &&
                    // ✅ الشرط 2: يكون تابع لهاد الوكالة
                    (student.agence_id === selectedAgency?.id)
                )
                .sort((a, b) => new Date(a.exam_date!).getTime() - new Date(b.exam_date!).getTime())
                .map((student) => {
                    const name = `${student.first_name} ${student.last_name}`;
                    const dbRecord = examResults.find(r => r.student_id === student.id) || {} as Partial<ExamResult>;
                    const currentChanges = localChanges[student.id] || {} as Partial<ExamResult>;
                    const record = { ...dbRecord, ...currentChanges };

                    // 🛡️ حساب قوانين الإقصاء والمرور بـ أمان
                    const isTheory1Passed = record.theory_result === 'admis';
                    const isTheory1Failed = record.theory_result === 'echoue';
                    const isTheory2Passed = record.theory_result_2 === 'admis';
                    const isTheory2Failed = record.theory_result_2 === 'echoue';

                    // 1. واش مقصي نهائياً فـ النظري؟ (سقط فـ 1 و 2)
                    const isEliminatedTheory = isTheory1Failed && isTheory2Failed;

                    // 2. واش استهلك حق الخطأ فـ النظري؟ (سقط فـ 1 ونجح فـ 2)
                    const usedLifeInTheory = isTheory1Failed && isTheory2Passed;

                    // 3. واش مقصي نهائياً فـ التطبيقي؟ (نجح فـ النظري بـ صعوبة وسقط فـ التطبيقي 2)
                    const isEliminatedPractical = usedLifeInTheory && record.practical_result_2 === 'echoue';

                    // الوضعية النهائية (راسب نهائياً)
                    const isTotalFailure = isEliminatedTheory || isEliminatedPractical;

                    const isTheoryPassed = isTheory1Passed || isTheory2Passed;
                    const isPracticalPassed = record.practical_result === 'admis' || record.practical_result_2 === 'admis';
                    const isWinner = isTheoryPassed && isPracticalPassed;

                    const isLocked = (field: string) => !!dbRecord[field];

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
                                        {/* 👤 الاسم الكامل للمترشح */}
                                        <span className="text-base font-black text-slate-800 tracking-tight uppercase leading-none mb-1">
                                            {name}
                                        </span>

                                        {/* 📅 تاريخ الامتحان (المسمار الجديد) */}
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
                                            className="bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white px-4 py-2 rounded-2xl flex items-center gap-1.5 shadow-lg transition-all active:scale-95 text-[11px] font-black italic"
                                            title="حذف المترشح بعد النجاح النهائي"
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
                                                        className={`flex-1 h-12 rounded-2xl text-[11px] font-black transition-all border-2 ${record[field] === 'admis' ? 'bg-[#1dbf73] border-[#1dbf73] text-white' : 'bg-white border-slate-100 text-slate-300'}`}>ناجح</button>
                                                    <button onClick={() => handleLocalUpdate(student.id, field, 'echoue')} disabled={isLocked(field) || (i === 1 && record.theory_result !== 'echoue') || (i === 1 && isLocked('theory_result_2'))}
                                                        className={`flex-1 h-12 rounded-2xl text-[11px] font-black transition-all border-2 ${record[field] === 'echoue' ? 'bg-[#ef4444] border-[#ef4444] text-white' : 'bg-white border-slate-100 text-slate-300'}`}>راسب</button>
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
                                                    {/* الدورة 01 تطبيقي (متاحة فقط إذا نجح فـ النظري 1 مباشرة) */}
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

                                                    {/* الدورة 02 تطبيقي (تفتح إذا سقط فـ التطبيقي 1 OR إذا نجح فـ النظري 2) */}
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