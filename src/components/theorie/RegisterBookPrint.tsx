'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, Trash2, Check, RotateCcw, Layers } from 'lucide-react';
import { FormData as TheoryFormData } from './TheorieForm';
import { ExamResult } from '@/types/dashboard';
import {
    resolveAgencyKey,
    resolveInstitutionalRegisterProfile,
    extractExamPayload,
    evaluatePassStatus,
} from '../../lib/registerHelpers';

interface RegisterBookPrintProps {
    isOpen: boolean;
    onClose: () => void;
    currentCandidate?: TheoryFormData;
    onClearCurrentCandidate?: () => void;
    agenceId?: string;
    agenceName?: string;
    onConfirmedCountChange?: (count: number) => void;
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

const MAX_ROWS_PER_PAGE = 5;
const MAX_BATCH_HISTORY = 30;

const MONTH_NAMES_AR = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو',
    'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نوفمبر', 'دجنبر',
];

type RegisterCategory = 'A' | 'B';
type CategoryFilter = 'ALL' | RegisterCategory;

const normalizeName = (v?: string | null) =>
    String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();

const normalizeCategory = (rawType?: string | null): RegisterCategory | null => {
    const code = String(rawType || 'B').trim().toUpperCase();
    if (!code || code === 'B') return 'B';
    if (code === 'A' || code === 'A1') return 'A';
    return null;
};

const isAllowedRegisterCategory = (rawType?: string | null): boolean =>
    normalizeCategory(rawType) !== null;

const resolveVehicleOrPermit = (item?: TheoryFormData | null): string => {
    const customExt = String(item?.extensionPermitNumber || '').trim();
    return customExt ? customExt.slice(0, 32) : '';
};

const formatNationalRegWrap = (val?: string | null) =>
    String(val || '')
        .trim()
        .replace(/([/-])/g, '$1\u200B');

const formatDateSlash = (val?: string | null) => {
    if (!val) return '';
    const clean = String(val).split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return clean;
};

const parseYearMonth = (rawDate?: string | null): { year: number; month: number } | null => {
    if (!rawDate) return null;
    const clean = String(rawDate).split('T')[0].trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (isoMatch) return { year: Number(isoMatch[1]), month: Number(isoMatch[2]) - 1 };
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return null;
    return { year: parsed.getFullYear(), month: parsed.getMonth() };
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

const inspectResultStatus = (student: any, payload: any, evalResult: any) => {
    const rawValues = [
        student?.sessionPassed,
        student?.session_passed,
        student?.exam_status,
        student?.examStatus,
        student?.result_status,
        student?.resultStatus,
        student?.result,
        student?.status,
        student?.theory_result,
        student?.theory_result_2,
        student?.practical_result,
        student?.practical_result_2,
        payload?.status,
        payload?.result,
        payload?.decision,
        payload?.sessionPassed,
        payload?.theory_result,
        payload?.theory_result_2,
        payload?.practical_result,
        payload?.practical_result_2,
    ]
        .map((v) => String(v || '').trim().toLowerCase())
        .filter(Boolean);

    const sessionLabel = String(evalResult?.sessionLabel || '').trim();
    const hasExplicitPass =
        Boolean(evalResult?.isPassed) ||
        (sessionLabel !== '' && sessionLabel !== 'none') ||
        rawValues.some((v) => v === 'admis' || v.includes('ناجح'));

    const hasExplicitFail =
        rawValues.some(
            (v) =>
                v === 'echoue' ||
                v === 'échoué' ||
                v.includes('راسب') ||
                v.includes('رسوب') ||
                v.includes('fail') ||
                v.includes('ajourn') ||
                v.includes('recal') ||
                v.includes('elimin')
        ) ||
        student?.is_failed === true ||
        student?.failed === true ||
        payload?.passed === false ||
        payload?.is_passed === false ||
        payload?.success === false;

    const isPending = !hasExplicitPass && !hasExplicitFail;
    return { isPending, hasExplicitPass, hasExplicitFail, sessionLabel };
};

const normalizeCandidateFromStudent = (
    student: any,
    resultsSource: any[]
): { candidate: TheoryFormData; isPassed: boolean; isPending: boolean } => {
    const payload = extractExamPayload(student, resultsSource);
    const evalResult = evaluatePassStatus(student, payload);
    const statusInfo = inspectResultStatus(student, payload, evalResult);
    const card = student?.candidate_card && typeof student.candidate_card === 'object' ? student.candidate_card : {};
    const category = normalizeCategory(student?.license_type || student?.licenseType) || 'B';

    const declRef = String(
        student.declaration_number || student.declarationNumber || card.declarationNumber ||
        student.contract_ref || student.contractRef || card.contractRef ||
        student.training_certificate_number || student.trainingCertificateNumber || card.trainingCertificateNumber || ''
    ).trim();

    const webRef = String(
        student.web_reference || student.webReference || card.webReference ||
        student.national_register_number || student.nationalRegisterNumber || card.nationalRegisterNumber ||
        student.dossier_number || student.dossierNumber || card.dossierNumber || ''
    ).trim();

    const extPermit = String(
        card.extensionPermitNumber || student.extension_permit_number || student.extensionPermitNumber || ''
    ).trim();

    const isPassed = Boolean(evalResult.isPassed) || (!statusInfo.hasExplicitFail && statusInfo.hasExplicitPass);
    const sessionLabel = isPassed
        ? (evalResult.sessionLabel && evalResult.sessionLabel !== 'none' ? evalResult.sessionLabel : 'ناجح')
        : statusInfo.isPending
            ? 'قيد الانتظار'
            : 'راسب';

    const examDateRaw = String(
        (payload as any)?.practical_date ||
        (payload as any)?.theory_date ||
        student?.exam2_date ||
        student?.exam_date ||
        card?.exam2Date ||
        card?.exam1Date ||
        ''
    ).split('T')[0].trim();

    const statusDate = isPassed
        ? (evalResult.passedDate || String(student?.sessionPassedDate || examDateRaw || '').split('T')[0].trim())
        : (examDateRaw || String(student?.sessionPassedDate || '').split('T')[0].trim());

    const sortDate =
        statusDate ||
        String(student?.exam_date || student?.registration_date || '').split('T')[0].trim();

    return {
        isPassed,
        isPending: statusInfo.isPending,
        candidate: {
            id: student.id,
            firstName: student.first_name || student.firstName || '',
            lastName: student.last_name || student.lastName || '',
            totalPrice: student.total_price ?? student.totalPrice ?? 0,
            pratiqueNote: student.pratique_note || student.pratiqueNote || '',
            registrationDate: student.registration_date || student.registrationDate || '',
            examDate: student.exam_date || student.examDate || null,
            exam2Date: student.exam2_date || student.exam2Date || card.exam2Date || '',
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
            birthDate: card.birthDate || student.birth_date || student.birthDate || '',
            birthPlace: card.birthPlace || student.birth_place || student.birthPlace || '',
            cin: card.cin || student.cin || '',
            theoryHours: card.theoryHours ?? student.theory_hours ?? student.theoryHours ?? 20,
            practicalHours: card.practicalHours ?? student.practical_hours ?? student.practicalHours ?? 20,
            trainingEndDate: card.trainingEndDate || student.training_end_date || student.trainingEndDate || '',
            nationalRegisterNumber: webRef,
            webReference: webRef,
            dossierNumber: webRef,
            contractRef: declRef,
            declarationNumber: declRef,
            trainingCertificateNumber: declRef,
            extensionPermitNumber: extPermit,
            sessionPassed: sessionLabel,
            sessionPassedDate: statusDate || sortDate,
        },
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

const readStoredCandidates = (key: string): TheoryFormData[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.filter((c) => isAllowedRegisterCategory(c?.licenseType));
        }
    } catch (err) {
        console.error('Error reading confirmed register book rows:', err);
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

export default function RegisterBookPrint({
    isOpen,
    onClose,
    currentCandidate,
    onClearCurrentCandidate,
    agenceId = 'default',
    agenceName = '',
    onConfirmedCountChange,
    students = [],
    examResults = [],
    reportDate,
}: RegisterBookPrintProps) {
    const [mounted, setMounted] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
    const [carryOverNextMonth, setCarryOverNextMonth] = useState(false);
    const [currentPage, setCurrentPage] = useState(0);

    useEffect(() => {
        setMounted(true);
    }, []);

    const currentPath = mounted && typeof window !== 'undefined' ? window.location.pathname : '';
    const sourceAgencyKey = resolveAgencyKey(agenceId, agenceName, currentPath);
    const profile = resolveInstitutionalRegisterProfile(agenceId, agenceName, currentPath);

    const safeAgenceKey = `${sourceAgencyKey}_${profile.registerAgencyKey}`;
    const storageKey = `register_book_confirmed_ab_${safeAgenceKey}`;
    const printedStorageKey = `register_book_printed_ab_${safeAgenceKey}`;
    const sessionRemovedStorageKey = `register_book_session_removed_ab_${safeAgenceKey}`;
    const historyStorageKey = `register_book_history_ab_${safeAgenceKey}`;

    const [confirmedList, setConfirmedList] = useState<TheoryFormData[]>([]);
    const [dismissedAutoKeys, setDismissedAutoKeys] = useState<string[]>([]);
    const [sessionRemovedKeys, setSessionRemovedKeys] = useState<string[]>([]);
    const [batchHistory, setBatchHistory] = useState<PrintedBatchRecord[]>([]);
    const hydratedKeyRef = useRef<string | null>(null);

    const refDate = reportDate || new Date();
    const targetYear = refDate.getFullYear();
    const targetMonth = refDate.getMonth();

    const nextYear = targetMonth === 11 ? targetYear + 1 : targetYear;
    const nextMonth = targetMonth === 11 ? 0 : targetMonth + 1;

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const loaded = readStoredCandidates(storageKey);
        setConfirmedList(loaded);
        setDismissedAutoKeys(readStoredStringArray(printedStorageKey));
        setSessionRemovedKeys(readStoredStringArray(sessionRemovedStorageKey));
        setBatchHistory(readBatchHistory(historyStorageKey));
        setCategoryFilter('ALL');
        setCurrentPage(0);
        hydratedKeyRef.current = storageKey;
        onConfirmedCountChange?.(loaded.length);
    }, [storageKey, printedStorageKey, sessionRemovedStorageKey, historyStorageKey, onConfirmedCountChange]);

    useEffect(() => {
        if (typeof window === 'undefined' || hydratedKeyRef.current !== storageKey) return;
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(confirmedList));
        } catch (err) {
            console.error('Error saving confirmed register book rows:', err);
        }
        onConfirmedCountChange?.(confirmedList.length);
    }, [confirmedList, storageKey, onConfirmedCountChange]);

    useEffect(() => {
        if (typeof window === 'undefined' || hydratedKeyRef.current !== storageKey) return;
        try {
            window.localStorage.setItem(printedStorageKey, JSON.stringify(dismissedAutoKeys));
        } catch (err) {
            console.error('Error saving printed register book keys:', err);
        }
    }, [dismissedAutoKeys, printedStorageKey, storageKey]);

    useEffect(() => {
        if (typeof window === 'undefined' || hydratedKeyRef.current !== storageKey) return;
        try {
            window.localStorage.setItem(sessionRemovedStorageKey, JSON.stringify(sessionRemovedKeys));
        } catch (err) {
            console.error('Error saving session removed register book keys:', err);
        }
    }, [sessionRemovedKeys, sessionRemovedStorageKey, storageKey]);

    const { monthCandidates, nextMonthCandidates } = useMemo(() => {
        if (!Array.isArray(students) || students.length === 0) {
            return { monthCandidates: [] as TheoryFormData[], nextMonthCandidates: [] as TheoryFormData[] };
        }

        const resultsSource =
            Array.isArray(examResults) && examResults.length > 0
                ? examResults
                : (typeof window !== 'undefined' && Array.isArray((window as any).examResults)
                    ? (window as any).examResults
                    : []);

        const currentMonthList: TheoryFormData[] = [];
        const nextMonthList: TheoryFormData[] = [];

        for (const student of students) {
            const cat = normalizeCategory(student?.license_type || student?.licenseType || 'B');
            if (!cat) continue;
            if (cat === 'A' && profile.registerAgencyKey !== 'tazaghine') continue;

            const { candidate, isPending } = normalizeCandidateFromStudent(student, resultsSource);
            if (isPending) continue;

            const effectiveDate = candidate.sessionPassedDate || candidate.registrationDate || '';
            if (!effectiveDate) continue;

            const ym = parseYearMonth(effectiveDate);
            if (!ym) continue;

            const key = getCandidateKey(candidate);
            if (dismissedAutoKeys.includes(key) || sessionRemovedKeys.includes(key)) continue;

            if (ym.year === targetYear && ym.month === targetMonth) {
                currentMonthList.push(candidate);
            } else if (ym.year === nextYear && ym.month === nextMonth) {
                nextMonthList.push(candidate);
            }
        }

        const byDateAsc = (a: TheoryFormData, b: TheoryFormData) =>
            toDateTimestamp(a.sessionPassedDate || a.registrationDate) - toDateTimestamp(b.sessionPassedDate || b.registrationDate);

        currentMonthList.sort(byDateAsc);
        nextMonthList.sort(byDateAsc);

        return { monthCandidates: currentMonthList, nextMonthCandidates: nextMonthList };
    }, [students, examResults, targetYear, targetMonth, nextYear, nextMonth, dismissedAutoKeys, sessionRemovedKeys, profile.registerAgencyKey]);

    const mergedCandidates = useMemo(() => {
        const result: TheoryFormData[] = [];
        const seen = new Set<string>();

        const matchesFilter = (item: TheoryFormData) => {
            const cat = normalizeCategory(item.licenseType);
            if (!cat) return false;
            if (cat === 'A' && profile.registerAgencyKey !== 'tazaghine') return false;
            if (categoryFilter === 'ALL') return true;
            return cat === categoryFilter;
        };

        for (const item of monthCandidates) {
            if (!matchesFilter(item)) continue;
            const k = getCandidateKey(item);
            if (!seen.has(k)) {
                seen.add(k);
                result.push(item);
            }
        }

        for (const confItem of confirmedList) {
            if (!matchesFilter(confItem)) continue;
            const k = getCandidateKey(confItem);
            if (seen.has(k) || dismissedAutoKeys.includes(k) || sessionRemovedKeys.includes(k)) continue;
            const ym = parseYearMonth(confItem.sessionPassedDate || confItem.registrationDate);
            if (ym && ym.year === targetYear && ym.month === targetMonth) {
                seen.add(k);
                result.push(confItem);
            }
        }

        const remainder = result.length % MAX_ROWS_PER_PAGE;
        if (carryOverNextMonth && remainder !== 0) {
            const needed = MAX_ROWS_PER_PAGE - remainder;
            let added = 0;
            for (const nextItem of nextMonthCandidates) {
                if (added >= needed) break;
                if (!matchesFilter(nextItem)) continue;
                const k = getCandidateKey(nextItem);
                if (!seen.has(k)) {
                    seen.add(k);
                    result.push(nextItem);
                    added += 1;
                }
            }
        }

        return result;
    }, [monthCandidates, nextMonthCandidates, confirmedList, dismissedAutoKeys, sessionRemovedKeys, targetYear, targetMonth, categoryFilter, carryOverNextMonth, profile.registerAgencyKey]);

    const pages = useMemo(() => {
        if (mergedCandidates.length === 0) {
            return [Array.from({ length: MAX_ROWS_PER_PAGE }, () => null as TheoryFormData | null)];
        }
        const totalPages = Math.ceil(mergedCandidates.length / MAX_ROWS_PER_PAGE);
        return Array.from({ length: totalPages }, (_, pageIdx) => {
            const slice = mergedCandidates.slice(pageIdx * MAX_ROWS_PER_PAGE, (pageIdx + 1) * MAX_ROWS_PER_PAGE);
            return Array.from({ length: MAX_ROWS_PER_PAGE }, (_, i) => slice[i] || null);
        });
    }, [mergedCandidates]);

    const safeCurrentPage = Math.min(currentPage, Math.max(0, pages.length - 1));
    const currentPageSlots = pages[safeCurrentPage] || Array.from({ length: MAX_ROWS_PER_PAGE }, () => null);

    const handleCloseModal = () => {
        setSessionRemovedKeys([]);
        if (typeof window !== 'undefined') {
            try { window.localStorage.removeItem(sessionRemovedStorageKey); } catch {}
        }
        onClose();
    };

    if (!isOpen) return null;

    const currentCategory = normalizeCategory(currentCandidate?.licenseType);
    const currentKey = getCandidateKey(currentCandidate);
    const canConfirmCurrent = Boolean(
        currentCandidate &&
        currentCategory &&
        !(currentCategory === 'A' && profile.registerAgencyKey !== 'tazaghine') &&
        (categoryFilter === 'ALL' || currentCategory === categoryFilter) &&
        !mergedCandidates.some((c) => getCandidateKey(c) === currentKey)
    );

    const handleConfirmCandidate = () => {
        if (!canConfirmCurrent || !currentCandidate || !currentCategory) return;
        setConfirmedList((prev) => {
            const exists = prev.some((c) => getCandidateKey(c) === currentKey);
            if (exists) return prev;
            const next = [...prev, { ...currentCandidate, licenseType: currentCategory }];
            try { window.localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
            return next;
        });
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

        const keysToRestore = targetRecord.items.map((item) => getCandidateKey(item)).filter(Boolean);
        setDismissedAutoKeys((prev) => prev.filter((k) => !keysToRestore.includes(k)));
        setSessionRemovedKeys((prev) => prev.filter((k) => !keysToRestore.includes(k)));
        setConfirmedList((prev) => {
            const map = new Map<string, TheoryFormData>();
            for (const item of [...prev, ...targetRecord.items]) {
                const k = getCandidateKey(item);
                if (k) map.set(k, item);
            }
            const next = Array.from(map.values());
            try { window.localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
            return next;
        });
        setCurrentPage(0);
    };

    const handlePrint = () => {
        const allPrintedItems = mergedCandidates.map((item) => ({ ...item }));
        const keysToArchive = allPrintedItems.map((item) => getCandidateKey(item)).filter(Boolean);

        window.print();

        if (allPrintedItems.length > 0) {
            const newRecord: PrintedBatchRecord = {
                id: `${Date.now()}`,
                agencyKey: safeAgenceKey,
                year: targetYear,
                month: targetMonth,
                printedAt: new Date().toISOString(),
                items: allPrintedItems,
            };

            const nextHistory = [newRecord, ...batchHistory].slice(0, MAX_BATCH_HISTORY);
            setBatchHistory(nextHistory);
            setDismissedAutoKeys((prev) => Array.from(new Set([...prev, ...keysToArchive])));
            setConfirmedList([]);
            setSessionRemovedKeys([]);
            setCurrentPage(0);

            try {
                window.localStorage.setItem(historyStorageKey, JSON.stringify(nextHistory));
                window.localStorage.removeItem(storageKey);
                window.localStorage.removeItem(sessionRemovedStorageKey);
            } catch {}
            onConfirmedCountChange?.(0);
        }
    };

    const handleClearSlot = (item: TheoryFormData | null) => {
        if (!item) return;
        const key = getCandidateKey(item);
        if (key) setSessionRemovedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));

        setConfirmedList((prev) => {
            const next = prev.filter((entry) => getCandidateKey(entry) !== key);
            try { window.localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
            return next;
        });

        if (getCandidateKey(currentCandidate) === key) onClearCurrentCandidate?.();
    };

    const renderEntryRow = (item: TheoryFormData | null, index: number) => {
        const fullName = item ? `${item.firstName || ''} ${item.lastName || ''}`.trim() : '';
        const category: RegisterCategory | '' = item ? (normalizeCategory(item.licenseType) || 'B') : '';
        const hours = item?.theoryHours ?? 20;

        const unifiedNationalReg = item?.webReference || item?.nationalRegisterNumber || item?.dossierNumber || '';
        const unifiedContractRef = item?.contractRef || item?.declarationNumber || item?.trainingCertificateNumber || '';
        const vehicleOrPermit = item ? resolveVehicleOrPermit(item) : '';

        const rawStatus = String(item?.sessionPassed || '').trim();
        const isFailed = rawStatus === 'راسب' || rawStatus.includes('راسب');
        const statusText = item ? (isFailed ? 'راسب' : rawStatus || 'ناجح') : '';
        const statusDateText = item ? formatDateSlash(item?.sessionPassedDate || item?.examDate) : '';

        return (
            <div
                key={item?.id ? `${item.id}-${index}` : `empty-slot-${index}`}
                className="register-row grid grid-cols-12 border-b-[2px] last:border-b-0 border-slate-950 bg-white text-slate-950"
            >
                <div className="col-span-9 px-4 py-2 space-y-1 text-[13px] sm:text-[13.5px] font-bold leading-snug">
                    <div className="flex items-baseline gap-2">
                        <span className="shrink-0">الاسم الشخصي والعائلي:</span>
                        <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1.5 min-h-[18px]">{fullName}</span>
                    </div>

                    <div className="grid grid-cols-12 gap-3 items-baseline">
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">تاريخ الازدياد:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">{formatDateSlash(item?.birthDate)}</span>
                        </div>
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">مكان الازدياد:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">{item?.birthPlace || ''}</span>
                        </div>
                    </div>

                    <div className="flex items-baseline gap-2">
                        <span className="shrink-0">رقم بطاقة التعريف الوطنية:</span>
                        <span className="flex-1 font-black uppercase border-b border-dotted border-slate-800 px-1.5 min-h-[18px]">{item?.cin || ''}</span>
                    </div>

                    <div className="grid grid-cols-12 gap-3 items-baseline">
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">تاريخ بداية التكوين:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">{formatDateSlash(item?.registrationDate)}</span>
                        </div>
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">تاريخ نهاية التكوين:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">{formatDateSlash(item?.trainingEndDate)}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-baseline">
                        <div className="col-span-7 flex items-baseline gap-1.5 min-w-0">
                            <span className="shrink-0">رقم التسجيل الوطني:</span>
                            <span
                                className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px] text-[11.5px] sm:text-[12px] leading-[1.2] break-words whitespace-normal"
                                dir="ltr"
                                title={unifiedNationalReg}
                            >
                                {formatNationalRegWrap(unifiedNationalReg)}
                            </span>
                        </div>
                        <div className="col-span-2 flex items-baseline gap-0.5">
                            <span className="shrink-0 text-[12px]">الصنف:</span>
                            <span className="flex-1 font-black text-center border-b border-dotted border-slate-800 px-0.5 min-h-[18px]">{category}</span>
                        </div>
                        <div className="col-span-3 flex items-baseline gap-0.5 justify-end">
                            <span className="shrink-0 text-[12px]">عدد الساعات:</span>
                            <span className="w-8 font-black text-center border-b border-dotted border-slate-800 px-0.5 min-h-[18px]">{item ? hours : ''}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-baseline">
                        <div className="col-span-5 flex items-baseline gap-1 min-w-0">
                            <span className="shrink-0 text-[12px]">رقم وتاريخ عقد التكوين:</span>
                            <span
                                className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px] text-[12px] whitespace-nowrap"
                                dir="ltr"
                                title={unifiedContractRef}
                            >
                                {unifiedContractRef}
                            </span>
                        </div>
                        <div className="col-span-7 flex items-baseline gap-1 min-w-0">
                            <span className="shrink-0 text-[11.5px]">رخصة السياقة رقم ( في حالة التمديد):</span>
                            <span
                                className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px] text-[11.5px] whitespace-nowrap"
                                dir="ltr"
                                title={vehicleOrPermit}
                            >
                                {vehicleOrPermit}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-12 gap-3 items-baseline">
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">ناجح في الدورة:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">{statusText}</span>
                        </div>
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">بتاريخ:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">{statusDateText}</span>
                        </div>
                    </div>
                </div>

                <div className="col-span-3 border-r-[2px] border-slate-950 p-2.5 flex flex-col justify-between items-center bg-white">
                    <div className="w-full flex-1 border-[1.5px] border-slate-950 rounded-2xl flex items-center justify-center text-xs font-black text-slate-900">
                        صورة
                    </div>
                    {item && (
                        <button
                            type="button"
                            onClick={() => handleClearSlot(item)}
                            className="no-print mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-black text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="إزالة معلومات المترشح من السجل"
                        >
                            <Trash2 size={12} />
                            <span>إزالة</span>
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const renderPageFrame = (pageSlots: Array<TheoryFormData | null>, pageIndex: number) => (
        <div
            key={`register-page-${pageIndex}`}
            className="register-book-frame border-[2px] border-slate-950 bg-white flex flex-col justify-between"
            dir="rtl"
        >
            {pageSlots.map((item, idx) => renderEntryRow(item, idx))}
        </div>
    );

    return (
        <>
            <div className="fixed inset-0 z-[500] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto" dir="rtl">
                <div className="bg-white w-full max-w-[880px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[95vh] flex flex-col">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs sm:text-sm font-black text-slate-800">
                                سجل المؤسسة — {profile.label} — {MONTH_NAMES_AR[targetMonth]} {targetYear} ({mergedCandidates.length} مترشح / {pages.length} صفحة)
                            </span>
                            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
                                {(['ALL', 'A', 'B'] as const).map((f) => (
                                    <button
                                        key={f}
                                        type="button"
                                        onClick={() => {
                                            setCategoryFilter(f);
                                            setCurrentPage(0);
                                        }}
                                        className={`px-2 py-0.5 rounded text-[11px] font-black cursor-pointer ${
                                            categoryFilter === f ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                                        }`}
                                    >
                                        {f === 'ALL' ? 'A+B' : f}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setCarryOverNextMonth((v) => !v);
                                    setCurrentPage(0);
                                }}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                                    carryOverNextMonth
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                                title="إكمال الصفحة الأخيرة بمرشحي الشهر الموالي"
                            >
                                <Layers size={12} />
                                <span>تكميل من {MONTH_NAMES_AR[nextMonth]}</span>
                            </button>
                        </div>

                        <div className="flex items-center gap-2">
                            {pages.length > 1 && (
                                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl px-2 py-1 text-xs font-black">
                                    <button
                                        type="button"
                                        disabled={safeCurrentPage === 0}
                                        onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                                        className="px-1.5 disabled:opacity-40 cursor-pointer"
                                    >
                                        ‹
                                    </button>
                                    <span>{safeCurrentPage + 1}/{pages.length}</span>
                                    <button
                                        type="button"
                                        disabled={safeCurrentPage >= pages.length - 1}
                                        onClick={() => setCurrentPage((p) => Math.min(pages.length - 1, p + 1))}
                                        className="px-1.5 disabled:opacity-40 cursor-pointer"
                                    >
                                        ›
                                    </button>
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={handleRestorePreviousBatch}
                                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                                title="استرجاع النسخة السابقة المحفوظة"
                            >
                                <RotateCcw size={14} />
                                <span>النسخة السابقة</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmCandidate}
                                disabled={!canConfirmCurrent}
                                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 ${
                                    canConfirmCurrent
                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                }`}
                            >
                                <Check size={15} />
                                <span>تأكيد</span>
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
                        <div className="w-full max-w-[196mm]">
                            {renderPageFrame(currentPageSlots, safeCurrentPage)}
                        </div>
                    </div>
                </div>
            </div>

            {mounted && createPortal(
                <div className="register-book-print-portal" dir="rtl">
                    {pages.map((pageSlots, idx) => (
                        <div key={`print-page-${idx}`} className="register-book-print-page">
                            {renderPageFrame(pageSlots, idx)}
                        </div>
                    ))}
                </div>,
                document.body
            )}

            <style jsx global>{`
                .register-book-print-portal { display: none; }
                @media print {
                    @page { size: A4 portrait; margin: 6mm; }
                    html, body {
                        width: 198mm !important;
                        margin: 0 !important; padding: 0 !important; background: #ffffff !important;
                    }
                    body > *:not(.register-book-print-portal) { display: none !important; }
                    .register-book-print-portal {
                        display: block !important; position: static !important;
                        width: 198mm !important;
                        margin: 0 !important; padding: 0 !important; background: #ffffff !important;
                    }
                    .register-book-print-page {
                        width: 198mm !important; height: 285mm !important;
                        box-sizing: border-box !important;
                        page-break-after: always !important; break-after: page !important;
                        page-break-inside: avoid !important; break-inside: avoid !important;
                    }
                    .register-book-print-page:last-child {
                        page-break-after: auto !important; break-after: auto !important;
                    }
                    .register-book-frame {
                        width: 198mm !important; height: 285mm !important;
                        box-sizing: border-box !important;
                    }
                    .register-row { flex: 1 1 0% !important; }
                    .no-print { display: none !important; }
                }
            `}</style>
        </>
    );
}