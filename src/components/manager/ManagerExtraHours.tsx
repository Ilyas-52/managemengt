'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Clock, Search, Trash2, RefreshCw, User, Coins, BookOpen, Car, Layers } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Agency } from '@/types/dashboard';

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
    agence_id?: string | null;
    status?: string;
    created_at: string;
}

interface Props {
    selectedAgency?: Agency | null;
}

const INCOME_START_DATE = '2026-12-12';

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

export default function ManagerExtraHours({ selectedAgency }: Props) {
    void selectedAgency;
    const [records, setRecords] = useState<ExtraHourRecord[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [searchTerm, setSearchTerm] = useState<string>('');

    const [categoryType, setCategoryType] = useState<'all' | 'practical' | 'theory'>('all');
    const [selectedInstructor, setSelectedInstructor] = useState<string>('all');

    const fetchExtraHours = useCallback(async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('extra_hours')
                .select('*')
                .gte('log_date', INCOME_START_DATE)
                .order('log_date', { ascending: false })
                .order('created_at', { ascending: false });

            if (error) throw error;
            setRecords(data || []);
        } catch (err: any) {
            console.error("Error fetching extra hours:", err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchExtraHours();
    }, [fetchExtraHours]);

    const handleMarkAsPaid = async (id: string, currentStatus?: string) => {
        if (currentStatus === 'paid') return;

        if (!confirm("هل أنت متأكد من تأكيد استلام هذا المبلغ؟ بعد التأكيد لا يمكن التراجع عن هذه العملية.")) return;

        try {
            const { error } = await supabase
                .from('extra_hours')
                .update({ status: 'paid' })
                .eq('id', id);

            if (error) throw error;

            setRecords(prev =>
                prev.map(r => (r.id === id ? { ...r, status: 'paid' } : r))
            );
        } catch (err: any) {
            alert("خطأ في تحديث الحالة: " + err.message);
        }
    };

    const formatDuration = (hoursDecimal: number): string => {
        if (!hoursDecimal || hoursDecimal <= 0) return '0h 00m';
        const totalMinutes = Math.round(Number(hoursDecimal) * 60);
        const hours = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;
        if (hours === 0) return `${mins}m`;
        if (mins === 0) return `${hours}h`;
        return `${hours}h ${mins < 10 ? '0' : ''}${mins}m`;
    };

    const handleDelete = async (item: ExtraHourRecord) => {
        if (!confirm("هل أنت متأكد من حذف هذا التسجيل؟")) return;
        try {
            const { error } = await supabase.from('extra_hours').delete().eq('id', item.id);
            if (error) throw error;

            const isExternal = (item.student_name || '').startsWith('👤 خارجي:');
            const cleanExternal = isExternal ? item.student_name.replace('👤 خارجي:', '').trim() : '';
            const ledgerStudentName = isExternal ? 'EXTERNAL_CANDIDATE' : item.student_name;

            let delQuery = supabase
                .from('petty_cash_ledger')
                .delete()
                .eq('type', 'recette')
                .eq('category', 'heures_supp')
                .eq('amount', Math.round(Number(item.total_amount) || 0))
                .eq('student_name', ledgerStudentName)
                .eq('week_start_date', getMondayString(item.log_date));

            if (item.agence_id) {
                delQuery = delQuery.eq('agence_id', item.agence_id);
            }
            if (isExternal) {
                delQuery = delQuery.eq('external_name', cleanExternal || 'بدون اسم');
            }

            await delQuery;

            setRecords(prev => prev.filter(r => r.id !== item.id));
        } catch (err: any) {
            alert("خطأ في الحذف: " + err.message);
        }
    };

    const practicalInstructors = ['hamza', 'bilal', 'ismail', 'belkassmi'];
    const theoryInstructors = ['youssef', 'mohammed', 'brahim', 'zakaria', 'wafae'];

    const filteredRecords = useMemo(() => {
        return records.filter(item => {
            const itemDate = item.log_date || '';
            if (itemDate < INCOME_START_DATE) return false;

            const insName = (item.instructor_name || '').toLowerCase();
            const agName = (item.agency_name || '').toLowerCase();

            const matchesSearch = (item.student_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                                  insName.includes(searchTerm.toLowerCase());

            let matchesCategory = true;
            if (categoryType === 'practical') {
                matchesCategory = practicalInstructors.some(p => insName.includes(p));
            } else if (categoryType === 'theory') {
                matchesCategory = theoryInstructors.some(t => insName.includes(t));
            }

            let matchesInstructor = true;
            if (selectedInstructor === 'Hamza') {
                matchesInstructor = insName.includes('hamza') || agName.includes('boudinar');
            } else if (selectedInstructor === 'Bilal') {
                matchesInstructor = insName.includes('bilal') || agName.includes('krona');
            } else if (selectedInstructor === 'Ismail') {
                matchesInstructor = insName.includes('ismail') || agName.includes('azghar');
            } else if (selectedInstructor === 'Belkassmi') {
                matchesInstructor = insName.includes('belkassmi') || agName.includes('tazaghine');
            } else if (selectedInstructor === 'Youssef') {
                matchesInstructor = insName.includes('youssef') || agName.includes('boudinar');
            } else if (selectedInstructor === 'Mohammed') {
                matchesInstructor = insName.includes('mohammed') || agName.includes('krona');
            } else if (selectedInstructor === 'Brahim') {
                matchesInstructor = insName.includes('brahim') || agName.includes('azghar');
            } else if (selectedInstructor === 'Zakaria') {
                matchesInstructor = insName.includes('zakaria') || insName.includes('wafae') || agName.includes('tazaghine');
            }

            return matchesSearch && matchesCategory && matchesInstructor;
        });
    }, [records, searchTerm, categoryType, selectedInstructor]);

    const totalHours = filteredRecords.reduce((acc, curr) => acc + (Number(curr.total_hours) || 0), 0);
    const totalAmount = filteredRecords.reduce((acc, curr) => acc + (Number(curr.total_amount) || 0), 0);

    return (
        <div className="max-w-7xl mx-auto space-y-6 font-normal text-right" dir="rtl">

            {/* 1. شريط التبديل بين النظري والتطبيقي */}
            <div className="bg-white border border-slate-200/80 p-2 rounded-2xl shadow-sm max-w-md mx-auto flex items-center justify-between gap-1">
                <button
                    type="button"
                    onClick={() => {
                        setCategoryType('all');
                        setSelectedInstructor('all');
                    }}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                        categoryType === 'all'
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-500 hover:bg-slate-50'
                    }`}
                >
                    <Layers size={14} />
                    <span>🌐 الكل</span>
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setCategoryType('practical');
                        setSelectedInstructor('all');
                    }}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                        categoryType === 'practical'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'text-slate-500 hover:bg-slate-50'
                    }`}
                >
                    <Car size={14} />
                    <span>🏎️ التطبيقي</span>
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setCategoryType('theory');
                        setSelectedInstructor('all');
                    }}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                        categoryType === 'theory'
                            ? 'bg-[#0F5A3E] text-white shadow-sm'
                            : 'text-slate-500 hover:bg-slate-50'
                    }`}
                >
                    <BookOpen size={14} />
                    <span>📝 النظري</span>
                </button>
            </div>

            {/* 2. الكروت العلوية للإحصائيات */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                    <div>
                        <span className="text-xs font-medium text-slate-400">
                            إجمالي الساعات {categoryType === 'practical' ? '(التطبيقي)' : categoryType === 'theory' ? '(النظري)' : ''}
                        </span>
                        <h3 className="text-2xl font-bold text-slate-800 mt-0.5">{formatDuration(totalHours)}</h3>
                    </div>
                    <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                        <Clock size={20} />
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                    <div>
                        <span className="text-xs font-medium text-slate-400">إجمالي المبالغ المالية (من 12 ديسمبر)</span>
                        <h3 className="text-2xl font-bold text-slate-800 mt-0.5">{Math.round(totalAmount)} <span className="text-xs font-normal text-slate-400">DH</span></h3>
                    </div>
                    <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                        <Coins size={20} />
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                    <div>
                        <span className="text-xs font-medium text-slate-400">عدد الحصص المسجلة</span>
                        <h3 className="text-2xl font-bold text-slate-800 mt-0.5">{filteredRecords.length} <span className="text-xs font-normal text-slate-400">حصة</span></h3>
                    </div>
                    <div className="w-10 h-10 bg-slate-100 text-slate-600 rounded-xl flex items-center justify-center">
                        <User size={20} />
                    </div>
                </div>
            </div>

            {/* 3. شريط البحث واختيار المدرب */}
            <div className="bg-white border border-slate-200/80 p-3.5 rounded-2xl shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
                <div className="relative w-full md:w-80">
                    <Search size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="بحث باسم المترشح أو المدرب..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-50/60 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-700 outline-none focus:border-emerald-500 focus:bg-white transition-all placeholder:text-slate-300"
                    />
                </div>

                <div className="flex items-center gap-2.5 w-full md:w-auto">
                    <label className="text-xs text-slate-500 font-medium">عرض حسب المدرب:</label>
                    <select
                        value={selectedInstructor}
                        onChange={(e) => setSelectedInstructor(e.target.value)}
                        className="bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-700 outline-none cursor-pointer focus:border-emerald-500 font-medium"
                    >
                        <option value="all">🌐 كل المدربين ({categoryType === 'practical' ? 'التطبيقي' : categoryType === 'theory' ? 'النظري' : 'الكل'})</option>

                        {(categoryType === 'all' || categoryType === 'practical') && (
                            <optgroup label="🏎️ مدربي التطبيقي">
                                <option value="Hamza">👤 Hamza — (Boudinar)</option>
                                <option value="Bilal">👤 Bilal — (Krona)</option>
                                <option value="Ismail">👤 Ismail — (Azghar)</option>
                                <option value="Belkassmi">👤 Belkassmi — (Tazaghine)</option>
                            </optgroup>
                        )}

                        {(categoryType === 'all' || categoryType === 'theory') && (
                            <optgroup label="📝 مسؤولي النظري">
                                <option value="Youssef">👤 Youssef — (Boudinar)</option>
                                <option value="Mohammed">👤 Mohammed — (Krona)</option>
                                <option value="Brahim">👤 Brahim — (Azghar)</option>
                                <option value="Zakaria">👤 Zakaria — (Tazaghine)</option>
                            </optgroup>
                        )}
                    </select>

                    <button
                        type="button"
                        onClick={fetchExtraHours}
                        className="p-2 bg-slate-100 hover:bg-slate-200/70 text-slate-600 rounded-xl transition-colors border border-slate-200/60"
                        title="تحديث البيانات"
                    >
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* 4. جدول التفاصيل */}
            <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                        <thead>
                            <tr className="bg-slate-50/60 border-b border-slate-100 text-slate-400 text-xs font-medium">
                                <th className="p-3.5">المترشح</th>
                                <th className="p-3.5">المدرب / المسؤول</th>
                                <th className="p-3.5">الوكالة</th>
                                <th className="p-3.5">البداية</th>
                                <th className="p-3.5">النهاية</th>
                                <th className="p-3.5">المدة</th>
                                <th className="p-3.5">ثمن الساعة</th>
                                <th className="p-3.5">المبلغ الإجمالي</th>
                                <th className="p-3.5 text-center">حالة الدفع</th>
                                <th className="p-3.5">التاريخ</th>
                                <th className="p-3.5 text-center">حذف</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={11} className="p-8 text-center text-slate-400 font-normal">جاري التحميل...</td>
                                </tr>
                            ) : filteredRecords.length === 0 ? (
                                <tr>
                                    <td colSpan={11} className="p-8 text-center text-slate-400 font-normal">لا توجد ساعات إضافية مسجلة ابتداءً من 12 ديسمبر 2026</td>
                                </tr>
                            ) : (
                                filteredRecords.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/40 transition-colors">
                                        <td className="p-3.5 font-medium text-slate-800">
                                            {item.student_name}
                                        </td>

                                        <td className="p-3.5 font-medium text-slate-700">
                                            <span className="flex items-center gap-1.5">
                                                {item.instructor_name}
                                            </span>
                                        </td>

                                        <td className="p-3.5">
                                            <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md text-[11px]">
                                                {item.agency_name}
                                            </span>
                                        </td>

                                        <td className="p-3.5 text-slate-600 font-medium dir-ltr text-right">
                                            {item.start_time.slice(0, 5)}
                                        </td>

                                        <td className="p-3.5 text-slate-600 font-medium dir-ltr text-right">
                                            {item.end_time.slice(0, 5)}
                                        </td>

                                        <td className="p-3.5 font-semibold text-emerald-600">
                                            {formatDuration(item.total_hours)}
                                        </td>

                                        <td className="p-3.5 text-slate-500">
                                            {item.hourly_rate} DH
                                        </td>

                                        <td className="p-3.5 font-bold text-slate-900">
                                            {Math.round(Number(item.total_amount))} DH
                                        </td>

                                        <td className="p-3.5 text-center">
                                            {item.status === 'paid' ? (
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500 text-white border border-emerald-600 shadow-sm select-none">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                                                    <span>تم الدفع ✅</span>
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleMarkAsPaid(item.id, item.status)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold transition-all active:scale-95 cursor-pointer bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100 hover:border-amber-400"
                                                    title="انقر لتأكيد الدفع"
                                                >
                                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                                    <span>غير مدفوعة ⏳</span>
                                                </button>
                                            )}
                                        </td>

                                        <td className="p-3.5 text-slate-400 font-normal">
                                            {item.log_date}
                                        </td>

                                        <td className="p-3.5 text-center">
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item)}
                                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                title="حذف"
                                            >
                                                <Trash2 size={14} />
                                            </button>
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