'use client';
import { useState, useMemo } from 'react';
import { Activity, Printer, CheckCircle2, UserCircle, Flame, UserX, Users, Trash2, RotateCcw } from 'lucide-react';

import { Student, AttendanceRecord, Agency } from '@/types/dashboard';

interface Props {
    students: Student[];
    hamzaAttendance: AttendanceRecord[];
    selectedAgency?: Agency | null;
    instructorName?: string;
}

type ActivityFilterMode = 'all' | 'active' | 'inactive';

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

const isDateInCurrentWeek = (rawDate: unknown): boolean => {
    if (!rawDate) return false;
    const parsed = new Date(String(rawDate)).getTime();
    if (Number.isNaN(parsed)) return false;
    const { start, end } = getWeekRange(new Date());
    return parsed >= start && parsed <= end;
};

const hasAtLeastOneLessonThisWeek = (record: Partial<AttendanceRecord>): boolean => {
    const baseLessons = 12;
    const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];
    const recAny = record as Record<string, any>;

    // 1) إلا كانت كاينة خريطة تواريخ لكل حصة (مثلاً lesson_dates / session_dates)
    const dateMaps = [recAny.lesson_dates, recAny.session_dates, recAny.sessions_dates, recAny.dates];
    for (const map of dateMaps) {
        if (map && typeof map === 'object') {
            for (let i = 1; i <= baseLessons; i++) {
                if (record[`s${i}`] && isDateInCurrentWeek(map[`s${i}`] ?? map[i] ?? map[String(i)])) {
                    return true;
                }
            }
            for (const extraNum of extras) {
                if (isDateInCurrentWeek(map[`e${extraNum}`] ?? map[`extra_${extraNum}`] ?? map[extraNum] ?? map[String(extraNum)])) {
                    return true;
                }
            }
        }
    }

    // 2) إلا كانت كاينة مصفوفة حصص مفصلة بتواريخها
    const detailedLists = [recAny.sessions, recAny.lessons_log, recAny.attendance_log];
    for (const list of detailedLists) {
        if (Array.isArray(list)) {
            const matched = list.some((item: any) => {
                if (!item) return false;
                const done = item.done === true || item.completed === true || item.present === true || item.checked === true || item.status === 'done';
                const dt = item.date || item.created_at || item.updated_at || item.session_date || item.lesson_date;
                return done && isDateInCurrentWeek(dt);
            });
            if (matched) return true;
        }
    }

    // 3) إلا كان updated_at أو created_at ديال سجل الحضور فهاد الأسبوع وعندو حصة منجزة
    const hasAnyCompletedLesson =
        Array.from({ length: baseLessons }).some((_, i) => !!record[`s${i + 1}`]) || extras.length > 0;

    if (hasAnyCompletedLesson && (isDateInCurrentWeek(record.updated_at) || isDateInCurrentWeek(record.created_at))) {
        return true;
    }

    // 4) Fallback فاش ما كيكونوش تواريخ مستقلة لكل حصة في AttendanceRecord: على الأقل حصة واحدة منجزة
    return hasAnyCompletedLesson;
};

export default function ManagerSuivi({ students, hamzaAttendance, selectedAgency, instructorName }: Props) {
    void instructorName;
    const baseLessons = 12;
    const [activityFilter, setActivityFilter] = useState<ActivityFilterMode>('all');
    const [removedTableStudentIds, setRemovedTableStudentIds] = useState<string[]>([]);
    const [showRemovedTray, setShowRemovedTray] = useState(false);

    // 🚀 مسمار الفرز الفوري: عزل التلاميذ النشيطين وطرد أي واحد مؤرشف (archived) أو محذوف من هذا العرض
    const activeStudents = useMemo(() => {
        return students.filter(student => {
            // كيتأكد من كاع صيغ الأرشفة الممكنة (status أو is_archived أو archived)
            const isArchivedStatus = student.status === 'archived';
            const isArchivedBool = (student as any).is_archived === true || (student as any).archived === true;
            const isRemovedFromView = removedTableStudentIds.includes(String(student.id));
            return !isArchivedStatus && !isArchivedBool && !isRemovedFromView;
        });
    }, [students, removedTableStudentIds]);

    const weeklyActiveStudents = useMemo(() => {
        return activeStudents.filter(student => {
            const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
            return hasAtLeastOneLessonThisWeek(record);
        });
    }, [activeStudents, hamzaAttendance]);

    const weeklyInactiveStudents = useMemo(() => {
        return activeStudents.filter(student => {
            const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
            return !hasAtLeastOneLessonThisWeek(record);
        });
    }, [activeStudents, hamzaAttendance]);

    // 🔥 التلاميذ المعروضون حسب الاختيار (الكل / تلاميذ نشيطين / تلاميذ غير نشيطين)
    const displayedStudents = useMemo(() => {
        if (activityFilter === 'active') return weeklyActiveStudents;
        if (activityFilter === 'inactive') return weeklyInactiveStudents;
        return activeStudents;
    }, [activityFilter, activeStudents, weeklyActiveStudents, weeklyInactiveStudents]);

    // 📋 التلاميذ المعروضون في الطابلو (نفس القائمة المفلترة بعد الحذف من الكل والنشيطين وغير النشيطين)
    const tableStudents = displayedStudents;

    // 🗂️ التلاميذ المحذوفون من الطابلو لإمكانية إرجاعهم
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

    // 🚀 تحديث محرك الـ PDF باش يبين الحصص الإضافية (خَدَّامْ دَابَا غِي عْلَى الـ النشيطين)
    const handlePrint = () => {
        // حساب أقصى عدد حصص كاين ف الداتا كاملة
        const maxLessonOverall = Math.max(baseLessons, ...hamzaAttendance.map(a =>
            Array.isArray(a.extra_lessons) ? Math.max(0, ...a.extra_lessons) : 0
        ));

        // 🌟 ولى كيدير الـ map غي على displayedStudents
        const rows = displayedStudents.map(student => {
            const fullName = `${student.first_name} ${student.last_name}`;

            // 📅 المسمار: جلب تاريخ التسجيل بـ الضبط
            const rawDate = student.registration_date || student.created_at || (student as any).inscription_date;
            const inscriptionDate = rawDate
                ? new Date(rawDate).toLocaleDateString('fr-FR')
                : '----/--/--';

            const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
            const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];

            let totalDone = 0;

            // خلايا الحصص الأساسية + الإضافية
            const cells = Array.from({ length: maxLessonOverall }).map((_, i) => {
                const num = i + 1;
                let isDone = false;
                if (num <= baseLessons) {
                    isDone = !!record[`s${num}`];
                } else {
                    isDone = extras.includes(num);
                }
                if (isDone) totalDone++;
                return `<td style="${num > baseLessons ? 'background-color: #f0f9ff;' : ''}">${isDone ? '<span class="check-icon">✓</span>' : ''}</td>`;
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
                    {/* بوطونة تبديل سريعة بين: الكل -> تلاميذ نشيطين -> تلاميذ غير نشيطين */}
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

                    {/* اختيار مباشر للتبديل بين التلاميذ النشيطين وغير النشيطين */}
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

            {/* 📱 نسخة التليفون: Cards (شغالة دابا غي على displayedStudents) */}
            <div className="grid grid-cols-1 gap-4 sm:hidden px-3">
                {displayedStudents.map(student => {
                    const fullName = `${student.first_name} ${student.last_name}`;
                    const record = hamzaAttendance.find(a => a.student_id === student.id) || {} as Partial<AttendanceRecord>;
                    const extras = Array.isArray(record.extra_lessons) ? record.extra_lessons : [];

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
                                {Array.from({ length: 12 }).map((_, i) => (
                                    <div key={i} className={`w-8 h-8 rounded-lg flex items-center justify-center border-2 ${!!record[`s${i + 1}`] ? 'bg-[#04b55f] border-slate-900 text-white' : 'bg-slate-50 border-slate-100 text-transparent'}`}>
                                        <CheckCircle2 size={12} strokeWidth={4} />
                                    </div>
                                ))}
                                {extras.sort((a: number, b: number) => a - b).map((num: number) => (
                                    <div key={num} className="w-8 h-8 rounded-lg flex items-center justify-center border-2 bg-blue-500 border-slate-900 text-white">
                                        <CheckCircle2 size={12} strokeWidth={4} />
                                    </div>
                                ))}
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
                                    <th key={i} className="text-center min-w-[50px]">ح{i + 1}</th>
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

                                            return (
                                                <td key={i} className="p-2 text-center">
                                                    <div className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center mx-auto ${isDone ? (num > 12 ? 'bg-blue-500 border-slate-900' : 'bg-[#04b55f] border-slate-900') : 'bg-slate-50 border-slate-200 text-transparent'} text-white shadow-sm`}>
                                                        <CheckCircle2 size={16} strokeWidth={3} />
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