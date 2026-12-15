'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, Trash2, Check, RotateCcw } from 'lucide-react';
import { FormData as TheoryFormData } from './TheorieForm';
import { ExamResult } from '@/types/dashboard';

interface RegisterBookPrintProps {
    isOpen: boolean;
    onClose: () => void;
    currentCandidate?: TheoryFormData;
    onClearCurrentCandidate?: () => void;
    agenceId?: string;
    onConfirmedCountChange?: (count: number) => void;
    students?: any[];
    examResults?: Partial<ExamResult>[];
    reportDate?: Date;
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

    const sessionLabel = passT1 && passP1 ? 'الدورة 01' : 'الدورة 02';

    const rawSuccessDate = (result as any).success_date;
    const passedDate = rawSuccessDate ? String(rawSuccessDate).split('T')[0].trim() : '';

    return { isPassed: true, sessionLabel, passedDate };
};

const normalizeCandidateFromStudent = (
    student: any,
    result?: Partial<ExamResult>
): TheoryFormData => {
    const passedInfo = getPassedSessionInfo(student, result);
    const card =
        student?.candidate_card && typeof student.candidate_card === 'object'
            ? student.candidate_card
            : {};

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

    const resolvedPassedDate =
        passedInfo.passedDate ||
        (student?.sessionPassedDate ? String(student.sessionPassedDate).split('T')[0].trim() : '');

    const resolvedSessionPassed =
        passedInfo.sessionLabel ||
        (student?.sessionPassed ? String(student.sessionPassed).trim() : '');

    return {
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
        licenseType: 'B',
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
        extensionPermitNumber:
            card.extensionPermitNumber ||
            student.extension_permit_number ||
            student.extensionPermitNumber ||
            '',
        sessionPassed: resolvedSessionPassed,
        sessionPassedDate: resolvedPassedDate,
    };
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

const isItemInSelectedMonth = (
    item: TheoryFormData | null | undefined,
    targetYear: number,
    targetMonth: number
) => {
    if (!item) return false;
    if (!isCategoryB(item.licenseType)) return false;
    const rawDate = item.sessionPassedDate;
    const ym = parseYearMonth(rawDate);
    if (!ym) return false;
    return ym.year === targetYear && ym.month === targetMonth;
};

const readStoredCandidates = (key: string): TheoryFormData[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.filter((c) => isCategoryB(c?.licenseType)).slice(0, MAX_ROWS_PER_PAGE);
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

export default function RegisterBookPrint({
    isOpen,
    onClose,
    currentCandidate,
    onClearCurrentCandidate,
    agenceId = 'default',
    onConfirmedCountChange,
    students = [],
    examResults = [],
    reportDate,
}: RegisterBookPrintProps) {
    const safeAgenceId = agenceId && String(agenceId).trim() !== '' ? String(agenceId) : 'default';
    const storageKey = `register_book_confirmed_b_${safeAgenceId}`;
    const printedStorageKey = `register_book_printed_b_${safeAgenceId}`;
    const sessionRemovedStorageKey = `register_book_session_removed_b_${safeAgenceId}`;
    const lastPrintedBatchKey = `register_book_last_batch_b_${safeAgenceId}`;

    const [mounted, setMounted] = useState(false);
    const [confirmedList, setConfirmedList] = useState<TheoryFormData[]>(() =>
        readStoredCandidates(storageKey)
    );
    const [dismissedAutoKeys, setDismissedAutoKeys] = useState<string[]>(() =>
        readStoredStringArray(printedStorageKey)
    );
    const [sessionRemovedKeys, setSessionRemovedKeys] = useState<string[]>([]);
    const [lastPrintedBatch, setLastPrintedBatch] = useState<TheoryFormData[]>(() =>
        readStoredCandidates(lastPrintedBatchKey)
    );
    const hydratedKeyRef = useRef<string | null>(null);

    const refDate = reportDate || new Date();
    const targetYear = refDate.getFullYear();
    const targetMonth = refDate.getMonth();

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const loaded = readStoredCandidates(storageKey);
        setConfirmedList(loaded);
        setLastPrintedBatch(readStoredCandidates(lastPrintedBatchKey));
        setDismissedAutoKeys(readStoredStringArray(printedStorageKey));
        setSessionRemovedKeys(readStoredStringArray(sessionRemovedStorageKey));
        hydratedKeyRef.current = storageKey;
        onConfirmedCountChange?.(loaded.length);
    }, [storageKey, printedStorageKey, sessionRemovedStorageKey, lastPrintedBatchKey, onConfirmedCountChange]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (hydratedKeyRef.current !== storageKey) return;
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(confirmedList));
        } catch (err) {
            console.error('Error saving confirmed register book rows:', err);
        }
        onConfirmedCountChange?.(confirmedList.length);
    }, [confirmedList, storageKey, onConfirmedCountChange]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (hydratedKeyRef.current !== storageKey) return;
        try {
            window.localStorage.setItem(printedStorageKey, JSON.stringify(dismissedAutoKeys));
        } catch (err) {
            console.error('Error saving printed register book keys:', err);
        }
    }, [dismissedAutoKeys, printedStorageKey, storageKey]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (hydratedKeyRef.current !== storageKey) return;
        try {
            window.localStorage.setItem(sessionRemovedStorageKey, JSON.stringify(sessionRemovedKeys));
        } catch (err) {
            console.error('Error saving session removed register book keys:', err);
        }
    }, [sessionRemovedKeys, sessionRemovedStorageKey, storageKey]);

    const { autoPassedCandidates, allPassedMonthKeys } = useMemo(() => {
        const monthPassedSet = new Set<string>();
        if (!Array.isArray(students) || students.length === 0) {
            return { autoPassedCandidates: [] as TheoryFormData[], allPassedMonthKeys: monthPassedSet };
        }

        const resultsSource =
            Array.isArray(examResults) && examResults.length > 0
                ? examResults
                : (typeof window !== 'undefined' && Array.isArray((window as any).examResults)
                    ? (window as any).examResults
                    : []);

        const list: TheoryFormData[] = [];
        for (const student of students) {
            const rawLicense = student?.license_type || student?.licenseType || 'B';
            if (!isCategoryB(rawLicense)) continue;

            const fullName = `${student.first_name || student.firstName || ''} ${student.last_name || student.lastName || ''}`
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();

            const matchedResult = resultsSource.find((r: any) => {
                const sameId = student.id && r.student_id && String(r.student_id) === String(student.id);
                const rName = String(r.student_name || r.studentName || '')
                    .replace(/\s+/g, ' ')
                    .trim()
                    .toLowerCase();
                return sameId || (fullName && rName === fullName);
            });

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

            const candidate = normalizeCandidateFromStudent(student, matchedResult);
            if (!candidate.sessionPassedDate) {
                candidate.sessionPassedDate = effectivePassedDate;
            }
            if (!candidate.sessionPassed) {
                candidate.sessionPassed = passedInfo.sessionLabel || String(student?.sessionPassed || 'الدورة 01');
            }

            const key = getCandidateKey(candidate);
            monthPassedSet.add(key);

            if (!dismissedAutoKeys.includes(key) && !sessionRemovedKeys.includes(key)) {
                list.push(candidate);
            }
        }

        list.sort((a, b) => toPassedTimestamp(b.sessionPassedDate) - toPassedTimestamp(a.sessionPassedDate));

        return {
            autoPassedCandidates: list.slice(0, MAX_ROWS_PER_PAGE),
            allPassedMonthKeys: monthPassedSet,
        };
    }, [students, examResults, targetYear, targetMonth, dismissedAutoKeys, sessionRemovedKeys]);

    const mergedActiveList = useMemo(() => {
        const result: Array<{ item: TheoryFormData; isConfirmed: boolean; confirmedIdx: number | null }> = [];
        const seen = new Set<string>();

        for (const autoItem of autoPassedCandidates) {
            if (result.length >= MAX_ROWS_PER_PAGE) break;
            if (!isCategoryB(autoItem.licenseType)) continue;
            const k = getCandidateKey(autoItem);
            if (!seen.has(k) && !dismissedAutoKeys.includes(k) && !sessionRemovedKeys.includes(k)) {
                seen.add(k);
                result.push({ item: autoItem, isConfirmed: true, confirmedIdx: null });
            }
        }

        confirmedList.forEach((confItem, idx) => {
            if (result.length >= MAX_ROWS_PER_PAGE) return;
            if (!isCategoryB(confItem.licenseType)) return;
            const k = getCandidateKey(confItem);
            if (
                !seen.has(k) &&
                !dismissedAutoKeys.includes(k) &&
                !sessionRemovedKeys.includes(k) &&
                (allPassedMonthKeys.has(k) || isItemInSelectedMonth(confItem, targetYear, targetMonth))
            ) {
                seen.add(k);
                result.push({ item: confItem, isConfirmed: true, confirmedIdx: idx });
            }
        });

        result.sort(
            (a, b) => toPassedTimestamp(b.item.sessionPassedDate) - toPassedTimestamp(a.item.sessionPassedDate)
        );

        return result.slice(0, MAX_ROWS_PER_PAGE);
    }, [
        autoPassedCandidates,
        confirmedList,
        dismissedAutoKeys,
        sessionRemovedKeys,
        allPassedMonthKeys,
        targetYear,
        targetMonth,
    ]);

    const handleCloseModal = () => {
        setSessionRemovedKeys([]);
        if (typeof window !== 'undefined') {
            try {
                window.localStorage.removeItem(sessionRemovedStorageKey);
            } catch (err) {
                console.error('Error clearing session removed keys on close:', err);
            }
        }
        onClose();
    };

    if (!isOpen) return null;

    const currentKey = getCandidateKey(currentCandidate);
    const isCurrentValidMonthPassed = Boolean(
        currentCandidate &&
        isCategoryB(currentCandidate.licenseType) &&
        (allPassedMonthKeys.has(currentKey) || isItemInSelectedMonth(currentCandidate, targetYear, targetMonth)) &&
        !dismissedAutoKeys.includes(currentKey) &&
        !sessionRemovedKeys.includes(currentKey)
    );

    const isCurrentAlreadyPresent = isCurrentValidMonthPassed
        ? mergedActiveList.some((entry) => getCandidateKey(entry.item) === currentKey)
        : false;

    const previewCandidate =
        isCurrentValidMonthPassed &&
        !isCurrentAlreadyPresent &&
        mergedActiveList.length < MAX_ROWS_PER_PAGE
            ? currentCandidate!
            : null;

    const slots: Array<{
        item: TheoryFormData | null;
        isConfirmed: boolean;
        confirmedIdx: number | null;
    }> = Array.from({ length: MAX_ROWS_PER_PAGE }, (_, idx) => {
        if (idx < mergedActiveList.length) {
            return mergedActiveList[idx];
        }
        if (idx === mergedActiveList.length && previewCandidate) {
            return { item: previewCandidate, isConfirmed: false, confirmedIdx: null };
        }
        return { item: null, isConfirmed: false, confirmedIdx: null };
    });

    const handleConfirmCandidate = () => {
        if (!previewCandidate || !isCategoryB(previewCandidate.licenseType)) return;
        setConfirmedList((prev) => {
            if (prev.length >= MAX_ROWS_PER_PAGE) return prev;
            const exists = prev.some((c) => getCandidateKey(c) === getCandidateKey(previewCandidate));
            if (exists) return prev;
            const next = [...prev, { ...previewCandidate, licenseType: 'B' }]
                .sort((a, b) => toPassedTimestamp(b.sessionPassedDate) - toPassedTimestamp(a.sessionPassedDate))
                .slice(0, MAX_ROWS_PER_PAGE);
            try {
                window.localStorage.setItem(storageKey, JSON.stringify(next));
            } catch (err) {
                console.error('Error persisting confirmed candidate:', err);
            }
            return next;
        });
    };

    const handleRestorePreviousBatch = () => {
        const storedBatch =
            lastPrintedBatch.length > 0
                ? lastPrintedBatch
                : readStoredCandidates(lastPrintedBatchKey);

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
        const restoredSlice = [...validBatch]
            .sort((a, b) => toPassedTimestamp(b.sessionPassedDate) - toPassedTimestamp(a.sessionPassedDate))
            .slice(0, MAX_ROWS_PER_PAGE);

        setDismissedAutoKeys((prev) => prev.filter((k) => !batchKeys.includes(k)));
        setSessionRemovedKeys((prev) => prev.filter((k) => !batchKeys.includes(k)));
        setConfirmedList(restoredSlice);

        try {
            window.localStorage.setItem(storageKey, JSON.stringify(restoredSlice));
            window.localStorage.removeItem(sessionRemovedStorageKey);
        } catch (err) {
            console.error('Error restoring previous printed batch:', err);
        }
        onConfirmedCountChange?.(restoredSlice.length);
    };

    const handlePrint = () => {
        const shouldResetAfterPrint = mergedActiveList.length >= MAX_ROWS_PER_PAGE;
        const printedBatchItems = mergedActiveList.map((entry) => ({ ...entry.item })).slice(0, MAX_ROWS_PER_PAGE);
        const keysToArchive = printedBatchItems.map((entry) => getCandidateKey(entry)).filter(Boolean);

        window.print();

        if (shouldResetAfterPrint) {
            setLastPrintedBatch(printedBatchItems);
            setDismissedAutoKeys((prev) => Array.from(new Set([...prev, ...keysToArchive])));
            setConfirmedList([]);
            setSessionRemovedKeys([]);
            try {
                window.localStorage.setItem(lastPrintedBatchKey, JSON.stringify(printedBatchItems));
                window.localStorage.removeItem(storageKey);
                window.localStorage.removeItem(sessionRemovedStorageKey);
            } catch (err) {
                console.error('Error resetting register book after printing 5/5:', err);
            }
            onConfirmedCountChange?.(0);
        }
    };

    const handleClearSlot = (slot: {
        item: TheoryFormData | null;
        isConfirmed: boolean;
        confirmedIdx: number | null;
    }) => {
        if (!slot.item) return;

        const key = getCandidateKey(slot.item);
        if (key) {
            setSessionRemovedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
        }

        setConfirmedList((prev) => {
            const next = prev.filter((entry, i) => {
                if (slot.isConfirmed && slot.confirmedIdx !== null) {
                    return i !== slot.confirmedIdx;
                }
                return getCandidateKey(entry) !== key;
            });
            try {
                window.localStorage.setItem(storageKey, JSON.stringify(next));
            } catch (err) {
                console.error('Error updating storage after remove:', err);
            }
            return next;
        });

        if (getCandidateKey(currentCandidate) === key) {
            onClearCurrentCandidate?.();
        }
    };

    const renderEntryRow = (
        slot: { item: TheoryFormData | null; isConfirmed: boolean; confirmedIdx: number | null },
        index: number
    ) => {
        const { item } = slot;
        const fullName = item
            ? `${item.firstName || ''} ${item.lastName || ''}`.trim()
            : '';
        const category = item ? 'B' : '';
        const hours = item?.theoryHours ?? 20;

        const unifiedNationalReg =
            item?.nationalRegisterNumber || item?.webReference || item?.dossierNumber || '';
        const unifiedContractRef =
            item?.contractRef || item?.declarationNumber || item?.trainingCertificateNumber || '';

        return (
            <div
                key={item?.id ? `${item.id}-${index}` : `empty-slot-${index}`}
                className="register-row grid grid-cols-12 border-b-[2px] last:border-b-0 border-slate-950 bg-white text-slate-950"
            >
                <div className="col-span-9 px-4 py-2 space-y-1 text-[13px] sm:text-[13.5px] font-bold leading-snug">
                    <div className="flex items-baseline gap-2">
                        <span className="shrink-0">الاسم الشخصي والعائلي:</span>
                        <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1.5 min-h-[18px]">
                            {fullName}
                        </span>
                    </div>

                    <div className="grid grid-cols-12 gap-3 items-baseline">
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">تاريخ الازدياد:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {formatDateSlash(item?.birthDate)}
                            </span>
                        </div>
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">مكان الازدياد:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {item?.birthPlace || ''}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-baseline gap-2">
                        <span className="shrink-0">رقم بطاقة التعريف الوطنية:</span>
                        <span className="flex-1 font-black uppercase border-b border-dotted border-slate-800 px-1.5 min-h-[18px]">
                            {item?.cin || ''}
                        </span>
                    </div>

                    <div className="grid grid-cols-12 gap-3 items-baseline">
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">تاريخ بداية التكوين:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {formatDateSlash(item?.registrationDate)}
                            </span>
                        </div>
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">تاريخ نهاية التكوين:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {formatDateSlash(item?.trainingEndDate)}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-baseline">
                        <div className="col-span-5 flex items-baseline gap-1.5">
                            <span className="shrink-0">رقم التسجيل الوطني:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {unifiedNationalReg}
                            </span>
                        </div>
                        <div className="col-span-3 flex items-baseline gap-1">
                            <span className="shrink-0">الصنف:</span>
                            <span className="flex-1 font-black text-center border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {category}
                            </span>
                        </div>
                        <div className="col-span-4 flex items-baseline gap-1">
                            <span className="shrink-0">عدد الساعات:</span>
                            <span className="w-10 font-black text-center border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {item ? hours : ''}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-12 gap-3 items-baseline">
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">رقم وتاريخ عقد التكوين:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {unifiedContractRef}
                            </span>
                        </div>
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">رخصة السياقة رقم (في حالة التمديد):</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {item?.extensionPermitNumber || ''}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-12 gap-3 items-baseline">
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">ناجح في الدورة:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {item?.sessionPassed || ''}
                            </span>
                        </div>
                        <div className="col-span-6 flex items-baseline gap-1.5">
                            <span className="shrink-0">بتاريخ:</span>
                            <span className="flex-1 font-black border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {formatDateSlash(item?.sessionPassedDate)}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="col-span-3 border-r-[2px] border-slate-950 p-2.5 flex flex-col justify-between items-center bg-white">
                    <div className="w-full flex-1 border-[1.5px] border-slate-950 flex items-center justify-center text-xs font-black text-slate-900">
                        صورة
                    </div>
                    {item && (
                        <button
                            type="button"
                            onClick={() => handleClearSlot(slot)}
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

    const renderRegisterPage = () => (
        <div className="register-book-frame border-[2px] border-slate-950 bg-white flex flex-col justify-between" dir="rtl">
            {slots.map((slot, idx) => renderEntryRow(slot, idx))}
        </div>
    );

    return (
        <>
            <div className="fixed inset-0 z-[500] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto" dir="rtl">
                <div className="bg-white w-full max-w-[840px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[95vh] flex flex-col">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-black text-slate-800">
                                سجل المؤسسة — صنف B ({MONTH_NAMES_AR[targetMonth]} {targetYear}) — A4 ({mergedActiveList.length}/{MAX_ROWS_PER_PAGE})
                            </span>
                        </div>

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
                                onClick={handleConfirmCandidate}
                                disabled={!previewCandidate}
                                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors ${
                                    previewCandidate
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
                        <div className="w-full max-w-[196mm]">
                            {renderRegisterPage()}
                        </div>
                    </div>
                </div>
            </div>

            {mounted && createPortal(
                <div className="register-book-print-portal" dir="rtl">
                    <div className="register-book-print-page">
                        {renderRegisterPage()}
                    </div>
                </div>,
                document.body
            )}

            <style jsx global>{`
                .register-book-print-portal {
                    display: none;
                }

                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 6mm;
                    }

                    html, body {
                        width: 198mm !important;
                        height: 285mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    body > *:not(.register-book-print-portal) {
                        display: none !important;
                    }

                    .register-book-print-portal {
                        display: block !important;
                        position: static !important;
                        width: 198mm !important;
                        height: 285mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }

                    .register-book-print-page {
                        width: 198mm !important;
                        height: 285mm !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                        page-break-after: avoid !important;
                        break-after: avoid !important;
                    }

                    .register-book-frame {
                        width: 198mm !important;
                        height: 285mm !important;
                        box-sizing: border-box !important;
                    }

                    .register-row {
                        flex: 1 1 0% !important;
                    }

                    .no-print {
                        display: none !important;
                    }
                }
            `}</style>
        </>
    );
}