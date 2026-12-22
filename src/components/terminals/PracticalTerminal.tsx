'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
    Calendar,
    Fuel,
    TrendingUp,
    CheckCircle2,
    Clock,
    FileText,
    UserCircle,
    LogOut,
    X,
    ClipboardList,
    AlertTriangle,
    BellRing,
} from 'lucide-react';

// Shared Components
import PracticalPlanning from '@/components/pratique/HamzaPlanning';
import PracticalPlanningModal from '@/components/pratique/HamzaPlanningModal';
import PracticalAttendance from '@/components/pratique/HamzaAttendance';
import PracticalLogistics from '@/components/pratique/HamzaLogistics';
import PracticalFinancials from '@/components/pratique/HamzaFinancials';
import PracticalResults from '@/components/pratique/HamzaResults';
import PracticalExtraHours from '@/components/pratique/PracticalExtraHours';
import { Student, ScheduleData, AttendanceRecord, CashRecord, ExamResult, VehicleLog } from '@/types/dashboard';

interface PracticalTerminalProps {
    instructorName: string;
    agenceId: string;
    agenceName: string;
    selectedAgency?: any;
}

const FIXED_INCOME_PRICES: Record<string, number> = {
    tour_honneur: 50,
    exam_fee: 250,
};

const INCOME_START_DATE = '2026-12-12';

const toLocalIsoDate = (raw?: string | null): string => {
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

export default function PracticalTerminal({
    instructorName,
    agenceId,
    agenceName,
    selectedAgency: providedAgency,
}: PracticalTerminalProps) {
    const selectedAgency = providedAgency || { id: agenceId, name: agenceName };
    const [loading, setLoading] = useState(true);
    const [weekDate, setWeekDate] = useState(() => toLocalIsoDate(new Date().toISOString()));
    const [activeTab, setActiveTab] = useState('planning');

    // Fleet Modal States
    const [isFleetModalOpen, setIsFleetModalOpen] = useState(false);
    const [fleetFormData, setFleetFormData] = useState({
        action_type: 'handover',
        vehicle_name: 'Peugeot',
        counterparty_name: '',
        log_date: toLocalIsoDate(new Date().toISOString()),
        log_time: new Date().toTimeString().split(' ')[0].substring(0, 5),
        km_reading: '',
        fuel_expenses: '',
    });
    const [fleetImages, setFleetImages] = useState<File[]>([]);

    // Data states
    const [students, setStudents] = useState<Student[]>([]);
    const [schedule, setSchedule] = useState<ScheduleData>({
        monday: { morning: [], evening: [] },
        tuesday: { morning: [], evening: [] },
        wednesday: { morning: [], evening: [] },
        thursday: { morning: [], evening: [] },
        friday: { morning: [], evening: [] },
    });
    const [isEditing, setIsEditing] = useState(false);
    const [showModal, setShowModal] = useState<{ day: string; type: string; index?: number } | null>(null);
    const [attendanceData, setAttendanceData] = useState<AttendanceRecord[]>([]);
    const [ledger, setLedger] = useState<CashRecord[]>([]);
    const [totalCash, setTotalCash] = useState<number>(0);
    const [vehicleLog, setVehicleLog] = useState<Partial<VehicleLog>>({
        mileage_start: 0,
        mileage_end: 0,
        fuel_expense: 0,
    });
    const [persistedMileage, setPersistedMileage] = useState<{ start: number; end: number }>({
        start: 0,
        end: 0,
    });
    const [hasLoadedLog, setHasLoadedLog] = useState(false);
    const [newEntry, setNewEntry] = useState({
        type: 'recette',
        category: 'transport_exam',
        amount: 0,
        student_name: '',
        external_name: '',
    });
    const [examResults, setExamResults] = useState<ExamResult[]>([]);
    const [vehicles, setVehicles] = useState<any[]>([]);
    void vehicles;

    const topMileageReminders = useMemo(() => {
        if (!hasLoadedLog) {
            return { showStartReminder: false, showEndReminder: false };
        }

        const now = new Date();
        const day = now.getDay();
        const currentMinutes = now.getHours() * 60 + now.getMinutes();

        const startKm = persistedMileage.start;
        const endKm = persistedMileage.end;

        const showStartReminder =
            startKm <= 0 &&
            ((day === 1 && currentMinutes >= 8 * 60) || day === 0 || day >= 2);

        const showEndReminder =
            endKm <= 0 &&
            ((day === 5 && currentMinutes >= 17 * 60) || day === 6 || day === 0);

        return { showStartReminder, showEndReminder };
    }, [hasLoadedLog, persistedMileage.start, persistedMileage.end]);

    const getMonday = (d: string): Date => {
        const [year, month, day] = d.split('-').map(Number);
        const date = new Date(year, month - 1, day);
        const dow = date.getDay();

        if (dow === 0) {
            date.setDate(date.getDate() + 1);
        } else {
            const diff = date.getDate() - dow + 1;
            date.setDate(diff);
        }

        return date;
    };

    const getMondayString = (d: string): string => {
        const date = getMonday(d);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };

    const handleLogout = async () => {
        try {
            await supabase.auth.signOut();
            window.localStorage.clear();
            window.location.href = '/';
        } catch (error) {
            console.error('Logout failed', error);
        }
    };

    useEffect(() => {
        const savedTab = localStorage.getItem(`${instructorName}_tab`);
        if (savedTab) setActiveTab(savedTab);
    }, [instructorName]);

    const initData = useCallback(async (showLoading = true) => {
        if (showLoading) setLoading(true);
        try {
            const mondayStr = getMondayString(weekDate);
            const [stRes, attRes, logRes, ledgRes, examRes, vehRes] = await Promise.all([
                supabase.from('students').select('*').eq('agence_id', agenceId).order('created_at', { ascending: false }),
                supabase.from('lesson_attendance').select('*').eq('agence_id', agenceId).eq('instructor_name', instructorName),
                supabase
                    .from('vehicle_logs')
                    .select('*')
                    .eq('staff_name', instructorName)
                    .eq('agence_id', agenceId)
                    .eq('week_start_date', mondayStr)
                    .maybeSingle(),
                supabase
                    .from('petty_cash_ledger')
                    .select('*')
                    .eq('agence_id', agenceId)
                    .eq('type', 'recette')
                    .order('created_at', { ascending: false }),
                supabase.from('exam_results').select('*').eq('agence_id', agenceId),
                supabase.from('vehicles').select('*').eq('agence_id', agenceId).order('created_at', { ascending: false }),
            ]);

            const todayStr = toLocalIsoDate(new Date().toISOString());
            const isHistorical = weekDate < todayStr;

            let fetchedStudents = stRes.data || [];
            if (!isHistorical) {
                fetchedStudents = fetchedStudents.filter((s: any) => s.status !== 'archived');
            }

            setStudents(fetchedStudents);
            setAttendanceData(attRes.data || []);
            setVehicles(vehRes.data || []);

            const currentLog = logRes.data || { mileage_start: 0, mileage_end: 0, fuel_expense: 0 };
            setVehicleLog(currentLog);
            setPersistedMileage({
                start: Number(currentLog.mileage_start) || 0,
                end: Number(currentLog.mileage_end) || 0,
            });
            setExamResults(examRes.data || []);

            if (ledgRes.data) {
                const targetInstructorNorm = String(instructorName || '').trim().toLowerCase();

                const eligibleIncomes = ledgRes.data.filter((entry: CashRecord) => {
                    if (entry.type !== 'recette') return false;

                    const entryStaffNorm = String((entry as any).staff_name || '').trim().toLowerCase();
                    const isExtraHours = entry.category === 'heures_supp';

                    if (
                        !isExtraHours &&
                        targetInstructorNorm &&
                        entryStaffNorm &&
                        entryStaffNorm !== targetInstructorNorm
                    ) {
                        return false;
                    }

                    const entryDate = toLocalIsoDate(entry.created_at);
                    const weekDateVal = entry.week_start_date ? String(entry.week_start_date).split('T')[0] : '';
                    return entryDate >= INCOME_START_DATE || weekDateVal >= INCOME_START_DATE;
                });

                const cumulativeIncome = eligibleIncomes.reduce(
                    (acc: number, entry: CashRecord) => acc + (Number(entry.amount) || 0),
                    0
                );
                setTotalCash(cumulativeIncome);
                setLedger(eligibleIncomes);
            } else {
                setLedger([]);
                setTotalCash(0);
            }

            const { data: schData } = await supabase
                .from('weekly_schedules')
                .select('*')
                .eq('instructor_name', instructorName)
                .eq('agence_id', agenceId)
                .eq('week_start_date', '2000-01-01')
                .maybeSingle();

            if (schData && (schData as any).schedule_data) {
                setSchedule((schData as any).schedule_data);
                setIsEditing(false);
            } else {
                const { data: lastSch } = await supabase
                    .from('weekly_schedules')
                    .select('*')
                    .eq('instructor_name', instructorName)
                    .eq('agence_id', agenceId)
                    .order('week_start_date', { ascending: false })
                    .limit(1)
                    .maybeSingle();

                if (lastSch && (lastSch as any).schedule_data) {
                    setSchedule((lastSch as any).schedule_data);
                } else {
                    setSchedule({
                        monday: { morning: [], evening: [] },
                        tuesday: { morning: [], evening: [] },
                        wednesday: { morning: [], evening: [] },
                        thursday: { morning: [], evening: [] },
                        friday: { morning: [], evening: [] },
                        saturday: { morning: [], evening: [] },
                    });
                }
                setIsEditing(false);
            }
        } catch (err) {
            console.error('Fetch Error:', err);
        } finally {
            setHasLoadedLog(true);
            setLoading(false);
        }
    }, [weekDate, agenceId, instructorName]);

    useEffect(() => {
        initData();
    }, [weekDate, initData]);

    const toggleLesson = async (studentId: string, studentName: string, lessonNum: number, currentStatus: boolean) => {
        if (currentStatus) {
            alert('⚠️ هاد الحصة مسجلة مسبقاً، ميمكنش تبدلها.');
            return;
        }

        if (lessonNum > 1) {
            const record = attendanceData.find(a => a.student_id === studentId);
            const prevLessonNum = lessonNum - 1;
            let isPrevDone = false;
            if (prevLessonNum <= 12) {
                isPrevDone = !!record?.[`s${prevLessonNum}`];
            } else {
                isPrevDone = Array.isArray(record?.extra_lessons) && record.extra_lessons.includes(prevLessonNum);
            }
            if (!isPrevDone) {
                alert(' يجب تسجيل الحصة التي قبلها اولا');
                return;
            }
        }

        setLoading(true);
        const newStatusDate = new Date().toISOString();
        const isExtra = lessonNum > 12;

        setAttendanceData(prev => {
            const record = prev.find(a => a.student_id === studentId);
            if (record) {
                return prev.map(a => {
                    if (a.student_id === studentId) {
                        if (isExtra) {
                            const oldExtras = Array.isArray(a.extra_lessons) ? a.extra_lessons : [];
                            return { ...a, extra_lessons: [...oldExtras, lessonNum] };
                        } else {
                            return { ...a, [`s${lessonNum}`]: newStatusDate };
                        }
                    }
                    return a;
                });
            }
            return [
                ...prev,
                {
                    id: `temp-${Date.now()}`,
                    student_id: studentId,
                    student_name: studentName,
                    ...(isExtra ? { extra_lessons: [lessonNum] } : { [`s${lessonNum}`]: newStatusDate }),
                    agence_id: agenceId,
                    instructor_name: instructorName,
                    lesson_date: newStatusDate,
                } as AttendanceRecord,
            ];
        });

        try {
            let updateData: any = {
                student_id: studentId,
                student_name: studentName,
                agence_id: agenceId,
                agency: agenceName,
                instructor_name: instructorName,
                updated_at: newStatusDate,
            };

            if (isExtra) {
                const { data: currentRecord } = await supabase
                    .from('lesson_attendance')
                    .select('extra_lessons')
                    .eq('student_id', studentId)
                    .maybeSingle();
                const currentExtras = Array.isArray(currentRecord?.extra_lessons) ? currentRecord.extra_lessons : [];
                updateData.extra_lessons = [...currentExtras, lessonNum];
            } else {
                updateData[`s${lessonNum}`] = newStatusDate;
            }

            const { error } = await supabase.from('lesson_attendance').upsert(updateData, { onConflict: 'student_id' });
            if (error) throw error;

            await supabase.from('notifications').insert([
                {
                    agence_id: agenceId,
                    agency: agenceName,
                    staff_name: instructorName,
                    message: `المدرب ${instructorName} سجل الحصة رقم ${lessonNum} للمرشح: ${studentName}`,
                    type: 'ATTENDANCE_MARK',
                    category: 'attendance',
                    is_read: false,
                },
            ]);
        } catch (err: any) {
            console.error('❌ مشكل فـ التتبع:', err.message);
            initData(false);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveSchedule = async () => {
        setLoading(true);
        const masterDate = '2000-01-01';
        try {
            const { data: existingPlan } = await supabase
                .from('weekly_schedules')
                .select('id')
                .eq('instructor_name', instructorName)
                .eq('agence_id', agenceId)
                .eq('week_start_date', masterDate)
                .maybeSingle();
            void existingPlan;

            const { error: scheduleError } = await supabase.from('weekly_schedules').upsert(
                {
                    instructor_name: instructorName,
                    week_start_date: masterDate,
                    schedule_data: schedule,
                    agence_id: agenceId,
                    agency: agenceName,
                },
                { onConflict: 'instructor_name,week_start_date' }
            );

            if (scheduleError) throw scheduleError;

            const notifMsg = `📝 قام المدرب ${instructorName} بتعديل برنامج العمل`;

            await supabase.from('notifications').insert([
                {
                    agence_id: agenceId,
                    agency: agenceName,
                    staff_name: instructorName,
                    message: notifMsg,
                    type: 'PLANNING_UPDATE',
                    category: 'planning',
                    is_read: false,
                    created_at: new Date().toISOString(),
                },
            ]);

            alert('✅ تم ارسال البرنامج الى مدير المؤسسة');
            setIsEditing(false);
            initData(false);
        } catch (err: any) {
            console.error('❌ مشكل فـ العملية:', err.message);
            alert('وقع مشكل: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSmartReset = async () => {
        if (confirm('هل انت متأكد!؟ سيتم حذف البرنامج نهائياً من قاعدة البيانات')) {
            setLoading(true);
            const masterDate = '2000-01-01';
            const { error: deleteError } = await supabase
                .from('weekly_schedules')
                .delete()
                .eq('instructor_name', instructorName)
                .eq('week_start_date', masterDate)
                .eq('agence_id', agenceId);

            if (!deleteError) {
                await supabase.from('notifications').insert([
                    {
                        agence_id: agenceId,
                        agency: agenceName,
                        staff_name: instructorName,
                        message: `🗑️ قام المدرب ${instructorName} بمسح برنامج العمل`,
                        type: 'PLANNING_DELETE',
                        category: 'planning',
                        is_read: false,
                        created_at: new Date().toISOString(),
                    },
                ]);
                setSchedule({
                    monday: { morning: [], evening: [] },
                    tuesday: { morning: [], evening: [] },
                    wednesday: { morning: [], evening: [] },
                    thursday: { morning: [], evening: [] },
                    friday: { morning: [], evening: [] },
                });
                setIsEditing(true);
                alert('🗑️ تم المسح بنجاح وإبلاغ الإدارة');
            } else {
                alert('وقع مشكل فـ المسح: ' + deleteError.message);
            }
            setLoading(false);
        }
    };

    const saveVehicleLog = async () => {
        setLoading(true);
        const mondayDate = getMondayString(weekDate);
        try {
            const { error } = await supabase.from('vehicle_logs').upsert(
                {
                    staff_name: instructorName,
                    week_start_date: mondayDate,
                    mileage_start: Number(vehicleLog.mileage_start),
                    mileage_end: Number(vehicleLog.mileage_end),
                    fuel_expense: Number(vehicleLog.fuel_expense),
                    agence_id: agenceId,
                    agency: agenceName,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'staff_name,week_start_date' }
            );

            if (error) throw error;

            setPersistedMileage({
                start: Number(vehicleLog.mileage_start) || 0,
                end: Number(vehicleLog.mileage_end) || 0,
            });

            if (Number(vehicleLog.mileage_start) > 0 && Number(vehicleLog.mileage_end) === 0) {
                await supabase.from('notifications').insert([
                    {
                        agence_id: agenceId,
                        agency: agenceName,
                        staff_name: instructorName,
                        message: `المدرب ${instructorName} سجل كيلومتراج بداية الأسبوع: ${vehicleLog.mileage_start} KM`,
                        type: 'VEHICLE_START',
                        category: 'vehicle',
                        is_read: false,
                    },
                ]);
            }
            if (Number(vehicleLog.mileage_end) > 0) {
                await supabase.from('notifications').insert([
                    {
                        agence_id: agenceId,
                        agency: agenceName,
                        staff_name: instructorName,
                        message: `نهاية الأسبوع: ${instructorName} سجل كيلومتراج النهاية ${vehicleLog.mileage_end} KM ومصاريف المازوط: ${vehicleLog.fuel_expense} DH`,
                        type: 'VEHICLE_END',
                        category: 'vehicle',
                        is_read: false,
                    },
                ]);
            }
            alert('⛽ تم ارسال بيانات السيارة لمدير المؤسسة');
        } catch (err: any) {
            alert('وقع مشكل فـ الحفظ: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const addLedgerEntry = async () => {
        const fixedPrice = FIXED_INCOME_PRICES[newEntry.category];
        const finalAmount = fixedPrice !== undefined ? fixedPrice : Number(newEntry.amount);

        if (!finalAmount || finalAmount <= 0) {
            return alert('المرجو ادخال جميع المعلومات');
        }

        const catLabels: Record<string, string> = {
            transport_exam: 'نقل الامتحان',
            younnes_zeriah: 'يونس زرياح',
            tour_honneur: 'دورة شرفية',
            exam_fee: 'واجب الامتحان',
        };
        const categoryArabic = catLabels[newEntry.category] || newEntry.category;

        setLoading(true);
        try {
            let studentId: string | null = null;
            let finalStudentName = '';

            if (newEntry.category === 'younnes_zeriah') {
                finalStudentName = 'يونس زرياح';
            } else if (newEntry.student_name === 'EXTERNAL_CANDIDATE') {
                studentId = null;
                finalStudentName = `👤 خارجي: ${newEntry.external_name?.trim() || 'بدون اسم'}`;
            } else if (newEntry.student_name) {
                const foundStudent = students.find(s => `${s.first_name} ${s.last_name}` === newEntry.student_name);
                studentId = foundStudent?.id || null;
                finalStudentName = newEntry.student_name;
            } else {
                finalStudentName = categoryArabic;
            }

            const { error } = await supabase.from('petty_cash_ledger').insert({
                ...newEntry,
                type: 'recette',
                amount: finalAmount,
                student_name: finalStudentName,
                student_id: studentId,
                external_name: newEntry.student_name === 'EXTERNAL_CANDIDATE' ? newEntry.external_name || null : null,
                week_start_date: getMondayString(weekDate),
                staff_name: instructorName,
                agence_id: agenceId,
                agency: agenceName,
                created_at: new Date().toISOString(),
            });
            if (error) throw error;

            let finalDetailMsg = `(${categoryArabic})`;
            if (newEntry.category === 'younnes_zeriah') {
                finalDetailMsg = '(يونس زرياح)';
            } else if (newEntry.student_name === 'EXTERNAL_CANDIDATE') {
                finalDetailMsg = `من عند مترشح خارجي: ${newEntry.external_name?.trim() || 'بدون اسم'} (${categoryArabic})`;
            } else if (newEntry.student_name) {
                finalDetailMsg = `من عند المرشح: ${newEntry.student_name} (${categoryArabic})`;
            }

            await supabase.from('notifications').insert([
                {
                    agence_id: agenceId,
                    agency: agenceName,
                    staff_name: instructorName,
                    message: `مدخول جديد 💰: ${instructorName} سجل مبلغ ${finalAmount} DH ${finalDetailMsg}`,
                    type: 'CASH_IN',
                    is_read: false,
                },
            ]);

            await initData(false);
            setNewEntry({ type: 'recette', category: 'transport_exam', amount: 0, student_name: '', external_name: '' });
            alert('💰 تم تسجيل المدخول و ارساله لرئيس المؤسسة');
        } catch (err: any) {
            alert('وقع مشكل فـ التسجيل: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const updateResult = async (studentId: string, studentName: string, field: string, value: any) => {
        setLoading(true);
        try {
            const cleanName = String(studentName || '').replace(/\s+/g, ' ').trim();

            let dataToSave: any = {
                student_id: studentId,
                student_name: cleanName || studentName,
                agence_id: agenceId,
                staff_name: instructorName,
                updated_at: new Date().toISOString(),
            };

            if (field === 'bulk_update') {
                dataToSave = { ...dataToSave, ...value };
                delete dataToSave.exam_date;
            } else {
                dataToSave[field] = value;
            }

            let existingRow: any = examResults.find((r: any) => {
                const sameId = studentId && r?.student_id && String(r.student_id) === String(studentId);
                const sameName =
                    cleanName &&
                    String(r?.student_name || '').replace(/\s+/g, ' ').trim().toLowerCase() === cleanName.toLowerCase();
                return sameId || sameName;
            });

            if (!existingRow && cleanName) {
                const { data: dbRows } = await supabase
                    .from('exam_results')
                    .select('*')
                    .eq('agence_id', agenceId)
                    .ilike('student_name', cleanName)
                    .limit(1);

                if (Array.isArray(dbRows) && dbRows.length > 0) {
                    existingRow = dbRows[0];
                }
            }

            if (!existingRow && cleanName) {
                const { data: anyAgencyRows } = await supabase
                    .from('exam_results')
                    .select('*')
                    .ilike('student_name', cleanName)
                    .limit(1);

                if (Array.isArray(anyAgencyRows) && anyAgencyRows.length > 0) {
                    existingRow = anyAgencyRows[0];
                }
            }

            if (existingRow?.id) {
                const { error: updateErr } = await supabase.from('exam_results').update(dataToSave).eq('id', existingRow.id);
                if (updateErr) throw updateErr;
            } else {
                const { error: insertErr } = await supabase.from('exam_results').insert([dataToSave]);

                if (insertErr) {
                    if (insertErr.code === '23505' && cleanName) {
                        const { error: fallbackUpdateErr } = await supabase
                            .from('exam_results')
                            .update(dataToSave)
                            .ilike('student_name', cleanName);
                        if (fallbackUpdateErr) throw fallbackUpdateErr;
                    } else {
                        throw insertErr;
                    }
                }
            }

            if (field === 'bulk_update') {
                const notifs = [];
                const checkList = [
                    { key: 'theory_result', name: 'الكود (1)' },
                    { key: 'theory_result_2', name: 'الكود (2)' },
                    { key: 'practical_result', name: 'التطبيقي (1)' },
                    { key: 'practical_result_2', name: 'التطبيقي (2)' },
                ];

                for (const item of checkList) {
                    const res = value[item.key];
                    if (res === 'admis') {
                        notifs.push({
                            message: `🎉 المرشح ${studentName} نجح فـ ${item.name}!`,
                            type: 'EXAM_SUCCESS',
                        });
                    } else if (res === 'echoue') {
                        notifs.push({
                            message: `❌ المرشح ${studentName} سقط فـ ${item.name}.`,
                            type: 'EXAM_FAILED',
                        });
                    }
                }

                if (notifs.length > 0) {
                    await supabase.from('notifications').insert(
                        notifs.map(n => ({
                            agence_id: agenceId,
                            agency: agenceName,
                            staff_name: instructorName,
                            message: n.message,
                            type: n.type,
                            category: 'exams',
                            is_read: false,
                        }))
                    );
                }
            }

            await initData(false);
        } catch (err: any) {
            console.error('❌ Error Updating Result:', err.message);
            alert('وقع مشكل فـ الحفظ: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const uploadImages = async (files: File[]): Promise<string[]> => {
        if (!files || files.length === 0) return [];
        const urls = [];

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const ext = file.name.split('.').pop();
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${ext}`;

            const { data } = await supabase.storage.from('vehicle-photos').upload(fileName, file);
            if (data) {
                const { data: publicUrlData } = supabase.storage.from('vehicle-photos').getPublicUrl(fileName);
                urls.push(publicUrlData.publicUrl);
            }
        }
        return urls;
    };

    const handleFleetSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (fleetFormData.action_type === 'handover') {
                const uploadedHandoverUrls = await uploadImages(fleetImages);
                const handoverMapped = uploadedHandoverUrls.map(url => JSON.stringify({ type: 'handover', url }));

                const { error } = await supabase.from('fleet_operations').insert([
                    {
                        vehicle_name: fleetFormData.vehicle_name,
                        action_type: 'handover',
                        operator_name: instructorName,
                        counterparty_name: fleetFormData.counterparty_name,
                        log_date: fleetFormData.log_date,
                        log_time: fleetFormData.log_time,
                        km_reading: Number(fleetFormData.km_reading),
                        status: 'open',
                        images_urls: handoverMapped,
                    },
                ]);
                if (error) throw error;
            } else {
                const { data: openRow, error: fetchErr } = await supabase
                    .from('fleet_operations')
                    .select('*')
                    .eq('vehicle_name', fleetFormData.vehicle_name)
                    .eq('status', 'open')
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .single();

                if (fetchErr || !openRow) {
                    throw new Error('لا توجد عملية تسليم مفتوحة لهذه السيارة لتسجيل إرجاعها.');
                }

                const uploadedReturnUrls = await uploadImages(fleetImages);
                const returnMapped = uploadedReturnUrls.map(url => JSON.stringify({ type: 'return', url }));

                const existingImages = openRow.images_urls || [];
                const finalCombinedImages = [...existingImages, ...returnMapped];
                const distance = Number(fleetFormData.km_reading) - Number(openRow.km_reading);

                const { error: updateErr } = await supabase
                    .from('fleet_operations')
                    .update({
                        log_date_return: fleetFormData.log_date,
                        log_time_return: fleetFormData.log_time,
                        km_reading_return: Number(fleetFormData.km_reading),
                        fuel_expenses: Number(fleetFormData.fuel_expenses) || 0,
                        images_urls: finalCombinedImages,
                        distance_traveled: distance,
                        status: 'closed',
                    })
                    .eq('id', openRow.id);

                if (updateErr) throw updateErr;
            }

            let agencyVal = 'Boudinar';
            if (fleetFormData.vehicle_name.includes('Clio')) agencyVal = 'Krona';
            else if (fleetFormData.vehicle_name.includes('Opel')) agencyVal = 'Tazaghine';
            else if (fleetFormData.vehicle_name.includes('Dacia')) agencyVal = 'Azghar';
            else if (fleetFormData.vehicle_name.includes('Peugeot')) agencyVal = 'Boudinar';
            else if (fleetFormData.vehicle_name.includes('Mercedes 250')) agencyVal = 'Boudinar';

            const notifMsg =
                fleetFormData.action_type === 'handover'
                    ? `📥 تم تسليم سيارة: ${fleetFormData.vehicle_name}`
                    : `📤 تم إرجاع سيارة: ${fleetFormData.vehicle_name}`;

            await supabase.from('fleet_operations_notifications').insert([
                {
                    agency: agencyVal,
                    vehicle_name: fleetFormData.vehicle_name,
                    message: notifMsg,
                    is_read: false,
                },
            ]);

            alert('✅ تم تسجيل العملية بنجاح');
            setIsFleetModalOpen(false);

            setFleetFormData({
                action_type: 'handover',
                vehicle_name: 'Peugeot',
                counterparty_name: '',
                log_date: toLocalIsoDate(new Date().toISOString()),
                log_time: new Date().toTimeString().split(' ')[0].substring(0, 5),
                km_reading: '',
                fuel_expenses: '',
            });
            setFleetImages([]);
        } catch (error: any) {
            alert('Error: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const addOrUpdateStudent = (name: string) => {
        if (showModal) {
            const { day, type, index } = showModal;
            const newItems = [...(schedule[day][type] || [])];
            if (index !== undefined) newItems[index] = name;
            else newItems.push(name);
            setSchedule({ ...schedule, [day]: { ...schedule[day], [type]: newItems } });
            setShowModal(null);
        }
    };

    return (
        <div className="min-h-screen w-full bg-[#F8FAFB] p-2 sm:p-8 lg:p-12 font-black italic uppercase tracking-tighter" dir="rtl">
            <div className="max-w-7xl mx-auto space-y-6 sm:space-y-10">
                {(topMileageReminders.showStartReminder || topMileageReminders.showEndReminder) && (
                    <div className="space-y-2.5">
                        {topMileageReminders.showStartReminder && (
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveTab('vehicle');
                                    localStorage.setItem(`${instructorName}_tab`, 'vehicle');
                                }}
                                className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl sm:rounded-3xl bg-red-600 text-white border-2 border-red-700 shadow-lg hover:bg-red-700 transition-all text-right cursor-pointer"
                            >
                                <div className="flex items-center gap-3">
                                    <AlertTriangle size={22} className="shrink-0" />
                                    <span className="text-xs sm:text-sm font-black italic">
                                        خاص تعمر عداد البداية اليوم الاثنين
                                    </span>
                                </div>
                                <span className="text-[11px] bg-white/20 px-3 py-1 rounded-xl shrink-0">سجل السيارة</span>
                            </button>
                        )}

                        {topMileageReminders.showEndReminder && (
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveTab('vehicle');
                                    localStorage.setItem(`${instructorName}_tab`, 'vehicle');
                                }}
                                className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl sm:rounded-3xl bg-amber-50 border-2 border-amber-400 text-amber-950 shadow-sm hover:bg-amber-100 transition-all text-right cursor-pointer"
                            >
                                <div className="flex items-center gap-3">
                                    <BellRing size={22} className="text-amber-600 shrink-0" />
                                    <span className="text-xs sm:text-sm font-black italic">
                                        خاص تعمر عداد النهاية اليوم الجمعة
                                    </span>
                                </div>
                                <span className="text-[11px] bg-amber-400/30 px-3 py-1 rounded-xl shrink-0">سجل السيارة</span>
                            </button>
                        )}
                    </div>
                )}

                <div className="bg-white border-2 border-slate-100 p-4 sm:p-8 rounded-[25px] sm:rounded-[40px] shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-6">
                    <div className="flex items-center gap-3 sm:gap-5">
                        <div className="p-3 sm:p-4 bg-emerald-50 rounded-2xl sm:rounded-3xl border-2 border-emerald-100 text-emerald-600">
                            <UserCircle size={24} className="sm:w-8 sm:h-8" />
                        </div>
                        <div>
                            <h1 className="text-xl sm:text-3xl font-black text-slate-900 leading-none">الشق التطبيقي</h1>
                            <span className="text-[10px] sm:text-xs font-black text-emerald-600 bg-emerald-50 px-2 sm:px-3 py-1 rounded-full inline-block mt-1 uppercase italic">
                                وكالة: {agenceName} | المدرب: {instructorName}
                            </span>
                        </div>
                    </div>
                    <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsFleetModalOpen(true)}
                            className="w-full sm:w-auto flex items-center justify-center gap-1.5 text-slate-700 bg-slate-100 hover:bg-slate-200 px-4 py-2.5 rounded-2xl sm:rounded-full text-xs font-black transition-colors border border-slate-200 shadow-sm"
                        >
                            <ClipboardList size={16} />
                            <span>📋 طلب تسليم أو إرجاع سيارة</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full sm:w-auto flex items-center justify-center gap-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 px-4 py-2.5 rounded-2xl sm:rounded-full text-xs font-black transition-colors border border-rose-100"
                        >
                            <LogOut size={16} />
                            <span>تسجيل الخروج</span>
                        </button>
                        <div className="w-full sm:w-auto flex items-center gap-3 px-4 py-2.5 border-2 border-slate-900 rounded-2xl transition-all bg-white">
                            <Calendar size={18} className="text-emerald-500 shrink-0" />
                            <input
                                type="date"
                                value={weekDate}
                                onChange={e => setWeekDate(e.target.value)}
                                className="bg-transparent text-slate-900 font-black outline-none text-sm sm:text-lg cursor-pointer flex-1 text-right"
                                style={{ direction: 'ltr', textAlign: 'right' }}
                            />
                        </div>
                    </div>
                </div>
                <div className="flex w-full overflow-x-auto bg-slate-100/50 p-2 sm:p-3 rounded-2xl sm:rounded-[2.5rem] border-2 border-slate-100 gap-2 sm:gap-3 no-scrollbar scroll-smooth">
                    {[
                        { id: 'planning', label: 'البرنامج', icon: Calendar },
                        { id: 'attendance', label: 'التتبع', icon: CheckCircle2 },
                        { id: 'vehicle', label: 'السيارة', icon: Fuel },
                        { id: 'financial', label: 'المداخيل', icon: TrendingUp },
                        { id: 'results', label: 'الامتحانات', icon: FileText },
                        { id: 'extra_hours', label: 'الساعات الإضافية', icon: Clock },
                    ].map(tab => (
                        <button
                            type="button"
                            key={tab.id}
                            onClick={() => {
                                setActiveTab(tab.id);
                                localStorage.setItem(`${instructorName}_tab`, tab.id);
                            }}
                            className={`px-5 py-3.5 sm:px-8 sm:py-5 rounded-xl sm:rounded-[2rem] text-[11px] sm:text-[13px] font-black flex items-center gap-2 sm:gap-3 transition-all duration-300 whitespace-nowrap ${
                                activeTab === tab.id
                                    ? 'bg-white text-slate-900 shadow-md border-2 border-slate-200 scale-105'
                                    : 'text-slate-400 hover:text-slate-600'
                            }`}
                        >
                            <tab.icon size={16} className={activeTab === tab.id ? 'text-emerald-500' : ''} />
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="w-full relative min-h-[400px]">
                    <div key={activeTab} className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {activeTab === 'planning' && (
                            <PracticalPlanning
                                schedule={schedule}
                                setSchedule={setSchedule}
                                isEditing={isEditing}
                                setIsEditing={setIsEditing}
                                handleSave={handleSaveSchedule}
                                handleSmartReset={handleSmartReset}
                                setShowModal={setShowModal}
                                loading={loading}
                            />
                        )}
                        {activeTab === 'attendance' && (
                            <PracticalAttendance
                                students={students}
                                attendanceData={attendanceData}
                                toggleLesson={toggleLesson}
                                examResults={examResults}
                            />
                        )}
                        {activeTab === 'vehicle' && (
                            <PracticalLogistics
                                vehicleLog={vehicleLog}
                                setVehicleLog={setVehicleLog}
                                saveVehicleLog={saveVehicleLog}
                                loading={loading}
                            />
                        )}
                        {activeTab === 'financial' && (
                            <PracticalFinancials
                                ledger={ledger}
                                totalBalance={totalCash}
                                newEntry={newEntry}
                                setNewEntry={setNewEntry}
                                addLedgerEntry={addLedgerEntry}
                                loading={loading}
                                students={students}
                                examResults={examResults}
                                agenceName={agenceName}
                            />
                        )}
                        {activeTab === 'results' && (
                            <PracticalResults
                                students={students}
                                examResults={examResults}
                                updateResult={updateResult}
                                selectedAgency={selectedAgency}
                            />
                        )}
                        {activeTab === 'extra_hours' && (
                            <PracticalExtraHours
                                selectedAgency={selectedAgency}
                                instructorName={instructorName}
                                agenceId={agenceId}
                                agenceName={agenceName}
                                students={students}
                                examResults={examResults}
                            />
                        )}
                    </div>
                </div>

                <PracticalPlanningModal
                    showModal={showModal}
                    setShowModal={setShowModal}
                    students={students}
                    addOrUpdateStudent={addOrUpdateStudent}
                    examResults={examResults}
                    hamzaAttendance={attendanceData}
                />
            </div>

            {/* Fleet Operations Modal */}
            {isFleetModalOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" dir="rtl">
                    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl w-full max-w-lg border border-slate-200">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-black text-slate-800">📋 طلب تسليم أو إرجاع سيارة</h2>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsFleetModalOpen(false);
                                    setFleetImages([]);
                                }}
                                className="p-2 bg-slate-100 rounded-full hover:bg-slate-200 text-slate-500"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleFleetSubmit} className="space-y-5">
                            <div className="flex bg-slate-100 p-1 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFleetFormData({ ...fleetFormData, action_type: 'handover' });
                                        setFleetImages([]);
                                    }}
                                    className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${
                                        fleetFormData.action_type === 'handover'
                                            ? 'bg-white shadow-sm text-slate-900'
                                            : 'text-slate-500'
                                    }`}
                                >
                                    📥 تسليم (خروج)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFleetFormData({ ...fleetFormData, action_type: 'return' });
                                        setFleetImages([]);
                                    }}
                                    className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${
                                        fleetFormData.action_type === 'return'
                                            ? 'bg-white shadow-sm text-slate-900'
                                            : 'text-slate-500'
                                    }`}
                                >
                                    📤 إرجاع (دخول)
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">السيارة</label>
                                    <select
                                        required
                                        value={fleetFormData.vehicle_name}
                                        onChange={e => setFleetFormData({ ...fleetFormData, vehicle_name: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                    >
                                        <option value="Peugeot">Peugeot</option>
                                        <option value="Dacia">Dacia </option>
                                        <option value="Clio">Clio</option>
                                        <option value="Opel">Opel</option>
                                        <option value="Mercedes 250">Mercedes 250 </option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                                        الطرف المستلم للسيارة
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={fleetFormData.counterparty_name}
                                        onChange={e => setFleetFormData({ ...fleetFormData, counterparty_name: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                        placeholder="مثال: حمزة، يوسف..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">التاريخ</label>
                                    <input
                                        type="date"
                                        required
                                        value={fleetFormData.log_date}
                                        onChange={e => setFleetFormData({ ...fleetFormData, log_date: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">الوقت</label>
                                    <input
                                        type="time"
                                        required
                                        value={fleetFormData.log_time}
                                        onChange={e => setFleetFormData({ ...fleetFormData, log_time: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                                        الكيلومتراج (KM)
                                    </label>
                                    <input
                                        type="number"
                                        required
                                        value={fleetFormData.km_reading}
                                        onChange={e => setFleetFormData({ ...fleetFormData, km_reading: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                        placeholder="0"
                                    />
                                </div>

                                {fleetFormData.action_type === 'return' && (
                                    <div className="sm:col-span-2">
                                        <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                                            مصاريف الوقود (DH)
                                        </label>
                                        <input
                                            type="number"
                                            required
                                            value={fleetFormData.fuel_expenses}
                                            onChange={e => setFleetFormData({ ...fleetFormData, fuel_expenses: e.target.value })}
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                            placeholder="0"
                                        />
                                    </div>
                                )}

                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                                        📸 صور السيارة ({fleetFormData.action_type === 'handover' ? 'حالة التسليم' : 'حالة الإرجاع'})
                                    </label>
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/*"
                                        onChange={e => {
                                            if (e.target.files) {
                                                const newFiles = Array.from(e.target.files);
                                                setFleetImages(prev => [...prev, ...newFiles]);
                                            }
                                        }}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2 text-sm font-bold text-slate-800 outline-none focus:border-slate-300 file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-slate-200 file:text-slate-700 hover:file:bg-slate-300 cursor-pointer"
                                    />

                                    {fleetImages.length > 0 && (
                                        <p className="text-[10px] font-black text-emerald-600 mt-1 bg-emerald-50/50 px-2.5 py-1 rounded-lg inline-block border border-emerald-100">
                                            📊 تم اختيار {fleetImages.length} صور بنجاح وجاهزة للرفع.
                                        </p>
                                    )}
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-slate-900 text-white rounded-xl py-3.5 text-sm font-black mt-2 hover:bg-slate-800 transition-colors disabled:opacity-50"
                            >
                                {loading ? 'جاري الحفظ والرفع...' : '✅ تأكيد العملية'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            <style jsx>{`
                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .no-scrollbar {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
            `}</style>
        </div>
    );
}