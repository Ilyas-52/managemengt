'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, RotateCcw, Trash2 } from 'lucide-react';
import { FormData as TheoryFormData } from './TheorieForm';
import { ExamResult } from '@/types/dashboard';

interface TrainingRegisterPrintProps {
    isOpen: boolean;
    onClose: () => void;
    candidates?: TheoryFormData[];
    activeCandidate?: TheoryFormData;
    agenceId?: string;
    students?: any[];
    examResults?: Partial<ExamResult>[];
    reportDate?: Date;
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

const MAX_ROWS_PER_PAGE = 5;

const MONTH_NAMES_AR = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو',
    'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نوفمبر', 'دجنبر',
];

const isCategoryB = (rawType?: string | null): boolean => {
    const normalized = String(rawType || 'B').trim().toUpperCase();
    return !normalized || normalized === 'B';
};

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

// أزغار (الياس الفاهمي / 6834 / 76/أ/10638) — يُستخدم عند فتح تزغين (wafae / zakaria) بسبب القلبة بينهما
const AZGHAR_REGISTER_PROFILE: RegisterAgencyProfile = {
    label: 'أزغار',
    instructorName: 'الياس الفاهمي',
    instructorLicense: '6834',
    vehiclePlate: '76/أ/10638',
    category: 'B',
    defaultLanguage: 'العربية',
    theoryHours: 20,
    practicalHours: 20,
};

const resolveRegisterProfile = (agenceId?: string, pathname?: string): RegisterAgencyProfile => {
    const source = `${agenceId || ''} ${pathname || ''}`.trim().toLowerCase();

    if (
        source.includes('brahim') ||
        source.includes('azghar') ||
        source.includes('أزغار') ||
        source.includes('ازغار')
    ) {
        return TAZAGHINE_REGISTER_PROFILE;
    }

    if (
        source.includes('wafae') ||
        source.includes('zakaria') ||
        source.includes('tazaghine') ||
        source.includes('تزغين')
    ) {
        return AZGHAR_REGISTER_PROFILE;
    }

    if (
        source.includes('mohammed') ||
        source.includes('mohamed') ||
        source.includes('krona') ||
        source.includes('كرونة')
    ) {
        return KRONA_REGISTER_PROFILE;
    }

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

const parseYearMonth = (rawDate?: string | null): { year: number; month: number } | null => {
    if (!rawDate) return null;
    const clean = String(rawDate).split('T')[0].trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (isoMatch) {
        return {
            year: Number(isoMatch[1]),
            month: Number(isoMatch[2]) - 1,
        };
    }
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return null;
    return {
        year: parsed.getFullYear(),
        month: parsed.getMonth(),
    };
};

const toPassedTimestamp = (rawDate?: string | null): number => {
    if (!rawDate) return 0;
    const clean = String(rawDate).split('T')[0].trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (isoMatch) {
        return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0).getTime();
    }
    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
};

const getCandidateKey = (item?: TheoryFormData | null) => {
    if (!item) return '';
    if (item.id !== undefined && item.id !== null && String(item.id).trim() !== '') {
        return `id:${String(item.id)}`;
    }
    const cin = (item.cin || '').trim().toUpperCase();
    const fullName = `${item.firstName || ''} ${item.lastName || ''}`.trim().toLowerCase();
    return `info:${cin}|${fullName}|${item.registrationDate || ''}`;
};

const readStoredBatch = (key: string): TheoryFormData[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.filter((c) => isCategoryB(c?.licenseType)).slice(0, MAX_ROWS_PER_PAGE);
        }
    } catch (err) {
        console.error('Error reading previous training register batch:', err);
    }
    return [];
};

const readStoredStringArray = (key: string): string[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
        return [];
    }
};

const getPassedSessionInfo = (
    _student: any,
    result?: Partial<ExamResult>
): { isPassed: boolean; sessionLabel: string; passedDate: string } => {
    if (!result) {
        return { isPassed: false, sessionLabel: '', passedDate: '' };
    }

    const passT1 = result.theory_result === 'admis';
    const failT1 = result.theory_result === 'echoue';
    const passT2 = result.theory_result_2 === 'admis';
    const passP1 = result.practical_result === 'admis';
    const failP1 = result.practical_result === 'echoue';
    const passP2 = result.practical_result_2 === 'admis';

    const isAdmis =
        (passT1 && passP1) ||
        (failT1 && passT2 && passP1) ||
        (passT1 && failP1 && passP2);

    if (!isAdmis) {
        return { isPassed: false, sessionLabel: '', passedDate: '' };
    }

    const theorySession = passT1
        ? 'الدورة 01'
        : passT2
            ? 'الدورة 02'
            : '';

    const practicalSession = passP1
        ? 'الدورة 01'
        : passP2
            ? 'الدورة 02'
            : '';

    let sessionLabel = '';
    if (theorySession && practicalSession) {
        sessionLabel = theorySession === practicalSession
            ? theorySession
            : `النظري: ${theorySession} - التطبيقي: ${practicalSession}`;
    } else {
        sessionLabel = theorySession || practicalSession;
    }

    const rawSuccessDate = (result as any).success_date;
    const passedDate = rawSuccessDate ? String(rawSuccessDate).split('T')[0].trim() : '';

    return { isPassed: true, sessionLabel, passedDate };
};

const mapStudentToCandidate = (
    student: any,
    profile: RegisterAgencyProfile,
    result?: Partial<ExamResult>
): TheoryFormData => {
    const passedInfo = getPassedSessionInfo(student, result);
    const card =
        student?.candidate_card && typeof student.candidate_card === 'object'
            ? student.candidate_card
            : {};

    const webRef = String(
        student.web_reference ||
        student.webReference ||
        card.webReference ||
        student.national_register_number ||
        student.nationalRegisterNumber ||
        card.nationalRegisterNumber ||
        student.dossier_number ||
        student.dossierNumber ||
        card.dossierNumber ||
        ''
    ).trim();

    const declRef = String(
        student.declaration_number ||
        student.declarationNumber ||
        card.declarationNumber ||
        student.contract_ref ||
        student.contractRef ||
        card.contractRef ||
        student.training_certificate_number ||
        student.trainingCertificateNumber ||
        card.trainingCertificateNumber ||
        ''
    ).trim();

    const resolvedPassedDate =
        passedInfo.passedDate ||
        (student?.sessionPassedDate ? String(student.sessionPassedDate).split('T')[0].trim() : '');

    return {
        id: student.id,
        firstName: student.first_name || student.firstName || '',
        lastName: student.last_name || student.lastName || '',
        totalPrice: student.total_price ?? student.totalPrice ?? 0,
        pratiqueNote: student.pratique_note || student.pratiqueNote || '',
        registrationDate: student.registration_date || student.registrationDate || '',
        examDate: student.exam_date || student.examDate || null,
        t1: student.tranche_1 ?? student.t1 ?? 0,
        t2: student.tranche_2 ?? student.t2 ?? 0,
        t3: student.tranche_3 ?? student.t3 ?? 0,
        t4: student.tranche_4 ?? student.t4 ?? 0,
        t5: student.tranche_5 ?? student.t5 ?? 0,
        t6: student.tranche_6 ?? student.t6 ?? 0,
        t1_timbre: student.t1_timbre_amount ?? student.t1_timbre ?? 0,
        t2_timbre: student.t2_timbre_amount ?? student.t2_timbre ?? 0,
        t3_timbre: student.t3_timbre_amount ?? student.t3_timbre ?? 0,
        t4_timbre: student.t4_timbre_amount ?? student.t4_timbre ?? 0,
        t5_timbre: student.t5_timbre_amount ?? student.t5_timbre ?? 0,
        t6_timbre: student.t6_timbre_amount ?? student.t6_timbre ?? 0,
        t1_medical: student.t1_medical_paid ?? student.t1_medical ?? '',
        t2_medical: student.t2_medical_paid ?? student.t2_medical ?? '',
        t3_medical: student.t3_medical_paid ?? student.t3_medical ?? '',
        t4_medical: student.t4_medical_paid ?? student.t4_medical ?? '',
        t5_medical: student.t5_medical_paid ?? student.t5_medical ?? '',
        t6_medical: student.t6_medical_paid ?? student.t6_medical ?? '',
        licenseType: 'B',
        cin: card.cin || student.cin || '',
        webReference: webRef,
        nationalRegisterNumber: webRef,
        dossierNumber: webRef,
        declarationNumber: declRef,
        contractRef: declRef,
        trainingCertificateNumber: declRef,
        trainingEndDate: card.trainingEndDate || student.training_end_date || student.trainingEndDate || '',
        theoryHours: card.theoryHours ?? student.theory_hours ?? student.theoryHours ?? profile.theoryHours,
        practicalHours: card.practicalHours ?? student.practical_hours ?? student.practicalHours ?? profile.practicalHours,
        examLanguage: student.exam_language || student.examLanguage || profile.defaultLanguage,
        sessionPassed: passedInfo.sessionLabel,
        sessionPassedDate: resolvedPassedDate,
    };
};

export default function TrainingRegisterPrint({
    isOpen,
    onClose,
    candidates = [],
    activeCandidate,
    agenceId,
    students = [],
    examResults = [],
    reportDate,
}: TrainingRegisterPrintProps) {
    const [mounted, setMounted] = useState(false);

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    const profile = resolveRegisterProfile(agenceId, currentPath);

    const refDate = reportDate || new Date();
    const targetYear = refDate.getFullYear();
    const targetMonth = refDate.getMonth();

    const safeAgenceKey = agenceId && String(agenceId).trim() !== '' ? String(agenceId) : 'default';
    const printedStorageKey = `training_register_printed_b_${safeAgenceKey}_${targetYear}_${targetMonth}`;
    const sessionRemovedStorageKey = `training_register_session_removed_b_${safeAgenceKey}_${targetYear}_${targetMonth}`;
    const lastPrintedBatchKey = `training_register_last_batch_b_${safeAgenceKey}_${targetYear}_${targetMonth}`;

    const [printedKeys, setPrintedKeys] = useState<string[]>([]);
    const [sessionRemovedKeys, setSessionRemovedKeys] = useState<string[]>([]);
    const [lastPrintedBatch, setLastPrintedBatch] = useState<TheoryFormData[]>([]);
    const [restoredBatch, setRestoredBatch] = useState<TheoryFormData[]>([]);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        setPrintedKeys(readStoredStringArray(printedStorageKey));
        setSessionRemovedKeys(readStoredStringArray(sessionRemovedStorageKey));
        setLastPrintedBatch(readStoredBatch(lastPrintedBatchKey));
        setRestoredBatch([]);
    }, [printedStorageKey, sessionRemovedStorageKey, lastPrintedBatchKey]);

    // استخراج الناجحين من الصنف B فقط في الشهر المختار وترتيبهم تنازلياً حسب تاريخ النجاح (الأحدث يطلع اللول)
    const { autoPassedFromDetailedResults, passedMonthKeys } = useMemo(() => {
        const monthKeysSet = new Set<string>();
        if (!Array.isArray(students) || students.length === 0) {
            return { autoPassedFromDetailedResults: [] as TheoryFormData[], passedMonthKeys: monthKeysSet };
        }

        const resultsSource =
            Array.isArray(examResults) && examResults.length > 0
                ? examResults
                : (typeof window !== 'undefined' && Array.isArray((window as any).examResults)
                    ? (window as any).examResults
                    : []);

        const passed: TheoryFormData[] = [];
        for (const student of students) {
            const rawLicense = student?.license_type || student?.licenseType || 'B';
            if (!isCategoryB(rawLicense)) continue;

            const fullName = `${student.first_name || student.firstName || ''} ${student.last_name || student.lastName || ''}`
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();

            const matchedResult = resultsSource.find(
                (r: any) =>
                    (student.id && r.student_id && String(r.student_id) === String(student.id)) ||
                    (fullName && r.student_name && String(r.student_name).replace(/\s+/g, ' ').trim().toLowerCase() === fullName)
            );

            const passedInfo = getPassedSessionInfo(student, matchedResult);
            const effectivePassedDate =
                passedInfo.passedDate ||
                (student?.sessionPassedDate ? String(student.sessionPassedDate).split('T')[0].trim() : '');

            const hasValidPass = passedInfo.isPassed || Boolean(student?.sessionPassed && effectivePassedDate);
            if (!hasValidPass || !effectivePassedDate) continue;

            const ym = parseYearMonth(effectivePassedDate);
            if (!ym || ym.year !== targetYear || ym.month !== targetMonth) {
                continue;
            }

            const mapped = mapStudentToCandidate(student, profile, matchedResult);
            if (!mapped.sessionPassedDate) {
                mapped.sessionPassedDate = effectivePassedDate;
            }

            const key = getCandidateKey(mapped);
            monthKeysSet.add(key);

            if (!printedKeys.includes(key) && !sessionRemovedKeys.includes(key)) {
                passed.push(mapped);
            }
        }

        passed.sort((a, b) => toPassedTimestamp(b.sessionPassedDate) - toPassedTimestamp(a.sessionPassedDate));

        return {
            autoPassedFromDetailedResults: passed.slice(0, MAX_ROWS_PER_PAGE),
            passedMonthKeys: monthKeysSet,
        };
    }, [students, examResults, profile, targetYear, targetMonth, printedKeys, sessionRemovedKeys]);

    const handleCloseModal = () => {
        setSessionRemovedKeys([]);
        if (typeof window !== 'undefined') {
            try {
                window.localStorage.removeItem(sessionRemovedStorageKey);
            } catch (err) {
                console.error('Error clearing session removed training register keys on close:', err);
            }
        }
        onClose();
    };

    if (!isOpen) return null;

    const fallbackPassedCandidates = [
        ...(candidates || []),
        ...(activeCandidate ? [activeCandidate] : []),
    ]
        .filter((item) => {
            if (!item) return false;
            if (!isCategoryB(item.licenseType)) return false;
            const key = getCandidateKey(item);
            if (printedKeys.includes(key) || sessionRemovedKeys.includes(key)) return false;
            if (passedMonthKeys.has(key)) return true;
            const ym = parseYearMonth(item.sessionPassedDate);
            return Boolean(ym && ym.year === targetYear && ym.month === targetMonth);
        })
        .sort((a, b) => toPassedTimestamp(b.sessionPassedDate) - toPassedTimestamp(a.sessionPassedDate));

    const baseRows = (
        autoPassedFromDetailedResults.length > 0
            ? autoPassedFromDetailedResults
            : fallbackPassedCandidates
    ).slice(0, MAX_ROWS_PER_PAGE);

    const sourceRows = (restoredBatch.length > 0 ? restoredBatch : baseRows)
        .filter((item) => isCategoryB(item?.licenseType) && !sessionRemovedKeys.includes(getCandidateKey(item)))
        .sort((a, b) => toPassedTimestamp(b.sessionPassedDate) - toPassedTimestamp(a.sessionPassedDate))
        .slice(0, MAX_ROWS_PER_PAGE);

    const handleRemoveCandidateRow = (item: TheoryFormData) => {
        const key = getCandidateKey(item);
        if (!key) return;

        const nextSessionRemoved = Array.from(new Set([...sessionRemovedKeys, key]));
        setSessionRemovedKeys(nextSessionRemoved);

        const nextRestored = restoredBatch.filter((entry) => getCandidateKey(entry) !== key);
        setRestoredBatch(nextRestored);

        try {
            window.localStorage.setItem(sessionRemovedStorageKey, JSON.stringify(nextSessionRemoved));
        } catch (err) {
            console.error('Error temporarily removing candidate from training register:', err);
        }
    };

    const handleRestorePreviousBatch = () => {
        const storedBatch =
            lastPrintedBatch.length > 0
                ? lastPrintedBatch
                : readStoredBatch(lastPrintedBatchKey);

        const validBatch = (Array.isArray(storedBatch) ? storedBatch : []).filter((c) =>
            isCategoryB(c?.licenseType)
        );

        if (validBatch.length === 0) {
            if (typeof window !== 'undefined') {
                window.alert('لا توجد دفعة سابقة محفوظة بعد (تُحفظ تلقائياً عند طباعة 5/5).');
            }
            return;
        }

        const batchKeys = validBatch.map((entry) => getCandidateKey(entry)).filter(Boolean);
        const nextPrinted = printedKeys.filter((k) => !batchKeys.includes(k));
        const nextSessionRemoved = sessionRemovedKeys.filter((k) => !batchKeys.includes(k));
        const restoredSlice = [...validBatch]
            .sort((a, b) => toPassedTimestamp(b.sessionPassedDate) - toPassedTimestamp(a.sessionPassedDate))
            .slice(0, MAX_ROWS_PER_PAGE);

        setPrintedKeys(nextPrinted);
        setSessionRemovedKeys(nextSessionRemoved);
        setRestoredBatch(restoredSlice);

        try {
            window.localStorage.setItem(printedStorageKey, JSON.stringify(nextPrinted));
            window.localStorage.removeItem(sessionRemovedStorageKey);
        } catch (err) {
            console.error('Error restoring previous training register batch:', err);
        }
    };

    const handlePrint = () => {
        const shouldResetAfterPrint = sourceRows.length >= MAX_ROWS_PER_PAGE;
        const printedBatchItems = sourceRows.map((entry) => ({ ...entry })).slice(0, MAX_ROWS_PER_PAGE);
        const keysToArchive = printedBatchItems.map((entry) => getCandidateKey(entry)).filter(Boolean);

        window.print();

        if (shouldResetAfterPrint) {
            const nextPrinted = Array.from(new Set([...printedKeys, ...keysToArchive]));
            setLastPrintedBatch(printedBatchItems);
            setRestoredBatch([]);
            setSessionRemovedKeys([]);
            setPrintedKeys(nextPrinted);
            try {
                window.localStorage.setItem(lastPrintedBatchKey, JSON.stringify(printedBatchItems));
                window.localStorage.setItem(printedStorageKey, JSON.stringify(nextPrinted));
                window.localStorage.removeItem(sessionRemovedStorageKey);
            } catch (err) {
                console.error('Error archiving printed training register rows:', err);
            }
        }
    };

    const rows = Array.from({ length: MAX_ROWS_PER_PAGE }, (_, idx) => sourceRows[idx] || null);

    const renderRegisterSheet = (isPreview = false) => (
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
                            {isPreview && (
                                <th className="border border-black p-1 font-black text-rose-700 w-[4.5%] print:hidden">
                                    حذف
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((item, index) => {
                            const fullName = item
                                ? `${item.firstName || ''} ${item.lastName || ''}`.trim()
                                : '';
                            const cin = item?.cin || '';
                            const natReg =
                                item?.nationalRegisterNumber ||
                                item?.webReference ||
                                item?.dossierNumber ||
                                '';
                            const certOrContractRef =
                                item?.trainingCertificateNumber ||
                                item?.contractRef ||
                                item?.declarationNumber ||
                                '';
                            const startDate = formatDateSlash(item?.registrationDate);
                            const endDate = formatDateSlash(item?.trainingEndDate);
                            const category = item ? 'B' : '';
                            const lang = item?.examLanguage || item?.language || profile.defaultLanguage;
                            const tHours = item?.theoryHours ?? profile.theoryHours;
                            const pHours = item?.practicalHours ?? profile.practicalHours;

                            return (
                                <tr key={index} className="h-[82px]">
                                    <td className="border border-black px-1 font-black text-black text-[11px] break-words">
                                        {certOrContractRef}
                                    </td>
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
                                        {item ? lang : ''}
                                    </td>
                                    <td className="border border-black px-1.5 font-black text-black text-[12px] leading-[1.35]">
                                        <div>{profile.instructorName}</div>
                                        <div dir="ltr">{profile.instructorLicense}</div>
                                    </td>
                                    <td className="border border-black px-1 font-black text-black text-[14px]">
                                        {item ? tHours : ''}
                                    </td>
                                    <td className="border border-black px-1 font-black text-black text-[14px]">
                                        {item ? pHours : ''}
                                    </td>
                                    <td className="border border-black px-1.5 font-black text-black text-[12px] whitespace-nowrap" dir="ltr">
                                        {profile.vehiclePlate}
                                    </td>
                                    {isPreview && (
                                        <td className="border border-black px-1 text-center print:hidden">
                                            {item ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveCandidateRow(item)}
                                                    title={`إزالة ${fullName || 'التلميذ'} من السجل`}
                                                    className="inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 transition-colors cursor-pointer"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            ) : null}
                                        </td>
                                    )}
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
                            سجل شهادة التكوين النظري والتطبيقي — صنف B ({MONTH_NAMES_AR[targetMonth]} {targetYear}) — {profile.label} (A4 أفقي) ({sourceRows.length}/{MAX_ROWS_PER_PAGE})
                        </span>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleRestorePreviousBatch}
                                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
                                title="استرجاع آخر دفعة مطبوعة قبل التصفير"
                            >
                                <RotateCcw size={14} />
                                <span>استرجاع السابقة</span>
                            </button>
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
                                onClick={handleCloseModal}
                                className="p-2 rounded-xl bg-slate-200/70 hover:bg-rose-100 hover:text-rose-600 text-slate-700 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-6 overflow-y-auto bg-slate-100 flex justify-center select-text">
                        <div className="w-full max-w-[287mm]">
                            {renderRegisterSheet(true)}
                        </div>
                    </div>
                </div>
            </div>

            {mounted && createPortal(
                <div className="reg-print-portal" dir="rtl">
                    <div className="reg-print-page">
                        {renderRegisterSheet(false)}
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