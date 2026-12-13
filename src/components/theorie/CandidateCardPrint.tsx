'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { FormData as TheoryFormData } from './TheorieForm';

interface CandidateCardPrintProps {
    isOpen: boolean;
    onClose: () => void;
    formData: TheoryFormData;
    agenceName?: string;
    onBeforePrint?: () => void;
}

const CANDIDATE_CATEGORIES = ['A', 'A1', 'B', 'C', 'D', 'E', 'F'];

// مطابقة بيانات بطاقة المترشح حسب الوكالة الحالية:
// - Boudinar -> بودينار | رخصة 3511 | Peugeot 208 + 9165-أ-76
// - Krona -> كرونا | رخصة EEC/22/144 | Dacia Sandero + 11351-أ-76
// - Azghar -> تازغين | رخصة 6210 | Clio + 10638-أ-76
// - Tazaghine -> أزغار | رخصة EEC/22164 | Opel + 8633-أ-76
const AGENCY_CARD_MAPPING: Record<
    string,
    {
        institutionArabic: string;
        permitNumber: string;
        vehicleModel: string;
        plateLtr: string;
    }
> = {
    boudinar: {
        institutionArabic: 'بودينار',
        permitNumber: '3511',
        vehicleModel: 'Peugeot 208',
        plateLtr: '9165-أ-76',
    },
    'boudinar hq': {
        institutionArabic: 'بودينار',
        permitNumber: '3511',
        vehicleModel: 'Peugeot 208',
        plateLtr: '9165-أ-76',
    },
    krona: {
        institutionArabic: 'كرونا',
        permitNumber: 'EEC/22/144',
        vehicleModel: 'Dacia Sandero',
        plateLtr: '11351-أ-76',
    },
    azghar: {
        institutionArabic: 'تازغين',
        permitNumber: '6210',
        vehicleModel: 'Clio',
        plateLtr: '10638-أ-76',
    },
    tazaghine: {
        institutionArabic: 'أزغار',
        permitNumber: 'EEC/22164',
        vehicleModel: 'Opel',
        plateLtr: '8633-أ-76',
    },
};

const normalizeAgencyKey = (name?: string) => String(name || '').trim().toLowerCase();

const getCardAgencyDetails = (formData: TheoryFormData, agenceName?: string) => {
    const agencyKey = normalizeAgencyKey(agenceName);
    const mapped = agencyKey ? AGENCY_CARD_MAPPING[agencyKey] : undefined;

    const institutionArabic =
        mapped?.institutionArabic ||
        String(formData.institutionName || agenceName || '').trim();

    const permitNumber =
        String(formData.institutionPermitNumber || '').trim() ||
        mapped?.permitNumber ||
        '';

    const customVehicle = String(formData.vehiclePlate || formData.vehicleNumber || '').trim();

    return {
        institutionArabic,
        permitNumber,
        customVehicle,
        vehicleModel: mapped?.vehicleModel || '',
        plateLtr: mapped?.plateLtr || '',
    };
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

export default function CandidateCardPrint({
    isOpen,
    onClose,
    formData,
    agenceName = '',
    onBeforePrint,
}: CandidateCardPrintProps) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!isOpen) return null;

    const fullCandidateName = `${formData.lastName || ''} ${formData.firstName || ''}`.trim();
    const selectedCat = String(formData.licenseType || 'B').toUpperCase();
    const effectiveExam1 = formData.examDate || formData.exam1Date || '';
    const {
        institutionArabic,
        permitNumber,
        customVehicle,
        vehicleModel,
        plateLtr,
    } = getCardAgencyDetails(formData, agenceName);

    const handlePrint = () => {
        onBeforePrint?.();
        setTimeout(() => {
            window.print();
        }, 80);
    };

    const renderCardSheet = () => (
        <div className="candidate-card-frame border-[2px] border-slate-950 px-4 py-3 bg-white flex flex-col justify-between text-slate-950 text-[13.5px] sm:text-[14px]" dir="rtl">
            {/* العنوان العلوي + مربع فارغ للكتابة اليدوية + PHOTO */}
            <div className="grid grid-cols-12 items-start gap-2">
                <div className="col-span-3 flex justify-start">
                    <div className="relative border-[1.75px] border-slate-950 rounded-r-2xl w-24 h-11 flex items-center justify-center bg-white shadow-[-3px_0_0_0_#0f172a]">
                        {''}
                    </div>
                </div>

                <div className="col-span-6 text-center space-y-1">
                    <div className="inline-block border-[2px] border-slate-950 px-6 py-1 shadow-[3px_3px_0px_#0f172a] bg-white">
                        <h1 className="text-xl sm:text-[22px] font-black leading-tight">بطاقة المترشح</h1>
                    </div>
                    <div className="text-xs font-bold leading-snug text-slate-900">
                        <div>بيانات خاصة</div>
                        <div>بمؤسسة تعليم السياقة</div>
                    </div>
                </div>

                <div className="col-span-3 flex justify-end">
                    <div className="w-[74px] h-[84px] border-[1.75px] border-slate-950 flex items-center justify-center text-xs font-black tracking-wider bg-white -rotate-6">
                        PHOTO
                    </div>
                </div>
            </div>

            {/* أرقام الملف والتصريح والهاتف */}
            <div className="flex flex-col items-end gap-1.5 font-bold">
                <div className="w-full sm:w-[72%] flex items-baseline gap-2">
                    <span className="shrink-0">• رقم التصريح بالشرف:</span>
                    <span className="w-44 text-center font-black text-slate-950 border-b border-dotted border-slate-900 min-h-[19px]">
                        {formData.declarationNumber || ''}
                    </span>
                </div>

                <div className="w-full sm:w-[72%] flex items-baseline gap-2">
                    <span className="shrink-0">• رقم الملف:</span>
                    <span className="w-44 text-center font-black text-slate-950 border-b border-dotted border-slate-900 min-h-[19px]">
                        {formData.dossierNumber || ''}
                    </span>
                </div>

                <div className="w-full sm:w-[72%] flex items-baseline gap-2">
                    <span className="shrink-0">• رقم الهاتف:</span>
                    <span className="w-44 text-center font-black text-slate-950 border-b border-dotted border-slate-900 min-h-[19px]" dir="ltr">
                        {formData.phone || ''}
                    </span>
                </div>
            </div>

            {/* إطار المؤسسة */}
            <div className="border-[1.75px] border-slate-950 px-3.5 py-2.5 space-y-2 font-bold bg-white">
                <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="shrink-0">اسم المؤسسة</span>
                    <span className="min-w-[120px] max-w-[220px] flex-1 text-center font-black text-slate-950 border-b border-dotted border-slate-900 min-h-[19px]">
                        {institutionArabic}
                    </span>
                    <span className="shrink-0">لتعليم السياقة</span>
                </div>

                <div className="flex items-baseline gap-2">
                    <span className="shrink-0">رقم الرخصة:</span>
                    <span className="w-44 text-center font-black text-slate-950 border-b border-dotted border-slate-900 min-h-[19px]">
                        {permitNumber}
                    </span>
                </div>
            </div>

            {/* شريط بيانات خاصة بالمترشح */}
            <div className="flex items-center justify-center gap-0">
                <div className="w-4 h-6 border-y-[1.75px] border-r-[1.75px] border-slate-950 bg-white" />
                <div className="border-[1.75px] border-slate-950 px-6 sm:px-10 py-1 text-xs sm:text-[13px] font-black bg-white">
                    بيانات خاصة بالمترشح
                </div>
                <div className="w-4 h-6 border-y-[1.75px] border-l-[1.75px] border-slate-950 bg-white" />
            </div>

            {/* معطيات المترشح */}
            <div className="space-y-2 font-bold">
                <div className="flex items-baseline gap-2">
                    <span className="shrink-0">الاسم العائلي و الشخصي:</span>
                    <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px]">
                        {fullCandidateName}
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-baseline">
                    <div className="sm:col-span-6 flex items-baseline gap-2">
                        <span className="shrink-0">تاريخ الازدياد:</span>
                        <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px]">
                            {formatDateSlash(formData.birthDate)}
                        </span>
                    </div>
                    <div className="sm:col-span-6 flex items-baseline gap-2">
                        <span className="shrink-0">مكان الازدياد:</span>
                        <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px]">
                            {formData.birthPlace || ''}
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-baseline">
                    <div className="sm:col-span-7 flex items-baseline gap-2">
                        <span className="shrink-0">رقم بطاقة التعريف الوطنية:</span>
                        <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 uppercase min-h-[19px]">
                            {formData.cin || ''}
                        </span>
                    </div>
                    <div className="sm:col-span-5 flex items-baseline gap-2">
                        <span className="shrink-0">صلاحياتها:</span>
                        <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px]">
                            {formatDateSlash(formData.cinExpiry)}
                        </span>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:gap-6">
                    <span className="shrink-0">صنف الرخصة المطلوبة:</span>
                    <div className="flex items-center gap-4 sm:gap-7">
                        {CANDIDATE_CATEGORIES.map((cat) => {
                            const isSelected = selectedCat === cat;
                            return (
                                <span
                                    key={cat}
                                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[13px] font-black ${
                                        isSelected
                                            ? 'border-[1.75px] border-slate-950 text-slate-950'
                                            : 'text-slate-900'
                                    }`}
                                >
                                    {cat}
                                </span>
                            );
                        })}
                    </div>
                </div>

                <div className="flex items-baseline gap-2">
                    <span className="shrink-0">العنوان الحالي:</span>
                    <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px]">
                        {formData.address || ''}
                    </span>
                </div>

                <div className="flex items-baseline gap-2">
                    <span className="shrink-0">تاريخ ابتداء التدريب بالمؤسسة:</span>
                    <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px]">
                        {formatDateSlash(formData.registrationDate)}
                    </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-8">
                    <div className="flex items-baseline gap-2">
                        <span>عدد الدروس الملقنة النظرية:</span>
                        <span className="inline-block min-w-[32px] border-b border-slate-950 text-center font-black px-1">
                            {formData.theoryHours ?? 20}
                        </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span>التطبيقية:</span>
                        <span className="inline-block min-w-[32px] border-b border-slate-950 text-center font-black px-1">
                            {formData.practicalHours ?? 20}
                        </span>
                    </div>
                </div>

                <div className="flex items-baseline gap-2">
                    <span className="shrink-0">تاريخ الامتحان الاول:</span>
                    <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px]">
                        {formatDateSlash(effectiveExam1)}
                    </span>
                </div>

                <div className="flex items-baseline gap-2">
                    <span className="shrink-0">تاريخ الامتحان الثاني:(في حالة الرسوب):</span>
                    <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px]">
                        {formatDateSlash(formData.exam2Date)}
                    </span>
                </div>

                <div className="flex items-baseline gap-2">
                    <span className="shrink-0">بواسطة السيارة تحت رقم:</span>
                    <div className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-2 min-h-[19px] flex items-baseline gap-3">
                        {customVehicle ? (
                            <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>{customVehicle}</span>
                        ) : (
                            <>
                                {vehicleModel && <span>{vehicleModel}</span>}
                                {plateLtr && (
                                    <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                                        {plateLtr}
                                    </span>
                                )}
                            </>
                        )}
                    </div>
                </div>

                <div className="space-y-1.5">
                    <div>رخصة السياقة المحصل عليها(في حالة التمديد):</div>
                    <div className="flex flex-wrap items-baseline gap-3 sm:gap-5">
                        <div className="flex items-baseline gap-1.5 flex-1 min-w-[120px]">
                            <span className="shrink-0">رقم:</span>
                            <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-1 min-h-[19px]">
                                {formData.extensionPermitNumber || ''}
                            </span>
                        </div>
                        <div className="flex items-baseline gap-1.5 flex-1 min-w-[130px]">
                            <span className="shrink-0">بتاريخ:</span>
                            <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-1 min-h-[19px]">
                                {formatDateSlash(formData.extensionPermitDate)}
                            </span>
                        </div>
                        <div className="flex items-baseline gap-1.5 w-32">
                            <span className="shrink-0">الصنف:</span>
                            <span className="flex-1 font-black text-slate-950 border-b border-dotted border-slate-900 px-1 text-center min-h-[19px]">
                                {formData.extensionPermitCategory ? `(${formData.extensionPermitCategory})` : ''}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* الإمضاءات */}
            <div className="signatures-box grid grid-cols-2 gap-4 pt-1">
                <div className="border-[1.75px] border-slate-950 h-24 sm:h-28 p-2 flex flex-col items-center justify-start bg-white">
                    <span className="text-xs sm:text-[13px] font-black">امضاء وطابع المؤسسة</span>
                </div>
                <div className="border-[1.75px] border-slate-950 h-24 sm:h-28 p-2 flex flex-col items-center justify-start bg-white">
                    <span className="text-xs sm:text-[13px] font-black">امضاء المرشح</span>
                </div>
            </div>
        </div>
    );

    return (
        <>
            <div className="fixed inset-0 z-[500] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6 overflow-y-auto" dir="rtl">
                <div className="bg-white w-full max-w-[820px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[94vh] flex flex-col">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-black text-slate-800">بطاقة المترشح — معاينة الطباعة</span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handlePrint}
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

                    <div className="p-4 sm:p-6 overflow-y-auto bg-white select-text">
                        {renderCardSheet()}
                    </div>
                </div>
            </div>

            {mounted && createPortal(
                <div className="candidate-card-print-portal" dir="rtl">
                    <div className="candidate-card-print-page">
                        {renderCardSheet()}
                    </div>
                </div>,
                document.body
            )}

            <style jsx global>{`
                .candidate-card-print-portal {
                    display: none;
                }

                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 4mm;
                    }

                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    body > *:not(.candidate-card-print-portal) {
                        display: none !important;
                    }

                    .candidate-card-print-portal {
                        display: block !important;
                        position: static !important;
                        width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    .candidate-card-print-page {
                        width: 100% !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                        page-break-after: avoid !important;
                        break-after: avoid !important;
                    }

                    .candidate-card-frame {
                        width: 100% !important;
                        min-height: 286mm !important;
                        padding: 3.5mm 4.5mm !important;
                        justify-content: space-between !important;
                        box-sizing: border-box !important;
                    }
                }
            `}</style>
        </>
    );
}