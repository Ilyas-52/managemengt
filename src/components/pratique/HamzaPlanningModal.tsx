'use client';
import { useState, useMemo } from 'react';
import { CarFront, GraduationCap, ChevronRight, CheckCircle2, Bike, Clock } from 'lucide-react';
import { ExamResult, AttendanceRecord } from '@/types/dashboard';

interface Student {
    id: string;
    first_name: string;
    last_name: string;
    pratique_note?: string;
    registration_date?: string;
    created_at?: string;
}

interface ModalProps {
    showModal: { day: string; type: string; index?: number } | null;
    setShowModal: (val: null) => void;
    students: Student[];
    addOrUpdateStudent: (name: string) => void;
    examResults?: ExamResult[];
    hamzaAttendance?: AttendanceRecord[];
}

type StudentActivityStatus = 'active100' | 'active50' | 'absent';

const BASE_LESSONS = 12;
const ACTIVITY_START_DATE = '2026-12-01'; // 01/12/2026
const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

const toLocalIsoDate = (raw?: unknown): string => {
    if (!raw) return '';
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return str.split('T')[0];
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const getWeekKeyFromMs = (ms: number): string => {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay(); // 0 الأحد، 1 الاثنين ... 6 السبت
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + diffToMonday);
    return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
};

const getLessonRecordedDate = (record: Partial<AttendanceRecord>, lessonNum: number): string => {
    if (lessonNum <= BASE_LESSONS && typeof record[`s${lessonNum}`] === 'string' && record[`s${lessonNum}`] !== 'true') {
        return String(record[`s${lessonNum}`]);
    }
    return '';
};

const getStudentActivityStatus = (student: Student, record: Partial<AttendanceRecord>): StudentActivityStatus => {
    const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
    const completedLessonNums: number[] = [];

    for (let i = 1; i <= BASE_LESSONS; i++) {
        if (!!record[`s${i}`]) completedLessonNums.push(i);
    }
    for (const ex of extras) {
        completedLessonNums.push(Number(ex));
    }

    const monthTimestampsMs: number[] = [];

    for (const num of completedLessonNums) {
        const rawDt = getLessonRecordedDate(record, num);
        if (!rawDt) continue;
        if (toLocalIsoDate(rawDt) < ACTIVITY_START_DATE) continue;
        const ms = new Date(rawDt).getTime();
        if (!Number.isNaN(ms)) {
            monthTimestampsMs.push(ms);
        }
    }

    if (monthTimestampsMs.length === 0 && completedLessonNums.length > 0) {
        const fallbackDt = (record as any).updated_at || (record as any).created_at || student.created_at || '';
        if (fallbackDt && toLocalIsoDate(fallbackDt) >= ACTIVITY_START_DATE) {
            const ms = new Date(fallbackDt).getTime();
            if (!Number.isNaN(ms)) {
                monthTimestampsMs.push(ms);
            }
        }
    }

    if (monthTimestampsMs.length === 0) return 'absent';

    const countByWeek = new Map<string, number>();
    for (const ms of monthTimestampsMs) {
        const wk = getWeekKeyFromMs(ms);
        countByWeek.set(wk, (countByWeek.get(wk) || 0) + 1);
    }

    const maxLessonsInAnyWeek = Math.max(...Array.from(countByWeek.values()));
    if (maxLessonsInAnyWeek >= 2) {
        return 'active100';
    }

    const latestMs = Math.max(...monthTimestampsMs);
    const nowMs = Date.now();
    if (monthTimestampsMs.length === 1 || nowMs - latestMs <= TWO_WEEKS_MS) {
        return 'active50';
    }

    return 'absent';
};

export default function HamzaPlanningModal({
    showModal,
    setShowModal,
    students,
    addOrUpdateStudent,
    examResults = [],
    hamzaAttendance = [],
}: ModalProps) {
    const [step, setStep] = useState<'list' | 'reason' | 'count'>('list');
    const [selectedReason, setSelectedReason] = useState('');

    // ✅ استبعاد التلميذ اللي عندو نجاح نظري + نجاح تطبيقي (جوج نجاحات) من قائمة التطبيقي فقط
    const activeStudents = useMemo(() => {
        return students.filter((s) => {
            const fullName = `${s.first_name} ${s.last_name}`.trim().toLowerCase();
            const res = examResults.find(
                (r) =>
                    r.student_id === s.id ||
                    (r.student_name && r.student_name.trim().toLowerCase() === fullName)
            );

            if (!res) return true;

            const hasTheoryPass = res.theory_result === 'admis' || res.theory_result_2 === 'admis';
            const hasPracticalPass = res.practical_result === 'admis' || res.practical_result_2 === 'admis';

            return !(hasTheoryPass && hasPracticalPass);
        });
    }, [students, examResults]);

    if (!showModal) return null;

    const handleClose = () => {
        setStep('list');
        setSelectedReason('');
        setShowModal(null);
    };

    // 🕵️‍♂️ مسمار حساب "الجديد" بناءً على تاريخ الداتابيز (registration_date)
    const isNewStudent = (dateStr?: string) => {
        if (!dateStr) return false;
        const regDate = new Date(dateStr);
        const today = new Date();

        // مقارنة اليوم والشهر والسنة
        return regDate.getDate() === today.getDate() &&
            regDate.getMonth() === today.getMonth() &&
            regDate.getFullYear() === today.getFullYear();
    };

    return (
        <div className="fixed inset-0 bg-white/60 backdrop-blur-xl flex items-center justify-center z-[300] p-4 animate-in fade-in zoom-in duration-300 text-right" dir="rtl">
            <div className="bg-white border border-slate-200 rounded-[50px] w-full max-w-xl overflow-hidden shadow-2xl">

                <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h3 className="text-xl font-black text-slate-800 italic uppercase">
                        {step === 'list' && 'اختر المرشح'}
                        {step === 'reason' && 'سبب الغياب؟'}
                        {step === 'count' && 'عدد التلاميذ '}
                    </h3>
                    <button onClick={handleClose} className="text-slate-400 text-4xl hover:text-red-500 transition-colors">
                        &times;
                    </button>
                </div>

                <div className="p-8 max-h-[500px] overflow-y-auto no-scrollbar italic font-black uppercase">

                    {step === 'list' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <button
                                onClick={() => setStep('reason')}
                                className="col-span-1 sm:col-span-2 h-20 bg-rose-500 text-white rounded-3xl font-black text-lg mb-4 shadow-lg shadow-red-100 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
                            >
                                <CarFront size={24} /> ⚠️ غياب السيارة
                            </button>

                            {activeStudents.map(s => {
                                const record = hamzaAttendance.find(a => a.student_id === s.id) || {} as Partial<AttendanceRecord>;
                                const status = getStudentActivityStatus(s, record);

                                const cardStyleClass =
                                    status === 'active100'
                                        ? 'bg-emerald-100/90 border-2 border-emerald-500 text-emerald-950 hover:bg-emerald-600 hover:text-white'
                                        : status === 'active50'
                                            ? 'bg-amber-100/95 border-2 border-amber-500 text-amber-950 hover:bg-amber-500 hover:text-white'
                                            : 'bg-rose-100/90 border-2 border-rose-500 text-rose-950 hover:bg-rose-600 hover:text-white';

                                const statusBadgeClass =
                                    status === 'active100'
                                        ? 'bg-emerald-600 text-white border-emerald-700'
                                        : status === 'active50'
                                            ? 'bg-amber-500 text-slate-950 border-amber-600'
                                            : 'bg-rose-600 text-white border-rose-700';

                                const statusLabel =
                                    status === 'active100'
                                        ? '100%'
                                        : status === 'active50'
                                            ? '50%'
                                            : 'غائب';

                                return (
                                    <div key={s.id} className="relative group">
                                        <button
                                            onClick={() => {
                                                if (s.pratique_note && s.pratique_note.trim() !== '') {
                                                    if (window.confirm(`📢 تنبيه المدير يونس: "${s.pratique_note}"`)) {
                                                        addOrUpdateStudent(`${s.first_name} ${s.last_name}`);
                                                        handleClose();
                                                    }
                                                    return;
                                                }
                                                addOrUpdateStudent(`${s.first_name} ${s.last_name}`);
                                                handleClose();
                                            }}
                                            className={`w-full min-h-[95px] p-4 rounded-2xl font-black transition-all shadow-sm flex flex-col items-center justify-center gap-2 ${cardStyleClass}`}
                                        >
                                            <div className="flex items-center justify-center gap-2 flex-wrap">
                                                <span className="text-[13px]">{s.first_name} {s.last_name}</span>
                                                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-black group-hover:bg-white group-hover:text-slate-900 transition-colors ${statusBadgeClass}`}>
                                                    {statusLabel}
                                                </span>
                                                {/* 🆕 مسمار الجديد بناءً على تاريخ التسجيل الفعلي */}
                                                {isNewStudent(s.registration_date) && (
                                                    <span className="bg-emerald-500 text-white text-[9px] px-2 py-0.5 rounded-full animate-pulse shadow-sm border border-white">
                                                        جديد
                                                    </span>
                                                )}
                                            </div>

                                            {/* 🕒 مسمار التاريخ والوقت الكامل (يوم/شهر/سنة ساعة:دقيقة) */}
                                            {s.registration_date && (
                                                <div className="flex items-center gap-1.5 text-[10px] opacity-70 font-bold bg-white/50 px-2 py-1 rounded-lg group-hover:bg-black/10 group-hover:text-white transition-colors" dir="ltr">
                                                    <Clock size={12} />
                                                    <span>
                                                        {/* 1. كناخدو النهار والشهر والسنة من تاريخ يوسف */}
                                                        {new Date(s.registration_date).toLocaleDateString('fr-FR', {
                                                            day: '2-digit',
                                                            month: '2-digit',
                                                            year: 'numeric'
                                                        })}

                                                        {' - '}

                                                        {/* 2. كناخدو الساعة والدقيقة من created_at (ديال السيرفر) */}
                                                        {s.created_at ? new Date(s.created_at).toLocaleTimeString('fr-FR', {
                                                            hour: '2-digit',
                                                            minute: '2-digit'
                                                        }) : '00:00'}
                                                    </span>
                                                </div>
                                            )}
                                        </button>

                                        {s.pratique_note && (
                                            <div className="absolute -top-2 -right-1 bg-amber-500 text-white text-[8px] font-black px-2 py-1 rounded-lg animate-bounce border-2 border-white uppercase z-10 shadow-md">
                                                تنبيه!
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {step === 'reason' && (
                        <div className="space-y-4 animate-in slide-in-from-bottom-4 duration-300">
                            <button
                                onClick={() => { setSelectedReason('بسبب امتحان 🎓'); setStep('count'); }}
                                className="w-full p-6 bg-amber-50 border-2 border-amber-100 rounded-[30px] flex items-center justify-between text-amber-700 hover:bg-amber-100 transition-all"
                            >
                                <div className="flex items-center gap-4 text-lg">
                                    <GraduationCap size={28} /> بسبب امتحان
                                </div>
                                <ChevronRight className="rotate-180" />
                            </button>

                            <button
                                onClick={() => { addOrUpdateStudent("غياب السيارة ⚠️"); handleClose(); }}
                                className="w-full p-6 bg-slate-50 border-2 border-slate-100 rounded-[30px] flex items-center justify-between text-slate-600 hover:bg-slate-100 transition-all"
                            >
                                <div className="flex items-center gap-4 text-lg">
                                    <CarFront size={28} /> غياب السيارة
                                </div>
                                <CheckCircle2 className="text-emerald-500" />
                            </button>

                            <button
                                onClick={() => {
                                    addOrUpdateStudent("غياب السيارة بسبب الحصة التطبيقية صنف A 🏍️");
                                    handleClose();
                                }}
                                className="w-full p-6 bg-blue-50 border-2 border-blue-100 rounded-[30px] flex items-center justify-between text-blue-700 hover:bg-blue-100 transition-all shadow-sm"
                            >
                                <div className="flex items-center gap-4 text-lg font-black italic">
                                    <Bike size={28} className="animate-pulse" />
                                    <span>الحصة التطبيقية صنف A</span>
                                </div>
                                <div className="bg-blue-500 text-white p-2 rounded-full">
                                    <ChevronRight size={20} className="rotate-180" />
                                </div>
                            </button>
                        </div>
                    )}

                    {step === 'count' && (
                        <div className="grid grid-cols-3 gap-4 animate-in zoom-in duration-300">
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((num) => (
                                <button
                                    key={num}
                                    onClick={() => {
                                        addOrUpdateStudent(`غياب السيارة ${selectedReason} (${num} تلاميد) ⚠️`);
                                        handleClose();
                                    }}
                                    className="h-20 bg-white border-2 border-amber-100 rounded-[30px] text-amber-600 text-2xl font-black hover:bg-amber-500 hover:text-white transition-all shadow-sm active:scale-90"
                                >
                                    {num}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <style jsx>{`
                .no-scrollbar::-webkit-scrollbar { display: none; }
                .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
            `}</style>
        </div>
    );
}