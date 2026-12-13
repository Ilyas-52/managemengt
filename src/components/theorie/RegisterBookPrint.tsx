'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, Trash2, Check } from 'lucide-react';
import { FormData as TheoryFormData } from './TheorieForm';

interface RegisterBookPrintProps {
    isOpen: boolean;
    onClose: () => void;
    currentCandidate?: TheoryFormData;
    onClearCurrentCandidate?: () => void;
    agenceId?: string;
    onConfirmedCountChange?: (count: number) => void;
}

const MAX_ROWS_PER_PAGE = 5;

const formatDateSlash = (val?: string | null) => {
    if (!val) return '';
    const clean = String(val).split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return clean;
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

const hasCandidateData = (item?: TheoryFormData | null) => {
    if (!item) return false;
    return Boolean(
        (item.firstName || '').trim() ||
        (item.lastName || '').trim() ||
        (item.cin || '').trim()
    );
};

const readStoredCandidates = (key: string): TheoryFormData[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.slice(0, MAX_ROWS_PER_PAGE);
        }
    } catch (err) {
        console.error('Error reading confirmed register book rows:', err);
    }
    return [];
};

export default function RegisterBookPrint({
    isOpen,
    onClose,
    currentCandidate,
    onClearCurrentCandidate,
    agenceId = 'default',
    onConfirmedCountChange,
}: RegisterBookPrintProps) {
    const safeAgenceId = agenceId && String(agenceId).trim() !== '' ? String(agenceId) : 'default';
    const storageKey = `register_book_confirmed_${safeAgenceId}`;

    const [mounted, setMounted] = useState(false);
    const [confirmedList, setConfirmedList] = useState<TheoryFormData[]>(() =>
        readStoredCandidates(storageKey)
    );
    const hydratedKeyRef = useRef<string | null>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const loaded = readStoredCandidates(storageKey);
        setConfirmedList(loaded);
        hydratedKeyRef.current = storageKey;
        onConfirmedCountChange?.(loaded.length);
    }, [storageKey, onConfirmedCountChange]);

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

    if (!isOpen) return null;

    const currentKey = getCandidateKey(currentCandidate);
    const isCurrentAlreadyConfirmed = hasCandidateData(currentCandidate)
        ? confirmedList.some((c) => getCandidateKey(c) === currentKey)
        : false;

    const previewCandidate =
        hasCandidateData(currentCandidate) &&
        !isCurrentAlreadyConfirmed &&
        confirmedList.length < MAX_ROWS_PER_PAGE
            ? currentCandidate!
            : null;

    const slots: Array<{
        item: TheoryFormData | null;
        isConfirmed: boolean;
        confirmedIdx: number | null;
    }> = Array.from({ length: MAX_ROWS_PER_PAGE }, (_, idx) => {
        if (idx < confirmedList.length) {
            return { item: confirmedList[idx], isConfirmed: true, confirmedIdx: idx };
        }
        if (idx === confirmedList.length && previewCandidate) {
            return { item: previewCandidate, isConfirmed: false, confirmedIdx: null };
        }
        return { item: null, isConfirmed: false, confirmedIdx: null };
    });

    const handleConfirmCandidate = () => {
        if (!previewCandidate) return;
        setConfirmedList((prev) => {
            if (prev.length >= MAX_ROWS_PER_PAGE) return prev;
            const exists = prev.some((c) => getCandidateKey(c) === getCandidateKey(previewCandidate));
            if (exists) return prev;
            const next = [...prev, { ...previewCandidate }];
            try {
                window.localStorage.setItem(storageKey, JSON.stringify(next));
            } catch (err) {
                console.error('Error persisting confirmed candidate:', err);
            }
            return next;
        });
    };

    const handlePrint = () => {
        window.print();
    };

    const handleClearSlot = (slot: {
        item: TheoryFormData | null;
        isConfirmed: boolean;
        confirmedIdx: number | null;
    }) => {
        if (!slot.item) return;

        if (slot.isConfirmed && slot.confirmedIdx !== null) {
            setConfirmedList((prev) => {
                const next = prev.filter((_, i) => i !== slot.confirmedIdx);
                try {
                    window.localStorage.setItem(storageKey, JSON.stringify(next));
                } catch (err) {
                    console.error('Error updating storage after remove:', err);
                }
                return next;
            });
            return;
        }

        onClearCurrentCandidate?.();
    };

    const renderEntryRow = (
        slot: { item: TheoryFormData | null; isConfirmed: boolean; confirmedIdx: number | null },
        index: number
    ) => {
        const { item } = slot;
        const fullName = item
            ? `${item.firstName || ''} ${item.lastName || ''}`.trim()
            : '';
        const category = item?.licenseType || 'B';
        const hours = item?.theoryHours ?? 20;

        return (
            <div
                key={item?.id ? `${item.id}-${index}` : `empty-slot-${index}`}
                className="register-row grid grid-cols-12 border-b-[2px] last:border-b-0 border-slate-950 bg-white text-slate-950"
            >
                {/* المعلومات على اليسار */}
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
                                {item?.nationalRegisterNumber || ''}
                            </span>
                        </div>
                        <div className="col-span-3 flex items-baseline gap-1">
                            <span className="shrink-0">الصنف:</span>
                            <span className="flex-1 font-black text-center border-b border-dotted border-slate-800 px-1 min-h-[18px]">
                                {item ? category : ''}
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
                                {item?.contractRef || ''}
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

                {/* خانة الصورة على اليمين */}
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
                                سجل المؤسسة — A4 ({confirmedList.length}/{MAX_ROWS_PER_PAGE})
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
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
                                onClick={onClose}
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