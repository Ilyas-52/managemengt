'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Clock, Plus, User, Coins, Calendar, Trash2, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Student, ExamResult } from '@/types/dashboard';

interface ExtraHourRecord {
    id: string;
    student_name: string;
    start_time: string;
    end_time: string;
    hourly_rate: number;
    total_hours: number;
    total_amount: number;
    log_date: string;
    notes?: string;
    instructor_name: string;
    agency_name: string;
    status?: string;
    created_at: string;
}

interface Props {
    selectedAgency?: any;
    instructorName?: string;
    agenceId?: string;
    agenceName?: string;
    students?: Student[];
    examResults?: ExamResult[];
}

const INCOME_START_DATE = '2026-12-12';

const toLocalIsoDate = (dateObj = new Date()): string => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const getMondayString = (d: string): string => {
    const [year, month, day] = d.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const dow = date.getDay();
    if (dow === 0) {
        date.setDate(date.getDate() + 1);
    } else {
        date.setDate(date.getDate() - dow + 1);
    }
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function PracticalExtraHours({
    selectedAgency,
    instructorName,
    agenceId,
    agenceName,
    students = [],
    examResults = []
}: Props) {
    void students;
    const [loading, setLoading] = useState(false);
    const [fetchingLogs, setFetchingLogs] = useState(true);
    const [myLogs, setMyLogs] = useState<ExtraHourRecord[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingPreviousLedgerMatch, setEditingPreviousLedgerMatch] = useState<{
        student_name: string;
        amount: number;
        log_date: string;
    } | null>(null);

    const [formData, setFormData] = useState({
        student_name: '',
        external_name: '',
        start_time: '18:00',
        end_time: '19:00',
        hourly_rate: '100',
        log_date: toLocalIsoDate(),
        notes: ''
    });

    const currentAgencyName = agenceName || selectedAgency?.name || 'Boudinar';
    const currentAgenceId = agenceId || selectedAgency?.id || null;
    const currentInstructor = (instructorName && instructorName.trim()) || 'المدرب';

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

    const fetchMyExtraHours = useCallback(async () => {
        setFetchingLogs(true);
        try {
            let query = supabase
                .from('extra_hours')
                .select('*')
                .order('log_date', { ascending: false })
                .order('created_at', { ascending: false });

            if (currentAgenceId) {
                query = query.eq('agence_id', currentAgenceId);
            } else if (currentAgencyName) {
                query = query.ilike('agency_name', `%${currentAgencyName}%`);
            }

            if (currentInstructor) {
                query = query.eq('instructor_name', currentInstructor);
            }

            const { data, error } = await query;
            if (error) throw error;
            setMyLogs(data || []);
        } catch (err: any) {
            console.error("Error fetching instructor logs:", err.message);
        } finally {
            setFetchingLogs(false);
        }
    }, [currentAgenceId, currentAgencyName, currentInstructor]);

    useEffect(() => {
        fetchMyExtraHours();
    }, [fetchMyExtraHours]);

    const getDurationInMinutes = (start: string, end: string): number => {
        if (!start || !end) return 0;
        const [startH, startM] = start.split(':').map(Number);
        const [endH, endM] = end.split(':').map(Number);
        const startMins = startH * 60 + startM;
        const endMins = endH * 60 + endM;
        return endMins > startMins ? endMins - startMins : 0;
    };

    const formatDuration = (totalMins: number): string => {
        if (!totalMins || totalMins <= 0) return '0h 00m';
        const hours = Math.floor(totalMins / 60);
        const mins = totalMins % 60;
        if (hours === 0) return `${mins}m`;
        if (mins === 0) return `${hours}h`;
        return `${hours}h ${mins < 10 ? '0' : ''}${mins}m`;
    };

    const displayStoredHours = (hoursDecimal: number): string => {
        if (!hoursDecimal || hoursDecimal <= 0) return '0h 00m';
        const totalMinutes = Math.round(Number(hoursDecimal) * 60);
        return formatDuration(totalMinutes);
    };

    const deleteMatchingLedgerRow = async (params: {
        studentName: string;
        amount: number;
        logDate: string;
    }) => {
        const { studentName, amount, logDate } = params;
        const expectedMonday = getMondayString(logDate);

        let selectQuery = supabase
            .from('petty_cash_ledger')
            .select('id, created_at, week_start_date')
            .eq('type', 'recette')
            .eq('category', 'heures_supp')
            .eq('amount', amount)
            .eq('student_name', studentName);

        if (currentAgenceId) {
            selectQuery = selectQuery.eq('agence_id', currentAgenceId);
        }

        const { data: rows } = await selectQuery;
        const targetRow = (rows || []).find((r: any) => {
            const createdDay = r?.created_at ? toLocalIsoDate(new Date(r.created_at)) : '';
            return createdDay === logDate || r?.week_start_date === expectedMonday;
        });

        if (targetRow?.id) {
            await supabase.from('petty_cash_ledger').delete().eq('id', targetRow.id);
            return;
        }

        let delQuery = supabase
            .from('petty_cash_ledger')
            .delete()
            .eq('type', 'recette')
            .eq('category', 'heures_supp')
            .eq('amount', amount)
            .eq('student_name', studentName)
            .eq('week_start_date', expectedMonday);

        if (currentAgenceId) {
            delQuery = delQuery.eq('agence_id', currentAgenceId);
        }

        await delQuery;
    };

    const syncExtraHourToIncomeLedger = async (params: {
        finalStudentName: string;
        totalAmount: number;
        logDate: string;
        previousMatch?: {
            student_name: string;
            amount: number;
            log_date: string;
        } | null;
    }) => {
        const { finalStudentName, totalAmount, logDate, previousMatch } = params;

        if (previousMatch) {
            await deleteMatchingLedgerRow({
                studentName: previousMatch.student_name,
                amount: previousMatch.amount,
                logDate: previousMatch.log_date,
            });
        }

        if (logDate >= INCOME_START_DATE && totalAmount > 0) {
            const now = new Date();
            const hours = String(now.getHours()).padStart(2, '0');
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const seconds = String(now.getSeconds()).padStart(2, '0');
            const createdAtWithCurrentTime = `${logDate}T${hours}:${minutes}:${seconds}`;

            const { error: ledgerErr } = await supabase.from('petty_cash_ledger').insert([
                {
                    type: 'recette',
                    category: 'heures_supp',
                    amount: totalAmount,
                    student_name: finalStudentName,
                    week_start_date: getMondayString(logDate),
                    staff_name: currentInstructor,
                    agence_id: currentAgenceId,
                    created_at: createdAtWithCurrentTime,
                },
            ]);

            if (ledgerErr) {
                throw new Error('فشل تحويل المبلغ للمداخيل: ' + ledgerErr.message);
            }
        }
    };

    const handleEdit = (item: ExtraHourRecord) => {
        setEditingId(item.id);
        const isExternal = item.student_name.startsWith('👤 خارجي:');
        const cleanExternal = isExternal ? item.student_name.replace('👤 خارجي:', '').trim() : '';

        setEditingPreviousLedgerMatch({
            student_name: item.student_name,
            amount: Math.round(Number(item.total_amount) || 0),
            log_date: item.log_date,
        });

        setFormData({
            student_name: isExternal ? 'EXTERNAL_CANDIDATE' : item.student_name,
            external_name: cleanExternal,
            start_time: item.start_time.slice(0, 5),
            end_time: item.end_time.slice(0, 5),
            hourly_rate: String(item.hourly_rate) === '90' ? '90' : '100',
            log_date: item.log_date,
            notes: item.notes || ''
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const durationMinutes = getDurationInMinutes(formData.start_time, formData.end_time);

        if (durationMinutes <= 0) {
            alert('⚠️ وقت النهاية يجب أن يكون أكبر من وقت البداية');
            return;
        }

        if (!formData.student_name) {
            alert('⚠️ المرجو اختيار المترشح أو تحديد مترشح خارجي');
            return;
        }

        const isExternal = formData.student_name === 'EXTERNAL_CANDIDATE';
        const totalHoursDecimal = Number((durationMinutes / 60).toFixed(4));
        const totalAmount = Math.round(totalHoursDecimal * (Number(formData.hourly_rate) || 0));
        const readableTime = formatDuration(durationMinutes);

        setLoading(true);

        try {
            const finalStudentName = isExternal
                ? `👤 خارجي: ${formData.external_name?.trim() || 'بدون اسم'}`
                : formData.student_name;

            const payload: any = {
                student_name: finalStudentName,
                start_time: formData.start_time,
                end_time: formData.end_time,
                hourly_rate: Number(formData.hourly_rate),
                total_hours: totalHoursDecimal,
                total_amount: totalAmount,
                log_date: formData.log_date,
                instructor_name: currentInstructor,
                agency_name: currentAgencyName,
                agence_id: currentAgenceId
            };

            if (editingId) {
                const { error } = await supabase.from('extra_hours').update(payload).eq('id', editingId);
                if (error) throw error;

                await syncExtraHourToIncomeLedger({
                    finalStudentName,
                    totalAmount,
                    logDate: formData.log_date,
                    previousMatch: editingPreviousLedgerMatch,
                });

                alert('✅ تم التعديل وتحويل المبلغ للمداخيل بنجاح');
            } else {
                payload.status = 'pending';
                const { error } = await supabase
                    .from('extra_hours')
                    .insert([payload]);
                if (error) throw error;

                await syncExtraHourToIncomeLedger({
                    finalStudentName,
                    totalAmount,
                    logDate: formData.log_date,
                });

                await supabase.from('notifications').insert([{
                    agence_id: currentAgenceId,
                    agency: currentAgencyName,
                    staff_name: currentInstructor,
                    message: `⏰ تسجيل ساعات إضافية للمترشح: ${finalStudentName} (${readableTime} - ${totalAmount} DH)`,
                    type: 'EXTRA_HOURS',
                    category: 'extra_hours',
                    is_read: false
                }]);

                alert('✅ تم التسجيل وتحويل المبلغ للمداخيل بنجاح');
            }

            setEditingId(null);
            setEditingPreviousLedgerMatch(null);
            setFormData({
                student_name: '',
                external_name: '',
                start_time: '18:00',
                end_time: '19:00',
                hourly_rate: '100',
                log_date: toLocalIsoDate(),
                notes: ''
            });

            fetchMyExtraHours();

        } catch (error: any) {
            alert('❌ خطأ في العملية: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteLog = async (item: ExtraHourRecord) => {
        if (!confirm("هل أنت متأكد من حذف هذا التسجيل؟")) return;
        try {
            const { error } = await supabase.from('extra_hours').delete().eq('id', item.id);
            if (error) throw error;

            await deleteMatchingLedgerRow({
                studentName: item.student_name,
                amount: Math.round(Number(item.total_amount) || 0),
                logDate: item.log_date,
            });

            setMyLogs(prev => prev.filter(row => row.id !== item.id));
            if (editingId === item.id) {
                setEditingId(null);
                setEditingPreviousLedgerMatch(null);
            }
        } catch (err: any) {
            alert("خطأ في الحذف: " + err.message);
        }
    };

    return (
        <div className="max-w-2xl mx-auto space-y-6 text-right font-medium" dir="rtl">

            {/* الفورم */}
            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-7 shadow-sm">
                <div className="flex items-center gap-3 pb-5 mb-6 border-b border-slate-100">
                    <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                        <Clock size={20} />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-slate-800">
                            {editingId ? 'تعديل الساعات الإضافية' : 'الساعات الإضافية'}
                        </h2>
                        <p className="text-xs text-slate-400 font-normal">تسجيل حصص المترشحين الإضافية</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                            <User size={14} className="text-slate-400" /> اختيار المترشح
                        </label>
                        <select
                            value={formData.student_name}
                            onChange={(e) => setFormData({ ...formData, student_name: e.target.value })}
                            className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3.5 py-3 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:bg-white transition-all font-normal cursor-pointer"
                        >
                            <option value="">— اختر اسم المترشح —</option>
                            <option value="EXTERNAL_CANDIDATE" className="text-orange-600 font-bold">👤 مترشح خارجي (ساعات إضافية)</option>
                            <optgroup label="مترشحي المؤسسة">
                                {activeStudents.map(s => (
                                    <option key={s.id} value={`${s.first_name} ${s.last_name}`}>
                                        {s.first_name} {s.last_name}
                                    </option>
                                ))}
                            </optgroup>
                        </select>
                    </div>

                    {formData.student_name === 'EXTERNAL_CANDIDATE' && (
                        <div className="space-y-1.5 animate-in fade-in duration-300">
                            <label className="block text-xs font-semibold text-orange-600 flex items-center gap-1.5">
                                <User size={14} className="text-orange-500" /> اسم المترشح الخارجي
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.external_name}
                                onChange={(e) => setFormData({ ...formData, external_name: e.target.value })}
                                placeholder="اكتب اسم الشخص هنا..."
                                className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3.5 py-3 text-sm text-slate-800 outline-none focus:border-orange-500 focus:bg-white transition-all font-normal"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                                <Clock size={14} className="text-slate-400" /> البداية
                            </label>
                            <input
                                type="time"
                                required
                                value={formData.start_time}
                                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                                className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:bg-white transition-all cursor-pointer font-normal"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                                <Clock size={14} className="text-slate-400" /> النهاية
                            </label>
                            <input
                                type="time"
                                required
                                value={formData.end_time}
                                onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                                className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:bg-white transition-all cursor-pointer font-normal"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                                <Coins size={14} className="text-slate-400" /> ثمن الساعة
                            </label>
                            <select
                                value={formData.hourly_rate}
                                onChange={(e) => setFormData({ ...formData, hourly_rate: e.target.value })}
                                className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:bg-white transition-all font-normal cursor-pointer"
                            >
                                <option value="90">90 DH</option>
                                <option value="100">100 DH</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                            <Calendar size={14} className="text-slate-400" /> التاريخ
                        </label>
                        <input
                            type="date"
                            required
                            value={formData.log_date}
                            onChange={(e) => setFormData({ ...formData, log_date: e.target.value })}
                            className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3.5 py-3 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:bg-white transition-all cursor-pointer font-normal"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-12 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer active:scale-[0.99] disabled:opacity-50 mt-2"
                    >
                        {loading ? (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <>
                                <Plus size={16} />
                                <span>{editingId ? 'تحديث' : 'حفظ الساعات الإضافية'}</span>
                            </>
                        )}
                    </button>
                </form>
            </div>

            {/* الجدول */}
            <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 px-1">
                    <h3 className="text-sm font-bold text-slate-800">سجل الساعات الإضافية المسجلة</h3>
                    <span className="text-xs text-slate-400 font-normal">عدد الحصص: {myLogs.length}</span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                        <thead>
                            <tr className="bg-slate-50/60 border-b border-slate-100 text-slate-400 text-xs font-medium">
                                <th className="p-3">المترشح</th>
                                <th className="p-3">البداية</th>
                                <th className="p-3">النهاية</th>
                                <th className="p-3">المدة</th>
                                <th className="p-3">المبلغ</th>
                                <th className="p-3 text-center">الحالة</th>
                                <th className="p-3">التاريخ</th>
                                <th className="p-3 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                            {fetchingLogs ? (
                                <tr>
                                    <td colSpan={8} className="p-6 text-center text-slate-400 font-normal">جاري تحميل السجل...</td>
                                </tr>
                            ) : myLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="p-6 text-center text-slate-400 font-normal">لم تقم بتسجيل أي ساعات إضافية بعد</td>
                                </tr>
                            ) : (
                                myLogs.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/40 transition-colors">
                                        <td className="p-3 font-medium text-slate-800">{item.student_name}</td>
                                        <td className="p-3 text-slate-600 font-normal dir-ltr text-right">{item.start_time.slice(0, 5)}</td>
                                        <td className="p-3 text-slate-600 font-normal dir-ltr text-right">{item.end_time.slice(0, 5)}</td>
                                        <td className="p-3 font-semibold text-emerald-600">
                                            {displayStoredHours(item.total_hours)}
                                        </td>
                                        <td className="p-3 font-bold text-slate-900">
                                            {Math.round(Number(item.total_amount))} DH
                                        </td>

                                        <td className="p-3 text-center">
                                            {item.status === 'paid' ? (
                                                <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2.5 py-1 rounded-full text-[10px] font-bold select-none">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                    تم الدفع ✅
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 border border-amber-200/60 px-2.5 py-1 rounded-full text-[10px] font-bold select-none">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                                    غير مدفوعة ⏳
                                                </span>
                                            )}
                                        </td>

                                        <td className="p-3 text-slate-400 font-normal">{item.log_date}</td>
                                        <td className="p-3 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(item)}
                                                    className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                                                    title="تعديل"
                                                >
                                                    <Pencil size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteLog(item)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                    title="حذف"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

        </div>
    );
}