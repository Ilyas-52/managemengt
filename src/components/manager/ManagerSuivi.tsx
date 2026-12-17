'use client';
import { useState, useMemo, useEffect } from 'react';
import { Activity, Printer, CheckCircle2, UserCircle, Flame, UserX, Users, Trash2, RotateCcw } from 'lucide-react';
import { supabase } from '@/lib/supabase';

import { Student, AttendanceRecord, Agency } from '@/types/dashboard';

interface Props {
    students: Student[];
    hamzaAttendance: AttendanceRecord[];
    selectedAgency?: Agency | null;
    instructorName?: string;
    notifications?: any[];
}

type ActivityFilterMode = 'all' | 'active' | 'inactive';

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

const formatShortDate = (raw?: unknown): string => {
    if (!raw) return '';
    const parsed = new Date(String(raw));
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
};

const formatFullDateTime = (raw?: unknown): string => {
    if (!raw) return '';
    const parsed = new Date(String(raw));
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const getWeekRange = (baseDate = new Date()) => {
    const d = new Date(baseDate);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay(); // 0 الأحد، 1 الاثنين ... 6 السبت
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    return { start: monday.getTime(), end: sunday.getTime() };
};

const isTimestampInCurrentWeek = (ms: number | null): boolean => {
    if (!ms || Number.isNaN(ms)) return false;
    const { start, end } = getWeekRange(new Date());
    return ms >= start && ms <= end;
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

export default function ManagerSuivi({ students, hamzaAttendance, selectedAgency, instructorName, notifications: propNotifications }: Props) {
    const baseLessons = 12;
    const [activityFilter, setActivityFilter] = useState<ActivityFilterMode>('all');
    const [removedTableStudentIds, setRemovedTableStudentIds] = useState<string[]>([]);
    const [showRemovedTray, setShowRemovedTray] = useState(false);
    const [fetchedNotifications, setFetchedNotifications] = useState<any[]>([]);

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

    const attendanceNotifications = useMemo(() => {
        const source = Array.isArray(propNotifications) && propNotifications.length > 0
            ? propNotifications
            : fetchedNotifications;

        return (source || []).filter((notif: any) => {
            if (!notif?.created_at) return false;
            const isoDate = toLocalIsoDate(notif.created_at);
            if (!isoDate || isoDate < ACTIVITY_START_DATE) return false;
            const msg = String(notif.message || '');
            return notif.type === 'ATTENDANCE_MARK' || notif.category === 'attendance' || msg.includes('سجل الحصة');
        });
    }, [propNotifications, fetchedNotifications]);

    const lessonDateByStudentAndNum = useMemo(() => {
        const map = new Map<string, string>();

        const sortedNotifs = [...attendanceNotifications].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        for (const notif of sortedNotifs) {
            const msg = String(notif.message || '');
            const lessonNum = parseLessonNumFromMessage(msg);
            if (!lessonNum) continue;

            const msgStudentName = extractStudentNameFromMessage(msg);
            const matchedStudent = students.find(st => {
                const fullName = `${st.first_name || ''} ${st.last_name || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();
                if (msgStudentName && fullName === msgStudentName) return true;
                if (notif.student_id && String(notif.student_id) === String(st.id)) return true;
                return false;
            });

            const studentKey = matchedStudent ? String(matchedStudent.id) : msgStudentName;
            if (!studentKey) continue;

            const key = `${studentKey}|${lessonNum}`;
            if (!map.has(key)) {
                map.set(key, String(notif.created_at));
            }
        }

        return map;
    }, [attendanceNotifications, students]);

    const getLessonRecordedDate = (student: Student, record: Partial<AttendanceRecord>, lessonNum: number): string => {
        const byId = lessonDateByStudentAndNum.get(`${String(student.id)}|${lessonNum}`);
        if (byId) return byId;

        const fullName = `${student.first_name || ''} ${student.last_name || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();
        const byName = fullName ? lessonDateByStudentAndNum.get(`${fullName}|${lessonNum}`) : '';
        if (byName) return byName;

        if (lessonNum <= baseLessons && typeof record[`s${lessonNum}`] === 'string' && record[`s${lessonNum}`] !== 'true') {
            return String(record[`s${lessonNum}`]);
        }

        return '';
    };

    const getExtraFallbackDate = (student: Student, record: Partial<AttendanceRecord>): string => {
        return (
            (record as any).updated_at ||
            (record as any).created_at ||
            student.registration_date ||
            student.created_at ||
            (student as any).inscription_date ||
            ''
        );
    };

    const isStudentActiveByRule = (student: Student, record: Partial<AttendanceRecord>): boolean => {
        const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
        const completedLessonNums: number[] = [];

        for (let i = 1; i <= baseLessons; i++) {
            if (!!record[`s${i}`]) completedLessonNums.push(i);
        }
        for (const ex of extras) {
            completedLessonNums.push(Number(ex));
        }

        if (completedLessonNums.length === 0) return false;

        const recordedTimestampsMs: number[] = [];
        for (const num of completedLessonNums) {
            const rawDt = getLessonRecordedDate(student, record, num);
            if (!rawDt) continue;
            if (toLocalIsoDate(rawDt) < ACTIVITY_START_DATE) continue;
            const ms = new Date(rawDt).getTime();
            if (!Number.isNaN(ms)) recordedTimestampsMs.push(ms);
        }

        if (recordedTimestampsMs.length > 0) {
            const latestMs = Math.max(...recordedTimestampsMs);
            const inCurrentWeek = recordedTimestampsMs.some(ms => isTimestampInCurrentWeek(ms));
            if (inCurrentWeek) return true;

            const nowMs = Date.now();
            return nowMs - latestMs < TWO_WEEKS_MS;
        }

        const fullName = `${student.first_name || ''} ${student.last_name || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();
        const studentNotifMs = attendanceNotifications
            .filter(n => {
                const msgName = extractStudentNameFromMessage(String(n.message || ''));
                return (fullName && msgName === fullName) || (n.student_id && String(n.student_id) === String(student.id));
            })
            .map(n => new Date(n.created_at).getTime())
            .filter(ms => !Number.isNaN(ms));

        if (studentNotifMs.length > 0) {
            const latestNotifMs = Math.max(...studentNotifMs);
            if (studentNotifMs.some(ms => isTimestampInCurrentWeek(ms))) return true;
            return Date.now() - latestNotifMs < TWO_WEEKS_MS;
        }

        return false;
    };

    const activeStudents = useMemo(() => {
        return students.filter(student => {
            const isArchivedStatus = student.status === 'archived';
            const isArchivedBool = (student as any).is_archived === true || (student as any).archived === true;
            const isRemovedFromView = removedTableStudentIds.includes(String(student.id));
            return !isArchivedStatus && !isArchivedBool && !isRemovedFromView;
        });
    }, [students, removedTableStudentIds]);

    const weeklyActiveStudents = useMemo(() => {
        return activeStudents.filter(student => {
            const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
            return isStudentActiveByRule(student, record);
        });
    }, [activeStudents, hamzaAttendance, lessonDateByStudentAndNum, attendanceNotifications]);

    const weeklyInactiveStudents = useMemo(() => {
        return activeStudents.filter(student => {
            const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
            return !isStudentActiveByRule(student, record);
        });
    }, [activeStudents, hamzaAttendance, lessonDateByStudentAndNum, attendanceNotifications]);

    const displayedStudents = useMemo(() => {
        if (activityFilter === 'active') return weeklyActiveStudents;
        if (activityFilter === 'inactive') return weeklyInactiveStudents;
        return activeStudents;
    }, [activityFilter, activeStudents, weeklyActiveStudents, weeklyInactiveStudents]);

    const tableStudents = displayedStudents;

    const removedTableStudents = useMemo(() => {
        return students.filter(student => {
            const isArchivedStatus = student.status === 'archived';
            const isArchivedBool = (student as any).is_archived === true || (student as any).archived === true;
            return !isArchivedStatus && !isArchivedBool && removedTableStudentIds.includes(String(student.id));
        });
    }, [students, removedTableStudentIds]);

    const handleRemoveFromTable = (studentId: string | number) => {
        setRemovedTableStudentIds(prev => (prev.includes(String(studentId)) ? prev : [...prev, String(studentId)]));
    };

    const handleRestoreToTable = (studentId: string | number) => {
        setRemovedTableStudentIds(prev => prev.filter(id => id !== String(studentId)));
    };

    const handleRestoreAllToTable = () => {
        setRemovedTableStudentIds([]);
    };

    const handleCycleToggle = () => {
        setActivityFilter(prev => {
            if (prev === 'all') return 'active';
            if (prev === 'active') return 'inactive';
            return 'all';
        });
    };

    const currentModeLabel =
        activityFilter === 'active'
            ? 'تلاميذ نشيطين'
            : activityFilter === 'inactive'
                ? 'تلاميذ غير نشيطين'
                : 'الكل';

    const handlePrint = () => {
        const maxLessonOverall = Math.max(baseLessons, ...hamzaAttendance.map(a =>
            Array.isArray(a.extra_lessons) ? Math.max(0, ...a.extra_lessons) : 0
        ));

        const rows = displayedStudents.map(student => {
            const fullName = `${student.first_name} ${student.last_name}`;
            const rawDate = student.registration_date || student.created_at || (student as any).inscription_date;
            const inscriptionDate = rawDate
                ? new Date(rawDate).toLocaleDateString('fr-FR')
                : '----/--/--';

            const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
            const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
            const extraFallback = getExtraFallbackDate(student, record);

            let totalDone = 0;

            const cells = Array.from({ length: maxLessonOverall }).map((_, i) => {
                const num = i + 1;
                let isDone = false;
                if (num <= baseLessons) {
                    isDone = !!record[`s${num}`];
                } else {
                    isDone = extras.includes(num);
                }
                if (isDone) totalDone++;
                const recordedDt = isDone ? getLessonRecordedDate(student, record, num) : '';
                const effectiveDt = isDone
                    ? (recordedDt || (num > baseLessons ? extraFallback : ''))
                    : '';
                const recDate = effectiveDt ? formatShortDate(effectiveDt) : '';
                return `<td style="${num > baseLessons ? 'background-color: #f0f9ff;' : ''}">${isDone ? `<span class="check-icon">✓</span>${recDate ? `<div style="font-size:6.5px;color:#475569;">${recDate}</div>` : ''}` : ''}</td>`;
            }).join('');

            return `
        <tr>
            <td class="student-name">
                <div>${fullName}</div>
                <div class="inscription-date">التسجيل: ${inscriptionDate}</div>
            </td>
            ${cells}
            <td class="total-cell">${totalDone}</td>
        </tr>
    `;
        }).join('');

        const subtitleLabel =
            activityFilter === 'active'
                ? 'تلاميذ نشيطين — حصة واحدة على الأقل في الأسبوع'
                : activityFilter === 'inactive'
                    ? 'تلاميذ غير نشيطين — بدون حصة في الأسبوع'
                    : 'نظام الحصص النشيطة فقط';

        const htmlContent = `
    <html>
        <head>
            <title>تقرير تتبع الحصص</title>
            <style>
                @page { 
                    size: A4 portrait; 
                    margin: 6mm 5mm 5mm 5mm; 
                }
                body { 
                    font-family: 'Arial', sans-serif; 
                    dir: rtl; 
                    padding: 10px; 
                    color: #000; 
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }
                .header { text-align: center; margin-bottom: 15px; border-bottom: 4px solid #04b55f; padding-bottom: 10px; }
                table { width: 100% !important; border-collapse: collapse; }
                tr { page-break-inside: avoid !important; }
                th, td { border: 1.5px solid #333; padding: 4px 2px; text-align: center; font-size: 9px; }
                th { background-color: #f8f8f8; font-weight: bold; }
                .student-name { text-align: right; padding-right: 8px; width: 110px; font-weight: bold; }
                .inscription-date { font-size: 7.5px; font-weight: normal; color: #666; margin-top: 2px; }
                .total-cell { background-color: #f0fdf4; font-weight: 900; color: #04b55f; width: 40px; }
                .check-icon { color: #04b55f; font-size: 14px; font-weight: 900; }
            </style>
        </head>
        <body dir="rtl">
            <div class="header">
                <h1>Auto Ecole ${selectedAgency?.name || 'Boudinar'}</h1>
                <p style="font-size: 10px; font-weight: bold;">سجل تتبع حصص السياقة (${subtitleLabel})</p>
            </div>
            <table>
                <thead>
                    <tr>
                        <th style="width: 110px;">المرشح / تاريخ التسجيل</th>
                        ${Array.from({ length: maxLessonOverall }).map((_, i) => `<th>ح${i + 1}</th>`).join('')}
                        <th style="width: 40px;">المجموع</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </body>
    </html>`;

        const printWindow = window.open('', '_blank');
        if (!printWindow) return alert("يرجى السماح بالـ Pop-ups");
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        setTimeout(() => { printWindow.focus(); printWindow.print(); }, 800);
    };

    return (
        <div className="space-y-6 overflow-x-hidden font-black italic tracking-tighter w-full pb-24 px-1 sm:px-0" dir="rtl">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 no-print px-3">
                <h2 className="text-lg font-black text-[#04b55f] flex items-center gap-2 uppercase">
                    <Activity size={20} /> تتبع الحصص العام
                </h2>
                <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                    <button
                        type="button"
                        onClick={handleCycleToggle}
                        className={`w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-4 rounded-[22px] text-xs font-black shadow-xl transition-all active:scale-95 border-2 cursor-pointer ${
                            activityFilter === 'active'
                                ? 'bg-[#04b55f] text-white border-slate-900'
                                : activityFilter === 'inactive'
                                    ? 'bg-rose-600 text-white border-slate-900'
                                    : 'bg-white text-slate-900 border-slate-900 hover:bg-emerald-50'
                        }`}
                    >
                        {activityFilter === 'active' ? (
                            <Flame size={17} />
                        ) : activityFilter === 'inactive' ? (
                            <UserX size={17} />
                        ) : (
                            <Users size={17} />
                        )}
                        <span>{currentModeLabel}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                            activityFilter === 'active'
                                ? 'bg-white text-[#04b55f]'
                                : activityFilter === 'inactive'
                                    ? 'bg-white text-rose-600'
                                    : 'bg-emerald-50 text-[#04b55f]'
                        }`}>
                            {displayedStudents.length}
                        </span>
                    </button>

                    <div className="flex items-center bg-white border-2 border-slate-900 rounded-[22px] p-1 shadow-sm w-full sm:w-auto justify-center">
                        <button
                            type="button"
                            onClick={() => setActivityFilter('active')}
                            className={`px-3.5 py-2.5 rounded-[16px] text-[11px] font-black transition-all cursor-pointer border-none ${
                                activityFilter === 'active'
                                    ? 'bg-[#04b55f] text-white'
                                    : 'bg-transparent text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            نشيطين ({weeklyActiveStudents.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActivityFilter('inactive')}
                            className={`px-3.5 py-2.5 rounded-[16px] text-[11px] font-black transition-all cursor-pointer border-none ${
                                activityFilter === 'inactive'
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-transparent text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            غير نشيطين ({weeklyInactiveStudents.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActivityFilter('all')}
                            className={`px-3.5 py-2.5 rounded-[16px] text-[11px] font-black transition-all cursor-pointer border-none ${
                                activityFilter === 'all'
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-transparent text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            الكل ({activeStudents.length})
                        </button>
                    </div>

                    {removedTableStudents.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setShowRemovedTray(prev => !prev)}
                            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-amber-100 text-amber-900 border-2 border-slate-900 px-5 py-4 rounded-[22px] text-xs font-black shadow-sm hover:bg-amber-200 transition-all active:scale-95 cursor-pointer"
                        >
                            <RotateCcw size={16} />
                            <span>المحذوفين من الجدول ({removedTableStudents.length})</span>
                        </button>
                    )}

                    <button onClick={handlePrint} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-slate-900 text-white px-8 py-4 rounded-[22px] text-xs font-black shadow-xl hover:bg-black transition-all active:scale-95 border-none cursor-pointer">
                        <Printer size={18} /> استخراج PDF
                    </button>
                </div>
            </div>

            {showRemovedTray && removedTableStudents.length > 0 && (
                <div className="bg-amber-50 border-2 border-slate-900 rounded-[28px] p-4 mx-3 sm:mx-0 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black text-slate-900">تلاميذ محذوفون من الجدول:</span>
                        {removedTableStudents.map(st => (
                            <button
                                key={st.id}
                                type="button"
                                onClick={() => handleRestoreToTable(st.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:border-emerald-600 text-xs font-black text-slate-800 hover:text-emerald-700 transition-all cursor-pointer"
                            >
                                <RotateCcw size={13} />
                                <span>{st.first_name} {st.last_name}</span>
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={handleRestoreAllToTable}
                        className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black hover:bg-black transition-all cursor-pointer border-none"
                    >
                        إرجاع الكل للجدول
                    </button>
                </div>
            )}

            {/* 📱 نسخة التليفون: Cards */}
            <div className="grid grid-cols-1 gap-4 sm:hidden px-3">
                {displayedStudents.map(student => {
                    const fullName = `${student.first_name} ${student.last_name}`;
                    const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
                    const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
                    const extraFallback = getExtraFallbackDate(student, record);

                    let totalDone = 0;
                    Array.from({ length: 12 }).forEach((_, i) => { if (!!record[`s${i + 1}`]) totalDone++; });
                    totalDone += extras.length;

                    return (
                        <div key={student.id} className="bg-white border-2 border-slate-900 rounded-[30px] p-5 shadow-sm">
                            <div className="flex justify-between items-start gap-2 mb-4 border-b border-slate-100 pb-3">
                                <div className="flex items-center gap-2">
                                    <UserCircle size={20} className="text-slate-400 shrink-0" />
                                    <span className="font-black text-slate-900 text-base">{fullName}</span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-black">
                                        {totalDone} حصة منجزة
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveFromTable(student.id)}
                                        title="حذف من الجدول"
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[10px] font-black transition-all cursor-pointer border border-rose-200"
                                    >
                                        <Trash2 size={12} />
                                        <span>حذف</span>
                                    </button>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {Array.from({ length: 12 }).map((_, i) => {
                                    const lessonNum = i + 1;
                                    const isDone = !!record[`s${lessonNum}`];
                                    const dtRaw = isDone ? getLessonRecordedDate(student, record, lessonNum) : '';
                                    const shortDt = isDone ? formatShortDate(dtRaw) : '';
                                    const fullDt = isDone ? formatFullDateTime(dtRaw) : '';
                                    return (
                                        <div
                                            key={i}
                                            title={fullDt ? `ح${lessonNum} — ${fullDt}` : `ح${lessonNum}`}
                                            className={`min-w-9 h-9 px-1.5 rounded-lg flex flex-col items-center justify-center border-2 ${isDone ? 'bg-[#04b55f] border-slate-900 text-white' : 'bg-slate-50 border-slate-100 text-transparent'}`}
                                        >
                                            <CheckCircle2 size={12} strokeWidth={4} />
                                            {shortDt && <span className="text-[7px] leading-none mt-0.5 font-bold">{shortDt}</span>}
                                        </div>
                                    );
                                })}
                                {extras.sort((a: number, b: number) => a - b).map((num: number) => {
                                    const dtRaw = getLessonRecordedDate(student, record, num) || extraFallback;
                                    const shortDt = formatShortDate(dtRaw);
                                    const fullDt = formatFullDateTime(dtRaw);
                                    return (
                                        <div
                                            key={num}
                                            title={fullDt ? `ح${num} — ${fullDt}` : `ح${num}`}
                                            className="min-w-9 h-9 px-1.5 rounded-lg flex flex-col items-center justify-center border-2 bg-blue-500 border-slate-900 text-white"
                                        >
                                            <CheckCircle2 size={12} strokeWidth={4} />
                                            {shortDt && <span className="text-[7px] leading-none mt-0.5 font-bold">{shortDt}</span>}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* 💻 نسخة الـ PC: الطابلو البيطوني */}
            <div className="hidden sm:block bg-white border-2 border-slate-900 rounded-[35px] overflow-hidden">
                <div className="overflow-x-auto w-full no-scrollbar">
                    <table className="w-full text-right min-w-[900px] border-separate border-spacing-0" dir="rtl">
                        <thead className="bg-slate-900 text-white">
                            <tr className="text-[11px] font-black uppercase">
                                <th className="py-5 px-6 sticky right-0 bg-slate-900 z-30 border-l border-white/10">المرشح</th>
                                {Array.from({ length: Math.max(baseLessons, ...hamzaAttendance.map(a => Array.isArray(a.extra_lessons) ? Math.max(0, ...a.extra_lessons) : 0)) }).map((_, i) => (
                                    <th key={i} className="text-center min-w-[56px]">ح{i + 1}</th>
                                ))}
                                <th className="text-center bg-emerald-600 w-24">المجموع</th>
                                <th className="text-center bg-rose-700 w-24">حذف</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y-2 divide-slate-100">
                            {tableStudents.map(student => {
                                const fullName = `${student.first_name} ${student.last_name}`;
                                const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
                                const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
                                const extraFallback = getExtraFallbackDate(student, record);

                                const maxL = Math.max(baseLessons, ...hamzaAttendance.map(a => Array.isArray(a.extra_lessons) ? Math.max(0, ...a.extra_lessons) : 0));
                                let totalDone = 0;

                                return (
                                    <tr key={student.id} className="hover:bg-emerald-50/30 group transition-all">
                                        <td className="py-5 px-6 text-sm font-black text-slate-900 italic sticky right-0 bg-white z-20 group-hover:bg-emerald-50/30 border-l-2 border-slate-100">{fullName}</td>
                                        {Array.from({ length: maxL }).map((_, i) => {
                                            const num = i + 1;
                                            let isDone = false;
                                            if (num <= baseLessons) isDone = !!record[`s${num}`];
                                            else isDone = extras.includes(num);

                                            if (isDone) totalDone++;

                                            const recordedDt = isDone ? getLessonRecordedDate(student, record, num) : '';
                                            const dtRaw = isDone
                                                ? (recordedDt || (num > baseLessons ? extraFallback : ''))
                                                : '';
                                            const shortDt = dtRaw ? formatShortDate(dtRaw) : '';
                                            const fullDt = dtRaw ? formatFullDateTime(dtRaw) : '';

                                            return (
                                                <td key={i} className="p-2 text-center">
                                                    <div
                                                        title={fullDt ? `ح${num} — ${fullDt}` : `ح${num}`}
                                                        className={`min-w-10 min-h-10 px-1 py-1 rounded-xl border-2 flex flex-col items-center justify-center mx-auto ${isDone ? (num > 12 ? 'bg-blue-500 border-slate-900' : 'bg-[#04b55f] border-slate-900') : 'bg-slate-50 border-slate-200 text-transparent'} text-white shadow-sm`}
                                                    >
                                                        <CheckCircle2 size={15} strokeWidth={3} />
                                                        {shortDt && <span className="text-[8px] leading-none mt-0.5 font-bold">{shortDt}</span>}
                                                    </div>
                                                </td>
                                            );
                                        })}
                                        <td className="text-center font-black text-emerald-600 bg-emerald-50/50 text-sm">{totalDone}</td>
                                        <td className="text-center p-2">
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveFromTable(student.id)}
                                                title="حذف من الجدول"
                                                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[11px] font-black transition-all cursor-pointer border border-rose-200"
                                            >
                                                <Trash2 size={14} />
                                                <span>حذف</span>
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
            <style jsx>{`
                .no-scrollbar::-webkit-scrollbar { display: none; }
                .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
            `}</style>
        </div>
    );
}