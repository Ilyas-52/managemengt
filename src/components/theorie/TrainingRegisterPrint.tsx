'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, RotateCcw, Trash2, ChevronRight, ChevronLeft, Layers } from 'lucide-react';
import { FormData as TheoryFormData } from './TheorieForm';
import { ExamResult } from '@/types/dashboard';
import {
    resolveAgencyKey,
    resolveInstitutionalRegisterProfile,
    extractExamPayload,
    evaluatePassStatus,
    resolveVehiclePlate as resolveHelperVehiclePlate,
    isExamDateOnOrAfterCutoff,
    REGISTER_CUTOFF_DATE,
    type ResolvedRegisterProfile,
} from '../../lib/registerHelpers';

interface TrainingRegisterPrintProps {
    isOpen: boolean;
    onClose: () => void;
    candidates?: TheoryFormData[];
    activeCandidate?: TheoryFormData;
    agenceId?: string;
    agenceName?: string;
    students?: any[];
    examResults?: Partial<ExamResult>[];
    reportDate?: Date;
}

interface PrintedBatchRecord {
    id: string;
    agencyKey: string;
    year: number;
    month: number;
    printedAt: string;
    items: TheoryFormData[];
}

type RegisterCategory = 'A' | 'B';
type CategoryFilter = 'ALL' | RegisterCategory;

const MAX_ROWS_PER_PAGE = 5;
const MAX_BATCH_HISTORY = 30;
const DEFAULT_LANGUAGE = 'العربية';

const MONTH_NAMES_AR = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو',
    'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نوفمبر', 'دجنبر',
];

const normalizeName = (v?: string | null) =>
    String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();

const normalizeCategory = (rawType?: string | null): RegisterCategory | null => {
    const code = String(rawType || 'B').trim().toUpperCase();
    if (!code || code === 'B') return 'B';
    if (code === 'A' || code === 'A1') return 'A';
    return null;
};

const isAllowedCategory = (rawType?: string | null): boolean =>
    normalizeCategory(rawType) !== null;

const resolveVehiclePlate = (
    profile: ResolvedRegisterProfile,
    category: RegisterCategory
): string => {
    if (category === 'A') {
        return profile.registerAgencyKey === 'tazaghine' ? (profile.vehiclePlateA || '') : '';
    }
    return resolveHelperVehiclePlate(category, profile);
};

const formatNationalRegWrap = (val?: string | null) =>
    String(val || '')
        .trim()
        .replace(/([/-])/g, '$1\u200B');

const formatDateSlash = (val?: string | null) => {
    if (!val) return '';
    const clean = String(val).split('T')[0];
    const parts = clean.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : clean;
};

const parseYearMonth = (rawDate?: string | null): { year: number; month: number } | null => {
    if (!rawDate) return null;
    const clean = String(rawDate).split('T')[0].trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (isoMatch) return { year: Number(isoMatch[1]), month: Number(isoMatch[2]) - 1 };
    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? null : { year: parsed.getFullYear(), month: parsed.getMonth() };
};

const toDateTimestamp = (rawDate?: string | null): number => {
    if (!rawDate) return 0;
    const clean = String(rawDate).split('T')[0].trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (isoMatch) {
        return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0).getTime();
    }
    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
};

const getExamDateValue = (item?: {
    sessionPassedDate?: string | null;
    examDate?: string | null;
} | null): string => String(item?.sessionPassedDate || item?.examDate || '').trim();

const evaluateFinalResult = (student: any, payload: any, evalResult: any, category: RegisterCategory) => {
    const t1 = String(payload?.theory_result ?? student?.theory_result ?? '').trim().toLowerCase();
    const t2 = String(payload?.theory_result_2 ?? student?.theory_result_2 ?? '').trim().toLowerCase();
    const p1 = String(payload?.practical_result ?? student?.practical_result ?? '').trim().toLowerCase();
    const p2 = String(payload?.practical_result_2 ?? student?.practical_result_2 ?? '').trim().toLowerCase();

    const theoryOk = t1 === 'admis' || t2 === 'admis';
    const practicalOk = p1 === 'admis' || p2 === 'admis';
    const isFinalPassed = Boolean(evalResult?.isPassed) || (theoryOk && practicalOk);

    const theoryEliminated = t1 === 'echoue' && t2 === 'echoue';
    const usedLifeInTheory = t1 === 'echoue' && t2 === 'admis';
    const practicalEliminated =
        (theoryOk && p1 === 'echoue' && p2 === 'echoue') ||
        (usedLifeInTheory && p1 === 'echoue');

    const heavyFail =
        category === 'A' &&
        (t1 === 'echoue' || t2 === 'echoue' || p1 === 'echoue' || p2 === 'echoue');

    const isFinalFailed = theoryEliminated || practicalEliminated || heavyFail;
    const isFinal = isFinalPassed || isFinalFailed;

    return {
        isFinal,
        isPassed: isFinalPassed,
        isPending: !isFinal,
    };
};

const getCandidateKey = (item?: TheoryFormData | null) => {
    if (!item) return '';
    if (item.id !== undefined && item.id !== null && String(item.id).trim() !== '') {
        return `id:${String(item.id)}`;
    }
    const cin = (item.cin || '').trim().toUpperCase();
    const fullName = normalizeName(`${item.firstName || ''} ${item.lastName || ''}`);
    return `info:${cin}|${fullName}|${item.registrationDate || ''}`;
};

const hasValidStudentIdentity = (item?: TheoryFormData | null) => {
    if (!item) return false;
    const fullName = `${item.firstName || ''} ${item.lastName || ''}`.trim();
    const cin = String(item.cin || '').trim();
    return Boolean(fullName || cin);
};

const readBatchHistory = (key: string): PrintedBatchRecord[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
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

const mapStudentToCandidate = (
    student: any,
    resultsSource: any[]
): { candidate: TheoryFormData; isPassed: boolean; isPending: boolean; effectiveDate: string } => {
    const payload = extractExamPayload(student, resultsSource);
    const evalResult = evaluatePassStatus(student, payload);
    const card = student?.candidate_card && typeof student.candidate_card === 'object' ? student.candidate_card : {};
    const category = normalizeCategory(student?.license_type || student?.licenseType) || 'B';
    const finalStatus = evaluateFinalResult(student, payload, evalResult, category);

    const webRef = String(
        student.web_reference || student.webReference || card.webReference ||
        student.national_register_number || student.nationalRegisterNumber || card.nationalRegisterNumber ||
        student.dossier_number || student.dossierNumber || card.dossierNumber || ''
    ).trim();

    const declRef = String(
        student.declaration_number || student.declarationNumber || card.declarationNumber ||
        student.contract_ref || student.contractRef || card.contractRef ||
        student.training_certificate_number || student.trainingCertificateNumber || card.trainingCertificateNumber || ''
    ).trim();

    const examDateRaw = String(
        (payload as any)?.practical_date ||
        (payload as any)?.theory_date ||
        student?.exam2_date ||
        student?.exam_date ||
        card?.exam2Date ||
        card?.exam1Date ||
        ''
    ).split('T')[0].trim();

    const effectiveDate = finalStatus.isPassed
        ? (evalResult.passedDate || String(student?.sessionPassedDate || examDateRaw || '').split('T')[0].trim())
        : (examDateRaw || String(student?.sessionPassedDate || '').split('T')[0].trim());

    const sessionLabel = finalStatus.isPassed
        ? (evalResult.sessionLabel && evalResult.sessionLabel !== 'none' ? `الدورة ${evalResult.sessionLabel}` : (student?.sessionPassed || 'ناجح'))
        : finalStatus.isPending
            ? 'قيد الانتظار'
            : 'راسب';

    return {
        isPassed: finalStatus.isPassed,
        isPending: finalStatus.isPending,
        effectiveDate,
        candidate: {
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
            licenseType: category,
            cin: card.cin || student.cin || '',
            webReference: webRef,
            nationalRegisterNumber: webRef,
            dossierNumber: webRef,
            declarationNumber: declRef,
            contractRef: declRef,
            trainingCertificateNumber: declRef,
            trainingEndDate: card.trainingEndDate || student.training_end_date || student.trainingEndDate || '',
            extensionPermitNumber: card.extensionPermitNumber || student.extension_permit_number || student.extensionPermitNumber || '',
            theoryHours: 20,
            practicalHours: 20,
            examLanguage: student.exam_language || student.examLanguage || DEFAULT_LANGUAGE,
            sessionPassed: sessionLabel,
            sessionPassedDate: effectiveDate,
        },
    };
};

export default function TrainingRegisterPrint({
    isOpen,
    onClose,
    candidates = [],
    activeCandidate,
    agenceId,
    agenceName,
    students = [],
    examResults = [],
    reportDate,
}: TrainingRegisterPrintProps) {
    const [mounted, setMounted] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
    const [carryOverNextMonth, setCarryOverNextMonth] = useState(false);
    const [pageIndex, setPageIndex] = useState(0);

    useEffect(() => {
        setMounted(true);
    }, []);

    const currentPath = mounted && typeof window !== 'undefined' ? window.location.pathname : '';
    const sourceAgencyKey = resolveAgencyKey(agenceId, agenceName, currentPath);
    const profile = resolveInstitutionalRegisterProfile(agenceId, agenceName, currentPath);

    const refDate = reportDate || new Date();
    const targetYear = refDate.getFullYear();
    const targetMonth = refDate.getMonth();
    const nextYear = targetMonth === 11 ? targetYear + 1 : targetYear;
    const nextMonth = targetMonth === 11 ? 0 : targetMonth + 1;

    const safeAgenceKey = `2027_${sourceAgencyKey}_${profile.registerAgencyKey}`;
    const printedStorageKey = `training_register_printed_ab_${safeAgenceKey}_${targetYear}_${targetMonth}`;
    const sessionRemovedStorageKey = `training_register_session_removed_ab_${safeAgenceKey}_${targetYear}_${targetMonth}`;
    const historyStorageKey = `training_register_history_ab_${safeAgenceKey}`;

    const [printedKeys, setPrintedKeys] = useState<string[]>([]);
    const [sessionRemovedKeys, setSessionRemovedKeys] = useState<string[]>([]);
    const [batchHistory, setBatchHistory] = useState<PrintedBatchRecord[]>([]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        setPrintedKeys(readStoredStringArray(printedStorageKey));
        setSessionRemovedKeys(readStoredStringArray(sessionRemovedStorageKey));
        setBatchHistory(readBatchHistory(historyStorageKey));
        setPageIndex(0);
    }, [printedStorageKey, sessionRemovedStorageKey, historyStorageKey]);

    useEffect(() => {
        setCategoryFilter('ALL');
        setCarryOverNextMonth(false);
        setPageIndex(0);
    }, [profile.registerAgencyKey]);

    const { currentMonthCandidates, nextMonthCandidates } = useMemo(() => {
        const resultsSource =
            Array.isArray(examResults) && examResults.length > 0
                ? examResults
                : (typeof window !== 'undefined' && Array.isArray((window as any).examResults)
                    ? (window as any).examResults
                    : []);

        const currMap = new Map<string, TheoryFormData>();
        const nextMap = new Map<string, TheoryFormData>();

        if (Array.isArray(students)) {
            for (const student of students) {
                const cat = normalizeCategory(student?.license_type || student?.licenseType || 'B');
                if (!cat) continue;
                if (cat === 'A' && profile.registerAgencyKey !== 'tazaghine') continue;

                const { candidate: mapped, isPending } = mapStudentToCandidate(student, resultsSource);
                if (isPending || !hasValidStudentIdentity(mapped)) continue;

                const examDate = getExamDateValue(mapped);
                if (!examDate || !isExamDateOnOrAfterCutoff(examDate, REGISTER_CUTOFF_DATE)) continue;

                const ym = parseYearMonth(examDate);
                if (!ym) continue;

                const key = getCandidateKey(mapped);
                if (!key) continue;

                if (ym.year === targetYear && ym.month === targetMonth) {
                    currMap.set(key, mapped);
                } else if (ym.year === nextYear && ym.month === nextMonth) {
                    nextMap.set(key, mapped);
                }
            }
        }

        for (const item of [...(candidates || []), ...(activeCandidate ? [activeCandidate] : [])]) {
            if (!item || !isAllowedCategory(item.licenseType) || !hasValidStudentIdentity(item)) continue;
            const cat = normalizeCategory(item.licenseType);
            if (!cat || (cat === 'A' && profile.registerAgencyKey !== 'tazaghine')) continue;

            const examDate = getExamDateValue(item);
            if (!examDate || !isExamDateOnOrAfterCutoff(examDate, REGISTER_CUTOFF_DATE)) continue;

            const ym = parseYearMonth(examDate);
            if (!ym) continue;
            const key = getCandidateKey(item);
            if (!key) continue;

            if (ym.year === targetYear && ym.month === targetMonth && !currMap.has(key)) {
                currMap.set(key, item);
            } else if (ym.year === nextYear && ym.month === nextMonth && !nextMap.has(key)) {
                nextMap.set(key, item);
            }
        }

        const byDateDesc = (a: TheoryFormData, b: TheoryFormData) =>
            toDateTimestamp(getExamDateValue(b)) - toDateTimestamp(getExamDateValue(a));

        return {
            currentMonthCandidates: Array.from(currMap.values()).sort(byDateDesc),
            nextMonthCandidates: Array.from(nextMap.values()).sort(byDateDesc),
        };
    }, [students, examResults, candidates, activeCandidate, targetYear, targetMonth, nextYear, nextMonth, profile.registerAgencyKey]);

    const matchesCategory = (item?: TheoryFormData | null) => {
        if (!item || !isAllowedCategory(item.licenseType) || !hasValidStudentIdentity(item)) return false;
        const cat = normalizeCategory(item.licenseType);
        if (!cat) return false;
        if (cat === 'A' && profile.registerAgencyKey !== 'tazaghine') return false;
        if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
        return true;
    };

    const filteredCandidates = useMemo(() => {
        const result: TheoryFormData[] = [];
        const seen = new Set<string>();

        for (const item of currentMonthCandidates) {
            if (!matchesCategory(item)) continue;
            const key = getCandidateKey(item);
            if (!key || seen.has(key)) continue;
            if (printedKeys.includes(key) || sessionRemovedKeys.includes(key)) continue;
            seen.add(key);
            result.push(item);
        }

        const remainder = result.length % MAX_ROWS_PER_PAGE;
        if (carryOverNextMonth && remainder !== 0) {
            const needed = MAX_ROWS_PER_PAGE - remainder;
            let added = 0;
            for (const item of nextMonthCandidates) {
                if (added >= needed) break;
                if (!matchesCategory(item)) continue;
                const key = getCandidateKey(item);
                if (!key || seen.has(key) || printedKeys.includes(key) || sessionRemovedKeys.includes(key)) continue;
                seen.add(key);
                result.push(item);
                added += 1;
            }
        }

        return result;
    }, [
        currentMonthCandidates,
        nextMonthCandidates,
        categoryFilter,
        carryOverNextMonth,
        profile.registerAgencyKey,
        printedKeys,
        sessionRemovedKeys,
    ]);

    const pages = useMemo(() => {
        if (filteredCandidates.length === 0) return [[] as TheoryFormData[]];
        const totalPages = Math.ceil(filteredCandidates.length / MAX_ROWS_PER_PAGE);
        return Array.from({ length: totalPages }, (_, idx) =>
            filteredCandidates.slice(idx * MAX_ROWS_PER_PAGE, (idx + 1) * MAX_ROWS_PER_PAGE)
        );
    }, [filteredCandidates]);

    const safePageIndex = Math.min(pageIndex, Math.max(0, pages.length - 1));
    const currentPageRows = pages[safePageIndex] || [];

    const handleCloseModal = () => {
        setSessionRemovedKeys([]);
        if (typeof window !== 'undefined') {
            try { window.localStorage.removeItem(sessionRemovedStorageKey); } catch {}
        }
        onClose();
    };

    if (!isOpen) return null;

    const handleRemoveCandidateRow = (item: TheoryFormData) => {
        const key = getCandidateKey(item);
        if (!key) return;
        const nextSessionRemoved = Array.from(new Set([...sessionRemovedKeys, key]));
        setSessionRemovedKeys(nextSessionRemoved);
        try { window.localStorage.setItem(sessionRemovedStorageKey, JSON.stringify(nextSessionRemoved)); } catch {}
    };

    const handleRestorePreviousBatch = () => {
        const sameMonthRecord = batchHistory.find(
            (rec) => rec.agencyKey === safeAgenceKey && rec.year === targetYear && rec.month === targetMonth
        );
        const targetRecord = sameMonthRecord || batchHistory.find((rec) => rec.agencyKey === safeAgenceKey) || batchHistory[0];

        if (!targetRecord || !Array.isArray(targetRecord.items) || targetRecord.items.length === 0) {
            if (typeof window !== 'undefined') window.alert('لا توجد نسخة سابقة محفوظة بعد.');
            return;
        }

        const validItems = targetRecord.items.filter((item) =>
            isExamDateOnOrAfterCutoff(getExamDateValue(item), REGISTER_CUTOFF_DATE)
        );
        const keysToRestore = validItems.map((item) => getCandidateKey(item)).filter(Boolean);
        const nextPrinted = printedKeys.filter((k) => !keysToRestore.includes(k));
        const nextSessionRemoved = sessionRemovedKeys.filter((k) => !keysToRestore.includes(k));
        setPrintedKeys(nextPrinted);
        setSessionRemovedKeys(nextSessionRemoved);
        setPageIndex(0);
        try {
            window.localStorage.setItem(printedStorageKey, JSON.stringify(nextPrinted));
            window.localStorage.removeItem(sessionRemovedStorageKey);
        } catch {}
    };

    const handlePrint = () => {
        const printedItems = filteredCandidates.filter(hasValidStudentIdentity);
        const keysToArchive = printedItems.map((entry) => getCandidateKey(entry)).filter(Boolean);

        window.print();

        if (keysToArchive.length > 0) {
            const nextPrinted = Array.from(new Set([...printedKeys, ...keysToArchive]));
            const newRecord: PrintedBatchRecord = {
                id: `${Date.now()}`,
                agencyKey: safeAgenceKey,
                year: targetYear,
                month: targetMonth,
                printedAt: new Date().toISOString(),
                items: printedItems,
            };
            const nextHistory = [newRecord, ...batchHistory].slice(0, MAX_BATCH_HISTORY);

            setBatchHistory(nextHistory);
            setSessionRemovedKeys([]);
            setPrintedKeys(nextPrinted);
            try {
                window.localStorage.setItem(historyStorageKey, JSON.stringify(nextHistory));
                window.localStorage.setItem(printedStorageKey, JSON.stringify(nextPrinted));
                window.localStorage.removeItem(sessionRemovedStorageKey);
            } catch {}
        }
    };

    const renderRegisterSheet = (pageRows: TheoryFormData[], isPreview = false) => (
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
                            <th className="border border-black p-1 font-black text-black w-[7.5%]">رقم شهادة التكوين النظري والتطبيقي</th>
                            <th className="border border-black p-1 font-black text-black w-[10.5%]">الاسم الشخصي والعائلي</th>
                            <th className="border border-black p-1 font-black text-black w-[8.5%]">رقم البطاقة الوطنية</th>
                            <th className="border border-black p-1 font-black text-black w-[10.5%]">رقم التسجيل الوطني</th>
                            <th className="border border-black p-1 font-black text-black w-[8%]">تاريخ بداية التكوين النظري والتطبيقي</th>
                            <th className="border border-black p-1 font-black text-black w-[8%]">تاريخ نهاية التكوين النظري والتطبيقي</th>
                            <th className="border border-black p-1 font-black text-black w-[5.5%]">صنف رخصة السياقة</th>
                            <th className="border border-black p-1 font-black text-black w-[7%]">اللغة المختارة للامتحان</th>
                            <th className="border border-black p-1 font-black text-black w-[11.5%]">الاسم الكامل للمدرب ورقم رخصته</th>
                            <th className="border border-black p-1 font-black text-black w-[5.5%]">عدد الحصص النظرية</th>
                            <th className="border border-black p-1 font-black text-black w-[5.5%]">عدد الحصص التطبيقية</th>
                            <th className="border border-black p-1 font-black text-black w-[10.5%]">رقم تسجيل المركبة</th>
                            {isPreview && (
                                <th className="border border-black p-1 font-black text-rose-700 w-[4%] print:hidden">حذف</th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {pageRows.length === 0 ? (
                            <tr>
                                <td colSpan={isPreview ? 13 : 12} className="border border-black p-6 text-center text-slate-500 font-bold">
                                    لا توجد ملفات مطابقة للطباعة.
                                </td>
                            </tr>
                        ) : (
                            pageRows.map((item, index) => {
                                const fullName = `${item.firstName || ''} ${item.lastName || ''}`.trim();
                                const cin = item.cin || '';
                                const natReg = item.nationalRegisterNumber || item.webReference || item.dossierNumber || '';
                                const certOrContractRef = item.trainingCertificateNumber || item.contractRef || item.declarationNumber || '';
                                const startDate = formatDateSlash(item.registrationDate);
                                const endDate = formatDateSlash(item.trainingEndDate);
                                const category: RegisterCategory = normalizeCategory(item.licenseType) || 'B';
                                const lang = item.examLanguage || item.language || DEFAULT_LANGUAGE;
                                const plate = resolveVehiclePlate(profile, category);

                                return (
                                    <tr key={getCandidateKey(item) || index} className="h-[82px]">
                                        <td className="border border-black px-1 font-black text-black text-[11px] break-words">{certOrContractRef}</td>
                                        <td className="border border-black px-1.5 font-black text-black text-[12px] break-words">{fullName}</td>
                                        <td className="border border-black px-1.5 font-black text-black text-[12px] uppercase break-words">{cin}</td>
                                        <td
                                            className="border border-black px-1 font-black text-black text-[10.5px] leading-[1.2] break-words whitespace-normal"
                                            dir="ltr"
                                            title={natReg}
                                        >
                                            {formatNationalRegWrap(natReg)}
                                        </td>
                                        <td className="border border-black px-1 font-black text-black text-[11.5px]" dir="ltr">{startDate}</td>
                                        <td className="border border-black px-1 font-black text-black text-[11.5px]" dir="ltr">{endDate}</td>
                                        <td className="border border-black px-1 font-black text-black text-[14px]">{category}</td>
                                        <td className="border border-black px-1 font-black text-black text-[12px]">{lang}</td>
                                        <td className="border border-black px-1.5 font-black text-black text-[12px] leading-[1.35]">
                                            <div>{profile.monitorName}</div>
                                            <div dir="ltr">{profile.licenseNumber}</div>
                                        </td>
                                        <td className="border border-black px-1 font-black text-black text-[14px]">20</td>
                                        <td className="border border-black px-1 font-black text-black text-[14px]">20</td>
                                        <td className="border border-black px-1.5 font-black text-black text-[11px] whitespace-nowrap overflow-hidden text-ellipsis" dir="ltr" title={plate}>{plate}</td>
                                        {isPreview && (
                                            <td className="border border-black px-1 text-center print:hidden">
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveCandidateRow(item)}
                                                    title={`إزالة ${fullName || 'التلميذ'} من السجل`}
                                                    className="inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 transition-colors cursor-pointer"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                );
                            })
                        )}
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
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs sm:text-sm font-black text-slate-800">
                                سجل التكوين — {profile.label} — {MONTH_NAMES_AR[targetMonth]} {targetYear} ({filteredCandidates.length} مترشح / {pages.length} صفحة)
                            </span>

                            <button
                                type="button"
                                onClick={() => {
                                    setCarryOverNextMonth((v) => !v);
                                    setPageIndex(0);
                                }}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                                    carryOverNextMonth
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                                title="إكمال آخر صفحة بمرشحي الشهر الموالي"
                            >
                                <Layers size={12} />
                                <span>تكميل من {MONTH_NAMES_AR[nextMonth]}</span>
                            </button>

                            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
                                {(['ALL', 'A', 'B'] as const).map((f) => (
                                    <button
                                        key={f}
                                        type="button"
                                        onClick={() => { setCategoryFilter(f); setPageIndex(0); }}
                                        className={`px-2 py-0.5 rounded text-[11px] font-black cursor-pointer ${
                                            categoryFilter === f ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                                        }`}
                                    >
                                        {f === 'ALL' ? 'A+B' : f}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {pages.length > 1 && (
                                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl px-2 py-1 text-xs font-black">
                                    <button
                                        type="button"
                                        disabled={safePageIndex <= 0}
                                        onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                                        className="disabled:opacity-40 cursor-pointer"
                                    >
                                        <ChevronRight size={15} />
                                    </button>
                                    <span>{safePageIndex + 1} / {pages.length}</span>
                                    <button
                                        type="button"
                                        disabled={safePageIndex >= pages.length - 1}
                                        onClick={() => setPageIndex((p) => Math.min(pages.length - 1, p + 1))}
                                        className="disabled:opacity-40 cursor-pointer"
                                    >
                                        <ChevronLeft size={15} />
                                    </button>
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={handleRestorePreviousBatch}
                                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black flex items-center gap-1.5 cursor-pointer"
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
                                <span>إطبع ({pages.length} ص)</span>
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
                            {renderRegisterSheet(currentPageRows, true)}
                        </div>
                    </div>
                </div>
            </div>

            {mounted && createPortal(
                <div className="reg-print-portal" dir="rtl">
                    {pages.map((pageRows, idx) => (
                        <div key={idx} className="reg-print-page">
                            {renderRegisterSheet(pageRows, false)}
                        </div>
                    ))}
                </div>,
                document.body
            )}

            <style jsx global>{`
                .reg-print-portal { display: none; }
                @media print {
                    @page { size: A4 landscape; margin: 5mm; }
                    html, body {
                        width: 287mm !important;
                        margin: 0 !important; padding: 0 !important;
                        background: #ffffff !important; color: #000000 !important;
                        font-weight: 900 !important;
                        -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
                    }
                    body > *:not(.reg-print-portal) { display: none !important; }
                    .reg-print-portal {
                        display: block !important; position: static !important;
                        width: 287mm !important;
                        margin: 0 !important; padding: 0 !important; background: #ffffff !important;
                    }
                    .reg-print-page, .reg-sheet {
                        width: 287mm !important; height: 200mm !important;
                        box-sizing: border-box !important;
                        page-break-after: always !important; break-after: page !important;
                        page-break-inside: avoid !important; break-inside: avoid !important;
                    }
                    .reg-print-page:last-child {
                        page-break-after: auto !important; break-after: auto !important;
                    }
                    .reg-sheet, .reg-sheet * {
                        color: #000000 !important; border-color: #000000 !important;
                        background-color: #ffffff !important; font-weight: 900 !important;
                    }
                }
            `}</style>
        </>
    );
}