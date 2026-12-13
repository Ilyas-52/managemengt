'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { FormData as TheoryFormData } from './TheorieForm';

interface TrainingRegisterPrintProps {
    isOpen: boolean;
    onClose: () => void;
    candidates?: TheoryFormData[];
    activeCandidate?: TheoryFormData;
    agenceId?: string;
}

interface RegisterAgencyProfile {
    label: string;
    instructorName: string;
    instructorLicense: string;
    vehiclePlate: string;
    category: string;
    defaultLanguage: string;
    theoryHours: number;
    practicalHours: number;
}

const BOUDINAR_REGISTER_PROFILE: RegisterAgencyProfile = {
    label: 'بودينار',
    instructorName: 'حمزة متموري',
    instructorLicense: '8536',
    vehiclePlate: '9165/أ/76',
    category: 'B',
    defaultLanguage: 'العربية',
    theoryHours: 20,
    practicalHours: 20,
};

const KRONA_REGISTER_PROFILE: RegisterAgencyProfile = {
    label: 'كرونة',
    instructorName: 'مروان بنحيفة',
    instructorLicense: '7018',
    vehiclePlate: '11351. أ. 76',
    category: 'B',
    defaultLanguage: 'العربية',
    theoryHours: 20,
    practicalHours: 20,
};

// تزغين (محمد بن يعقوب / 696 / 76/أ/8633) — يُستخدم عند فتح أزغار (brahim) بسبب القلبة بينهما
const TAZAGHINE_REGISTER_PROFILE: RegisterAgencyProfile = {
    label: 'تزغين',
    instructorName: 'محمد بن يعقوب',
    instructorLicense: '696',
    vehiclePlate: '76/أ/8633',
    category: 'B',
    defaultLanguage: 'العربية',
    theoryHours: 20,
    practicalHours: 20,
};

// أزغار (الياس الفاهمي / 6834 / 76/أ/10638 / صنف A) — يُستخدم عند فتح تزغين (wafae / zakaria) بسبب القلبة بينهما
const AZGHAR_REGISTER_PROFILE: RegisterAgencyProfile = {
    label: 'أزغار',
    instructorName: 'الياس الفاهمي',
    instructorLicense: '6834',
    vehiclePlate: '76/أ/10638',
    category: 'A',
    defaultLanguage: 'العربية',
    theoryHours: 20,
    practicalHours: 20,
};

const resolveRegisterProfile = (agenceId?: string, pathname?: string): RegisterAgencyProfile => {
    const source = `${agenceId || ''} ${pathname || ''}`.trim().toLowerCase();

    // قلبة أزغار وتزغين:
    // brahim (أزغار) -> ياخد معطيات تزغين (محمد بن يعقوب)
    if (
        source.includes('brahim') ||
        source.includes('azghar') ||
        source.includes('أزغار') ||
        source.includes('ازغار')
    ) {
        return TAZAGHINE_REGISTER_PROFILE;
    }

    // wafae / zakaria (تزغين) -> ياخد معطيات أزغار (الياس الفاهمي)
    if (
        source.includes('wafae') ||
        source.includes('zakaria') ||
        source.includes('tazaghine') ||
        source.includes('تزغين')
    ) {
        return AZGHAR_REGISTER_PROFILE;
    }

    // mohammed (كرونة)
    if (
        source.includes('mohammed') ||
        source.includes('mohamed') ||
        source.includes('krona') ||
        source.includes('كرونة')
    ) {
        return KRONA_REGISTER_PROFILE;
    }

    // youssef (بودينار)
    return BOUDINAR_REGISTER_PROFILE;
};

const formatDateSlash = (val?: string | null) => {
    if (!val) return '';
    const clean = String(val).split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return clean;
};

export default function TrainingRegisterPrint({
    isOpen,
    onClose,
    candidates = [],
    activeCandidate,
    agenceId,
}: TrainingRegisterPrintProps) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!isOpen) return null;

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    const profile = resolveRegisterProfile(agenceId, currentPath);

    const sourceRows = candidates.length > 0
        ? candidates.slice(0, 6)
        : activeCandidate
            ? [activeCandidate]
            : [];

    const rows = Array.from({ length: 6 }, (_, idx) => sourceRows[idx] || null);

    const renderRegisterSheet = () => (
        <div
            className="reg-sheet bg-white text-black border-[1.5px] border-black p-2.5 flex flex-col justify-between font-black"
            dir="rtl"
        >
            <h1 className="text-center text-lg sm:text-xl font-black text-black mb-1.5">
                سجل شهادة التكوين النظري والتطبيقي
            </h1>

            <div className="w-full flex-1 flex items-stretch">
                <table className="w-full h-full border-collapse border-[1.5px] border-black text-center text-[11px] leading-[1.3] text-black table-fixed font-black">
                    <thead>
                        <tr>
                            <th className="border border-black p-1 font-black text-black w-[7.5%]">
                                رقم شهادة التكوين النظري والتطبيقي
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[10.5%]">
                                الاسم الشخصي والعائلي
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[8.5%]">
                                رقم البطاقة الوطنية
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[9%]">
                                رقم التسجيل الوطني
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[8.5%]">
                                تاريخ بداية التكوين النظري والتطبيقي
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[8.5%]">
                                تاريخ نهاية التكوين النظري والتطبيقي
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[6%]">
                                صنف رخصة السياقة
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[7.5%]">
                                اللغة المختارة للامتحان
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[12%]">
                                الاسم الكامل للمدرب ورقم رخصته
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[6%]">
                                عدد الحصص النظرية
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[6%]">
                                عدد الحصص التطبيقية
                            </th>
                            <th className="border border-black p-1 font-black text-black w-[10.5%]">
                                رقم تسجيل المركبة
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((item, index) => {
                            const fullName = item
                                ? `${item.firstName || ''} ${item.lastName || ''}`.trim()
                                : '';
                            const cin = item?.cin || '';
                            const natReg = item?.nationalRegisterNumber || item?.webReference || '';
                            const startDate = formatDateSlash(item?.registrationDate);
                            const endDate = formatDateSlash(item?.trainingEndDate);
                            const category = item?.licenseType || profile.category;
                            const lang = item?.examLanguage || item?.language || profile.defaultLanguage;
                            const tHours = item?.theoryHours ?? profile.theoryHours;
                            const pHours = item?.practicalHours ?? profile.practicalHours;

                            return (
                                <tr key={index} className="h-[82px]">
                                    {/* الخانة الأولى تبقى خاوية لتعبئتها بالستيلو */}
                                    <td className="border border-black px-1 font-black text-black" />
                                    <td className="border border-black px-1.5 font-black text-black text-[12px] break-words">
                                        {fullName}
                                    </td>
                                    <td className="border border-black px-1.5 font-black text-black text-[12px] uppercase break-words">
                                        {cin}
                                    </td>
                                    <td className="border border-black px-1.5 font-black text-black text-[12px] break-words">
                                        {natReg}
                                    </td>
                                    <td className="border border-black px-1 font-black text-black text-[11.5px]" dir="ltr">
                                        {startDate}
                                    </td>
                                    <td className="border border-black px-1 font-black text-black text-[11.5px]" dir="ltr">
                                        {endDate}
                                    </td>
                                    <td className="border border-black px-1 font-black text-black text-[14px]">
                                        {category}
                                    </td>
                                    <td className="border border-black px-1 font-black text-black text-[12px]">
                                        {lang}
                                    </td>
                                    <td className="border border-black px-1.5 font-black text-black text-[12px] leading-[1.35]">
                                        <div>{profile.instructorName}</div>
                                        <div dir="ltr">{profile.instructorLicense}</div>
                                    </td>
                                    <td className="border border-black px-1 font-black text-black text-[14px]">
                                        {tHours}
                                    </td>
                                    <td className="border border-black px-1 font-black text-black text-[14px]">
                                        {pHours}
                                    </td>
                                    <td className="border border-black px-1.5 font-black text-black text-[12px] whitespace-nowrap" dir="ltr">
                                        {profile.vehiclePlate}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );

    return (
        <>
            <div className="fixed inset-0 z-[500] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto" dir="rtl">
                <div className="bg-white w-full max-w-[1120px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[95vh] flex flex-col">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-black text-slate-800">
                            سجل شهادة التكوين النظري والتطبيقي — {profile.label} (A4 أفقي)
                        </span>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                            >
                                <Printer size={15} />
                                <span>إطبع (Imprimer)</span>
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="p-2 rounded-xl bg-slate-200/70 hover:bg-rose-100 hover:text-rose-600 text-slate-700 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-6 overflow-y-auto bg-slate-100 flex justify-center select-text">
                        <div className="w-full max-w-[287mm]">
                            {renderRegisterSheet()}
                        </div>
                    </div>
                </div>
            </div>

            {mounted && createPortal(
                <div className="reg-print-portal" dir="rtl">
                    <div className="reg-print-page">
                        {renderRegisterSheet()}
                    </div>
                </div>,
                document.body
            )}

            <style jsx global>{`
                .reg-print-portal {
                    display: none;
                }

                @media print {
                    @page {
                        size: A4 landscape;
                        margin: 5mm;
                    }

                    html, body {
                        width: 287mm !important;
                        height: 200mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                        color: #000000 !important;
                        font-weight: 900 !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    body > *:not(.reg-print-portal) {
                        display: none !important;
                    }

                    .reg-print-portal {
                        display: block !important;
                        position: static !important;
                        width: 287mm !important;
                        height: 200mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    .reg-print-page {
                        width: 287mm !important;
                        height: 200mm !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                        page-break-after: avoid !important;
                        break-after: avoid !important;
                    }

                    .reg-sheet,
                    .reg-sheet * {
                        color: #000000 !important;
                        border-color: #000000 !important;
                        background-color: #ffffff !important;
                        font-weight: 900 !important;
                    }

                    .reg-sheet {
                        width: 287mm !important;
                        height: 200mm !important;
                        box-sizing: border-box !important;
                    }
                }
            `}</style>
        </>
    );
}