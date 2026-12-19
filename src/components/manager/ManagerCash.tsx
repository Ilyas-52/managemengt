'use client';

import { useMemo, useState } from 'react';
import { CircleDollarSign, Calendar, Clock, ArrowUpRight, Printer, Trash2, RotateCcw } from 'lucide-react';
import { supabase } from '@/lib/supabase';

import { CashRecord, Agency } from '@/types/dashboard';

interface Props {
    balance: number;
    ledger: CashRecord[];
    previousBalance?: number;
    selectedAgency?: Agency | null;
    instructorName?: string;
    onEntryDeleted?: (entry: CashRecord) => void;
}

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

const formatIsoDate = (dateObj: Date): string => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const parseDateFromIsoOrString = (raw?: string | null): Date | null => {
    if (!raw) return null;
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split('-').map(Number);
        const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
        return Number.isNaN(dt.getTime()) ? null : dt;
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

// السيمانة كتبدأ السبت 00:00:00.000 وكتسالي الجمعة 23:59:59.999
const getSaturdayWeekRange = (rawDate?: string | null): {
    start: string;
    end: string;
    startMs: number;
    endMs: number;
} => {
    const baseDate = parseDateFromIsoOrString(rawDate) || new Date();
    const dayOfWeek = baseDate.getDay(); // 0 = الأحد ... 5 = الجمعة, 6 = السبت
    const diffFromSaturday = (dayOfWeek + 1) % 7;

    const saturdayStart = new Date(
        baseDate.getFullYear(),
        baseDate.getMonth(),
        baseDate.getDate() - diffFromSaturday,
        0,
        0,
        0,
        0
    );

    const fridayEnd = new Date(
        saturdayStart.getFullYear(),
        saturdayStart.getMonth(),
        saturdayStart.getDate() + 6,
        23,
        59,
        59,
        999
    );

    return {
        start: formatIsoDate(saturdayStart),
        end: formatIsoDate(fridayEnd),
        startMs: saturdayStart.getTime(),
        endMs: fridayEnd.getTime(),
    };
};

const getEntryTimestampMs = (entry: CashRecord): number | null => {
    if (entry.created_at) {
        const parsed = new Date(entry.created_at);
        if (!Number.isNaN(parsed.getTime())) return parsed.getTime();
    }
    if (entry.week_start_date) {
        const fallback = parseDateFromIsoOrString(String(entry.week_start_date).split('T')[0]);
        if (fallback) return fallback.getTime();
    }
    return null;
};

const getEntryMatchKey = (entry: CashRecord, fallbackIndex?: number): string => {
    if (entry.id !== undefined && entry.id !== null && String(entry.id).trim() !== '') {
        return `id:${String(entry.id)}`;
    }
    return [
        'row',
        String(entry.created_at || ''),
        String(entry.category || ''),
        String(entry.student_name || ''),
        String(entry.amount ?? ''),
        String(fallbackIndex ?? ''),
    ].join('|');
};

export default function ManagerCash({ ledger, selectedAgency, instructorName, onEntryDeleted }: Props) {
    const [deletedKeys, setDeletedKeys] = useState<string[]>([]);
    const [deletingKey, setDeletingKey] = useState<string | null>(null);
    const [reportDate, setReportDate] = useState<string>(() => formatIsoDate(new Date()));

    const visibleLedger = useMemo(() => {
        return (ledger || []).filter((entry, idx) => {
            const key = getEntryMatchKey(entry, idx);
            if (deletedKeys.includes(key)) return false;
            if (entry.id !== undefined && entry.id !== null && deletedKeys.includes(`id:${String(entry.id)}`)) {
                return false;
            }
            return true;
        });
    }, [ledger, deletedKeys]);

    const incomeLedger = useMemo(() => {
        return visibleLedger.filter((entry) => {
            if (entry.type !== 'recette') return false;
            const entryDate = toLocalIsoDate(entry.created_at);
            const weekDateVal = entry.week_start_date ? String(entry.week_start_date).split('T')[0] : '';
            return entryDate >= INCOME_START_DATE || weekDateVal >= INCOME_START_DATE;
        });
    }, [visibleLedger]);

    const selectedWeekRange = useMemo(() => {
        return getSaturdayWeekRange(reportDate);
    }, [reportDate]);

    const currentWeekRange = useMemo(() => {
        return getSaturdayWeekRange(formatIsoDate(new Date()));
    }, []);

    const isViewingCurrentWeek = selectedWeekRange.start === currentWeekRange.start;

    const weeklyReportEntries = useMemo(() => {
        return incomeLedger.filter((entry) => {
            const ms = getEntryTimestampMs(entry);
            if (ms === null) return false;
            return ms >= selectedWeekRange.startMs && ms <= selectedWeekRange.endMs;
        });
    }, [incomeLedger, selectedWeekRange]);

    const weeklyReportTotal = useMemo(() => {
        return weeklyReportEntries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
    }, [weeklyReportEntries]);

    const totalIncome = weeklyReportTotal;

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
            const ext = (entry as any).external_name?.trim();
            return ext ? `👤 خارجي: ${ext}` : 'مترشح خارجي';
        }
        const trimmed = entry.student_name?.trim() || '';
        const catLabel = translateCategory(entry.category);
        if (!trimmed || trimmed === catLabel) {
            return 'غير محدد';
        }
        return trimmed;
    };

    const handleDeleteEntry = async (entry: CashRecord, idx: number) => {
        const label = getContributorLabel(entry);
        const amountLabel = Number(entry.amount) || 0;
        const confirmed = window.confirm(
            `واش متأكد بغيتي تحذف هاد العملية (${label} — +${amountLabel} درهم) من سجل المداخيل ومن عند حمزة؟`
        );
        if (!confirmed) return;

        const rowKey = getEntryMatchKey(entry, idx);
        setDeletingKey(rowKey);

        try {
            if (entry.id !== undefined && entry.id !== null && String(entry.id).trim() !== '') {
                const { error } = await supabase
                    .from('petty_cash_ledger')
                    .delete()
                    .eq('id', entry.id);
                if (error) throw error;
            } else {
                let query = supabase
                    .from('petty_cash_ledger')
                    .delete()
                    .eq('type', 'recette')
                    .eq('amount', Number(entry.amount) || 0);

                if (entry.created_at) {
                    query = query.eq('created_at', entry.created_at);
                }
                if (entry.category) {
                    query = query.eq('category', entry.category);
                }
                if (entry.student_name) {
                    query = query.eq('student_name', entry.student_name);
                }

                const { error } = await query;
                if (error) throw error;
            }

            // محاولة حذف السجل الموافق إلى كان كاين فـ جدول منفصل خاص بحمزة
            const secondaryTables = ['hamza_cash_ledger', 'hamza_financials'];
            for (const table of secondaryTables) {
                if (entry.id !== undefined && entry.id !== null && String(entry.id).trim() !== '') {
                    await supabase.from(table).delete().eq('id', entry.id);
                } else if (entry.created_at) {
                    await supabase
                        .from(table)
                        .delete()
                        .eq('created_at', entry.created_at)
                        .eq('amount', Number(entry.amount) || 0);
                }
            }

            setDeletedKeys(prev => (prev.includes(rowKey) ? prev : [...prev, rowKey]));
            onEntryDeleted?.(entry);
        } catch (err) {
            console.error(err);
            alert('وقع مشكل أثناء حذف العملية من سجل المداخيل!');
        } finally {
            setDeletingKey(null);
        }
    };

    const handlePrintCash = () => {
        const agencyLabel = selectedAgency?.name || 'الوكالة';
        const instructorLabel = instructorName ? ` — المدرب: ${instructorName}` : '';

        const rows = weeklyReportEntries
            .map((entry, idx) => {
                const date = entry.created_at
                    ? new Date(entry.created_at).toLocaleDateString('ar-MA')
                    : '--';
                const time = entry.created_at
                    ? new Date(entry.created_at).toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })
                    : '';

                return `
                    <tr>
                        <td>${idx + 1}</td>
                        <td style="text-align:right; font-weight: bold;">${getContributorLabel(entry)}</td>
                        <td style="color:#04b55f; font-weight: 700;">${translateCategory(entry.category)}</td>
                        <td>${date} ${time}</td>
                        <td style="font-weight: 900; color:#04b55f;">+${Number(entry.amount) || 0} DH</td>
                    </tr>
                `;
            })
            .join('');

        const emptyRow = `
            <tr>
                <td colspan="5" style="padding:20px; color:#64748b; font-weight:bold;">
                    لا توجد مداخيل مسجلة في هذا الأسبوع (${selectedWeekRange.start} → ${selectedWeekRange.end})
                </td>
            </tr>
        `;

        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const printWindow = iframe.contentWindow;
        if (!printWindow) {
            document.body.removeChild(iframe);
            return;
        }

        printWindow.document.write(`
            <html dir="rtl" lang="ar">
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>تقرير المداخيل الأسبوعي - ${agencyLabel}</title>
                <style>
                    @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap');
                    * { box-sizing: border-box; }
                    body {
                        font-family: 'Tajawal', sans-serif;
                        padding: 20px;
                        margin: 0;
                        color: #0f172a;
                        background: #ffffff;
                    }
                    .header {
                        text-align: center;
                        border-bottom: 4px solid #04b55f;
                        padding-bottom: 14px;
                        margin-bottom: 20px;
                    }
                    .header h1 { margin: 0; font-weight: 900; font-size: 22px; }
                    .header p { margin: 6px 0 0; font-size: 13px; color: #475569; font-weight: 700; }
                    .summary {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 12px;
                        margin-bottom: 18px;
                    }
                    .box {
                        flex: 1 1 180px;
                        background: #f8fafc;
                        border: 1.5px solid #cbd5e1;
                        padding: 12px 16px;
                        border-radius: 12px;
                    }
                    .box span { display: block; font-size: 12px; color: #64748b; font-weight: 700; }
                    .box strong { font-size: 20px; color: #04b55f; font-weight: 900; }
                    .table-wrap { width: 100%; overflow-x: auto; }
                    table { width: 100%; border-collapse: collapse; min-width: 480px; }
                    th, td {
                        border: 1px solid #e2e8f0;
                        padding: 10px 8px;
                        text-align: center;
                        font-size: 12px;
                    }
                    th { background-color: #0f172a; color: #ffffff; font-weight: 900; }
                    tr:nth-child(even) td { background-color: #f8fafc; }
                    .footer {
                        margin-top: 20px;
                        font-size: 11px;
                        color: #64748b;
                        text-align: left;
                    }
                    @media print {
                        body { padding: 10px; }
                        .table-wrap { overflow: visible; }
                        table { min-width: 100%; }
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>${agencyLabel}${instructorLabel}</h1>
                    <p>تقرير المداخيل الأسبوعي: من السبت ${selectedWeekRange.start} إلى الجمعة ${selectedWeekRange.end}</p>
                </div>

                <div class="summary">
                    <div class="box">
                        <span>مجموع مداخيل الأسبوع</span>
                        <strong>${weeklyReportTotal} DH</strong>
                    </div>
                    <div class="box">
                        <span>عدد العمليات في الأسبوع</span>
                        <strong style="color:#0f172a;">${weeklyReportEntries.length}</strong>
                    </div>
                </div>

                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>التلميذ / المعني</th>
                                <th>النوع</th>
                                <th>التاريخ والوقت</th>
                                <th>المبلغ</th>
                            </tr>
                        </thead>
                        <tbody>${rows || emptyRow}</tbody>
                    </table>
                </div>

                <div class="footer">التاريخ المختار: ${reportDate} | تم استخراج التقرير في: ${new Date().toLocaleString('ar-MA')}</div>
                <script>
                    window.onload = function () {
                        setTimeout(function () {
                            window.focus();
                            window.print();
                        }, 600);
                    };
                </script>
            </body>
            </html>
        `);

        printWindow.document.close();

        setTimeout(() => {
            if (document.body.contains(iframe)) {
                document.body.removeChild(iframe);
            }
        }, 6000);
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500 font-black italic uppercase tracking-tighter text-right" dir="rtl">
            {/* رأس الصفحة + اختيار تاريخ الأسبوع (السبت -> الجمعة) + بوطونة تقرير PDF */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 px-2">
                <h2 className="text-sm font-black text-slate-800 flex items-center gap-2">
                    <CircleDollarSign size={18} className="text-[#04b55f]" /> مداخيل التطبيقي
                </h2>
                <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="flex items-center justify-between sm:justify-start gap-2 bg-white border border-slate-200 px-3.5 py-2 rounded-2xl shadow-sm">
                        <span className="text-[10px] text-slate-500 font-black whitespace-nowrap">
                            السبت {selectedWeekRange.start} → الجمعة {selectedWeekRange.end}
                        </span>
                        <input
                            type="date"
                            value={reportDate}
                            onChange={(e) => {
                                if (e.target.value) setReportDate(e.target.value);
                            }}
                            aria-label="تاريخ الأسبوع للتقرير"
                            className="bg-transparent text-slate-900 text-xs font-black outline-none cursor-pointer"
                            style={{ direction: 'ltr' }}
                        />
                        {!isViewingCurrentWeek && (
                            <button
                                type="button"
                                onClick={() => setReportDate(formatIsoDate(new Date()))}
                                className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#04b55f] text-[10px] font-black flex items-center gap-1 transition-colors shrink-0"
                                title="العودة إلى الأسبوع الحالي"
                            >
                                <RotateCcw size={12} />
                                <span>الحالي</span>
                            </button>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={handlePrintCash}
                        className="w-full sm:w-auto flex items-center justify-center gap-2 bg-slate-900 text-white px-5 py-3 rounded-2xl text-[11px] font-black shadow-lg hover:bg-[#04b55f] transition-all active:scale-95"
                    >
                        <Printer size={15} /> تقرير المداخيل (PDF)
                    </button>
                </div>
            </div>

            {/* الكارد ديال مجموع المداخيل */}
            <div className="bg-white border-2 border-slate-50 p-6 sm:p-10 rounded-[35px] sm:rounded-[45px] shadow-sm relative overflow-hidden">
                <div className="relative z-10 w-full sm:w-2/3">
                    <span className="text-[10px] text-slate-400 tracking-[0.2em] block mb-2 font-black">
                        {isViewingCurrentWeek
                            ? `مجموع مداخيل الأسبوع الحالي (السبت ${selectedWeekRange.start} → الجمعة ${selectedWeekRange.end})`
                            : `مجموع مداخيل الأسبوع المختار (السبت ${selectedWeekRange.start} → الجمعة ${selectedWeekRange.end})`}
                    </span>
                    <div className="flex items-baseline gap-2">
                        <p className="text-4xl sm:text-6xl tabular-nums text-slate-900 leading-none">{totalIncome}</p>
                        <span className="text-lg sm:text-xl text-[#04b55f] font-black">درهم</span>
                    </div>
                </div>
                <div className="hidden sm:block absolute left-8 top-1/2 -translate-y-1/2 opacity-10 text-[#04b55f]">
                    <CircleDollarSign size={80} strokeWidth={1.5} />
                </div>
            </div>

            {/* سجل المداخيل */}
            <div className="bg-white border border-slate-50 rounded-[35px] sm:rounded-[45px] p-5 sm:p-8 shadow-md">
                <div className="flex items-center justify-between gap-2 mb-6 sm:mb-8 pr-2 border-r-4 border-[#04b55f]">
                    <h3 className="text-xs font-black text-slate-800 tracking-widest uppercase px-3">
                        {isViewingCurrentWeek
                            ? 'سجل مداخيل الأسبوع الحالي'
                            : `سجل مداخيل الأسبوع (${selectedWeekRange.start} → ${selectedWeekRange.end})`}
                    </h3>
                    <span className="text-[11px] font-black text-[#04b55f] bg-emerald-50 px-3 py-1 rounded-full">
                        {weeklyReportEntries.length} عملية
                    </span>
                </div>

                <div className="overflow-x-auto w-full">
                    <table className="w-full text-right min-w-[420px]" dir="rtl">
                        <thead className="text-[9px] text-slate-300 uppercase tracking-widest border-b border-slate-50 font-black italic">
                            <tr>
                                <th className="pb-4 sm:pb-6 pr-3 sm:pr-4">التلميذ / المعني</th>
                                <th className="pb-4 sm:pb-6 text-center">التصنيف</th>
                                <th className="pb-4 sm:pb-6 text-center">النوع</th>
                                <th className="pb-4 sm:pb-6 text-left pl-3 sm:pl-4">المبلغ</th>
                                <th className="pb-4 sm:pb-6 text-center">حذف</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 italic font-black">
                            {weeklyReportEntries.map((entry, idx) => {
                                const rowKey = getEntryMatchKey(entry, idx);
                                const isDeleting = deletingKey === rowKey;

                                return (
                                    <tr key={entry.id || idx} className="hover:bg-slate-50/80 transition-colors group">
                                        <td className="py-4 sm:py-5 pr-3 sm:pr-4">
                                            <p className="text-[12px] font-black text-slate-800 leading-none group-hover:text-[#04b55f] transition-colors uppercase">
                                                {getContributorLabel(entry)}
                                            </p>

                                            <div className="flex flex-wrap items-center gap-3 mt-2 opacity-50">
                                                <div className="flex items-center gap-1">
                                                    <Clock size={10} />
                                                    <span className="text-[8px] font-bold">
                                                        {new Date(entry.created_at).toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <Calendar size={10} />
                                                    <span className="text-[8px] font-bold">
                                                        {new Date(entry.created_at).toLocaleDateString('ar-MA', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4 sm:py-5 text-center">
                                            <div className="mx-auto w-9 h-9 rounded-2xl flex items-center justify-center bg-emerald-50 text-[#04b55f]">
                                                <ArrowUpRight size={16} />
                                            </div>
                                        </td>
                                        <td className="py-4 sm:py-5 text-center text-[10px] font-black text-slate-400">
                                            {translateCategory(entry.category)}
                                        </td>
                                        <td className="py-4 sm:py-5 pl-3 sm:pl-4 text-left font-black tabular-nums text-[#04b55f] text-lg sm:text-xl whitespace-nowrap">
                                            +{entry.amount} <span className="text-[9px] opacity-40">درهم</span>
                                        </td>
                                        <td className="py-4 sm:py-5 text-center">
                                            <button
                                                type="button"
                                                disabled={isDeleting}
                                                onClick={() => handleDeleteEntry(entry, idx)}
                                                title="حذف العملية"
                                                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[10px] font-black transition-all border border-rose-200 disabled:opacity-50"
                                            >
                                                <Trash2 size={13} />
                                                <span>{isDeleting ? '...' : 'حذف'}</span>
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}

                            {weeklyReportEntries.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-xs font-black text-slate-400">
                                        لا توجد مداخيل مسجلة في هذا الأسبوع ({selectedWeekRange.start} → {selectedWeekRange.end})
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}