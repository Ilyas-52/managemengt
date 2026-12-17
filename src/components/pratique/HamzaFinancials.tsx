'use client';

import { useEffect, useMemo, useState } from 'react';
import { Wallet, PlusCircle, ArrowUpRight, Printer, X, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';

import { Student, CashRecord, ExamResult } from '@/types/dashboard';

interface FinancialsProps {
    ledger: CashRecord[];
    newEntry: {
        type: string;
        category: string;
        amount: number | string;
        student_name: string;
        external_name?: string;
    };
    setNewEntry: (val: any) => void;
    addLedgerEntry: () => Promise<void>;
    loading: boolean;
    students: Student[];
    totalBalance: number;
    previousBalance?: number;
    examResults?: ExamResult[];
    agenceName?: string;
}

const INCOME_START_DATE = '2026-12-12';

const FIXED_PRICES: Record<string, number> = {
    tour_honneur: 50,
    exam_fee: 250,
};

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

const formatIsoDate = (dateObj: Date): string => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

// السيمانة كتبدأ السبت (6) وكتسالي الجمعة (5) خاص بـ HamzaFinancials
const getSaturdayWeekRange = (rawDate?: string | null): { start: string; end: string } => {
    const iso = toLocalIsoDate(rawDate) || formatIsoDate(new Date());
    const [year, month, day] = iso.split('-').map(Number);
    const baseDate = new Date(year || 2026, (month || 1) - 1, day || 1);
    if (Number.isNaN(baseDate.getTime())) {
        return { start: iso, end: iso };
    }

    const dayOfWeek = baseDate.getDay(); // 0 = الأحد ... 5 = الجمعة, 6 = السبت
    const diffFromSaturday = (dayOfWeek + 1) % 7;

    const saturday = new Date(baseDate);
    saturday.setDate(baseDate.getDate() - diffFromSaturday);

    const friday = new Date(saturday);
    friday.setDate(saturday.getDate() + 6);

    return {
        start: formatIsoDate(saturday),
        end: formatIsoDate(friday),
    };
};

const getEntryEffectiveDate = (entry: CashRecord): string => {
    const createdDate = toLocalIsoDate(entry.created_at);
    if (createdDate) return createdDate;
    return entry.week_start_date ? String(entry.week_start_date).split('T')[0] : '';
};

const getEntryFingerprint = (entry: Partial<CashRecord>): string => {
    if (entry?.id !== undefined && entry?.id !== null && String(entry.id).trim() !== '') {
        return `id:${String(entry.id)}`;
    }
    return [
        'row',
        String(entry?.created_at || ''),
        String(entry?.category || ''),
        String(entry?.student_name || ''),
        String(entry?.amount ?? ''),
    ].join('|');
};

export default function HamzaFinancials({
    ledger,
    newEntry,
    setNewEntry,
    addLedgerEntry,
    loading,
    students,
    totalBalance,
    examResults = [],
    agenceName = 'المؤسسة',
}: FinancialsProps) {
    void totalBalance;
    void examResults;
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);
    const [reportDate, setReportDate] = useState<string>(() => formatIsoDate(new Date()));
    const [deletedKeys, setDeletedKeys] = useState<string[]>([]);

    useEffect(() => {
        const markDeleted = (entry: Partial<CashRecord> | null | undefined) => {
            if (!entry) return;
            const fp = getEntryFingerprint(entry);
            setDeletedKeys((prev) => (prev.includes(fp) ? prev : [...prev, fp]));
        };

        const handleCustomDelete = (event: Event) => {
            const customEvent = event as CustomEvent<Partial<CashRecord>>;
            markDeleted(customEvent.detail);
        };

        window.addEventListener('cash-ledger-entry-deleted', handleCustomDelete as EventListener);

        const channel = supabase
            .channel('hamza-financials-ledger-deletes')
            .on(
                'postgres_changes',
                { event: 'DELETE', schema: 'public', table: 'petty_cash_ledger' },
                (payload) => {
                    const oldRow = payload.old as Partial<CashRecord> | undefined;
                    if (oldRow?.id !== undefined && oldRow?.id !== null) {
                        const idKey = `id:${String(oldRow.id)}`;
                        setDeletedKeys((prev) => (prev.includes(idKey) ? prev : [...prev, idKey]));
                    }
                }
            )
            .subscribe();

        return () => {
            window.removeEventListener('cash-ledger-entry-deleted', handleCustomDelete as EventListener);
            supabase.removeChannel(channel);
        };
    }, []);

    const visibleLedger = useMemo(() => {
        return (ledger || []).filter((entry) => {
            const fp = getEntryFingerprint(entry);
            if (deletedKeys.includes(fp)) return false;
            if (entry.id !== undefined && entry.id !== null && deletedKeys.includes(`id:${String(entry.id)}`)) {
                return false;
            }
            return true;
        });
    }, [ledger, deletedKeys]);

    const incomeLedger = useMemo(() => {
        return visibleLedger.filter((entry) => {
            if (entry.type !== 'recette') return false;
            const createdDate = toLocalIsoDate(entry.created_at);
            const weekDate = entry.week_start_date ? String(entry.week_start_date).split('T')[0] : '';
            return createdDate >= INCOME_START_DATE || weekDate >= INCOME_START_DATE;
        });
    }, [visibleLedger]);

    const selectedWeekRange = useMemo(() => {
        return getSaturdayWeekRange(reportDate);
    }, [reportDate]);

    const weeklyReportEntries = useMemo(() => {
        return incomeLedger.filter((entry) => {
            const effectiveDate = getEntryEffectiveDate(entry);
            if (!effectiveDate) return false;
            return effectiveDate >= selectedWeekRange.start && effectiveDate <= selectedWeekRange.end;
        });
    }, [incomeLedger, selectedWeekRange]);

    const weeklyReportTotal = useMemo(() => {
        return weeklyReportEntries.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    }, [weeklyReportEntries]);

    // جميع تلاميذ المؤسسة يبقون ظاهرين في القائمة حتى بعد النجاح
    const activeStudents = useMemo(() => {
        return students || [];
    }, [students]);

    const categories = [
        { value: 'transport_exam', label: '🚗 نقل الامتحان', needsStudent: true, fixedAmount: null },
        { value: 'younnes_zeriah', label: '👤 يونس زرياح', needsStudent: false, fixedAmount: null },
        { value: 'tour_honneur', label: '🏅 دورة شرفية (50 DH)', needsStudent: true, fixedAmount: 50 },
        { value: 'exam_fee', label: '📝 واجب الامتحان (250 DH)', needsStudent: true, fixedAmount: 250 },
    ];

    const currentCategoryConfig = categories.find((c) => c.value === newEntry.category) || categories[0];
    const isFixedCategory = currentCategoryConfig.fixedAmount !== null;

    useEffect(() => {
        const fixedVal = FIXED_PRICES[newEntry.category];
        setNewEntry((prev: any) => {
            const nextState: any = {
                ...prev,
                type: 'recette',
            };
            if (fixedVal !== undefined && Number(prev.amount) !== fixedVal) {
                nextState.amount = fixedVal;
            }
            if (newEntry.category === 'younnes_zeriah') {
                nextState.student_name = '';
                nextState.external_name = '';
            }
            return nextState;
        });
    }, [newEntry.category, setNewEntry]);

    const translateCategory = (cat: string) => {
        const mapping: Record<string, string> = {
            transport_exam: 'نقل الامتحان',
            younnes_zeriah: 'يونس زرياح',
            tour_honneur: 'دورة شرفية',
            exam_fee: 'واجب الامتحان',
            heures_supp: 'ساعات إضافية',
        };
        return mapping[cat] || cat;
    };

    const getContributorLabel = (entry: CashRecord) => {
        if (entry.category === 'younnes_zeriah') {
            return 'يونس زرياح';
        }
        if (entry.student_name === 'EXTERNAL_CANDIDATE') {
            return entry.external_name?.trim() || 'مترشح خارجي';
        }
        const trimmed = entry.student_name?.trim() || '';
        const catLabel = translateCategory(entry.category);
        if (!trimmed || trimmed === catLabel) {
            return 'غير محدد';
        }
        return trimmed;
    };

    const totalIncomeFromLedger = useMemo(() => {
        return incomeLedger.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    }, [incomeLedger]);

    const handleTriggerPdfPrint = () => {
        window.print();
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-7xl mx-auto space-y-8 pb-32 italic font-black uppercase"
            dir="rtl"
        >
            {/* 1. HEADER (الرصيد + زر تقرير PDF) */}
            <div className="bg-white border-2 border-slate-100 rounded-[35px] sm:rounded-[40px] p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 shadow-sm">
                <div className="flex items-center gap-4 sm:gap-5">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 bg-slate-900 rounded-[20px] sm:rounded-[22px] flex items-center justify-center text-[#1dbf73] shadow-xl shrink-0">
                        <Wallet size={28} />
                    </div>
                    <div className="text-right">
                        <p className="text-[11px] text-slate-400 font-black uppercase tracking-[0.2em]">مجموع المداخيل الحالي</p>
                        <h2 className="text-4xl sm:text-5xl text-slate-900 tabular-nums font-black mt-1">
                            {totalIncomeFromLedger} <span className="text-lg sm:text-xl text-[#1dbf73] font-black">DH</span>
                        </h2>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setIsReportModalOpen(true)}
                    className="w-full sm:w-auto h-13 px-6 rounded-2xl bg-slate-900 hover:bg-[#1dbf73] text-white text-xs font-black flex items-center justify-center gap-2.5 shadow-lg transition-all active:scale-95"
                >
                    <Printer size={18} />
                    <span>تقرير المداخيل (PDF)</span>
                </button>
            </div>

            {/* 2. TWO COLUMNS LAYOUT */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start text-right">
                {/* الجهة 1: إضافة مدخول */}
                <div className="bg-white border-2 border-slate-100 rounded-[35px] sm:rounded-[40px] p-6 sm:p-8 space-y-6 shadow-sm">
                    <div className="h-14 rounded-2xl bg-[#1dbf73] text-white flex items-center justify-center gap-2 text-sm font-black shadow-lg shadow-[#1dbf73]/20">
                        <ArrowUpRight size={20} />
                        <span>إضافة مدخول جديد</span>
                    </div>

                    <div className="space-y-4 text-right">
                        <div className="space-y-1.5">
                            <label className="text-[10px] text-slate-400 font-black px-2 uppercase italic">نوع المدخول</label>
                            <select
                                value={newEntry.category}
                                onChange={(e) => {
                                    const nextCat = e.target.value;
                                    const fixedVal = FIXED_PRICES[nextCat];
                                    setNewEntry({
                                        ...newEntry,
                                        type: 'recette',
                                        category: nextCat,
                                        amount: fixedVal !== undefined ? fixedVal : 0,
                                    });
                                }}
                                className="w-full h-14 bg-slate-50 border-2 border-slate-100 rounded-2xl px-5 font-black text-slate-800 text-sm outline-none transition-all focus:border-[#1dbf73]"
                            >
                                {categories.map((cat) => (
                                    <option key={cat.value} value={cat.value}>
                                        {cat.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <AnimatePresence mode="wait">
                            {currentCategoryConfig.needsStudent && (
                                <motion.div
                                    key={newEntry.category}
                                    initial={{ opacity: 0, y: -8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -8 }}
                                    className="space-y-3"
                                >
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] text-slate-400 font-black px-2 uppercase italic">
                                            التلميذ الذي أدى المدخول
                                        </label>
                                        <select
                                            value={newEntry.student_name || ''}
                                            onChange={(e) => setNewEntry({ ...newEntry, student_name: e.target.value })}
                                            className="w-full h-14 bg-white border-2 border-[#1dbf73]/30 rounded-2xl px-5 font-black text-slate-800 text-sm outline-none focus:border-[#1dbf73] shadow-sm"
                                        >
                                            <option value="">— اختر اسم التلميذ —</option>
                                            <option value="EXTERNAL_CANDIDATE" className="text-orange-600 font-black">
                                                👤 مترشح خارجي
                                            </option>
                                            <optgroup label="مترشحي المؤسسة">
                                                {activeStudents.map((s) => (
                                                    <option key={s.id} value={`${s.first_name} ${s.last_name}`}>
                                                        {s.first_name} {s.last_name}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        </select>
                                    </div>

                                    {newEntry.student_name === 'EXTERNAL_CANDIDATE' && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            className="space-y-1.5"
                                        >
                                            <label className="text-[10px] text-orange-500 font-black px-2 uppercase italic">
                                                اسم المترشح الخارجي
                                            </label>
                                            <input
                                                type="text"
                                                value={newEntry.external_name || ''}
                                                placeholder="اكتب اسم التلميذ هنا..."
                                                onChange={(e) => setNewEntry({ ...newEntry, external_name: e.target.value })}
                                                className="w-full h-12 bg-orange-50/50 border-2 border-orange-200 rounded-xl px-5 font-black text-slate-800 text-sm outline-none focus:border-orange-500 shadow-inner"
                                            />
                                        </motion.div>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between px-2">
                                <label className="text-[10px] text-slate-400 font-black uppercase italic">المبلغ (DH)</label>
                                {isFixedCategory && (
                                    <span className="text-[10px] font-black text-[#1dbf73] bg-emerald-50 px-2.5 py-0.5 rounded-full">
                                        ثمن ثابت: {currentCategoryConfig.fixedAmount} DH
                                    </span>
                                )}
                            </div>
                            <input
                                type="number"
                                readOnly={isFixedCategory}
                                value={isFixedCategory ? currentCategoryConfig.fixedAmount : (newEntry.amount === 0 ? '' : newEntry.amount)}
                                onChange={(e) => {
                                    if (isFixedCategory) return;
                                    setNewEntry({
                                        ...newEntry,
                                        amount: e.target.value === '' ? 0 : Number(e.target.value),
                                    });
                                }}
                                className={`w-full h-16 border-2 rounded-2xl px-6 text-3xl font-black text-slate-900 text-center outline-none transition-all italic ${
                                    isFixedCategory
                                        ? 'bg-emerald-50/60 border-emerald-200 text-[#0F5A3E] cursor-not-allowed'
                                        : 'bg-slate-50 border-slate-100 focus:border-[#1dbf73]'
                                }`}
                                placeholder="0.00"
                            />
                        </div>

                        <div className="pt-2">
                            <button
                                type="button"
                                onClick={addLedgerEntry}
                                disabled={loading}
                                className="w-full h-16 rounded-2xl font-black text-white text-lg flex items-center justify-center gap-3 shadow-xl transition-all active:scale-95 disabled:bg-slate-300 bg-[#1dbf73] shadow-[#1dbf73]/30"
                            >
                                {loading ? (
                                    <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <PlusCircle size={22} />
                                        <span className="italic uppercase">حـفـظ الـمـدخـول</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>

                {/* الجهة 2: سجل المداخيل */}
                <div className="bg-white border-2 border-slate-100 rounded-[35px] sm:rounded-[40px] p-6 sm:p-8 space-y-6 shadow-sm min-h-[520px]">
                    <div className="flex items-center justify-between px-2">
                        <p className="text-[11px] text-slate-400 font-black uppercase tracking-[0.2em]">سجل المداخيل</p>
                        <span className="text-xs font-black text-[#1dbf73] bg-emerald-50 px-3 py-1 rounded-full">
                            {incomeLedger.length} عملية
                        </span>
                    </div>

                    <div className="space-y-3 max-h-[620px] overflow-y-auto no-scrollbar pr-1">
                        {incomeLedger.map((entry, idx) => (
                            <div
                                key={entry.id || idx}
                                className="bg-white border-2 border-emerald-50 hover:border-[#1dbf73] rounded-[25px] p-4 sm:p-5 flex items-center justify-between gap-3 shadow-sm transition-all"
                            >
                                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                                    <div
                                        className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center text-white shadow-md shrink-0"
                                        style={{ backgroundColor: '#1dbf73' }}
                                    >
                                        <ArrowUpRight size={22} strokeWidth={4} />
                                    </div>
                                    <div className="text-right min-w-0">
                                        <p className="text-[14px] sm:text-[15px] font-black text-slate-900 leading-tight truncate">
                                            {getContributorLabel(entry)}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2 mt-1">
                                            <span className="text-[10px] font-black text-[#1dbf73] italic uppercase">
                                                {translateCategory(entry.category)}
                                            </span>
                                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">
                                                {new Date(entry.created_at).toLocaleTimeString('ar-MA', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })}{' '}
                                                - {new Date(entry.created_at).toLocaleDateString('fr-FR')}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="text-xl sm:text-2xl font-black tabular-nums text-[#1dbf73] shrink-0">
                                    +{entry.amount}
                                    <span className="text-[10px] ml-1 uppercase">DH</span>
                                </div>
                            </div>
                        ))}

                        {incomeLedger.length === 0 && (
                            <div className="py-16 text-center text-slate-400 text-xs font-black">
                                لا توجد مداخيل مسجلة حالياً
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* نافذة تقرير المداخيل PDF */}
            <AnimatePresence>
                {isReportModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6 overflow-y-auto not-italic normal-case tracking-normal"
                        dir="rtl"
                    >
                        <motion.div
                            initial={{ scale: 0.96, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.96, opacity: 0 }}
                            className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
                        >
                            <div className="px-4 sm:px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
                                <div className="flex items-center gap-2">
                                    <Printer size={18} className="text-[#0F5A3E]" />
                                    <h3 className="text-sm sm:text-base font-black text-slate-800">
                                        معاينة تقرير المداخيل الأسبوعي (السبت → الجمعة)
                                    </h3>
                                </div>
                                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                                    <button
                                        type="button"
                                        onClick={handleTriggerPdfPrint}
                                        className="flex-1 sm:flex-initial h-10 px-4 rounded-xl bg-[#0F5A3E] hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-2 transition-colors"
                                    >
                                        <Printer size={15} />
                                        <span>طباعة / حفظ PDF</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsReportModalOpen(false)}
                                        className="h-10 w-10 rounded-xl bg-slate-200/70 hover:bg-rose-100 hover:text-rose-600 text-slate-600 flex items-center justify-center transition-colors"
                                        aria-label="إغلاق"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            <div id="income-pdf-report" className="p-4 sm:p-8 overflow-y-auto space-y-6 bg-white text-slate-900">
                                {/* اختيار تاريخ لتحديد الأسبوع (السبت -> الجمعة) */}
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
                                    <div className="flex items-center gap-2.5 text-slate-800">
                                        <Calendar size={18} className="text-[#0F5A3E] shrink-0" />
                                        <div>
                                            <p className="text-xs font-black">اختر تاريخاً من الأسبوع المطلوب:</p>
                                            <p className="text-[11px] font-bold text-slate-500">
                                                الأسبوع المحتسب: من السبت <span className="text-slate-900 font-black">{selectedWeekRange.start}</span> إلى الجمعة <span className="text-slate-900 font-black">{selectedWeekRange.end}</span>
                                            </p>
                                        </div>
                                    </div>
                                    <input
                                        type="date"
                                        value={reportDate}
                                        onChange={(e) => {
                                            if (e.target.value) setReportDate(e.target.value);
                                        }}
                                        className="h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-black text-sm outline-none focus:border-[#0F5A3E] text-center"
                                        style={{ direction: 'ltr' }}
                                    />
                                </div>

                                <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                                    <div>
                                        <p className="text-xs font-bold text-slate-500">{agenceName}</p>
                                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
                                            تقرير المداخيل الأسبوعي — القسم التطبيقي
                                        </h1>
                                        <p className="text-xs font-bold text-emerald-700 mt-1">
                                            الفترة الأسبوعية: من السبت {selectedWeekRange.start} إلى الجمعة {selectedWeekRange.end}
                                        </p>
                                    </div>
                                    <div className="text-xs font-bold text-slate-600">
                                        التاريخ المختار: {reportDate}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                                        <p className="text-xs font-bold text-emerald-800">مجموع مداخيل الأسبوع</p>
                                        <p className="text-2xl font-black text-emerald-700 mt-1">
                                            {weeklyReportTotal} DH
                                        </p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                                        <p className="text-xs font-bold text-slate-600">عدد العمليات في هذا الأسبوع</p>
                                        <p className="text-2xl font-black text-slate-900 mt-1">
                                            {weeklyReportEntries.length}
                                        </p>
                                    </div>
                                </div>

                                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                                    <table className="w-full text-right border-collapse text-xs sm:text-sm">
                                        <thead>
                                            <tr className="bg-slate-900 text-white">
                                                <th className="py-3 px-3 sm:px-4 font-black">#</th>
                                                <th className="py-3 px-3 sm:px-4 font-black">التلميذ / المعني</th>
                                                <th className="py-3 px-3 sm:px-4 font-black">النوع</th>
                                                <th className="py-3 px-3 sm:px-4 font-black">التاريخ والوقت</th>
                                                <th className="py-3 px-3 sm:px-4 font-black text-left">المبلغ</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {weeklyReportEntries.map((entry, index) => (
                                                <tr key={entry.id || index} className="even:bg-slate-50/60">
                                                    <td className="py-3 px-3 sm:px-4 font-bold text-slate-500">{index + 1}</td>
                                                    <td className="py-3 px-3 sm:px-4 font-black text-slate-900">
                                                        {getContributorLabel(entry)}
                                                    </td>
                                                    <td className="py-3 px-3 sm:px-4 font-bold text-emerald-700">
                                                        {translateCategory(entry.category)}
                                                    </td>
                                                    <td className="py-3 px-3 sm:px-4 font-bold text-slate-600 whitespace-nowrap">
                                                        {new Date(entry.created_at).toLocaleDateString('fr-FR')}{' '}
                                                        {new Date(entry.created_at).toLocaleTimeString('ar-MA', {
                                                            hour: '2-digit',
                                                            minute: '2-digit',
                                                        })}
                                                    </td>
                                                    <td className="py-3 px-3 sm:px-4 font-black text-emerald-700 text-left whitespace-nowrap">
                                                        +{entry.amount} DH
                                                    </td>
                                                </tr>
                                            ))}
                                            {weeklyReportEntries.length === 0 && (
                                                <tr>
                                                    <td colSpan={5} className="py-8 text-center font-bold text-slate-400">
                                                        لا توجد عمليات مدخول في هذا الأسبوع ({selectedWeekRange.start} → {selectedWeekRange.end})
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <style jsx global>{`
                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .no-scrollbar {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    #income-pdf-report,
                    #income-pdf-report * {
                        visibility: visible;
                    }
                    #income-pdf-report {
                        position: fixed;
                        inset: 0;
                        width: 100%;
                        max-width: 100%;
                        max-height: none;
                        overflow: visible;
                        padding: 16px;
                        background: #ffffff;
                    }
                }
            `}</style>
        </motion.div>
    );
}