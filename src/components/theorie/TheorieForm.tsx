'use client';

import { useState } from 'react';
import { Save, Activity } from 'lucide-react';

export interface FormData {
    id?: string | number;
    firstName: string;
    firstNameFr?: string;
    lastName: string;
    lastNameFr?: string;
    totalPrice: string | number;
    pratiqueNote: string;
    registrationDate: string;
    examDate: string | null;
    t1: string | number;
    t2: string | number;
    t3: string | number;
    t4: string | number;
    t5: string | number;
    t6: string | number;
    t1_date?: string | null;
    t2_date?: string | null;
    t3_date?: string | null;
    t4_date?: string | null;
    t5_date?: string | null;
    t6_date?: string | null;
    t1_timbre: number;
    t2_timbre: number;
    t3_timbre: number;
    t4_timbre: number;
    t5_timbre: number;
    t6_timbre: number;
    t1_medical: string;
    t2_medical: string;
    t3_medical: string;
    t4_medical: string;
    t5_medical: string;
    t6_medical: string;
    licenseType?: string;
    trainingLocation?: string;
    paidTimbreIn?: number;
    paidMedicalIn?: number;
    notes?: string;
    status?: string;
    [key: string]: any;
    contractSigned?: boolean;
    trainingCompleted?: boolean;

    // حقول المترشح
    birthDate?: string;
    birthPlace?: string;
    birthPlaceFr?: string;
    cin?: string;
    cinExpiry?: string;
    phone?: string;
    address?: string;
    addressFr?: string;
    dossierNumber?: string;
    webReference?: string;
    declarationNumber?: string;
    trainingCertificateNumber?: string;
    institutionName?: string;
    institutionPermitNumber?: string;
    theoryHours?: string | number;
    practicalHours?: string | number;
    exam1Date?: string;
    exam2Date?: string;
    extensionPermitNumber?: string;
    extensionPermitDate?: string;
    extensionPermitCategory?: string;

    // حقول إضافية للقائمة (5 مترشحين في الصفحة)
    nationalRegisterNumber?: string;
    trainingEndDate?: string;
    contractRef?: string;
    sessionPassed?: string;
    sessionPassedDate?: string;
}

interface TheorieFormProps {
    formData: FormData;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    handleSubmit: (e: React.FormEvent) => Promise<void>;
    loading: boolean;
    students?: any[];
    selectedStudentId?: string | number | null;
    setSelectedStudentId?: (id: string | null) => void;
    agenceName?: string;
    onOpenCandidateCard?: () => void;
    onOpenBatchSheet?: () => void;
    batchCount?: number;
}

const todayIso = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const normalizeDateInput = (raw: string): string => {
    const val = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
    const dmy = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(val);
    if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    const ymd = /^(\d{4})[/-](\d{2})[/-](\d{2})$/.exec(val);
    if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
    return val;
};

const resolveCategoryASessionPassed = (obj: Record<string, any>): string => {
    const raw = String(obj.sessionPassed ?? obj.session_passed ?? '').trim();
    const statusText = String(obj.statusLabel ?? obj.exam_status ?? obj.status ?? '').trim().toLowerCase();
    const sessionCode = String(obj.sessionLabel ?? obj.session_label ?? '').trim();

    const t1 = String(obj.theory_result ?? '').trim().toLowerCase();
    const t2 = String(obj.theory_result_2 ?? '').trim().toLowerCase();
    const p1 = String(obj.practical_result ?? '').trim().toLowerCase();
    const p2 = String(obj.practical_result_2 ?? '').trim().toLowerCase();

    const isFailed =
        raw.includes('راسب') ||
        statusText.includes('راسب') ||
        statusText.includes('echoue') ||
        obj.is_failed === true ||
        obj.failed === true ||
        (t1 === 'echoue' && t2 === 'echoue') ||
        (p1 === 'echoue' && p2 === 'echoue');

    if (isFailed) return 'راسب';

    const usedSession2 =
        t2 === 'admis' ||
        p2 === 'admis' ||
        sessionCode === '02' ||
        raw === '02' ||
        raw.includes('2') ||
        statusText.includes('02') ||
        statusText.includes('2') ||
        Boolean(String(obj.exam2Date || obj.exam2_date || '').trim());

    if (usedSession2) return 'ناجح في الدورة 2';

    const hasPassSignal =
        Boolean(raw) ||
        t1 === 'admis' ||
        t2 === 'admis' ||
        p1 === 'admis' ||
        p2 === 'admis' ||
        sessionCode === '01' ||
        statusText.includes('admis') ||
        statusText.includes('ناجح') ||
        statusText.includes('passed');

    return hasPassSignal ? 'ناجح في الدورة 1' : '';
};

const resolveFormSessionPassedLabel = (obj: Record<string, any>): string => {
    const licenseCode = String(obj.licenseType ?? obj.license_type ?? '').trim().toUpperCase();
    if (licenseCode === 'A' || licenseCode === 'A1') {
        return resolveCategoryASessionPassed(obj);
    }

    const raw = String(obj.sessionPassed ?? obj.session_passed ?? '').trim();
    const t1 = String(obj.theory_result ?? '').trim().toLowerCase();
    const t2 = String(obj.theory_result_2 ?? '').trim().toLowerCase();
    const p1 = String(obj.practical_result ?? '').trim().toLowerCase();
    const p2 = String(obj.practical_result_2 ?? '').trim().toLowerCase();

    const isFailed =
        raw.includes('راسب') ||
        obj.is_failed === true ||
        obj.failed === true ||
        (t1 === 'echoue' && t2 === 'echoue') ||
        (p1 === 'echoue' && p2 === 'echoue');

    if (isFailed) return 'راسب';

    if (raw.includes('الدورة')) return raw;

    const usedSession2 =
        t2 === 'admis' ||
        p2 === 'admis' ||
        raw === '02' ||
        raw.endsWith('2') ||
        Boolean(String(obj.exam2Date || obj.exam2_date || '').trim() && (t1 === 'echoue' || p1 === 'echoue'));

    const hasPassSignal =
        Boolean(raw) ||
        t1 === 'admis' ||
        t2 === 'admis' ||
        p1 === 'admis' ||
        p2 === 'admis';

    if (hasPassSignal) {
        return usedSession2 ? 'ناجح في الدورة 2' : 'ناجح في الدورة 1';
    }

    return '';
};

const resolveSessionPassedDateValue = (obj: Record<string, any>): string => {
    const direct = String(obj.sessionPassedDate ?? obj.session_passed_date ?? '').split('T')[0].trim();
    if (direct) return direct;

    const licenseCode = String(obj.licenseType ?? obj.license_type ?? '').trim().toUpperCase();
    if (licenseCode === 'A' || licenseCode === 'A1') {
        return String(
            obj.exam2Date ||
            obj.exam2_date ||
            obj.practical_date ||
            obj.theory_date ||
            obj.examDate ||
            obj.exam_date ||
            ''
        ).split('T')[0].trim();
    }

    return '';
};

// جدول truck_students لا يحتوي على عمود candidate_card
const stripTruckCardFields = (obj: Record<string, any>) => {
    const cleaned = { ...obj };
    const type = String(cleaned.licenseType || cleaned.license_type || '').toUpperCase();
    if (cleaned.isTruck || cleaned.truckMode || ['C', 'D', 'E'].includes(type)) {
        delete cleaned.candidate_card;
        delete cleaned.candidateCard;
    }
    return cleaned;
};

// توحيد الحقول المكررة تلقائياً عند الكتابة والحفظ باش تطلع بنفس القيمة فجميع المطبوعات
const syncUnifiedFields = (obj: Record<string, any>) => {
    const synced = { ...obj };

    const declVal = synced.declarationNumber ?? synced.contractRef ?? synced.trainingCertificateNumber ?? '';
    synced.declarationNumber = declVal;
    synced.contractRef = declVal;
    synced.trainingCertificateNumber = declVal;

    const webRefVal = synced.webReference ?? synced.dossierNumber ?? synced.nationalRegisterNumber ?? '';
    synced.webReference = webRefVal;
    synced.dossierNumber = webRefVal;
    synced.nationalRegisterNumber = webRefVal;

    if (synced.status === 'archived') {
        synced.status = 'active';
    }

    const computedSession = resolveFormSessionPassedLabel(synced);
    if (computedSession) {
        synced.sessionPassed = computedSession;
    }

    const computedDate = resolveSessionPassedDateValue(synced);
    if (computedDate) {
        synced.sessionPassedDate = computedDate;
    } else if (String(synced.sessionPassed || '').trim().length > 0) {
        synced.sessionPassedDate = todayIso();
    }

    return synced;
};

function DateField({
    value,
    onChange,
    readOnly = false,
    className = '',
}: {
    value?: string | null;
    onChange?: (val: string) => void;
    readOnly?: boolean;
    className?: string;
}) {
    const [pasteText, setPasteText] = useState('');
    const isoValue = value ? String(value).split('T')[0] : '';

    return (
        <div className="relative w-full">
            <input
                type="date"
                readOnly={readOnly}
                value={isoValue}
                onChange={(e) => onChange?.(e.target.value)}
                onPaste={(e) => {
                    if (readOnly || !onChange) return;
                    const text = e.clipboardData.getData('text');
                    const normalized = normalizeDateInput(text);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
                        e.preventDefault();
                        onChange(normalized);
                        setPasteText(text);
                    }
                }}
                className={className}
                style={{ direction: 'ltr' }}
            />
            {pasteText && !readOnly && <span className="sr-only">{pasteText}</span>}
        </div>
    );
}

export default function TheorieForm({
    formData,
    setFormData,
    handleSubmit,
    loading,
    onOpenCandidateCard,
    onOpenBatchSheet,
    batchCount = 0,
}: TheorieFormProps) {
    const handleInputChange = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const value = e.target.value;

        setFormData((prev) => {
            const newData: Record<string, any> = { ...prev, [key]: value };

            if (['t1', 't2', 't3', 't4', 't5', 't6'].includes(key) && value !== '' && !newData[`${key}_date`]) {
                newData[`${key}_date`] = todayIso();
            }

            if (key === 'licenseType') {
                if (value === 'A') {
                    newData.trainingLocation = 'YOUNESS';
                } else if (['C', 'D', 'E'].includes(value)) {
                    if (prev.trainingLocation === 'YOUNESS') {
                        newData.trainingLocation = 'lboubsi';
                    }
                }
            }

            return stripTruckCardFields(syncUnifiedFields(newData)) as FormData;
        });
    };

    const setDateField = (key: string) => (val: string) => {
        setFormData((prev) => stripTruckCardFields(syncUnifiedFields({ ...prev, [key]: val })) as FormData);
    };

    const onSaveSubmit = async (e: React.FormEvent) => {
        setFormData((prev) => stripTruckCardFields(syncUnifiedFields(prev)) as FormData);
        await handleSubmit(e);
    };

    const currentRest = (Number(formData.totalPrice) || 0) - (
        (Number(formData.t1) || 0) + (Number(formData.t2) || 0) +
        (Number(formData.t3) || 0) + (Number(formData.t4) || 0) +
        (Number(formData.t5) || 0) + (Number(formData.t6) || 0)
    );

    const declarationValue = formData.declarationNumber || formData.contractRef || formData.trainingCertificateNumber || '';
    const webReferenceValue = formData.webReference || formData.dossierNumber || formData.nationalRegisterNumber || '';
    const sessionPassedDisplay = resolveFormSessionPassedLabel(formData);
    const sessionPassedDateDisplay = resolveSessionPassedDateValue(formData);
    const inputSessionPassedValue =
    sessionPassedDisplay ||
    String(
        formData.sessionPassed ||
        (formData as any).session_passed ||
        (formData.licenseType === 'A' && formData.exam2Date ? 'ناجح في الدورة 2' : '') ||
        ''
    ).trim();

    const inputBase = 'w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-900 outline-none focus:border-emerald-500';

    return (
        <form onSubmit={onSaveSubmit} className="max-w-5xl mx-auto px-4 py-6 space-y-5" dir="rtl">

            {/* معلومات التلميذ */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <h2 className="text-xs font-black text-slate-600">معلومات التلميذ</h2>
                    {(onOpenCandidateCard || onOpenBatchSheet) && (
                        <div className="flex items-center gap-2">
                            {onOpenCandidateCard && (
                                <button
                                    type="button"
                                    onClick={onOpenCandidateCard}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold cursor-pointer"
                                >
                                    بطاقة المترشح
                                </button>
                            )}
                            {onOpenBatchSheet && (
                                <button
                                    type="button"
                                    onClick={onOpenBatchSheet}
                                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                                >
                                    كشف المترشحين ({batchCount}/5)
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* الترتيب المطلوب: الاسم الشخصي -> العائلي -> CIN -> تاريخ الازدياد -> مكان الازدياد -> العنوان (كل واحد وحده بالفرنسية) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-slate-500">الاسم الشخصي</label>
                        <input type="text" value={formData.firstName} onChange={handleInputChange('firstName')} className={`${inputBase} text-center`} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-slate-500">Prénom (FR)</label>
                        <input type="text" value={formData.firstNameFr || ''} onChange={handleInputChange('firstNameFr')} className={`${inputBase} text-center`} dir="ltr" />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-slate-500">الاسم العائلي</label>
                        <input type="text" value={formData.lastName} onChange={handleInputChange('lastName')} className={`${inputBase} text-center`} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-slate-500">Nom (FR)</label>
                        <input type="text" value={formData.lastNameFr || ''} onChange={handleInputChange('lastNameFr')} className={`${inputBase} text-center`} dir="ltr" />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-bold text-slate-500">CIN</label>
                        <input type="text" value={formData.cin || ''} onChange={handleInputChange('cin')} className={`${inputBase} text-right uppercase`} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-bold text-slate-500">صلاحية CIN</label>
                        <DateField value={formData.cinExpiry} onChange={setDateField('cinExpiry')} className={`${inputBase} text-right`} />
                    </div>

                    <div className="flex flex-col gap-1 sm:col-span-2">
                        <label className="text-[11px] font-bold text-slate-500">تاريخ الازدياد</label>
                        <DateField value={formData.birthDate} onChange={setDateField('birthDate')} className={`${inputBase} text-right`} />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-bold text-slate-500">مكان الازدياد</label>
                        <input type="text" value={formData.birthPlace || ''} onChange={handleInputChange('birthPlace')} className={`${inputBase} text-right`} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-bold text-slate-500">Lieu de naissance (FR)</label>
                        <input type="text" value={formData.birthPlaceFr || ''} onChange={handleInputChange('birthPlaceFr')} className={`${inputBase} text-left`} dir="ltr" />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-bold text-slate-500">العنوان الحالي</label>
                        <input type="text" value={formData.address || ''} onChange={handleInputChange('address')} className={`${inputBase} text-right`} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-bold text-slate-500">Adresse (FR)</label>
                        <input type="text" value={formData.addressFr || ''} onChange={handleInputChange('addressFr')} className={`${inputBase} text-left`} dir="ltr" />
                    </div>
                </div>

                {/* باقي المعلومات والامتحانات */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h3 className="text-xs font-black text-slate-600">معلومات الملف والامتحانات</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="flex flex-col gap-1">
                            <label className="text-xs font-bold text-slate-500">صنف الرخصة</label>
                            <select value={formData.licenseType || 'B'} onChange={handleInputChange('licenseType')} className={`${inputBase} text-center`}>
                                <option value="B">Permis B</option>
                                <option value="C">Permis C</option>
                                <option value="D">Permis D</option>
                                <option value="E">Permis E</option>
                                <option value="A">Permis A</option>
                            </select>
                        </div>

                        {(formData.licenseType && formData.licenseType !== 'B' && formData.licenseType !== 'A') && (
                            <div className="flex flex-col gap-1">
                                <label className="text-xs font-bold text-slate-500">مكان التدريب</label>
                                <select value={formData.trainingLocation || 'lboubsi'} onChange={handleInputChange('trainingLocation')} className={`${inputBase} text-center`}>
                                    <option value="lboubsi">البوبسي</option>
                                    <option value="sa3lity">السعليتي</option>
                                </select>
                            </div>
                        )}

                        <div className="flex flex-col gap-1">
                            <label className="text-xs font-bold text-slate-500">تاريخ التسجيل</label>
                            <DateField value={formData.registrationDate} onChange={setDateField('registrationDate')} className={`${inputBase} text-right`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-xs font-bold text-slate-500">تاريخ الامتحان الأول</label>
                            <DateField value={formData.examDate} onChange={setDateField('examDate')} className={`${inputBase} text-right`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-xs font-bold text-slate-500">تاريخ الامتحان الثاني</label>
                            <DateField value={formData.exam2Date} onChange={setDateField('exam2Date')} className={`${inputBase} text-right`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">رقم التصريح بالشرف</label>
                            <input type="text" value={declarationValue} onChange={handleInputChange('declarationNumber')} className={`${inputBase} text-right`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">référence web</label>
                            <input type="text" value={webReferenceValue} onChange={handleInputChange('webReference')} className={`${inputBase} text-right`} style={{ direction: 'ltr' }} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">رقم الهاتف</label>
                            <input type="text" value={formData.phone || ''} onChange={handleInputChange('phone')} className={`${inputBase} text-right`} style={{ direction: 'ltr' }} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">دروس نظرية</label>
                            <input type="number" value={formData.theoryHours ?? 20} onChange={handleInputChange('theoryHours')} className={`${inputBase} text-center`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">دروس تطبيقية</label>
                            <input type="number" value={formData.practicalHours ?? 20} onChange={handleInputChange('practicalHours')} className={`${inputBase} text-center`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">تاريخ نهاية التكوين</label>
                            <DateField value={formData.trainingEndDate} onChange={setDateField('trainingEndDate')} className={`${inputBase} text-right`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">تمديد - رقم</label>
                            <input type="text" value={formData.extensionPermitNumber || ''} onChange={handleInputChange('extensionPermitNumber')} className={`${inputBase} text-right`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">تمديد - بتاريخ</label>
                            <DateField value={formData.extensionPermitDate} onChange={setDateField('extensionPermitDate')} className={`${inputBase} text-right`} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">تمديد - الصنف</label>
                            <input type="text" value={formData.extensionPermitCategory || ''} onChange={handleInputChange('extensionPermitCategory')} className={`${inputBase} text-center uppercase`} />
                        </div>
<div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">ناجح في الدورة</label>
                            <input
                                type="text"
                                readOnly
                                value={inputSessionPassedValue}
                                className={`${inputBase} bg-slate-50 text-center`}
                            />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-500">بتاريخ</label>
                            <DateField readOnly value={sessionPassedDateDisplay} className={`${inputBase} bg-slate-50 text-right`} />
                        </div>
                    </div>
                </div>

                {/* المبلغ الإجمالي والباقي */}
                <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                        <label className="text-[11px] font-bold text-slate-500">المبلغ الإجمالي (DH)</label>
                        <input
                            type="number"
                            value={formData.totalPrice}
                            onChange={handleInputChange('totalPrice')}
                            onWheel={(e) => e.currentTarget.blur()}
                            className="w-full mt-1 h-11 bg-transparent text-2xl font-black text-center text-emerald-700 outline-none"
                        />
                    </div>
                    <div className={`rounded-xl border p-3 flex items-center justify-between ${currentRest === 0 ? 'bg-emerald-50/70 border-emerald-200 text-emerald-700' : 'bg-rose-50/70 border-rose-200 text-rose-700'}`}>
                        <div>
                            <p className="text-[11px] font-bold">المبلغ المتبقي</p>
                            <p className="text-xl font-black">{currentRest} DH</p>
                        </div>
                        <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white/80">
                            {currentRest === 0 ? '✓' : '!'}
                        </span>
                    </div>
                </div>
            </div>

            {/* الدفعات والرسوم */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-xs font-black text-slate-600">الدفعات والرسوم</h2>
                    <span className="text-xs font-bold text-slate-500">الباقي: {currentRest} DH</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    {[1, 2, 3, 4, 5, 6].map((n) => {
                        const licenseCode = String(formData.licenseType || 'B').toUpperCase();
                        const usesSelects = licenseCode === 'B' || licenseCode === 'A';

                        return (
                            <div key={n} className="p-3 rounded-xl border border-slate-200/70 bg-slate-50/50 space-y-2 text-center">
                                <span className="text-[11px] font-bold text-slate-500">الدفعة {n}</span>

                                <input
                                    type="number"
                                    value={(formData[`t${n}`] as number) || ''}
                                    onChange={handleInputChange(`t${n}`)}
                                    className="w-full h-9 bg-white border border-slate-200 rounded-lg text-center font-black text-xs outline-none focus:border-emerald-500"
                                />

                                <DateField
                                    value={formData[`t${n}_date`]}
                                    onChange={setDateField(`t${n}_date`)}
                                    className="w-full h-7 text-[10px] font-bold text-emerald-700 bg-emerald-50 rounded-lg border-none outline-none text-center"
                                />

                                {usesSelects ? (
                                    <div className="space-y-1.5">
                                        <select
                                            value={Number(formData[`t${n}_timbre`] || 0)}
                                            onChange={(e) => {
                                                const val = Number(e.target.value);
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    [`t${n}_timbre`]: val,
                                                    ...(licenseCode === 'A'
                                                        ? { paidTimbreIn: val > 0 ? n : (prev.paidTimbreIn === n ? 0 : prev.paidTimbreIn) }
                                                        : {}),
                                                }));
                                            }}
                                            className="w-full h-8 rounded-lg text-[10px] font-bold border border-slate-200 bg-white text-center outline-none"
                                        >
                                            <option value={0}>Tb: 0</option>
                                            <option value={700}>700 DH</option>
                                            <option value={600}>600 DH</option>
                                            <option value={500}>500 DH</option>
                                            <option value={400}>400 DH</option>
                                            <option value={300}>300 DH</option>
                                            <option value={200}>200 DH</option>
                                            <option value={100}>100 DH</option>
                                        </select>

                                        <select
                                            value={String(formData[`t${n}_medical`] || '')}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    [`t${n}_medical`]: val,
                                                    ...(licenseCode === 'A'
                                                        ? { paidMedicalIn: val ? n : (prev.paidMedicalIn === n ? 0 : prev.paidMedicalIn) }
                                                        : {}),
                                                }));
                                            }}
                                            className="w-full h-8 rounded-lg text-[10px] font-bold border border-slate-200 bg-white text-center outline-none"
                                        >
                                            <option value="">Vm: —</option>
                                            <option value="د. إكرام">د. إكرام</option>
                                            <option value="د. نبيل">د. نبيل</option>
                                            <option value="د. جمعة">د. جمعة</option>
                                        </select>
                                    </div>
                                ) : (
                                    <div className="flex gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setFormData((prev) => ({ ...prev, paidTimbreIn: prev.paidTimbreIn === n ? 0 : n }))}
                                            className={`flex-1 h-7 rounded-lg text-[10px] font-bold border cursor-pointer ${formData.paidTimbreIn === n ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-400 border-slate-200'}`}
                                        >
                                            Tb
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData((prev) => ({ ...prev, paidMedicalIn: prev.paidMedicalIn === n ? 0 : n }))}
                                            className={`flex-1 h-7 rounded-lg text-[10px] font-bold border cursor-pointer ${formData.paidMedicalIn === n ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-400 border-slate-200'}`}
                                        >
                                            Vm
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* عقد التكوين وتصريح بالشرف + الملاحظات */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, contractSigned: !prev.contractSigned }))}
                        className={`h-11 px-4 rounded-xl border flex items-center justify-between text-xs font-bold cursor-pointer ${
                            formData.contractSigned ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                    >
                        <span>📄 عقد التكوين</span>
                        <span>{formData.contractSigned ? '✓' : '—'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, trainingCompleted: !prev.trainingCompleted }))}
                        className={`h-11 px-4 rounded-xl border flex items-center justify-between text-xs font-bold cursor-pointer ${
                            formData.trainingCompleted ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                    >
                        <span>✍️ تصريح بالشرف</span>
                        <span>{formData.trainingCompleted ? '✓' : '—'}</span>
                    </button>
                </div>

                <textarea
                    rows={3}
                    placeholder="ملاحظات..."
                    value={formData.licenseType === 'B' ? formData.pratiqueNote : (formData.notes || '')}
                    onChange={(e) => {
                        const val = e.target.value;
                        setFormData((prev) => (prev.licenseType === 'B' ? { ...prev, pratiqueNote: val } : { ...prev, notes: val }));
                    }}
                    className="w-full p-3 bg-amber-50/40 border border-amber-200/70 rounded-xl outline-none focus:border-amber-400 text-xs font-bold text-slate-800 resize-none"
                />
            </div>

            <div className="flex justify-center">
                <button
                    disabled={loading}
                    className="w-full sm:w-72 h-12 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                    {loading ? <Activity className="animate-spin" size={18} /> : <Save size={18} />}
                    <span>{loading ? 'جاري الحفظ...' : 'حفظ البيانات'}</span>
                </button>
            </div>
        </form>
    );
}