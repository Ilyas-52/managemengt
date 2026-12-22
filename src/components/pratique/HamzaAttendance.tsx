'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, PlusCircle, Clock, FileText, CalendarRange, X, Printer } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Student, AttendanceRecord, ExamResult, Agency } from '@/types/dashboard';

interface Props {
    students: Student[];
    attendanceData: AttendanceRecord[];
    toggleLesson: (studentId: string, name: string, lessonNum: number, currentStatus: boolean) => Promise<void>;
    examResults?: ExamResult[];
    selectedAgency?: Agency | null;
    instructorName?: string;
    notifications?: any[];
}

type LessonDatesMap = Record<string, Record<number, string>>; // { [studentId]: { [lessonNum]: 'YYYY-MM-DD' } }

const LESSON_DATES_STORAGE_KEY = 'hamza_attendance_lesson_dates_v2';
const ACTIVITY_START_DATE = '2026-12-01'; // 01/12/2026

const getTodayIso = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const toIsoDateInput = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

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

const formatDisplayDate = (isoDate?: string) => {
    if (!isoDate) return '—';
    const clean = toLocalIsoDate(isoDate);
    const parts = clean.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return clean;
};

const getWeekRangeFromDate = (isoDateStr: string): { startIso: string; endIso: string } => {
    const base = isoDateStr ? new Date(`${isoDateStr}T12:00:00`) : new Date();
    if (Number.isNaN(base.getTime())) {
        const today = new Date();
        return { startIso: toIsoDateInput(today), endIso: toIsoDateInput(today) };
    }
    const day = base.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(base);
    monday.setDate(base.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {
        startIso: toIsoDateInput(monday),
        endIso: toIsoDateInput(sunday),
    };
};

const getMonthKeyFromIso = (isoDate?: string): string => {
    if (!isoDate) return '';
    const clean = toLocalIsoDate(isoDate);
    return clean.slice(0, 7);
};

const parseLessonNumFromMessage = (msg: string): number | null => {
    const match = msg.match(/الحصة\s*(?:رقم\s*)?(\d+)/i);
    if (!match) return null;
    const num = Number(match[1]);
    return Number.isFinite(num) && num > 0 ? num : null;
};

const extractStudentNameFromMessage = (msg: string): string => {
    const match = msg.match(/للمرشح\s*:\s*(.+)$/i);
    if (!match) return '';
    return match[1].replace(/\s+/g, ' ').trim().toLowerCase();
};

export default function HamzaAttendance({
    students,
    attendanceData,
    toggleLesson,
    examResults = [],
    selectedAgency,
    instructorName,
    notifications: propNotifications,
}: Props) {
    const baseLessons = 12;

    const [mounted, setMounted] = useState(false);
    const [lessonDates, setLessonDates] = useState<LessonDatesMap>({});
    const [fetchedNotifications, setFetchedNotifications] = useState<any[]>([]);
    const [isWeeklyModalOpen, setIsWeeklyModalOpen] = useState(false);
    const [isMonthlyModalOpen, setIsMonthlyModalOpen] = useState(false);
    const [printMode, setPrintMode] = useState<'weekly' | 'monthly'>('weekly');

    const initialWeek = useMemo(() => getWeekRangeFromDate(getTodayIso()), []);
    const [weekStart, setWeekStart] = useState<string>(initialWeek.startIso);
    const [weekEnd, setWeekEnd] = useState<string>(initialWeek.endIso);

    const [selectedMonth, setSelectedMonth] = useState<string>(getTodayIso().slice(0, 7));
    const [selectedMonthlyStudentId, setSelectedMonthlyStudentId] = useState<string>('');

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const raw = window.localStorage.getItem(LESSON_DATES_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    setLessonDates(parsed);
                }
            }
        } catch (err) {
            console.error('Error loading lesson dates:', err);
        }
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            window.localStorage.setItem(LESSON_DATES_STORAGE_KEY, JSON.stringify(lessonDates));
        } catch (err) {
            console.error('Error saving lesson dates:', err);
        }
    }, [lessonDates]);

    useEffect(() => {
        if (Array.isArray(propNotifications) && propNotifications.length > 0) {
            setFetchedNotifications(propNotifications);
            return;
        }

        let cancelled = false;
        const loadAttendanceNotifications = async () => {
            try {
                let query = supabase
                    .from('notifications')
                    .select('*')
                    .gte('created_at', `${ACTIVITY_START_DATE}T00:00:00.000Z`)
                    .order('created_at', { ascending: false });

                if (selectedAgency?.id) {
                    query = query.eq('agence_id', selectedAgency.id);
                }
                if (instructorName) {
                    query = query.eq('staff_name', instructorName);
                }

                const { data, error } = await query;
                if (error) {
                    console.error('Notifications fetch error:', error.message);
                    return;
                }
                if (!cancelled && Array.isArray(data)) {
                    setFetchedNotifications(data);
                }
            } catch (err) {
                console.error('Notifications fetch failed:', err);
            }
        };

        loadAttendanceNotifications();
        return () => {
            cancelled = true;
        };
    }, [propNotifications, selectedAgency?.id, instructorName]);

    const notifDatesByStudentAndNum = useMemo(() => {
        const map = new Map<string, string>();
        const source = Array.isArray(propNotifications) && propNotifications.length > 0
            ? propNotifications
            : fetchedNotifications;

        const filtered = (source || []).filter((notif: any) => {
            if (!notif?.created_at) return false;
            const isoDate = toLocalIsoDate(notif.created_at);
            if (!isoDate || isoDate < ACTIVITY_START_DATE) return false;
            const msg = String(notif.message || '');
            return notif.type === 'ATTENDANCE_MARK' || notif.category === 'attendance' || msg.includes('سجل الحصة');
        });

        const sorted = [...filtered].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        for (const notif of sorted) {
            const msg = String(notif.message || '');
            const lessonNum = parseLessonNumFromMessage(msg);
            if (!lessonNum) continue;

            const isoDate = toLocalIsoDate(notif.created_at);
            if (!isoDate) continue;

            const msgStudentName = extractStudentNameFromMessage(msg);
            const matchedStudent = students.find((st) => {
                const fullName = `${st.first_name || ''} ${st.last_name || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();
                if (msgStudentName && fullName === msgStudentName) return true;
                if (notif.student_id && String(notif.student_id) === String(st.id)) return true;
                return false;
            });

            if (matchedStudent) {
                const key = `${String(matchedStudent.id)}|${lessonNum}`;
                if (!map.has(key)) map.set(key, isoDate);
            }
            if (msgStudentName) {
                const nameKey = `name:${msgStudentName}|${lessonNum}`;
                if (!map.has(nameKey)) map.set(nameKey, isoDate);
            }
        }

        return map;
    }, [propNotifications, fetchedNotifications, students]);

    const getEffectiveLessonDate = (
        student: Student,
        record: Partial<AttendanceRecord>,
        lessonNum: number
    ): string => {
        const sid = String(student.id);
        const manualIso = lessonDates[sid]?.[lessonNum];
        if (manualIso) return toLocalIsoDate(manualIso);

        const byId = notifDatesByStudentAndNum.get(`${sid}|${lessonNum}`);
        if (byId) return byId;

        const fullName = `${student.first_name || ''} ${student.last_name || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();
        const byName = fullName ? notifDatesByStudentAndNum.get(`name:${fullName}|${lessonNum}`) : '';
        if (byName) return byName;

        if (lessonNum <= baseLessons && typeof record[`s${lessonNum}`] === 'string' && record[`s${lessonNum}`] !== 'true') {
            return toLocalIsoDate(record[`s${lessonNum}`]);
        }

        return '';
    };

    const handleToggleLessonWithDate = async (
        studentId: string,
        name: string,
        lessonNum: number,
        currentStatus: boolean
    ) => {
        const sid = String(studentId);
        const today = getTodayIso();

        setLessonDates((prev) => {
            const currentStudentMap = { ...(prev[sid] || {}) };
            if (!currentStatus) {
                currentStudentMap[lessonNum] = today;
            } else {
                delete currentStudentMap[lessonNum];
            }
            return {
                ...prev,
                [sid]: currentStudentMap,
            };
        });

        await toggleLesson(studentId, name, lessonNum, currentStatus);
    };

    const handleUpdateLessonDate = (studentId: string, lessonNum: number, nextDateIso: string) => {
        const sid = String(studentId);
        setLessonDates((prev) => {
            const currentStudentMap = { ...(prev[sid] || {}) };
            if (nextDateIso) {
                currentStudentMap[lessonNum] = nextDateIso;
            } else {
                delete currentStudentMap[lessonNum];
            }
            return {
                ...prev,
                [sid]: currentStudentMap,
            };
        });
    };

    // 🕵️‍♂️ دالة مساعدة ذكية: النهار من يوسف والساعة من السيرفر (بيطون)
    const formatRegDate = (regDate?: string, createdAt?: string) => {
        if (!regDate) return null;

        const datePart = new Date(regDate).toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });

        const timePart = createdAt
            ? new Date(createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
            : '00:00';

        return `${datePart} - ${timePart}`;
    };

    // ✅ استبعاد التلميذ اللي عندو نجاح نظري + نجاح تطبيقي (جوج نجاحات) من صفحات التطبيقي فقط
    const activeStudents = useMemo(() => {
        return students.filter((student) => {
            const fullName = `${student.first_name} ${student.last_name}`.trim().toLowerCase();
            const res = examResults.find(
                (r) =>
                    r.student_id === student.id ||
                    (r.student_name && r.student_name.trim().toLowerCase() === fullName)
            );

            if (!res) return true;

            const hasTheoryPass = res.theory_result === 'admis' || res.theory_result_2 === 'admis';
            const hasPracticalPass = res.practical_result === 'admis' || res.practical_result_2 === 'admis';

            return !(hasTheoryPass && hasPracticalPass);
        });
    }, [students, examResults]);

    useEffect(() => {
        if (!selectedMonthlyStudentId && activeStudents.length > 0) {
            setSelectedMonthlyStudentId(String(activeStudents[0].id));
        }
    }, [activeStudents, selectedMonthlyStudentId]);

    const maxLessonCol = useMemo(() => {
        const maxExtra = attendanceData.reduce((acc, a) => {
            const extras = Array.isArray(a.extra_lessons) ? a.extra_lessons : [];
            return extras.length > 0 ? Math.max(acc, ...extras) : acc;
        }, 0);
        return Math.max(baseLessons, maxExtra);
    }, [attendanceData]);

    // 📌 بيانات التقرير الأسبوعي: كاع التلامذ اللي عندهم حصة بتاريخ داخل الأسبوع المختار + مجموع الأسبوع والمجموع الكلي
    const weeklyReportRows = useMemo(() => {
        const rows: Array<{
            studentId: string;
            studentName: string;
            lessons: Array<{ lessonNum: number; dateIso: string }>;
            totalAll: number;
        }> = [];

        for (const student of activeStudents) {
            const sid = String(student.id);
            const record = attendanceData.find((a) => String(a.student_id) === sid) || ({} as Partial<AttendanceRecord>);
            const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
            const allLessonNums = Array.from(
                new Set([
                    ...Array.from({ length: baseLessons }, (_, i) => i + 1),
                    ...extras,
                ])
            ).sort((a, b) => a - b);

            const matchedLessons: Array<{ lessonNum: number; dateIso: string }> = [];
            let totalAll = 0;

            for (const num of allLessonNums) {
                const isDone = num <= baseLessons ? Boolean(record[`s${num}`]) : extras.includes(num);
                if (!isDone) continue;
                totalAll++;

                const dateIso = getEffectiveLessonDate(student, record, num);
                if (dateIso && dateIso >= weekStart && dateIso <= weekEnd) {
                    matchedLessons.push({ lessonNum: num, dateIso });
                }
            }

            if (matchedLessons.length > 0) {
                rows.push({
                    studentId: sid,
                    studentName: `${student.first_name || ''} ${student.last_name || ''}`.trim(),
                    lessons: matchedLessons,
                    totalAll,
                });
            }
        }

        return rows;
    }, [activeStudents, attendanceData, lessonDates, notifDatesByStudentAndNum, weekStart, weekEnd]);

    const weeklyTotalLessons = useMemo(
        () => weeklyReportRows.reduce((sum, r) => sum + r.lessons.length, 0),
        [weeklyReportRows]
    );

    const weeklyTotalAllStudents = useMemo(
        () => weeklyReportRows.reduce((sum, r) => sum + r.totalAll, 0),
        [weeklyReportRows]
    );

    // 📌 بيانات التقرير الشهري: لتلميذ واحد مختار فـ الشهر المختار
    const monthlyStudentReport = useMemo(() => {
        const student = activeStudents.find((s) => String(s.id) === String(selectedMonthlyStudentId));
        if (!student) return null;

        const sid = String(student.id);
        const record = attendanceData.find((a) => String(a.student_id) === sid) || ({} as Partial<AttendanceRecord>);
        const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
        const allLessonNums = Array.from(
            new Set([
                ...Array.from({ length: baseLessons }, (_, i) => i + 1),
                ...extras,
            ])
        ).sort((a, b) => a - b);

        const matchedLessons: Array<{ lessonNum: number; dateIso: string }> = [];

        for (const num of allLessonNums) {
            const isDone = num <= baseLessons ? Boolean(record[`s${num}`]) : extras.includes(num);
            if (!isDone) continue;
            const dateIso = getEffectiveLessonDate(student, record, num);
            if (dateIso && getMonthKeyFromIso(dateIso) === selectedMonth) {
                matchedLessons.push({ lessonNum: num, dateIso });
            }
        }

        return {
            studentId: sid,
            studentName: `${student.first_name || ''} ${student.last_name || ''}`.trim(),
            lessons: matchedLessons,
            total: matchedLessons.length,
        };
    }, [activeStudents, attendanceData, lessonDates, notifDatesByStudentAndNum, selectedMonthlyStudentId, selectedMonth]);

    const handleTriggerPrint = (mode: 'weekly' | 'monthly') => {
        setPrintMode(mode);
        setTimeout(() => {
            if (typeof window !== 'undefined') {
                window.print();
            }
        }, 60);
    };

    return (
        <div className="space-y-6" dir="rtl">
            <div className="flex flex-wrap items-center justify-between gap-3 px-2">
                <h2 className="text-xl font-black text-[#04b55f] italic uppercase">✅ تتبع الحصص المنجزة</h2>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setPrintMode('weekly');
                            setIsWeeklyModalOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-black shadow-sm transition-colors cursor-pointer"
                    >
                        <CalendarRange size={15} />
                        <span>PDF أسبوعي</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setPrintMode('monthly');
                            setIsMonthlyModalOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#04b55f] hover:bg-emerald-700 text-white text-xs font-black shadow-sm transition-colors cursor-pointer"
                    >
                        <FileText size={15} />
                        <span>PDF شهري</span>
                    </button>
                </div>
            </div>

            {/* 📱 نسخة التليفون */}
            <div className="grid grid-cols-1 gap-4 sm:hidden text-right" dir="rtl">
                {activeStudents.map((student) => {
                    const name = `${student.first_name} ${student.last_name}`;
                    const record = attendanceData.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
                    const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
                    const lastExtraLesson = extras.length > 0 ? Math.max(...extras) : baseLessons;

                    return (
                        <div key={student.id} className="bg-white border-2 border-slate-100 rounded-[30px] p-6 shadow-sm">
                            <div className="flex justify-between items-start mb-4 border-b border-slate-50 pb-3">
                                <div className="flex flex-col gap-1">
                                    <span className="font-black text-slate-800 italic text-lg leading-tight">{name}</span>
                                    {student.registration_date && (
                                        <div className="flex items-center gap-1 text-[9px] text-slate-400 font-bold">
                                            <Clock size={10} />
                                            <span>{formatRegDate(student.registration_date, student.created_at)}</span>
                                        </div>
                                    )}
                                </div>
                                <span className="text-[10px] bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full font-black uppercase">مرشح</span>
                            </div>

                            <div className="grid grid-cols-4 gap-3">
                                {Array.from({ length: baseLessons }).map((_, i) => {
                                    const lessonNum = i + 1;
                                    const isDone = !!record[`s${lessonNum}`];
                                    const effectiveIso = isDone ? getEffectiveLessonDate(student, record, lessonNum) : '';
                                    const dateLabel = effectiveIso ? formatDisplayDate(effectiveIso) : '';
                                    return (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => handleToggleLessonWithDate(student.id, name, lessonNum, isDone)}
                                            className={`flex flex-col items-center justify-center p-2 rounded-2xl border-2 transition-all active:scale-90 ${isDone ? 'bg-[#04b55f] border-[#04b55f] text-white' : 'bg-white border-slate-100 text-slate-300'}`}
                                        >
                                            <span className="text-[9px] font-black mb-0.5">ح{lessonNum}</span>
                                            <CheckCircle2 size={16} strokeWidth={isDone ? 3 : 2} />
                                            {dateLabel && (
                                                <span className="text-[8px] font-bold mt-0.5 opacity-90">{dateLabel.slice(0, 5)}</span>
                                            )}
                                        </button>
                                    );
                                })}
                                {extras.sort((a: number, b: number) => a - b).map((num: number) => {
                                    const effectiveIso = getEffectiveLessonDate(student, record, num);
                                    const dateLabel = effectiveIso ? formatDisplayDate(effectiveIso) : '';
                                    return (
                                        <button
                                            key={num}
                                            type="button"
                                            onClick={() => handleToggleLessonWithDate(student.id, name, num, true)}
                                            className="flex flex-col items-center justify-center p-2 rounded-2xl border-2 bg-[#04b55f] border-[#04b55f] text-white transition-all active:scale-90"
                                        >
                                            <span className="text-[9px] font-black mb-0.5">ح{num}</span>
                                            <CheckCircle2 size={16} strokeWidth={3} />
                                            {dateLabel && (
                                                <span className="text-[8px] font-bold mt-0.5 opacity-90">{dateLabel.slice(0, 5)}</span>
                                            )}
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    onClick={() => handleToggleLessonWithDate(student.id, name, lastExtraLesson + 1, false)}
                                    className="flex flex-col items-center justify-center p-2 rounded-2xl border-2 border-dashed border-slate-200 text-slate-300 hover:border-[#04b55f] hover:text-[#04b55f] transition-all active:scale-95"
                                >
                                    <span className="text-[9px] font-black mb-1">إضافة</span>
                                    <PlusCircle size={18} />
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* 💻 نسخة الـ PC */}
            <div className="hidden sm:block">
                <div className="overflow-x-auto no-scrollbar border-2 border-slate-100 rounded-[40px] shadow-sm bg-white">
                    <table className="w-full text-right border-separate border-spacing-0" dir="rtl">
                        <thead className="bg-slate-50/50">
                            <tr className="text-[10px] text-slate-400 font-black uppercase italic">
                                <th className="py-5 px-6 text-sm font-black text-slate-800 text-right sticky right-0 z-[60] bg-white border-l-2 border-slate-100 shadow-[2px_0_5px_rgba(0,0,0,0.02)]">اسم المرشح</th>
                                {Array.from({ length: maxLessonCol }).map((_, i) => (
                                    <th key={i} className="text-center py-5 min-w-[68px]">ح{i + 1}</th>
                                ))}
                                <th className="w-20"></th>
                            </tr>
                        </thead>

                        <tbody>
                            {activeStudents.map((student) => {
                                const name = `${student.first_name} ${student.last_name}`;
                                const record = attendanceData.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
                                const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
                                const lastExtraLesson = extras.length > 0 ? Math.max(...extras) : baseLessons;

                                return (
                                    <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="py-4 px-6 sticky right-0 z-20 bg-white border-l-2 border-slate-100 shadow-[2px_0_5px_rgba(0,0,0,0.02)]">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-black text-slate-700 italic">{name}</span>
                                                {student.registration_date && (
                                                    <span className="text-[8px] text-slate-400 font-bold flex items-center gap-1 mt-1">
                                                        <Clock size={8} />
                                                        {formatRegDate(student.registration_date, student.created_at)}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        {Array.from({ length: baseLessons }).map((_, i) => {
                                            const lessonNum = i + 1;
                                            const isDone = !!record[`s${lessonNum}`];
                                            const effectiveIso = isDone ? getEffectiveLessonDate(student, record, lessonNum) : '';
                                            const dateLabel = effectiveIso ? formatDisplayDate(effectiveIso) : '';
                                            return (
                                                <td key={i} className="p-2 text-center border-b border-slate-50">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleLessonWithDate(student.id, name, lessonNum, isDone)}
                                                        title={dateLabel ? `ح${lessonNum} — ${dateLabel}` : `ح${lessonNum}`}
                                                        className={`w-12 h-12 rounded-2xl border-2 transition-all flex flex-col items-center justify-center mx-auto shadow-sm active:scale-90 ${isDone ? 'bg-[#04b55f] border-[#04b55f] text-white' : 'bg-white border-slate-200 text-slate-200 hover:border-[#04b55f]'}`}
                                                    >
                                                        <CheckCircle2 size={16} strokeWidth={isDone ? 3 : 2} />
                                                        {dateLabel && (
                                                            <span className="text-[7px] font-bold leading-none mt-0.5">{dateLabel.slice(0, 5)}</span>
                                                        )}
                                                    </button>
                                                </td>
                                            );
                                        })}
                                        {extras.sort((a: number, b: number) => a - b).map((num: number) => {
                                            const effectiveIso = getEffectiveLessonDate(student, record, num);
                                            const dateLabel = effectiveIso ? formatDisplayDate(effectiveIso) : '';
                                            return (
                                                <td key={num} className="p-2 text-center border-b border-slate-50">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleLessonWithDate(student.id, name, num, true)}
                                                        title={dateLabel ? `ح${num} — ${dateLabel}` : `ح${num}`}
                                                        className="w-12 h-12 rounded-2xl border-2 bg-[#04b55f] border-[#04b55f] text-white transition-all flex flex-col items-center justify-center mx-auto shadow-sm"
                                                    >
                                                        <CheckCircle2 size={16} strokeWidth={3} />
                                                        {dateLabel && (
                                                            <span className="text-[7px] font-bold leading-none mt-0.5">{dateLabel.slice(0, 5)}</span>
                                                        )}
                                                    </button>
                                                </td>
                                            );
                                        })}
                                        <td className="p-2 text-center border-b border-slate-50">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleLessonWithDate(student.id, name, lastExtraLesson + 1, false)}
                                                className="w-10 h-10 rounded-2xl border-2 border-dashed border-slate-300 text-slate-300 hover:border-[#04b55f] hover:text-[#04b55f] hover:bg-emerald-50 transition-all flex items-center justify-center mx-auto group-hover:scale-110 shadow-sm cursor-pointer"
                                                title="إضافة حصة إضافية"
                                            >
                                                <PlusCircle size={22} />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 📅 مودال PDF الأسبوعي */}
            {isWeeklyModalOpen && (
                <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                            <h3 className="text-base font-black text-slate-800 flex items-center gap-2">
                                <CalendarRange size={18} className="text-slate-900" />
                                <span>PDF أسبوعي — جميع المترشحين</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsWeeklyModalOpen(false)}
                                className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                            <div>
                                <label className="block text-[11px] font-black text-slate-500 mb-1">من تاريخ</label>
                                <input
                                    type="date"
                                    value={weekStart}
                                    onChange={(e) => setWeekStart(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-black text-slate-500 mb-1">إلى تاريخ</label>
                                <input
                                    type="date"
                                    value={weekEnd}
                                    onChange={(e) => setWeekEnd(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                                />
                            </div>
                        </div>

                        <div className="overflow-y-auto flex-1 border border-slate-200 rounded-2xl">
                            <table className="w-full text-right border-collapse text-xs">
                                <thead className="bg-slate-50 text-slate-700 font-black">
                                    <tr>
                                        <th className="p-3 border-b border-slate-200">المترشح</th>
                                        <th className="p-3 border-b border-slate-200">الحصة وتاريخها</th>
                                        <th className="p-3 border-b border-slate-200 text-center">مجموع الأسبوع</th>
                                        <th className="p-3 border-b border-slate-200 text-center">المجموع الكلي</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {weeklyReportRows.length > 0 ? (
                                        weeklyReportRows.map((row) => (
                                            <tr key={row.studentId} className="border-b border-slate-100">
                                                <td className="p-3 font-black text-slate-800">{row.studentName}</td>
                                                <td className="p-3 font-bold text-slate-700 space-y-1">
                                                    {row.lessons.map((l) => (
                                                        <div key={l.lessonNum} className="flex items-center gap-2 text-[11px]">
                                                            <span className="font-black">ح{l.lessonNum}</span>
                                                            <span>—</span>
                                                            <input
                                                                type="date"
                                                                value={l.dateIso}
                                                                onChange={(e) => handleUpdateLessonDate(row.studentId, l.lessonNum, e.target.value)}
                                                                className="border border-slate-200 rounded px-1.5 py-0.5 text-[11px] font-bold"
                                                            />
                                                        </div>
                                                    ))}
                                                </td>
                                                <td className="p-3 text-center font-black text-slate-900">
                                                    {row.lessons.length}
                                                </td>
                                                <td className="p-3 text-center font-black text-emerald-700">
                                                    {row.totalAll}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={4} className="p-6 text-center text-slate-400 font-bold">
                                                لا توجد حصص بتاريخ مسجل في هذا الأسبوع
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100">
                            <span className="text-xs font-black text-slate-700">
                                مجموع الأسبوع: {weeklyTotalLessons} • المجموع الكلي: {weeklyTotalAllStudents}
                            </span>

                            <button
                                type="button"
                                onClick={() => handleTriggerPrint('weekly')}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                            >
                                <Printer size={15} />
                                <span>طباعة PDF</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 🗓️ مودال PDF الشهري */}
            {isMonthlyModalOpen && (
                <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
                    <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                            <h3 className="text-base font-black text-slate-800 flex items-center gap-2">
                                <FileText size={18} className="text-[#04b55f]" />
                                <span>PDF شهري — مترشح واحد</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsMonthlyModalOpen(false)}
                                className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                            <div>
                                <label className="block text-[11px] font-black text-slate-500 mb-1">اختر المترشح</label>
                                <select
                                    value={selectedMonthlyStudentId}
                                    onChange={(e) => setSelectedMonthlyStudentId(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                                >
                                    {activeStudents.map((st) => (
                                        <option key={st.id} value={String(st.id)}>
                                            {`${st.first_name || ''} ${st.last_name || ''}`.trim()}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-black text-slate-500 mb-1">اختر الشهر</label>
                                <input
                                    type="month"
                                    value={selectedMonth}
                                    onChange={(e) => setSelectedMonth(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                                />
                            </div>
                        </div>

                        <div className="overflow-y-auto flex-1 border border-slate-200 rounded-2xl">
                            <table className="w-full text-right border-collapse text-xs">
                                <thead className="bg-slate-50 text-slate-700 font-black">
                                    <tr>
                                        <th className="p-3 border-b border-slate-200">الحصة</th>
                                        <th className="p-3 border-b border-slate-200">التاريخ</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {monthlyStudentReport && monthlyStudentReport.lessons.length > 0 ? (
                                        monthlyStudentReport.lessons.map((l) => (
                                            <tr key={l.lessonNum} className="border-b border-slate-100">
                                                <td className="p-3 font-black text-slate-800">حصة {l.lessonNum}</td>
                                                <td className="p-3 font-bold text-slate-700">
                                                    <input
                                                        type="date"
                                                        value={l.dateIso}
                                                        onChange={(e) => handleUpdateLessonDate(monthlyStudentReport.studentId, l.lessonNum, e.target.value)}
                                                        className="border border-slate-200 rounded px-2 py-0.5 text-xs font-bold"
                                                    />
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={2} className="p-6 text-center text-slate-400 font-bold">
                                                لا توجد حصص لهذا المترشح في الشهر المختار
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100">
                            <span className="text-xs font-black text-slate-700">
                                المجموع: {monthlyStudentReport?.total ?? 0}
                            </span>

                            <button
                                type="button"
                                onClick={() => handleTriggerPrint('monthly')}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#04b55f] hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                            >
                                <Printer size={15} />
                                <span>طباعة PDF</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 🖨️ بورتال الطباعة: PDF سامبل وعادي بلا زواق وبلا header الصفحة */}
            {mounted && createPortal(
                <div className="hamza-pdf-print-portal" dir="rtl">
                    <div className="p-6 bg-white text-black">
                        {printMode === 'monthly' ? (
                            <div>
                                <h1 className="text-base font-bold mb-1">
                                    كشف الحصص الشهري — {monthlyStudentReport?.studentName || ''}
                                </h1>
                                <p className="text-xs mb-4">الشهر: {selectedMonth}</p>

                                <table className="w-full border-collapse border border-black text-xs text-right mb-3">
                                    <thead>
                                        <tr>
                                            <th className="border border-black p-2">الحصة</th>
                                            <th className="border border-black p-2">التاريخ</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {monthlyStudentReport && monthlyStudentReport.lessons.length > 0 ? (
                                            monthlyStudentReport.lessons.map((l) => (
                                                <tr key={l.lessonNum}>
                                                    <td className="border border-black p-2">حصة {l.lessonNum}</td>
                                                    <td className="border border-black p-2">{formatDisplayDate(l.dateIso)}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={2} className="border border-black p-3 text-center">لا توجد حصص</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>

                                <p className="text-xs font-bold">المجموع: {monthlyStudentReport?.total ?? 0}</p>
                            </div>
                        ) : (
                            <div>
                                <h1 className="text-base font-bold mb-1">
                                    كشف الحصص الأسبوعي
                                </h1>
                                <p className="text-xs mb-4">
                                    من {formatDisplayDate(weekStart)} إلى {formatDisplayDate(weekEnd)}
                                </p>

                                <table className="w-full border-collapse border border-black text-xs text-right mb-3">
                                    <thead>
                                        <tr>
                                            <th className="border border-black p-2">المترشح</th>
                                            <th className="border border-black p-2">الحصة والتاريخ</th>
                                            <th className="border border-black p-2 text-center">مجموع الأسبوع</th>
                                            <th className="border border-black p-2 text-center">المجموع الكلي</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {weeklyReportRows.length > 0 ? (
                                            weeklyReportRows.map((row) => (
                                                <tr key={row.studentId}>
                                                    <td className="border border-black p-2">{row.studentName}</td>
                                                    <td className="border border-black p-2">
                                                        {row.lessons.map((l) => `ح${l.lessonNum} (${formatDisplayDate(l.dateIso)})`).join(' ، ')}
                                                    </td>
                                                    <td className="border border-black p-2 text-center">{row.lessons.length}</td>
                                                    <td className="border border-black p-2 text-center">{row.totalAll}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={4} className="border border-black p-3 text-center">لا توجد حصص</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>

                                <p className="text-xs font-bold">
                                    مجموع الأسبوع: {weeklyTotalLessons} — المجموع الكلي: {weeklyTotalAllStudents}
                                </p>
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            <style jsx global>{`
                .hamza-pdf-print-portal {
                    display: none;
                }

                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 10mm;
                    }

                    body > *:not(.hamza-pdf-print-portal) {
                        display: none !important;
                    }

                    .hamza-pdf-print-portal {
                        display: block !important;
                        position: static !important;
                        background: #ffffff !important;
                        color: #000000 !important;
                    }
                }
            `}</style>
        </div>
    );
}