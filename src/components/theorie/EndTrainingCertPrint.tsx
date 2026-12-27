'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { FormData as TheoryFormData } from './TheorieForm';

interface EndTrainingCertPrintProps {
    isOpen: boolean;
    onClose: () => void;
    candidate?: TheoryFormData;
    agenceId?: string;
}

interface CertBoxProfile {
    firstName: string;
    lastName: string;
    address: string;
    phone: string;
}

interface CertAgencyProfile {
    label: string;
    brandName: string;
    licenseNumber: string;
    nationalRegisterNumber: string;
    taxNumber: string;
    commercialRegisterNumber: string;
    city: string;
    address: string;
    email: string;
    phone: string;
    legalRepresentative: string;
    category: 'A' | 'B';
    instructorName: string;
    instructorLicense: string;
    vehiclePlate: string;
    boxData: CertBoxProfile;
}

const BOUDINAR_PROFILE: CertAgencyProfile = {
    label: 'بودينار',
    brandName: 'يونس زرياح',
    licenseNumber: '3511',
    nationalRegisterNumber: '3511',
    taxNumber: '57080754',
    commercialRegisterNumber: '53132',
    city: 'بودينار دريوش',
    address: 'بودينار المركز الدريوش',
    email: 'younesszariah@gmail.com',
    phone: '05.36.40.65.25',
    legalRepresentative: 'يونس زرياح',
    category: 'B',
    instructorName: 'حمزة متموري',
    instructorLicense: '8536',
    vehiclePlate: '9165. أ. 76',
    boxData: {
        firstName: 'اسماعيل',
        lastName: 'بوسماي',
        address: 'دوار ايذيرن بني مرغنين الدريوش',
        phone: '06.36.99.18.77',
    },
};

const KRONA_PROFILE: CertAgencyProfile = {
    label: 'كرونة',
    brandName: 'فضيلة بومزعق',
    licenseNumber: '144/EEC/22',
    nationalRegisterNumber: '5524',
    taxNumber: '57080077',
    commercialRegisterNumber: '74954',
    city: 'كرونة دريوش',
    address: 'كرونة المركز تمسمان الدريوش',
    email: 'Safihiday15@gmail.com',
    phone: '05.36.37.79.78',
    legalRepresentative: 'فضيلة بومزعق',
    category: 'B',
    instructorName: 'مروان خليفة',
    instructorLicense: '7018',
    vehiclePlate: '11351. أ. 76',
    boxData: {
        firstName: 'محمد',
        lastName: 'بومزعق',
        address: 'دوار اعواذن بني مرغنين تمسمان الدريوش',
        phone: '06.25.62.69.16',
    },
};

const AZGHAR_DOC_PROFILE: CertAgencyProfile = {
    label: 'أزغار',
    brandName: 'يوسف بومزعق',
    licenseNumber: '/EEC/22164',
    nationalRegisterNumber: '7464',
    taxNumber: '53787664',
    commercialRegisterNumber: '1750',
    city: 'اولاد امغار دريوش',
    address: 'طريق الساحلي ولاد امغار الدريوش',
    email: 'ysfbmzk@gmail.com',
    phone: '0532323369',
    legalRepresentative: 'يوسف بومزعق',
    category: 'B',
    instructorName: 'الفاهمي الياس',
    instructorLicense: '6943',
    vehiclePlate: '12904. أ. 76',
    boxData: {
        firstName: 'يوسف',
        lastName: 'بومزعق',
        address: 'دوار اعواذن بني مرغنين الدريوش',
        phone: '07.63.06.65.78',
    },
};

const TAZAGHINE_MOTO_DOC_PROFILE: CertAgencyProfile = {
    label: 'تزغين',
    brandName: 'زرياح يونس',
    licenseNumber: '6210',
    nationalRegisterNumber: '6210',
    taxNumber: '58130239',
    commercialRegisterNumber: '53132',
    city: 'تزغين دريوش',
    address: 'دوار اجراينا تزغين الدريوش',
    email: 'Safihiday15@gmail.com',
    phone: '05.36.37.79.78',
    legalRepresentative: 'زرياح يونس',
    category: 'A',
    instructorName: 'بنيعقوب محمد  ',
    instructorLicense: '6834',
    vehiclePlate: '76/أ/10638',
    boxData: {
        firstName: 'مجيد',
        lastName: 'بوعزاتي',
        address: 'دوار تفزوين تزغين الدريوش',
        phone: '07.07.59.59.16',
    },
};

const resolveCertProfile = (agenceId?: string, pathname?: string): CertAgencyProfile => {
    const source = `${agenceId || ''} ${pathname || ''}`.trim().toLowerCase();

    // قلبة أزغار وتزغين:
    // brahim (أزغار) -> ياخد شهادة تزغين
    if (
        source.includes('brahim') ||
        source.includes('azghar') ||
        source.includes('أزغار') ||
        source.includes('ازغار')
    ) {
        return TAZAGHINE_MOTO_DOC_PROFILE;
    }

    // wafae / zakaria (تزغين) -> ياخد شهادة أزغار
    if (
        source.includes('wafae') ||
        source.includes('zakaria') ||
        source.includes('tazaghine') ||
        source.includes('تزغين')
    ) {
        return AZGHAR_DOC_PROFILE;
    }

    // mohammed (كرونة)
    if (
        source.includes('mohammed') ||
        source.includes('mohamed') ||
        source.includes('krona') ||
        source.includes('كرونة')
    ) {
        return KRONA_PROFILE;
    }

    // youssef (بودينار)
    return BOUDINAR_PROFILE;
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

export default function EndTrainingCertPrint({
    isOpen,
    onClose,
    candidate,
    agenceId,
}: EndTrainingCertPrintProps) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!isOpen) return null;

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    const profile = resolveCertProfile(agenceId, currentPath);

    const fullName = candidate
        ? `${candidate.firstName || ''} ${candidate.lastName || ''}`.trim()
        : '';
    const cin = candidate?.cin || '';
    const webRef = (candidate?.webReference || (candidate as any)?.web_reference || '').trim();
    const honorDeclarationRef = String(
        candidate?.declarationNumber ||
        candidate?.contractRef ||
        candidate?.trainingCertificateNumber ||
        (candidate as any)?.declaration_number ||
        ''
    ).trim();
    const contractDate = honorDeclarationRef || formatDateSlash(candidate?.registrationDate);
    const hours = candidate?.theoryHours ?? 20;
    const category = candidate?.licenseType || profile.category;

    const renderCertificate = () => (
        <div
            className="cert-sheet bg-white text-black px-6 sm:px-8 pt-7 pb-6 flex flex-col justify-between min-h-[268mm] text-[14px] sm:text-[14.5px] font-bold leading-[1.72]"
            dir="rtl"
        >
            <div className="space-y-4">
                <h1 className="text-center text-xl sm:text-[22px] font-black underline underline-offset-4 mb-5">
                    شهادة نهاية التكوين في تعليم السياقة
                </h1>

                {/* بيانات المؤسسة: واحد تحت واحد مع مسافة */}
                <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>العلامة التجارية للمؤسسة او الرسم التجاري للمؤسسة :</span>
                        <span className="font-black">{profile.brandName}</span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>رقم الرخصة:</span>
                        <span className="font-black">{profile.licenseNumber}</span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>رقم القيد في السجل الوطني الخاص بمؤسسات تعليم السياقة :</span>
                        <span className="font-black">{profile.nationalRegisterNumber}</span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>رقم القيد في سجل الضريبة المهنية</span>
                        <span className="font-black">{profile.taxNumber}</span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>رقم القيد في السجل التجاري</span>
                        <span className="font-black">{profile.commercialRegisterNumber}</span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>المدينة:</span>
                        <span className="font-black">{profile.city}</span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>العنوان:</span>
                        <span className="font-black">{profile.address}</span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>البريد الاكتروني:</span>
                        <span className="font-black" dir="ltr">{profile.email}</span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span>الهاتف:</span>
                        <span className="font-black" dir="ltr">{profile.phone}</span>
                    </div>

                    <div className="pt-1.5 font-black underline underline-offset-2">
                        الممثل القانوني للمؤسسة.
                    </div>
                </div>

                {/* الإطار المدوّر في الوسط بخط واضح وبارز للأسماء */}
                <div className="my-5 mx-auto w-full max-w-[92%] border-[1.5px] border-black rounded-3xl px-6 py-3.5 space-y-1.5 text-center text-[15px] sm:text-[15.5px]">
                    <div className="flex items-center justify-center gap-2">
                        <span className="font-black">الاسم الشخصي:</span>
                        <span className="font-black text-black">{profile.boxData.firstName}</span>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                        <span className="font-black">الاسم العائلي:</span>
                        <span className="font-black text-black">{profile.boxData.lastName}</span>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                        <span className="font-black">العنوان:</span>
                        <span className="font-black text-black">{profile.boxData.address}</span>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                        <span className="font-black">الهاتف:</span>
                        <span className="font-black text-black" dir="ltr">{profile.boxData.phone}</span>
                    </div>
                </div>

                {/* نص الشهادة */}
                <div className="space-y-2.5 leading-[1.78]">
                    <div className="flex items-baseline gap-1.5">
                        <span className="shrink-0">اشهد ان السيد(ة)</span>
                        <span className="flex-1 font-black px-1.5 truncate">
                            {fullName || '..........................................................................................'}
                        </span>
                    </div>

                    <div className="flex items-baseline gap-1.5">
                        <span className="shrink-0">الحامل (ة)لبطاقة التعريف الوطنية رقم</span>
                        <span className="flex-1 font-black uppercase px-1.5 truncate">
                            {cin || '.......................................................................'}
                        </span>
                    </div>

                    <div className="flex items-baseline gap-1.5">
                        <span className="shrink-0">الرقم الممنوح من طرف الإدارة(référence web)</span>
                        {webRef ? (
                            <span className="font-black px-1.5 break-all" dir="ltr">
                                {webRef}
                            </span>
                        ) : (
                            <span className="flex-1 border-b border-dotted border-black min-h-[18px]" />
                        )}
                    </div>

                    <div className="flex items-baseline gap-1.5 min-w-0">
                        <span className="shrink-0">بناء على عقد التكوين الموقع بين الطرفين بتاريخ</span>
                        <span
                            className="font-black px-1.5 whitespace-nowrap overflow-hidden text-ellipsis max-w-[190px]"
                            dir="ltr"
                            title={contractDate || ''}
                        >
                            {contractDate || '..................................................'}
                        </span>
                    </div>

                    <p className="pt-1">
                        تلقى (تلقت) بهذه المؤسسة دروسا نظرية وتطبيقية في تعليم السياقة المركبات من صنف{' '}
                        <span className="font-black px-1">{category}</span> بما مجموعه{' '}
                        <span className="font-black">{hours}</span> ساعة بالنسبة للتكوين النظري و{' '}
                        <span className="font-black">{hours}</span> ساعة بالنسبة للتكوين التطبيقي طبقا للبرنامج الوطني لتعليم السياقة.
                    </p>

                    <div className="space-y-1.5 pt-1">
                        <p>وقد اشرف على التكوين النظري المدرب الوارد اسمه بعده:</p>
                        <div className="flex flex-wrap items-baseline gap-6 text-[14.5px] sm:text-[15px]">
                            <span>
                                اسم المدرب :{' '}
                                <strong className="font-black text-[15px] sm:text-[15.5px] text-black">
                                    {profile.instructorName}
                                </strong>
                            </span>
                            <span>
                                رقم رخصته:{' '}
                                <strong className="font-black text-[15px] sm:text-[15.5px] text-black">
                                    {profile.instructorLicense}
                                </strong>
                            </span>
                        </div>
                    </div>

                    <div className="space-y-1.5 pt-0.5">
                        <p>واشرف على التكوين التطبيقي المدرب الوارد اسمه بعده:</p>
                        <div className="flex flex-wrap items-baseline gap-6 text-[14.5px] sm:text-[15px]">
                            <span>
                                اسم المدرب:{' '}
                                <strong className="font-black text-[15px] sm:text-[15.5px] text-black">
                                    {profile.instructorName}
                                </strong>
                            </span>
                            <span>
                                رقم رخصته :{' '}
                                <strong className="font-black text-[15px] sm:text-[15.5px] text-black">
                                    {profile.instructorLicense}
                                </strong>
                            </span>
                        </div>
                    </div>

                    <p className="pt-1">
                        كما تلقى (تلقت) تكوينه(ها) بواسطة المركبة من صنف{' '}
                        <span className="font-black px-1">{category}</span> المسجلة تحت رقم{' '}
                        <span className="font-black">{profile.vehiclePlate}</span> في اسم المؤسسة:
                    </p>
                </div>
            </div>

            {/* الطابع والتوقيع موزعين مزيان فـ أسفل الصفحة */}
            <div className="mt-8 pt-2">
                <div className="grid grid-cols-2 gap-6 items-start text-center font-black">
                    <div>طابع المؤسسة واسم الممثل القانوني للمؤسسة:</div>
                    <div>اسم وتوقيع المرشح(ة):</div>
                </div>
                <div className="min-h-[36px]" />
            </div>
        </div>
    );

    return (
        <>
            <div className="fixed inset-0 z-[500] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto" dir="rtl">
                <div className="bg-white w-full max-w-[840px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[95vh] flex flex-col">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-black text-slate-800">
                            شهادة نهاية التكوين — {profile.label} (A4)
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

                    <div className="p-5 sm:p-7 overflow-y-auto bg-slate-100 flex justify-center select-text">
                        <div className="w-full max-w-[196mm]">
                            {renderCertificate()}
                        </div>
                    </div>
                </div>
            </div>

            {mounted && createPortal(
                <div className="cert-print-portal" dir="rtl">
                    <div className="cert-print-page">
                        {renderCertificate()}
                    </div>
                </div>,
                document.body
            )}

            <style jsx global>{`
                .cert-print-portal {
                    display: none;
                }

                .cert-sheet,
                .cert-print-portal {
                    font-family: "Cairo", "Tajawal", "Noto Sans Arabic", system-ui, -apple-system, "Segoe UI", sans-serif;
                }

                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 5mm;
                    }

                    html, body {
                        width: 100% !important;
                        max-width: 100% !important;
                        height: auto !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                        color: #000000 !important;
                        overflow: visible !important;
                    }

                    body > *:not(.cert-print-portal) {
                        display: none !important;
                    }

                    .cert-print-portal {
                        display: block !important;
                        position: static !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    .cert-print-page {
                        width: 100% !important;
                        max-width: 100% !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                        page-break-after: avoid !important;
                        break-after: avoid !important;
                    }

                    .cert-sheet {
                        width: 100% !important;
                        max-width: 100% !important;
                        min-height: 274mm !important;
                        border: none !important;
                        box-sizing: border-box !important;
                        font-size: 14px !important;
                        line-height: 1.72 !important;
                        padding-top: 22px !important;
                        padding-bottom: 18px !important;
                    }

                    .cert-sheet h1 {
                        font-size: 21.5px !important;
                        margin-bottom: 18px !important;
                    }

                    .cert-sheet .my-5 {
                        margin-top: 18px !important;
                        margin-bottom: 18px !important;
                        padding-top: 12px !important;
                        padding-bottom: 12px !important;
                        font-size: 14.5px !important;
                    }

                    .cert-sheet .mt-8 {
                        margin-top: 26px !important;
                    }

                    .cert-sheet .min-h-\\[36px\\] {
                        min-height: 28px !important;
                    }
                }
            `}</style>
        </>
    );
}