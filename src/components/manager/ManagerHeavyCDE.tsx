'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
    AlertTriangle, Timer, Wallet, TrendingUp,
    Calendar, Truck, Activity, Trash2, History, ChevronDown
} from 'lucide-react';
import { Agency } from '@/types/dashboard';
import {
    matchesCategoryGroup,
    matchesSelectedAgency,
    normalizeLicenseType,
    parseHeavyExamData,
    calculatePaidAmount,
    calculateFinancialStats
} from './categoryStudentsUtils';

interface Props {
    selectedAgency?: Agency | null;
    searchTerm?: string;
    viewMode?: 'registration' | 'exams';
}

function getTrainingLocationLabel(student: any): string {
    const raw = String(student?.training_location ?? student?.trainingLocation ?? '').trim();
    const lower = raw.toLowerCase();
    if (!lower) return 'غير محدد';
    if (lower === 'lboubsi' || lower.includes('boubsi') || raw.includes('بوبسي')) return 'البوبسي';
    if (lower === 'sa3lity' || lower.includes('sa3lity') || raw.includes('سعليتي')) return 'السعليتي';
    if (lower === 'youness' || raw.includes('يونس')) return 'مؤسسة يونس';
    return raw;
}

export default function ManagerHeavyCDE({
    selectedAgency,
    searchTerm = '',
    viewMode = 'registration'
}: Props) {
    const [fetching, setFetching] = useState(true);
    const [students, setStudents] = useState<any[]>([]);
    const [agencies, setAgencies] = useState<{ id: string; name: string }[]>([]);
    const [showArchiveMenu, setShowArchiveMenu] = useState(false);
    const [selectedSubClass, setSelectedSubClass] = useState<'ALL' | 'C' | 'D' | 'E'>('ALL');

    const fetchHeavyStudents = async () => {
        if (!selectedAgency?.id) {
            setStudents([]);
            setFetching(false);
            return;
        }

        setFetching(true);
        const { data, error } = await supabase
            .from('truck_students')
            .select('*')
            .eq('agence_id', selectedAgency.id)
            .order('created_at', { ascending: false });

        if (!error && data) {
            const onlyCDE = data.filter(
                (s) => matchesSelectedAgency(s, selectedAgency.id) && matchesCategoryGroup(s, 'CDE')
            );
            setStudents(onlyCDE);
        } else {
            setStudents([]);
        }
        setFetching(false);
    };

    useEffect(() => {
        const fetchAgencies = async () => {
            const { data, error } = await supabase.from('agencies').select('id, name');
            if (!error && data) setAgencies(data);
        };
        fetchAgencies();
    }, []);

    useEffect(() => {
        if (!selectedAgency?.id) return;
        fetchHeavyStudents();

        const channel = supabase
            .channel(`heavy-cde-sync-${selectedAgency.id}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'truck_students',
                    filter: `agence_id=eq.${selectedAgency.id}`,
                },
                () => {
                    fetchHeavyStudents();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [selectedAgency?.id]);

    const getAgencyName = (agenceId: string | null | undefined) => {
        if (!agenceId) return selectedAgency?.name || 'الوكالة';
        const found = agencies.find((a) => String(a.id) === String(agenceId));
        return found ? found.name : selectedAgency?.name || 'الوكالة';
    };

    const handleDelete = async (id: string) => {
        if (!confirm('واش بصح باغي تمسح هاد التسجيل؟')) return;
        const { error } = await supabase.from('truck_students').delete().eq('id', id);
        if (!error) fetchHeavyStudents();
    };

    const classScopedStudents = useMemo(() => {
        const base = students.filter((s) => matchesCategoryGroup(s, 'CDE'));
        if (selectedSubClass === 'ALL') return base;
        return base.filter((s) => normalizeLicenseType(s) === selectedSubClass);
    }, [students, selectedSubClass]);

    const stats = useMemo(() => calculateFinancialStats(classScopedStudents), [classScopedStudents]);

    const filteredStudents = useMemo(() => {
        const q = searchTerm.toLowerCase().trim();
        if (!q) return classScopedStudents;
        return classScopedStudents.filter((s) => {
            const fullName = `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase();
            const licenseType = normalizeLicenseType(s).toLowerCase();
            const locationLabel = getTrainingLocationLabel(s).toLowerCase();
            return fullName.includes(q) || licenseType.includes(q) || locationLabel.includes(q);
        });
    }, [classScopedStudents, searchTerm]);

    const activeStudentsOnly = useMemo(
        () => filteredStudents.filter((s) => s.status !== 'archived'),
        [filteredStudents]
    );

    const handlePrintArchiveCDE = (licenseClass: 'C' | 'D' | 'E') => {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        document.body.appendChild(iframe);
        const printWindow = iframe.contentWindow;
        if (!printWindow) return;

        const targetStudents = students.filter(
            (s) =>
                s.status === 'archived' &&
                matchesCategoryGroup(s, 'CDE') &&
                normalizeLicenseType(s) === licenseClass
        );

        if (targetStudents.length === 0) {
            alert(`🔍 ما كاين حتى تلميذ مؤرشف حالياً فـ صنف (${licenseClass}) فـ هاد الوكالة`);
            document.body.removeChild(iframe);
            return;
        }

        const rows = targetStudents
            .map((s, index) => {
                const name = `${s.first_name || ''} ${s.last_name || ''}`;
                const paid = calculatePaidAmount(s);
                const rest = (Number(s.total_price) || 0) - paid;
                const examData = parseHeavyExamData(s);
                const isWinner =
                    (examData.theory_result === 'admis' || examData.theory_result_2 === 'admis') &&
                    (examData.practical_result === 'admis' || examData.practical_result_2 === 'admis');

                const resultBadge = isWinner
                    ? '<span style="color: #16a34a; font-weight: 900;">✅ ناجح</span>'
                    : '<span style="color: #ca8a04; font-weight: 900;">🟡 مؤرشف</span>';

                return `
                    <tr>
                        <td style="width: 40px; font-weight: 700; text-align: center;">${index + 1}</td>
                        <td class="student-name">${name}</td>
                        <td style="text-align: center; font-weight: 700; color: #334155;">${getTrainingLocationLabel(s)}</td>
                        <td style="text-align: center; color: #475569;">${s.registration_date || '---'}</td>
                        <td style="text-align: center; font-weight: 700; color: #2563eb;">${s.exam_date || '---'}</td>
                        <td style="text-align: center; font-size: 12px;">${resultBadge}</td>
                        <td style="text-align: center; font-weight: 700; color: #0f172a;">${s.total_price || 0} DH</td>
                        <td style="text-align: center; color: #16a34a; font-weight: 700;">${paid} DH</td>
                        <td style="text-align: center; font-weight: 900; color: ${rest === 0 ? '#16a34a' : '#dc2626'}; background-color: ${rest === 0 ? '#f0fdf4' : '#fef2f2'}; font-size: 12px;">
                            ${rest === 0 ? 'خالص ✓' : `${rest} DH`}
                        </td>
                    </tr>
                `;
            })
            .join('');

        const agencyName = selectedAgency?.name || 'الوكالة';

        printWindow.document.write(`
            <html dir="rtl">
            <head>
                <title>أرشيف الوزن الثقيل - صنف (${licenseClass})</title>
                <style>
                    @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap');
                    @page { size: A4 portrait; margin: 10mm 15mm 15mm 15mm; }
                    * { box-sizing: border-box; }
                    body { font-family: 'Tajawal', sans-serif; direction: rtl; padding: 0; margin: 0; background: white; color: #1e293b; }
                    .header { text-align: center; margin-bottom: 20px; border-bottom: 3px solid #0f172a; padding-bottom: 10px; }
                    .header h1 { font-size: 20px; font-weight: 900; margin: 0; }
                    .agency-badge { display: inline-block; padding: 4px 14px; background-color: #f1f5f9; border-radius: 8px; font-size: 12px; font-weight: 900; margin-top: 8px; border: 1px solid #cbd5e1; }
                    table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                    th, td { border: 1px solid #0f172a; padding: 8px 6px; font-size: 12px; vertical-align: middle; }
                    th { background-color: #f8fafc; font-weight: 900; text-align: center; }
                    tr { page-break-inside: avoid; }
                    .student-name { text-align: right; font-weight: 700; padding-right: 8px; font-size: 13px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>🚛 أرشيف الوزن الثقيل - صنف (${licenseClass})</h1>
                    <div class="agency-badge">${agencyName}</div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 40px;">#</th>
                            <th>الاسم الكامل للمترشح</th>
                            <th style="width: 90px;">مكان التكوين</th>
                            <th style="width: 85px;">تاريخ التسجيل</th>
                            <th style="width: 85px;">تاريخ الامتحان</th>
                            <th style="width: 100px;">النتيجة النهائية</th>
                            <th style="width: 85px;">الثمن الإجمالي</th>
                            <th style="width: 85px;">المبلغ المدفوع</th>
                            <th style="width: 100px;">المبلغ المتبقي</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
                <script>
                    window.onload = () => {
                        setTimeout(() => {
                            window.print();
                            setTimeout(() => { window.frameElement?.remove(); }, 500);
                        }, 250);
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    };

    return (
        <div className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-4 space-y-8 pb-24 font-black italic text-right uppercase tracking-tighter" dir="rtl">
            {/* Header Bar */}
            <div className="bg-white border border-slate-200 shadow-sm rounded-[2.2rem] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-900 rounded-full flex items-center justify-center text-white shrink-0">
                        <Truck size={18} />
                    </div>
                    <div>
                        <span className="text-[10px] text-slate-400 block leading-none">
                            {selectedAgency?.name === 'Boudinar' ? 'بودينار' : selectedAgency?.name || 'الوكالة'}
                        </span>
                        <h2 className="text-base md:text-lg font-black text-slate-900 mt-0.5">
                            {viewMode === 'exams' ? 'امتحانات الوزن الثقيل — أصناف C, D, E' : 'النظري — الوزن الثقيل (أصناف C, D, E)'}
                        </h2>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {(['ALL', 'C', 'D', 'E'] as const).map((cls) => (
                        <button
                            key={cls}
                            type="button"
                            onClick={() => setSelectedSubClass(cls)}
                            className={`px-3 py-2 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                                selectedSubClass === cls
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            {cls === 'ALL' ? 'الكل (C, D, E)' : `صنف ${cls}`}
                        </button>
                    ))}

                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setShowArchiveMenu(!showArchiveMenu)}
                            className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-[15px] text-[10px] font-black shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                        >
                            <History size={14} className="text-slate-300" />
                            <span>أرشيف C, D, E</span>
                            <ChevronDown size={12} className={`transition-transform ${showArchiveMenu ? 'rotate-180' : ''}`} />
                        </button>

                        {showArchiveMenu && (
                            <div className="absolute left-0 mt-2 w-52 bg-white border-2 border-slate-900 rounded-2xl shadow-xl z-[200] overflow-hidden text-right">
                                {([
                                    { key: 'C', label: '🚛 صنف C (الشاحنات)' },
                                    { key: 'D', label: '🚌 صنف D (الحافلات)' },
                                    { key: 'E', label: '🚛 صنف E (الرموك)' },
                                ] as const).map((item) => (
                                    <button
                                        key={item.key}
                                        type="button"
                                        onClick={() => {
                                            handlePrintArchiveCDE(item.key);
                                            setShowArchiveMenu(false);
                                        }}
                                        className="w-full text-right px-4 py-3 hover:bg-slate-50 text-xs font-black text-slate-800 cursor-pointer block"
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border-2 border-slate-100 rounded-[25px] p-6 flex items-center justify-between shadow-sm">
                    <div>
                        <p className="text-[9px] text-slate-400">إجمالي المداخيل (الوزن الثقيل)</p>
                        <h2 className="text-2xl text-slate-900 leading-none">{stats.exp} DH</h2>
                    </div>
                    <TrendingUp size={24} className="text-slate-200" />
                </div>
                <div className="bg-white border-2 border-emerald-100 rounded-[25px] p-6 flex items-center justify-between shadow-sm">
                    <div>
                        <p className="text-[9px] text-emerald-600">المبلغ المحصل عليه (الوزن الثقيل)</p>
                        <h2 className="text-2xl text-emerald-600 leading-none">{stats.coll} DH</h2>
                    </div>
                    <Wallet size={24} className="text-emerald-500" />
                </div>
                <div className="bg-white border-2 border-rose-100 rounded-[25px] p-6 flex items-center justify-between shadow-sm">
                    <div>
                        <p className="text-[9px] text-rose-400">الديون العالقة (الوزن الثقيل)</p>
                        <h2 className="text-2xl text-rose-600 leading-none">{stats.rem} DH</h2>
                    </div>
                    <AlertTriangle size={24} className="text-rose-500" />
                </div>
            </div>

            {/* Mobile Cards */}
            <div className="grid grid-cols-1 gap-4 sm:hidden">
                {fetching ? (
                    <div className="p-10 text-center text-slate-400">جاري جلب بيانات الوزن الثقيل...</div>
                ) : activeStudentsOnly.length === 0 ? (
                    <div className="p-10 text-center bg-white rounded-[30px] border border-slate-100 text-slate-400">
                        لا يوجد مترشحون في الوزن الثقيل (C, D, E) لهذه الوكالة
                    </div>
                ) : (
                    activeStudentsOnly.map((s) => {
                        const paid = calculatePaidAmount(s);
                        const rest = (Number(s.total_price) || 0) - paid;
                        const licenseLabel = normalizeLicenseType(s) || 'C';
                        const locationLabel = getTrainingLocationLabel(s);
                        return (
                            <div key={s.id} className="bg-white border-2 border-slate-900 rounded-[35px] p-6 space-y-4 shadow-xl">
                                <div className="flex justify-between items-start border-b border-slate-50 pb-4">
                                    <div className="space-y-2">
                                        <p className="text-lg text-slate-900 font-black leading-none">
                                            {s.first_name} {s.last_name}
                                        </p>
                                        <div className="flex gap-2 flex-wrap">
                                            <span className="bg-slate-900 text-white text-[10px] px-3 py-1 rounded-lg font-black">
                                                Permis {licenseLabel}
                                            </span>
                                            <span className="bg-orange-500 text-white text-[9px] px-2 py-1 rounded-md font-black">
                                                الوكالة: {getAgencyName(s.agence_id)}
                                            </span>
                                            <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[9px] px-2.5 py-1 rounded-md font-black">
                                                المكان: {locationLabel}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded-lg">
                                                <Calendar size={10} className="text-slate-500" />
                                                <span className="text-[9px] font-black text-slate-700">سجل فـ: {s.registration_date}</span>
                                            </div>
                                            {s.exam_date && (
                                                <div className="flex items-center gap-1.5 bg-amber-100 px-2 py-1 rounded-lg border border-amber-200">
                                                    <Timer size={10} className="text-amber-600" />
                                                    <span className="text-[9px] font-black text-amber-800">الامتحان: {s.exam_date}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="text-left">
                                        <p className="text-[14px] text-slate-900 leading-none">{s.total_price || 0} DH</p>
                                        <p className="text-[7px] text-slate-400">الإجمالي</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-6 gap-1.5">
                                    {[1, 2, 3, 4, 5, 6].map((n) => {
                                        const amount = s[`t${n}`];
                                        const isPaid = Number(amount) > 0;
                                        return (
                                            <div
                                                key={n}
                                                className={`h-11 rounded-xl border-2 flex flex-col items-center justify-center ${
                                                    isPaid ? 'bg-slate-900 border-slate-900 text-white' : 'bg-slate-50 border-slate-100 text-slate-300'
                                                }`}
                                            >
                                                <span className={`text-[6px] ${isPaid ? 'text-emerald-400' : ''}`}>T{n}</span>
                                                <span className="text-[9px] font-black">{amount || '--'}</span>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="flex justify-between items-center mt-3 border-t border-slate-100 pt-3">
                                    <div className="flex gap-2">
                                        <div className={`w-10 h-10 rounded-full border-2 flex flex-col items-center justify-center ${s.paid_timbre_in ? 'bg-orange-500 border-orange-600 text-white' : 'bg-slate-50 border-slate-100 text-slate-300'}`}>
                                            <span className="text-[8px]">TB</span>
                                            <span className="text-[6px]">{s.paid_timbre_in || ''}</span>
                                        </div>
                                        <div className={`w-10 h-10 rounded-full border-2 flex flex-col items-center justify-center ${s.paid_medical_in ? 'bg-blue-500 border-blue-600 text-white' : 'bg-slate-50 border-slate-100 text-slate-300'}`}>
                                            <span className="text-[8px]">VM</span>
                                            <span className="text-[6px]">{s.paid_medical_in || ''}</span>
                                        </div>
                                    </div>

                                    <div className={`p-3 rounded-2xl text-center font-black text-[12px] ${rest === 0 ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'}`}>
                                        {rest === 0 ? '✓ حساب خالص' : `الباقي : ${rest} DH`}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block bg-white border-2 border-slate-100 rounded-[45px] overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-right border-separate border-spacing-0">
                        <thead className="bg-slate-50/80 text-slate-500 text-[10px]">
                            <tr>
                                <th className="p-6 sticky right-0 bg-white z-20 border-l border-slate-100 w-[200px] text-slate-900 font-black">المترشح</th>
                                <th className="text-center font-black w-[160px]">الصنف / المكان</th>
                                <th className="text-center font-black w-[130px]">الوكالة</th>
                                <th className="text-center font-black">الثمن الكلي</th>
                                <th className="text-center font-black">الدفعات (T1-T6)</th>
                                <th className="text-center w-[80px] font-black">TB</th>
                                <th className="text-center w-[80px] font-black">VM</th>
                                <th className="text-center font-black">التواريخ</th>
                                <th className="text-left pl-8 font-black">الوضعية المالية</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {fetching ? (
                                <tr>
                                    <td colSpan={9} className="p-20 text-center animate-pulse font-black text-slate-300">
                                        جاري جلب بيانات الوزن الثقيل...
                                    </td>
                                </tr>
                            ) : activeStudentsOnly.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="p-16 text-center font-black text-slate-400">
                                        لا يوجد مترشحون في الوزن الثقيل (C, D, E) لهذه الوكالة
                                    </td>
                                </tr>
                            ) : (
                                activeStudentsOnly.map((s) => {
                                    const paid = calculatePaidAmount(s);
                                    const rest = (Number(s.total_price) || 0) - paid;
                                    const licenseLabel = normalizeLicenseType(s) || 'C';
                                    const locationLabel = getTrainingLocationLabel(s);
                                    return (
                                        <tr key={s.id} className="hover:bg-slate-50/50 transition-all group">
                                            <td className="p-6 sticky right-0 bg-white group-hover:bg-slate-50 border-l-2 border-slate-100 z-10">
                                                <div className="flex items-center gap-2">
                                                    <p className="font-black text-slate-900 text-base leading-none">
                                                        {s.first_name} {s.last_name}
                                                    </p>
                                                    {s.notes && (
                                                        <span title={s.notes} className="w-6 h-6 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center border border-amber-200">
                                                            <Activity size={12} strokeWidth={3} />
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            <td className="p-4 text-center">
                                                <div className="flex flex-col items-center gap-1">
                                                    <span className="bg-slate-900 text-white text-[10px] px-3 py-1 rounded-lg font-black">
                                                        Permis {licenseLabel}
                                                    </span>
                                                    <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[9px] px-2.5 py-0.5 rounded-md font-black">
                                                        {locationLabel}
                                                    </span>
                                                </div>
                                            </td>

                                            <td className="p-4 text-center">
                                                <span className="bg-orange-500 text-white text-[10px] px-3 py-1 rounded-lg font-black">
                                                    {getAgencyName(s.agence_id)}
                                                </span>
                                            </td>

                                            <td className="text-center text-slate-600 font-black">
                                                {s.total_price || 0} DH
                                            </td>

                                            <td className="p-4 text-center">
                                                <div className="flex justify-center gap-1.5">
                                                    {[1, 2, 3, 4, 5, 6].map((n) => {
                                                        const amount = s[`t${n}`];
                                                        const isPaid = Number(amount) > 0;
                                                        return (
                                                            <div
                                                                key={n}
                                                                className={`w-14 h-12 rounded-[16px] border-2 flex flex-col items-center justify-center ${
                                                                    isPaid ? 'bg-slate-900 border-slate-900 text-white' : 'bg-slate-50 border-slate-100 text-slate-300'
                                                                }`}
                                                            >
                                                                <span className={`text-[7px] ${isPaid ? 'text-emerald-400' : 'text-slate-400'}`}>T{n}</span>
                                                                <span className="text-[11px] font-black">{amount || '--'}</span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </td>

                                            <td className="p-2 text-center">
                                                <div className={`w-11 h-11 rounded-full border-2 flex flex-col items-center justify-center mx-auto ${s.paid_timbre_in ? 'bg-orange-500 border-orange-600 text-white' : 'bg-slate-50 border-slate-100 text-slate-300'}`}>
                                                    <span className="text-[9px] font-black">TB</span>
                                                    <span className="text-[6px]">{s.paid_timbre_in || ''}</span>
                                                </div>
                                            </td>

                                            <td className="p-2 text-center">
                                                <div className={`w-11 h-11 rounded-full border-2 flex flex-col items-center justify-center mx-auto ${s.paid_medical_in ? 'bg-blue-500 border-blue-600 text-white' : 'bg-slate-50 border-slate-100 text-slate-300'}`}>
                                                    <span className="text-[9px] font-black">VM</span>
                                                    <span className="text-[6px]">{s.paid_medical_in || ''}</span>
                                                </div>
                                            </td>

                                            <td className="text-center text-[11px]">
                                                <div className="flex flex-col items-center gap-1.5 py-2">
                                                    <div className="bg-slate-50 px-3 py-1 rounded-full border border-slate-100">
                                                        <span className="text-[8px] text-slate-400">سجل في: </span>
                                                        <span className="text-slate-900 font-black">{s.registration_date || '--/--/--'}</span>
                                                    </div>
                                                    <div className="bg-amber-50 px-3 py-1 rounded-full border border-amber-100">
                                                        <span className="text-[8px] text-amber-600">الامتحان: </span>
                                                        <span className="text-amber-900 font-black">{s.exam_date || '--/--/--'}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="p-6 text-left pl-8">
                                                <div className="flex items-center gap-2 justify-end">
                                                    <span className={`px-4 py-2 rounded-2xl text-[12px] font-black ${rest === 0 ? 'bg-emerald-500 text-white' : 'bg-rose-50 text-rose-600 border-2 border-rose-100'}`}>
                                                        {rest === 0 ? 'خالص ✓' : `${rest} DH`}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(s.id)}
                                                        className="p-2.5 bg-rose-50 text-rose-400 rounded-2xl hover:bg-rose-500 hover:text-white transition-all cursor-pointer"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}