'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import NotificationDropdown from '@/components/NotificationDropdown';
import { useNotifications } from '@/hooks/useNotifications';
import ManagerGPRS from '@/components/manager/ManagerGPRS';
import ManagerMotoA from '@/components/manager/ManagerMotoA';
import ManagerHeavyCDE from '@/components/manager/ManagerHeavyCDE';
import ManagerHeavyExamsByAgency, { HeavyExamCategoryFilter } from '@/components/manager/ManagerHeavyExamsByAgency';
import { Search, ShieldCheck, Clock, Scale, Menu, X, Calendar, Car, ChevronDown, Gauge, LogOut, AlertTriangle } from 'lucide-react';

// استيراد الشقوف
import ManagerFinance from '@/components/manager/ManagerFinance';
import ManagerSuivi from '@/components/manager/ManagerSuivi';
import ManagerPlanning from '@/components/manager/ManagerPlanning';
import ManagerVehicle from '@/components/manager/ManagerVehicle';
import ManagerCash from '@/components/manager/ManagerCash';
import ManagerExams from '@/components/manager/ManagerExams';
import HolidaysTracker from '@/components/manager/HolidaysTracker';
import ManagerFleet from '@/components/manager/ManagerFleet';
import ManagerPenalties from '@/components/manager/ManagerPenalties';
import dynamic from 'next/dynamic';
import { Agency, Student, ScheduleData, ExamResult, AttendanceRecord, CashRecord, VehicleLog } from '@/types/dashboard';
import ManagerExtraHours from '@/components/manager/ManagerExtraHours';

const INCOME_START_DATE = '2026-12-12';

const toLocalIsoDate = (raw?: string | null): string => {
    if (!raw) return '';
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return str.split('T')[0];
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

// شحن صفحة الأرشيف فقط فالمتصفح وبلا SSR
const GlobalReports = dynamic(() => import('@/components/manager/GlobalReports'), {
    ssr: false,
    loading: () => <div className="p-20 text-center font-black animate-pulse text-slate-300">جاري تحميل نظام الأرشيف...</div>
});

const VEHICLE_AGENCY_MAP: { vehicle: string; agency: string }[] = [
    { vehicle: 'Peugeot 208', agency: 'Boudinar' },
    { vehicle: 'Clio 4', agency: 'Krona' },
    { vehicle: 'Opel Corsa', agency: 'Tazaghine' },
    { vehicle: 'Dacia Sandero', agency: 'Azghar' },
];

type FleetAlertItem = {
    id: string;
    vehicleName: string;
    agencyName: string;
    kind: 'vidange' | 'document';
    title: string;
    message: string;
    severity: 'danger' | 'warning';
};

const getMonday = (date: string | Date) => {
    const d = typeof date === 'string'
        ? (() => {
            const [y, m, day] = date.split('-').map(Number);
            return new Date(y, m - 1, day);
        })()
        : new Date(date);

    const day = d.getDay(); // 0 للأحد، 1 للاثنين ... 6 للسبت

    if (day === 0) {
        d.setDate(d.getDate() + 1);
    } else {
        const diff = d.getDate() - day + 1;
        d.setDate(diff);
    }

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const days = [
    { id: 'monday', label: 'الاثنين' },
    { id: 'tuesday', label: 'الثلاثاء' },
    { id: 'wednesday', label: 'الأربعاء' },
    { id: 'thursday', label: 'الخميس' },
    { id: 'friday', label: 'الجمعة' },
    { id: 'saturday', label: 'السبت' }
];

const readPersistedState = () => {
    try {
        const raw = typeof window !== 'undefined' ? window.localStorage.getItem('mgr_dashboard_state') : null;
        return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
};

const writePersistedState = (patch: Record<string, any>) => {
    try {
        const current = readPersistedState();
        window.localStorage.setItem('mgr_dashboard_state', JSON.stringify({ ...current, ...patch }));
    } catch { /* silent */ }
};

export default function ManagerTerminal() {
    const [loading, setLoading] = useState(false);
    const [activeStaff, setActiveStaff] = useState<string | null>(() => readPersistedState().activeStaff ?? null);
    const [activeSubTab, setActiveSubTab] = useState<string>(() => readPersistedState().activeSubTab ?? 'emploi');
    const [isIntroLoading, setIsIntroLoading] = useState(true);
    void loading;
    void isIntroLoading;
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [showHamzaSub, setShowHamzaSub] = useState(false);
    const [activeNathariTab, setActiveNathariTab] = useState<string>(() => readPersistedState().activeNathariTab ?? 'auto');
    const [showNathariSub, setShowNathariSub] = useState(false);
    const [showAgenciesMenu, setShowAgenciesMenu] = useState(false);
    const [expandedAgencyId, setExpandedAgencyId] = useState<string | null>(() => readPersistedState().expandedAgencyId ?? null);
    const [showHeavyExamsMenu, setShowHeavyExamsMenu] = useState(false);
    const [heavyExamCategory, setHeavyExamCategory] = useState<HeavyExamCategoryFilter>(() => readPersistedState().heavyExamCategory ?? 'CDE');

    const [students, setStudents] = useState<Student[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDate, setSelectedDate] = useState(() => toLocalIsoDate(new Date().toISOString()));

    const [hamzaSchedule, setHamzaSchedule] = useState<ScheduleData | null>(null);
    const [examResults, setExamResults] = useState<ExamResult[]>([]);
    const [hamzaAttendance, setHamzaAttendance] = useState<AttendanceRecord[]>([]);
    const [hamzaLedger, setHamzaLedger] = useState<CashRecord[]>([]);
    const [previousBalance, setPreviousBalance] = useState<number>(0);
    const [hamzaLogistics, setHamzaLogistics] = useState<Partial<VehicleLog>>({ mileage_start: 0, mileage_end: 0, fuel_expense: 0 });
    const lastFetchedAgencyId = useRef<string | null>(null);
    const [isMounted, setIsMounted] = useState(false);
    const [agencies, setAgencies] = useState<Agency[]>([]);
    const [selectedAgency, setSelectedAgency] = useState<Agency | null>(() => readPersistedState().selectedAgency ?? null);
    const [fleetAlertCount, setFleetAlertCount] = useState<number>(0);
    const [fleetAlerts, setFleetAlerts] = useState<FleetAlertItem[]>([]);
    const [showFleetAlertsBanner, setShowFleetAlertsBanner] = useState<boolean>(true);
    const [activeFleetView, setActiveFleetView] = useState<'alerts' | 'fleet'>('fleet');

    const practicalInstructor = useMemo(() => {
        const agencyName = (selectedAgency?.name || '').toUpperCase();
        if (agencyName === 'KRONA') return 'Bilal';
        if (agencyName === 'AZGHAR') return 'Ismail';
        if (agencyName === 'TAZAGHINE') return 'Belkassmi';
        return 'Hamza';
    }, [selectedAgency]);

    const theoreticalInstructor = useMemo(() => {
        const agencyName = (selectedAgency?.name || '').toUpperCase();
        if (agencyName === 'KRONA') return 'Mohammed';
        if (agencyName === 'AZGHAR') return 'Brahim';
        if (agencyName === 'TAZAGHINE') return 'Zakaria/Wafae';
        return 'Youssef';
    }, [selectedAgency]);

    const handleLogout = async () => {
        try {
            await supabase.auth.signOut();
            window.localStorage.clear();
            window.location.href = '/';
        } catch (error) {
            console.error('Logout failed', error);
        }
    };

    const {
        notifications,
        unreadCount,
        selectedDate: notifSelectedDate,
        handleDateChange,
        markAllAsRead,
        markSingleAsRead,
        deleteNotification,
        fetchNotifications
    } = useNotifications(selectedAgency?.name || 'Boudinar');

    const refreshFleetAlertStatus = useCallback(async () => {
        const allVehicles = VEHICLE_AGENCY_MAP.map(item => item.vehicle);

        if (allVehicles.length === 0) {
            setFleetAlertCount(0);
            setFleetAlerts([]);
            return;
        }

        const [{ data: dbAgencies }, { data: logs = [] }, { data: vids = [] }, { data: docs = [] }] = await Promise.all([
            supabase.from('agencies').select('*'),
            supabase.from('vehicle_logs').select('*'),
            supabase.from('vehicle_vidange').select('*').in('vehicle_name', allVehicles),
            supabase.from('vehicle_documents').select('*').in('vehicle_name', allVehicles),
        ]);

        const mileages: Record<string, number> = {};
        VEHICLE_AGENCY_MAP.forEach(({ vehicle: vName, agency: agencyName }) => {
            const agencyMatch = (dbAgencies || []).find((a: any) =>
                String(a.name || '').toLowerCase().trim() === agencyName.toLowerCase().trim() ||
                String(a.name || '').toLowerCase().includes(agencyName.toLowerCase())
            );
            if (agencyMatch && logs) {
                const logsForAgency = logs.filter((l: any) => l.agence_id === agencyMatch.id);
                mileages[vName] = logsForAgency.length > 0
                    ? Math.max(...logsForAgency.map((l: any) => Math.max(Number(l.mileage_end || 0), Number(l.mileage_start || 0))))
                    : 0;
            } else {
                mileages[vName] = 0;
            }
        });

        const alertsList: FleetAlertItem[] = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        VEHICLE_AGENCY_MAP.forEach(({ vehicle: vName, agency: agencyName }) => {
            const agencyDisplay = agencyName === 'Boudinar' ? 'بودينار' : agencyName;

            const vid = (vids || []).find((v: any) => v.vehicle_name === vName);
            const currentKm = mileages[vName] || 0;
            if (vid && currentKm > 0 && vid.target_km != null) {
                const remainingKm = Number(vid.target_km) - currentKm;
                if (remainingKm <= 500) {
                    const isOverdue = remainingKm < 0;
                    alertsList.push({
                        id: `vid-${agencyName}-${vName}-${vid.id ?? remainingKm}`,
                        vehicleName: vName,
                        agencyName: agencyDisplay,
                        kind: 'vidange',
                        title: `فيدونج — ${vName} (${agencyDisplay})`,
                        message: isOverdue
                            ? `تجاوزت موعد الفيدونج بـ ${Math.abs(remainingKm).toLocaleString()} كلم (الحالي: ${currentKm.toLocaleString()} كلم / المستهدف: ${Number(vid.target_km).toLocaleString()} كلم)`
                            : `باقي ${remainingKm.toLocaleString()} كلم على موعد الفيدونج (الحالي: ${currentKm.toLocaleString()} كلم / المستهدف: ${Number(vid.target_km).toLocaleString()} كلم)`,
                        severity: remainingKm <= 150 ? 'danger' : 'warning',
                    });
                }
            }

            const vehicleDocs = (docs || []).filter((d: any) => d.vehicle_name === vName);
            vehicleDocs.forEach((d: any, idx: number) => {
                if (!d.expiry_date) return;
                const expDate = new Date(d.expiry_date);
                expDate.setHours(0, 0, 0, 0);
                const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                if (diffDays <= 10) {
                    const docLabel = d.document_type || d.doc_type || d.title || d.name || 'وثيقة السيارة';
                    const isExpired = diffDays < 0;
                    alertsList.push({
                        id: `doc-${agencyName}-${vName}-${d.id ?? docLabel}-${idx}`,
                        vehicleName: vName,
                        agencyName: agencyDisplay,
                        kind: 'document',
                        title: `${docLabel} — ${vName} (${agencyDisplay})`,
                        message: isExpired
                            ? `منتهية الصلاحية منذ ${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'يوم' : 'أيام'} (${d.expiry_date})`
                            : diffDays === 0
                                ? `تنتهي صلاحيتها اليوم (${d.expiry_date})`
                                : `باقي ${diffDays} ${diffDays === 1 ? 'يوم' : 'أيام'} على انتهاء الصلاحية (${d.expiry_date})`,
                        severity: diffDays <= 3 ? 'danger' : 'warning',
                    });
                }
            });
        });

        setFleetAlerts(alertsList);
        setFleetAlertCount(alertsList.length);
    }, []);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    useEffect(() => {
        refreshFleetAlertStatus();

        const channel = supabase
            .channel('fleet-all-agencies-alerts-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicle_vidange' }, () => {
                refreshFleetAlertStatus();
                fetchNotifications();
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicle_documents' }, () => {
                refreshFleetAlertStatus();
                fetchNotifications();
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicle_logs' }, () => {
                refreshFleetAlertStatus();
                fetchNotifications();
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'fleet_operations' }, () => {
                refreshFleetAlertStatus();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [refreshFleetAlertStatus, fetchNotifications]);

    const fetchData = useCallback(async () => {
        if (!selectedAgency?.id) return;
        try {
            setLoading(true);
            const mondayStr = getMonday(selectedDate);

            const { data: st, error: stErr } = await supabase
                .from('students')
                .select('*')
                .eq('agence_id', selectedAgency.id)
                .order('created_at', { ascending: false });

            if (stErr) throw stErr;
            if (st) setStudents(st);

            if (lastFetchedAgencyId.current !== selectedAgency.id || !hamzaSchedule) {
                const { data: sched } = await supabase
                    .from('weekly_schedules')
                    .select('*')
                    .eq('agence_id', selectedAgency.id)
                    .eq('week_start_date', '2000-01-01')
                    .maybeSingle();

                let finalSchedule = sched?.schedule_data || null;

                if (!finalSchedule) {
                    const { data: lastSch } = await supabase
                        .from('weekly_schedules')
                        .select('*')
                        .eq('agence_id', selectedAgency.id)
                        .order('week_start_date', { ascending: false })
                        .limit(1)
                        .maybeSingle();
                    finalSchedule = lastSch?.schedule_data || null;
                }
                setHamzaSchedule(finalSchedule);
                lastFetchedAgencyId.current = selectedAgency.id;
            }

            const { data: res } = await supabase
                .from('exam_results')
                .select('*')
                .eq('agence_id', selectedAgency.id);

            const { data: att } = await supabase
                .from('lesson_attendance')
                .select('*')
                .eq('agence_id', selectedAgency.id);

            const { data: vLog } = await supabase
                .from('vehicle_logs')
                .select('*')
                .eq('agence_id', selectedAgency.id)
                .eq('week_start_date', mondayStr)
                .maybeSingle();

            const { data: pCash } = await supabase
                .from('petty_cash_ledger')
                .select('*')
                .eq('agence_id', selectedAgency.id)
                .order('created_at', { ascending: false });

            if (pCash) {
                const eligibleEntries = pCash.filter((entry: CashRecord) => {
                    if (entry.type !== 'recette') return false;
                    const entryDate = toLocalIsoDate(entry.created_at);
                    const weekDateVal = entry.week_start_date ? String(entry.week_start_date).split('T')[0] : '';
                    return entryDate >= INCOME_START_DATE || weekDateVal >= INCOME_START_DATE;
                });

                setHamzaLedger(eligibleEntries);

                const prevBal = eligibleEntries
                    .filter(e => e.week_start_date && e.week_start_date < mondayStr)
                    .reduce((acc, entry) => acc + (Number(entry.amount) || 0), 0);
                setPreviousBalance(prevBal);

                const bal = eligibleEntries.reduce(
                    (acc: number, curr: CashRecord) => acc + (Number(curr.amount) || 0),
                    0
                );

                setHamzaLogistics({
                    balance: bal,
                    mileage_start: vLog?.mileage_start || 0,
                    mileage_end: vLog?.mileage_end || 0,
                    fuel_expense: vLog?.fuel_expense || 0
                });
            } else {
                setHamzaLedger([]);
                setPreviousBalance(0);
                setHamzaLogistics({
                    balance: 0,
                    mileage_start: vLog?.mileage_start || 0,
                    mileage_end: vLog?.mileage_end || 0,
                    fuel_expense: vLog?.fuel_expense || 0
                });
            }

            setExamResults(res || []);
            setHamzaAttendance(att || []);

        } catch (error: unknown) {
            if (error instanceof Error) {
                console.error("❌ Error fetching:", error.message);
            }
        } finally {
            setLoading(false);
        }
    }, [selectedAgency?.id, selectedDate, hamzaSchedule]);

    useEffect(() => {
        const fetchAgencies = async () => {
            const { data } = await supabase.from('agencies').select('*');
            if (data && data.length > 0) {
                setAgencies(data);

                const persisted = readPersistedState();
                if (persisted.selectedAgency?.id) {
                    const match = data.find((a: any) => a.id === persisted.selectedAgency.id);
                    if (match) {
                        setSelectedAgency(match);
                        setExpandedAgencyId(persisted.expandedAgencyId ?? null);
                        setIsIntroLoading(false);
                        return;
                    }
                }

                const boudinarMatch = data.find((a: any) => a.name.includes('Boudinar') || a.name.includes('بودينار'));
                setSelectedAgency(boudinarMatch || data[0]);
            }
            setIsIntroLoading(false);
        };
        fetchAgencies();
    }, []);

    useEffect(() => {
        if (!isIntroLoading && selectedAgency?.id) {
            fetchData();
        }
    }, [selectedDate, isIntroLoading, selectedAgency?.id, fetchData]);

    useEffect(() => {
        if (isIntroLoading || !selectedAgency) return;

        const state = {
            activeStaff,
            activeSubTab,
            activeNathariTab,
            selectedAgency,
            expandedAgencyId,
            heavyExamCategory,
        };
        writePersistedState(state);

        const historyState = { activeStaff, activeSubTab, activeNathariTab, agencyId: selectedAgency.id, expandedAgencyId, heavyExamCategory };

        if (window.history.state?.agencyId !== selectedAgency.id || window.history.state?.activeSubTab !== activeSubTab) {
            window.history.pushState(historyState, '');
        }
    }, [activeStaff, activeSubTab, activeNathariTab, selectedAgency, expandedAgencyId, heavyExamCategory, isIntroLoading]);

    useEffect(() => {
        const handlePopState = (e: PopStateEvent) => {
            const s = e.state;
            if (!s) return;
            if (s.activeStaff !== undefined) setActiveStaff(s.activeStaff);
            if (s.activeSubTab) setActiveSubTab(s.activeSubTab);
            if (s.activeNathariTab) setActiveNathariTab(s.activeNathariTab);
            if (s.expandedAgencyId !== undefined) setExpandedAgencyId(s.expandedAgencyId);
            if (s.heavyExamCategory) setHeavyExamCategory(s.heavyExamCategory);
            if (s.agencyId && agencies.length > 0) {
                const match = agencies.find(a => a.id === s.agencyId);
                if (match) setSelectedAgency(match);
            }
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [agencies]);

    const financialStats = useMemo(() => {
        return students.reduce((acc, s) => {
            const totalPrice = Number(s.total_price || 0);
            const paid = Number(s.tranche_1 || 0) + Number(s.tranche_2 || 0) + Number(s.tranche_3 || 0) + Number(s.tranche_4 || 0);
            return {
                totalRevenue: acc.totalRevenue + totalPrice,
                totalCollected: acc.totalCollected + paid,
                totalOutstanding: acc.totalOutstanding + (totalPrice - paid),
            };
        }, { totalRevenue: 0, totalCollected: 0, totalOutstanding: 0 });
    }, [students]);

    const filteredStudents = useMemo(() => {
        const term = searchTerm.toLowerCase().trim();
        if (!term) return students;
        return students.filter(s => {
            const fullName = `${s.first_name} ${s.last_name}`.toLowerCase();
            return fullName.includes(term);
        });
    }, [students, searchTerm]);

    const handleSelectHeavyCategory = (category: HeavyExamCategoryFilter, closeMobileDrawer = false) => {
        const boudinar = agencies.find(a => a.name === 'Boudinar');
        if (boudinar) setSelectedAgency(boudinar);
        setHeavyExamCategory(category);
        setActiveStaff('Hamza');
        setActiveSubTab('exams-truck');
        setShowNathariSub(false);
        setShowHamzaSub(false);
        setShowAgenciesMenu(false);
        if (closeMobileDrawer) setIsSidebarOpen(false);
    };

    if (!isMounted) {
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-900 font-black">
                جاري التحميل...
            </div>
        );
    }

    return (
        <div className="min-h-screen !w-screen !flex bg-[#F3F4F6] font-black italic uppercase tracking-tighter overflow-x-hidden" dir="rtl">

            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex fixed right-0 top-0 w-[280px] h-full bg-white border-l border-slate-200 flex-col p-8 z-[50] overflow-y-auto custom-scrollbar">
                <h1 className="text-3xl text-[#0F5A3E] mb-6 italic font-black tracking-tighter leading-none">Younnes<br />.BO</h1>

                <div className="mb-8 space-y-4">
                    <div>
                        <button
                            type="button"
                            onClick={() => setShowAgenciesMenu(!showAgenciesMenu)}
                            className={`w-full text-right p-5 rounded-[25px] border-2 font-black italic transition-all flex items-center justify-between ${showAgenciesMenu ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'}`}
                        >
                            <span className="flex items-center gap-2">🏢 المدرسة</span>
                            <ChevronDown size={16} className={`transition-transform duration-300 ${showAgenciesMenu ? 'rotate-180' : ''}`} />
                        </button>
                        {showAgenciesMenu && (
                            <div className="mr-4 pr-4 border-r-2 border-slate-100 flex flex-col gap-2 py-2 mt-2">
                                {agencies.map(agency => (
                                    <div key={agency.id} className="flex flex-col gap-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (expandedAgencyId === agency.id) {
                                                    setExpandedAgencyId(null);
                                                    setShowNathariSub(false);
                                                    setShowHamzaSub(false);
                                                    return;
                                                }
                                                setStudents([]); setHamzaLedger([]); setHamzaSchedule(null);
                                                setHamzaAttendance([]); setExamResults([]);
                                                setHamzaLogistics({ balance: 0, mileage_start: 0, mileage_end: 0, fuel_expense: 0 });
                                                setSelectedAgency(agency);
                                                setExpandedAgencyId(agency.id);
                                                setActiveStaff(null); setShowNathariSub(false); setShowHamzaSub(false);
                                            }}
                                            className={`p-4 rounded-xl text-[11px] font-black italic transition-all text-right flex items-center justify-between ${expandedAgencyId === agency.id ? 'bg-slate-100 text-slate-900 shadow-sm border border-slate-200' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                                        >
                                            <span>🏢 {agency.name === 'Boudinar' ? 'بودينار' : agency.name}</span>
                                            <ChevronDown size={12} className={`transition-transform duration-300 ${expandedAgencyId === agency.id ? 'rotate-180' : ''}`} />
                                        </button>

                                        {expandedAgencyId === agency.id && (
                                            <div className="mr-4 pr-4 border-r-2 border-slate-200 flex flex-col gap-2 py-2">
                                                <div className="space-y-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveStaff(theoreticalInstructor);
                                                            setShowNathariSub(!showNathariSub);
                                                            setShowHamzaSub(false);
                                                        }}
                                                        className={`w-full text-right p-3 rounded-xl border font-black italic transition-all flex items-center justify-between ${(activeStaff?.trim().toLowerCase() === theoreticalInstructor.toLowerCase()) ? 'bg-[#0F5A3E] text-white border-[#0F5A3E]' : 'bg-slate-50 text-slate-500 border-transparent'}`}
                                                    >
                                                        <span className="flex items-center gap-2">📝 النظري</span>
                                                        <ChevronDown size={12} className={`transition-transform duration-300 ${showNathariSub ? 'rotate-180' : ''}`} />
                                                    </button>
                                                    {showNathariSub && (
                                                        <div className="mr-3 pr-3 border-r-2 border-emerald-100 flex flex-col gap-1 py-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => { setActiveNathariTab('auto'); setActiveStaff(theoreticalInstructor); }}
                                                                className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeNathariTab === 'auto' ? 'bg-[#0F5A3E]/10 text-[#0F5A3E]' : 'text-slate-400 hover:bg-slate-50'}`}
                                                            >
                                                                🚗 السيارات
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => { setActiveNathariTab('moto'); setActiveStaff(theoreticalInstructor); }}
                                                                className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeNathariTab === 'moto' ? 'bg-[#0F5A3E]/10 text-[#0F5A3E]' : 'text-slate-400 hover:bg-slate-50'}`}
                                                            >
                                                                🏍️ الدراجات
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => { setActiveNathariTab('heavy'); setActiveStaff(theoreticalInstructor); }}
                                                                className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeNathariTab === 'heavy' ? 'bg-[#0F5A3E]/10 text-[#0F5A3E]' : 'text-slate-400 hover:bg-slate-50'}`}
                                                            >
                                                                🚛 الوزن الثقيل
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => { setActiveNathariTab('archive'); setActiveStaff(theoreticalInstructor); }}
                                                                className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeNathariTab === 'archive' ? 'bg-[#0F5A3E]/10 text-[#0F5A3E]' : 'text-slate-400 hover:bg-slate-50'}`}
                                                            >
                                                                🗂️ الأرشيف
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="space-y-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveStaff(practicalInstructor);
                                                            setShowHamzaSub(!showHamzaSub);
                                                            setShowNathariSub(false);
                                                            if (activeSubTab === 'theorie' || activeSubTab === 'gprs' || activeSubTab === 'exams-truck') {
                                                                setActiveSubTab('emploi');
                                                            }
                                                        }}
                                                        className={`w-full flex items-center justify-between p-3 rounded-xl border font-black italic transition-all ${(activeStaff?.trim().toLowerCase() === practicalInstructor.toLowerCase()) ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-500 border-transparent'}`}
                                                    >
                                                        <span className="flex items-center gap-2">🏎️ التطبيقي</span>
                                                        <ChevronDown size={12} className={`transition-transform duration-300 ${showHamzaSub ? 'rotate-180' : ''}`} />
                                                    </button>
                                                    {showHamzaSub && (
                                                        <div className="mr-3 pr-3 border-r-2 border-slate-200 flex flex-col gap-1 py-1">
                                                            <button type="button" onClick={() => { setActiveSubTab('emploi'); setActiveStaff(practicalInstructor); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeSubTab === 'emploi' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                📅 البرنامج
                                                            </button>
                                                            <button type="button" onClick={() => { setActiveSubTab('vehicule'); setActiveStaff(practicalInstructor); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeSubTab === 'vehicule' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                🚗 السيارة
                                                            </button>
                                                            <button type="button" onClick={() => { setActiveSubTab('cash'); setActiveStaff(practicalInstructor); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeSubTab === 'cash' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                💰 الصندوق
                                                            </button>
                                                            <button type="button" onClick={() => { setActiveSubTab(selectedAgency?.name === 'Boudinar' ? 'exams-car' : 'exams'); setActiveStaff(practicalInstructor); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${(activeSubTab === 'exams' || activeSubTab === 'exams-car') ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                📝 الامتحانات
                                                            </button>
                                                            <button type="button" onClick={() => { setActiveSubTab('suivi'); setActiveStaff(practicalInstructor); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeSubTab === 'suivi' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                📊 التتبع
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div>
                        <button
                            type="button"
                            onClick={() => {
                                setShowHeavyExamsMenu(prev => !prev);
                                setShowNathariSub(false);
                                setShowHamzaSub(false);
                                setShowAgenciesMenu(false);
                            }}
                            className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all
                                ${activeSubTab === 'exams-truck' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'}`}
                        >
                            <span className="flex items-center gap-2">🚛 امتحانات الوزن الثقيل</span>
                            <ChevronDown size={16} className={`transition-transform duration-300 ${showHeavyExamsMenu ? 'rotate-180' : ''}`} />
                        </button>
                        {showHeavyExamsMenu && (
                            <div className="mr-4 pr-4 border-r-2 border-slate-200 flex flex-col gap-1.5 py-2 mt-1.5">
                                <button
                                    type="button"
                                    onClick={() => handleSelectHeavyCategory('A')}
                                    className={`flex items-center justify-between p-3 rounded-xl text-[11px] font-black transition-all text-right ${activeSubTab === 'exams-truck' && heavyExamCategory === 'A' ? 'bg-[#0F5A3E] text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                >
                                    <span>🏍️ امتحانات A</span>
                                    <span className="text-[9px] opacity-80">A</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSelectHeavyCategory('CDE')}
                                    className={`flex items-center justify-between p-3 rounded-xl text-[11px] font-black transition-all text-right ${activeSubTab === 'exams-truck' && heavyExamCategory === 'CDE' ? 'bg-slate-900 text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                >
                                    <span>🚛 امتحانات C, D, E</span>
                                    <span className="text-[9px] opacity-80">CDE</span>
                                </button>
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            const boudinar = agencies.find(a => a.name === 'Boudinar');
                            if (boudinar) setSelectedAgency(boudinar);
                            setActiveStaff('Hamza');
                            setActiveSubTab('gprs');
                            setShowNathariSub(false);
                            setShowHamzaSub(false);
                            setShowHeavyExamsMenu(false);
                            setShowAgenciesMenu(false);
                        }}
                        className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all
                            ${activeSubTab === 'gprs' ? 'bg-blue-600 text-white border-blue-600 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-blue-50'}`}
                    >
                        <span className="flex items-center gap-2">🛰️ GPRS</span>
                        <Gauge size={16} />
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveStaff('holidays');
                            setShowNathariSub(false);
                            setShowHamzaSub(false);
                            setShowHeavyExamsMenu(false);
                            setShowAgenciesMenu(false);
                        }}
                        className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all
                            ${activeStaff === 'holidays' ? 'bg-orange-500 text-white border-orange-500 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-orange-50'}`}
                    >
                        <span className="flex items-center gap-2">📅 تتبع العطل</span>
                        <Calendar size={16} />
                    </button>

                    {fleetAlertCount > 0 && (
                        <button
                            type="button"
                            onClick={() => {
                                setActiveStaff('fleet');
                                setActiveFleetView('alerts');
                                setShowFleetAlertsBanner(true);
                                refreshFleetAlertStatus();
                                setShowNathariSub(false);
                                setShowHamzaSub(false);
                                setShowHeavyExamsMenu(false);
                                setShowAgenciesMenu(false);
                            }}
                            className="w-full flex items-center justify-between px-4 py-2.5 rounded-[18px] bg-rose-600 text-white border border-rose-500 shadow-md shadow-rose-600/30 animate-pulse cursor-pointer transition-all hover:bg-rose-700"
                        >
                            <span className="flex items-center gap-2 text-[10px] font-black">
                                <AlertTriangle size={14} className="shrink-0" />
                                <span>تنبيه صيانة السيارة</span>
                            </span>
                            <span className="bg-white text-rose-600 text-[10px] font-black px-2 py-0.5 rounded-full leading-none">
                                {fleetAlertCount}
                            </span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => {
                            setActiveStaff('fleet');
                            setActiveFleetView(fleetAlertCount > 0 ? 'alerts' : 'fleet');
                            setShowFleetAlertsBanner(true);
                            refreshFleetAlertStatus();
                            setShowNathariSub(false);
                            setShowHamzaSub(false);
                            setShowHeavyExamsMenu(false);
                            setShowAgenciesMenu(false);
                        }}
                        className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all
                            ${fleetAlertCount > 0
                                ? activeStaff === 'fleet'
                                    ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-600/30'
                                    : 'bg-rose-50 text-rose-700 border-rose-500 shadow-sm shadow-rose-500/20 hover:bg-rose-100'
                                : activeStaff === 'fleet'
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/25'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-500 hover:bg-emerald-100'
                            }`}
                    >
                        <span className="flex items-center gap-2"> تسيير مصاريف الصيانة للسيارات </span>
                        <span className="flex items-center gap-1.5">
                            {fleetAlertCount > 0 && (
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full leading-none ${
                                    activeStaff === 'fleet' ? 'bg-white text-rose-600' : 'bg-rose-600 text-white'
                                }`}>
                                    {fleetAlertCount}
                                </span>
                            )}
                            <Car size={16} />
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveStaff('penalties');
                            setShowNathariSub(false);
                            setShowHamzaSub(false);
                            setShowHeavyExamsMenu(false);
                            setShowAgenciesMenu(false);
                        }}
                        className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all mt-2
                            ${activeStaff === 'penalties'
                                ? 'bg-[#ef4444] text-white border-[#ef4444] shadow-lg shadow-red-500/20'
                                : 'bg-slate-50 text-slate-500 border-transparent hover:bg-red-50'}`}
                    >
                        <span className="flex items-center gap-2"> نضام عقوبات العاملين </span>
                        <Scale size={16} />
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveStaff('fleetOperations');
                            setShowNathariSub(false);
                            setShowHamzaSub(false);
                            setShowHeavyExamsMenu(false);
                            setShowAgenciesMenu(false);
                            setIsSidebarOpen(false);
                        }}
                        className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all mt-2
                            ${activeStaff === 'fleetOperations' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'}`}
                    >
                        <span className="flex items-center gap-2">🗂️ طلبات تسليم وارجاع السيارات</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveStaff('extraHours');
                            setShowNathariSub(false);
                            setShowHamzaSub(false);
                            setShowHeavyExamsMenu(false);
                            setShowAgenciesMenu(false);
                        }}
                        className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all mt-2
                            ${activeStaff === 'extraHours' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'}`}
                    >
                        <span className="flex items-center gap-2">⏰ الساعات الإضافية</span>
                        <Clock size={16} />
                    </button>
                </div>
                <div className="mt-auto pt-10 text-[9px] text-slate-300 font-bold text-center italic uppercase">v2.0 • Powered by Mahamran</div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col w-full lg:pr-[280px] min-h-screen relative overflow-x-hidden pb-80 sm:pb-20">
                <header className="sticky top-0 w-full flex flex-col sm:flex-row items-center justify-between gap-3 px-3 py-3 lg:px-10 lg:py-6 border-b border-slate-200 bg-white z-[1000] shadow-sm">
                    <div className="flex items-center gap-4 flex-1 w-full sm:w-auto">
                        <button
                            type="button"
                            onClick={() => setIsSidebarOpen(true)}
                            className="lg:hidden text-slate-900 bg-slate-100 p-2.5 rounded-xl relative z-50 animate-pulse"
                        >
                            <Menu size={20} />
                        </button>

                        {(activeStaff?.trim().toLowerCase() === theoreticalInstructor.toLowerCase() || activeSubTab === 'suivi' || activeSubTab === 'exams' || activeSubTab === 'exams-car' || activeSubTab === 'exams-truck') ? (
                            <div className="relative flex-1 max-w-md w-full sm:w-auto">
                                <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <input
                                    type="text"
                                    placeholder="بـحث..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full bg-slate-100/80 border border-slate-200 rounded-xl py-2.5 pr-9 outline-none text-xs font-black text-slate-900"
                                    style={{ color: '#0f172a', fontWeight: 900, caretColor: '#0F5A3E' }}
                                />
                            </div>
                        ) : <div className="hidden sm:block text-[10px] text-slate-300 italic font-black uppercase">Auto Ecole {selectedAgency?.name || 'Boudinar'} Terminal</div>}
                    </div>

                    <div className="flex flex-row items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="flex items-center gap-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 p-2 sm:px-3 sm:py-1.5 rounded-full text-xs font-black transition-colors border border-rose-100"
                        >
                            <LogOut size={14} />
                            <span className="hidden sm:inline">تسجيل الخروج</span>
                        </button>
                        <div className="flex items-center gap-3 px-4 py-2 border-2 border-slate-900 rounded-2xl bg-white shadow-sm transition-all hover:border-emerald-500 group w-full sm:w-auto justify-between sm:justify-start">
                            <Calendar size={16} className="text-emerald-500 group-hover:scale-110 transition-transform" />
                            <div className="flex flex-col">
                                <span className="text-[7px] text-slate-400 font-bold uppercase leading-none mb-0.5">تحديد الأسبوع</span>
                                <input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                    className="bg-transparent text-slate-900 font-black outline-none text-xs cursor-pointer text-right"
                                    style={{ direction: 'ltr' }}
                                />
                            </div>
                        </div>
                        <div className="flex-shrink-0">
                            <NotificationDropdown
                                notifications={notifications}
                                unreadCount={unreadCount}
                                selectedDate={notifSelectedDate}
                                onDateChange={handleDateChange}
                                onMarkAllRead={markAllAsRead}
                                onMarkSingleRead={markSingleAsRead}
                                onDeleteNotification={deleteNotification}
                                onNavigate={fetchData}
                            />
                        </div>
                    </div>
                </header>

                <main className="p-4 lg:p-10 text-right" dir="rtl">
                    {!activeStaff ? (
                        <div className="py-20 flex flex-col items-center justify-center text-center space-y-4">
                            <ShieldCheck size={60} className="text-[#0F5A3E] animate-pulse" />
                            <h2 className="text-xl font-black italic">مرحباً يونس... اختر طاقم العمل</h2>
                        </div>
                    ) : activeStaff === 'holidays' ? (
                        <div className="max-w-[1600px] mx-auto">
                            <HolidaysTracker />
                        </div>
                    ) : activeStaff === 'fleet' ? (
                        <div className="max-w-[1600px] mx-auto space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-[24px] border border-slate-200 shadow-xs">
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setActiveFleetView('alerts')}
                                        className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 ${
                                            activeFleetView === 'alerts'
                                                ? fleetAlertCount > 0
                                                    ? 'bg-rose-600 text-white shadow-md'
                                                    : 'bg-emerald-600 text-white shadow-md'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        <AlertTriangle size={15} />
                                        <span>التنبيهات ({fleetAlertCount})</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setActiveFleetView('fleet')}
                                        className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 ${
                                            activeFleetView === 'fleet'
                                                ? 'bg-slate-900 text-white shadow-md'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        <Car size={15} />
                                        <span>تحديث وتسيير الأسطول</span>
                                    </button>
                                </div>

                                {fleetAlertCount === 0 && (
                                    <span className="px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-300 text-xs font-black">
                                        ✅ لا توجد تنبيهات — كلشي خضر ومزيان
                                    </span>
                                )}
                            </div>

                            {activeFleetView === 'alerts' ? (
                                <div className="bg-white border-2 border-slate-200 rounded-[28px] p-5 sm:p-6 shadow-sm space-y-4">
                                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                                        <div className="flex items-center gap-2.5">
                                            <AlertTriangle
                                                size={20}
                                                className={fleetAlertCount > 0 ? 'text-rose-600 animate-pulse' : 'text-emerald-600'}
                                            />
                                            <h3 className="text-sm sm:text-base font-black italic text-slate-900">
                                                صفحة التنبيهات ({fleetAlertCount}) — جميع الوكالات والسيارات
                                            </h3>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveFleetView('fleet')}
                                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors"
                                        >
                                            الذهاب لتحديث البيانات
                                        </button>
                                    </div>

                                    {fleetAlerts.length === 0 ? (
                                        <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-center space-y-2">
                                            <p className="text-sm font-black">✅ جميع السيارات والوثائق والفيدونج في وضعية سليمة (0 تنبيه)</p>
                                            <p className="text-xs font-bold opacity-80">الزر في القائمة الجانبية باللون الأخضر.</p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {fleetAlerts.map(alert => (
                                                <div
                                                    key={alert.id}
                                                    className={`rounded-2xl p-4 bg-white border-2 flex items-start justify-between gap-3 shadow-xs ${
                                                        alert.severity === 'danger' ? 'border-rose-400' : 'border-amber-400'
                                                    }`}
                                                >
                                                    <div className="space-y-1 text-right">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className={`text-xs font-black ${alert.severity === 'danger' ? 'text-rose-700' : 'text-amber-700'}`}>
                                                                {alert.title}
                                                            </span>
                                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-black">
                                                                {alert.kind === 'vidange' ? 'فيدونج' : 'وثيقة'}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs font-bold text-slate-700 leading-relaxed normal-case">
                                                            {alert.message}
                                                        </p>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveFleetView('fleet')}
                                                        className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black transition-colors"
                                                    >
                                                        Update
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    {fleetAlerts.length > 0 && showFleetAlertsBanner && (
                                        <div className="bg-rose-50 border-2 border-rose-500/80 rounded-[24px] p-4 sm:p-5 shadow-md">
                                            <div className="flex items-center justify-between gap-3 mb-2">
                                                <div className="flex items-center gap-2 text-rose-700">
                                                    <AlertTriangle size={18} className="shrink-0 animate-pulse" />
                                                    <h3 className="text-xs sm:text-sm font-black italic">
                                                        مازال كاين ({fleetAlertCount}) تنبيه نشط — قم بتحديث الفيدونج أو الوثيقة ليصبح أخضر
                                                    </h3>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowFleetAlertsBanner(false)}
                                                    className="p-1.5 rounded-xl bg-white/90 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors"
                                                    title="إخفاء مؤقت"
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                    <ManagerFleet />
                                </div>
                            )}
                        </div>
                    ) : activeStaff === 'penalties' ? (
                        <div className="max-w-[1600px] mx-auto">
                            <ManagerPenalties />
                        </div>
                    ) : activeStaff === 'fleetOperations' ? (
                        <div className="max-w-[1600px] mx-auto">
                            <ManagerFleetOperations />
                        </div>
                    ) : activeStaff === 'extraHours' ? (
                        <div className="max-w-[1600px] mx-auto">
                            <ManagerExtraHours selectedAgency={selectedAgency} />
                        </div>
                    ) : (
                        <div className="max-w-[1600px] mx-auto space-y-8">
                            {activeStaff?.trim().toLowerCase() === theoreticalInstructor.toLowerCase() ? (
                                <div className="space-y-8">
                                    {activeNathariTab === 'auto' && <ManagerFinance filteredStudents={filteredStudents} financialStats={financialStats} highlightedName={null} highlightExpiry={0} selectedAgency={selectedAgency} />}
                                    {activeNathariTab === 'moto' && <ManagerMotoA selectedAgency={selectedAgency} searchTerm={searchTerm} viewMode="registration" />}
                                    {activeNathariTab === 'heavy' && <ManagerHeavyCDE selectedAgency={selectedAgency} searchTerm={searchTerm} viewMode="registration" />}
                                    {activeNathariTab === 'archive' && <GlobalReports selectedAgency={selectedAgency} />}
                                </div>
                            ) : (
                                <div className="space-y-8">
                                    {activeSubTab === 'emploi' && <ManagerPlanning hamzaSchedule={hamzaSchedule} days={days} selectedAgency={selectedAgency} instructorName={practicalInstructor} />}
                                    {activeSubTab === 'suivi' && <ManagerSuivi students={filteredStudents} hamzaAttendance={hamzaAttendance} selectedAgency={selectedAgency} instructorName={practicalInstructor} examResults={examResults} />}
                                    {activeSubTab === 'vehicule' && <ManagerVehicle mileage_start={hamzaLogistics.mileage_start || 0} mileage_end={hamzaLogistics.mileage_end || 0} fuel_expense={hamzaLogistics.fuel_expense || 0} selectedAgency={selectedAgency} instructorName={practicalInstructor} />}
                                    {activeSubTab === 'cash' && <ManagerCash balance={hamzaLogistics.balance || 0} ledger={hamzaLedger} previousBalance={previousBalance} selectedAgency={selectedAgency} instructorName={practicalInstructor} />}
                                    {(activeSubTab === 'exams-car' || activeSubTab === 'exams') && <ManagerExams students={filteredStudents} examResults={examResults} highlightedName={null} highlightExpiry={0} selectedAgency={selectedAgency} instructorName={practicalInstructor} selectedDate={selectedDate} />}
                                    {activeSubTab === 'gprs' && selectedAgency?.name === 'Boudinar' && <ManagerGPRS weekDate={selectedDate} selectedAgency={selectedAgency} />}
                                    {activeSubTab === 'exams-truck' && <ManagerHeavyExamsByAgency agencies={agencies} searchTerm={searchTerm} categoryFilter={heavyExamCategory} />}
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>

            {/* Mobile Sidebar */}
            {isSidebarOpen && (
                <div className="fixed inset-0 z-[5000] lg:hidden">
                    <div
                        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                        onClick={() => setIsSidebarOpen(false)}
                    />

                    <aside className="absolute right-0 top-0 bottom-0 w-[300px] bg-white p-6 shadow-2xl flex flex-col overflow-y-auto h-full pb-20 animate-in slide-in-from-right duration-300">
                        <div className="flex justify-between items-center mb-8">
                            <h2 className="text-xl font-black italic">الـقـائـمـة</h2>
                            <button type="button" onClick={() => setIsSidebarOpen(false)} className="p-2 bg-slate-100 rounded-full">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="mb-8 space-y-4">
                            <div>
                                <button
                                    type="button"
                                    onClick={() => setShowAgenciesMenu(!showAgenciesMenu)}
                                    className={`w-full text-right p-5 rounded-[25px] border-2 font-black italic flex items-center justify-between ${showAgenciesMenu ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'}`}
                                >
                                    <span className="flex items-center gap-2">🏢 المدرسة</span>
                                    <ChevronDown size={16} className={`transition-transform duration-300 ${showAgenciesMenu ? 'rotate-180' : ''}`} />
                                </button>
                                {showAgenciesMenu && (
                                    <div className="mr-4 pr-4 border-r-2 border-slate-100 flex flex-col gap-2 py-2 mt-2">
                                        {agencies.map(agency => (
                                            <div key={agency.id} className="flex flex-col gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (expandedAgencyId === agency.id) {
                                                            setExpandedAgencyId(null);
                                                            setShowNathariSub(false);
                                                            setShowHamzaSub(false);
                                                            return;
                                                        }
                                                        setStudents([]); setHamzaLedger([]); setHamzaSchedule(null);
                                                        setHamzaAttendance([]); setExamResults([]);
                                                        setHamzaLogistics({ balance: 0, mileage_start: 0, mileage_end: 0, fuel_expense: 0 });
                                                        setSelectedAgency(agency);
                                                        setExpandedAgencyId(agency.id);
                                                        setActiveStaff(null); setShowNathariSub(false); setShowHamzaSub(false);
                                                    }}
                                                    className={`p-4 rounded-xl text-[11px] font-black italic transition-all text-right flex items-center justify-between ${expandedAgencyId === agency.id ? 'bg-slate-100 text-slate-900 shadow-sm border border-slate-200' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                                                >
                                                    <span>🏢 {agency.name === 'Boudinar' ? 'بودينار' : agency.name}</span>
                                                    <ChevronDown size={12} className={`transition-transform duration-300 ${expandedAgencyId === agency.id ? 'rotate-180' : ''}`} />
                                                </button>

                                                {expandedAgencyId === agency.id && (
                                                    <div className="mr-4 pr-4 border-r-2 border-slate-200 flex flex-col gap-2 py-2">
                                                        <div className="space-y-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setActiveStaff(theoreticalInstructor);
                                                                    setShowNathariSub(!showNathariSub);
                                                                    setShowHamzaSub(false);
                                                                }}
                                                                className={`w-full text-right p-3 rounded-xl border font-black italic transition-all flex items-center justify-between ${(activeStaff?.trim().toLowerCase() === theoreticalInstructor.toLowerCase()) ? 'bg-[#0F5A3E] text-white border-[#0F5A3E]' : 'bg-slate-50 text-slate-500 border-transparent'}`}
                                                            >
                                                                <span className="flex items-center gap-2">📝 النظري</span>
                                                                <ChevronDown size={12} className={`transition-transform duration-300 ${showNathariSub ? 'rotate-180' : ''}`} />
                                                            </button>
                                                            {showNathariSub && (
                                                                <div className="mr-3 pr-3 border-r-2 border-emerald-100 flex flex-col gap-1 py-1">
                                                                    <button type="button" onClick={() => { setActiveNathariTab('auto'); setActiveStaff(theoreticalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeNathariTab === 'auto' ? 'bg-[#0F5A3E]/10 text-[#0F5A3E]' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        🚗 السيارات
                                                                    </button>
                                                                    <button type="button" onClick={() => { setActiveNathariTab('moto'); setActiveStaff(theoreticalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeNathariTab === 'moto' ? 'bg-[#0F5A3E]/10 text-[#0F5A3E]' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        🏍️ الدراجات
                                                                    </button>
                                                                    <button type="button" onClick={() => { setActiveNathariTab('heavy'); setActiveStaff(theoreticalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeNathariTab === 'heavy' ? 'bg-[#0F5A3E]/10 text-[#0F5A3E]' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        🚛 الوزن الثقيل
                                                                    </button>
                                                                    <button type="button" onClick={() => { setActiveNathariTab('archive'); setActiveStaff(theoreticalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeNathariTab === 'archive' ? 'bg-[#0F5A3E]/10 text-[#0F5A3E]' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        🗂️ الأرشيف
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="space-y-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setActiveStaff(practicalInstructor);
                                                                    setShowHamzaSub(!showHamzaSub);
                                                                    setShowNathariSub(false);
                                                                    if (activeSubTab === 'theorie' || activeSubTab === 'gprs' || activeSubTab === 'exams-truck') {
                                                                        setActiveSubTab('emploi');
                                                                    }
                                                                }}
                                                                className={`w-full flex items-center justify-between p-3 rounded-xl border font-black italic transition-all ${(activeStaff?.trim().toLowerCase() === practicalInstructor.toLowerCase()) ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-500 border-transparent'}`}
                                                            >
                                                                <span className="flex items-center gap-2">🏎️ التطبيقي</span>
                                                                <ChevronDown size={12} className={`transition-transform duration-300 ${showHamzaSub ? 'rotate-180' : ''}`} />
                                                            </button>
                                                            {showHamzaSub && (
                                                                <div className="mr-3 pr-3 border-r-2 border-slate-200 flex flex-col gap-1 py-1">
                                                                    <button type="button" onClick={() => { setActiveSubTab('emploi'); setActiveStaff(practicalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeSubTab === 'emploi' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        📅 البرنامج
                                                                    </button>
                                                                    <button type="button" onClick={() => { setActiveSubTab('vehicule'); setActiveStaff(practicalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeSubTab === 'vehicule' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        🚗 السيارة
                                                                    </button>
                                                                    <button type="button" onClick={() => { setActiveSubTab('cash'); setActiveStaff(practicalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeSubTab === 'cash' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        💰 الصندوق
                                                                    </button>
                                                                    <button type="button" onClick={() => { setActiveSubTab(selectedAgency?.name === 'Boudinar' ? 'exams-car' : 'exams'); setActiveStaff(practicalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${(activeSubTab === 'exams' || activeSubTab === 'exams-car') ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        📝 الامتحانات
                                                                    </button>
                                                                    <button type="button" onClick={() => { setActiveSubTab('suivi'); setActiveStaff(practicalInstructor); setIsSidebarOpen(false); }} className={`flex items-center gap-2 p-3 rounded-lg text-[10px] font-black transition-all ${activeSubTab === 'suivi' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}>
                                                                        📊 التتبع
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowHeavyExamsMenu(prev => !prev);
                                        setShowNathariSub(false);
                                        setShowHamzaSub(false);
                                        setShowAgenciesMenu(false);
                                    }}
                                    className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all
                                        ${activeSubTab === 'exams-truck' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'}`}
                                >
                                    <span className="flex items-center gap-2">🚛 امتحانات الوزن الثقيل</span>
                                    <ChevronDown size={16} className={`transition-transform duration-300 ${showHeavyExamsMenu ? 'rotate-180' : ''}`} />
                                </button>
                                {showHeavyExamsMenu && (
                                    <div className="mr-4 pr-4 border-r-2 border-slate-200 flex flex-col gap-1.5 py-2 mt-1.5">
                                        <button
                                            type="button"
                                            onClick={() => handleSelectHeavyCategory('A', true)}
                                            className={`flex items-center justify-between p-3 rounded-xl text-[11px] font-black transition-all text-right ${activeSubTab === 'exams-truck' && heavyExamCategory === 'A' ? 'bg-[#0F5A3E] text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                        >
                                            <span>🏍️ امتحانات A</span>
                                            <span className="text-[9px] opacity-80">A</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleSelectHeavyCategory('CDE', true)}
                                            className={`flex items-center justify-between p-3 rounded-xl text-[11px] font-black transition-all text-right ${activeSubTab === 'exams-truck' && heavyExamCategory === 'CDE' ? 'bg-slate-900 text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                        >
                                            <span>🚛 امتحانات C, D, E</span>
                                            <span className="text-[9px] opacity-80">CDE</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    const boudinar = agencies.find(a => a.name === 'Boudinar');
                                    if (boudinar) setSelectedAgency(boudinar);
                                    setActiveStaff('Hamza');
                                    setActiveSubTab('gprs');
                                    setShowNathariSub(false);
                                    setShowHamzaSub(false);
                                    setShowHeavyExamsMenu(false);
                                    setShowAgenciesMenu(false);
                                    setIsSidebarOpen(false);
                                }}
                                className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all
                                    ${activeSubTab === 'gprs' ? 'bg-blue-600 text-white border-blue-600 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-blue-50'}`}
                            >
                                <span className="flex items-center gap-2">🛰️ GPRS</span>
                                <Gauge size={16} />
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setActiveStaff('holidays');
                                    setShowNathariSub(false);
                                    setShowHamzaSub(false);
                                    setShowHeavyExamsMenu(false);
                                    setShowAgenciesMenu(false);
                                    setIsSidebarOpen(false);
                                }}
                                className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all
                                    ${activeStaff === 'holidays' ? 'bg-orange-500 text-white border-orange-500 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-orange-50'}`}
                            >
                                <span className="flex items-center gap-2">📅 تتبع العطل</span>
                                <Calendar size={16} />
                            </button>

                            {fleetAlertCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveStaff('fleet');
                                        setActiveFleetView('alerts');
                                        setShowFleetAlertsBanner(true);
                                        refreshFleetAlertStatus();
                                        setShowNathariSub(false);
                                        setShowHamzaSub(false);
                                        setShowHeavyExamsMenu(false);
                                        setShowAgenciesMenu(false);
                                        setIsSidebarOpen(false);
                                    }}
                                    className="w-full flex items-center justify-between px-4 py-2.5 rounded-[18px] bg-rose-600 text-white border border-rose-500 shadow-md shadow-rose-600/30 animate-pulse cursor-pointer transition-all hover:bg-rose-700"
                                >
                                    <span className="flex items-center gap-2 text-[10px] font-black">
                                        <AlertTriangle size={14} className="shrink-0" />
                                        <span>تنبيه صيانة السيارة</span>
                                    </span>
                                    <span className="bg-white text-rose-600 text-[10px] font-black px-2 py-0.5 rounded-full leading-none">
                                        {fleetAlertCount}
                                    </span>
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => {
                                    setActiveStaff('fleet');
                                    setActiveFleetView(fleetAlertCount > 0 ? 'alerts' : 'fleet');
                                    setShowFleetAlertsBanner(true);
                                    refreshFleetAlertStatus();
                                    setShowNathariSub(false);
                                    setShowHamzaSub(false);
                                    setShowHeavyExamsMenu(false);
                                    setShowAgenciesMenu(false);
                                    setIsSidebarOpen(false);
                                }}
                                className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all
                                    ${fleetAlertCount > 0
                                        ? activeStaff === 'fleet'
                                            ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-600/30'
                                            : 'bg-rose-50 text-rose-700 border-rose-500 shadow-sm shadow-rose-500/20 hover:bg-rose-100'
                                        : activeStaff === 'fleet'
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/25'
                                            : 'bg-emerald-50 text-emerald-700 border-emerald-500 hover:bg-emerald-100'
                                    }`}
                            >
                                <span className="flex items-center gap-2"> تسيير مصاريف الصيانة للسيارات </span>
                                <span className="flex items-center gap-1.5">
                                    {fleetAlertCount > 0 && (
                                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full leading-none ${
                                            activeStaff === 'fleet' ? 'bg-white text-rose-600' : 'bg-rose-600 text-white'
                                        }`}>
                                            {fleetAlertCount}
                                        </span>
                                    )}
                                    <Car size={16} />
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setActiveStaff('penalties');
                                    setShowNathariSub(false);
                                    setShowHamzaSub(false);
                                    setShowHeavyExamsMenu(false);
                                    setShowAgenciesMenu(false);
                                    setIsSidebarOpen(false);
                                }}
                                className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all mt-2
                                    ${activeStaff === 'penalties'
                                        ? 'bg-[#ef4444] text-white border-[#ef4444] shadow-lg shadow-red-500/20'
                                        : 'bg-slate-50 text-slate-500 border-transparent hover:bg-red-50'}`}
                            >
                                <span className="flex items-center gap-2"> نضام عقوبات العاملين </span>
                                <Scale size={16} />
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setActiveStaff('fleetOperations');
                                    setShowNathariSub(false);
                                    setShowHamzaSub(false);
                                    setShowHeavyExamsMenu(false);
                                    setShowAgenciesMenu(false);
                                    setIsSidebarOpen(false);
                                }}
                                className={`w-full flex items-center gap-3 p-4 rounded-[25px] border-2 font-black italic transition-all mt-2 text-xs md:text-sm
                                    ${activeStaff === 'fleetOperations' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'}`}
                            >
                                <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-slate-200/50 text-slate-700 shrink-0">
                                    <Car size={16} />
                                </span>

                                <span className="block text-right whitespace-nowrap overflow-hidden text-ellipsis">
                                    طلبات تسليم وارجاع السيارات
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setActiveStaff('extraHours');
                                    setShowNathariSub(false);
                                    setShowHamzaSub(false);
                                    setShowHeavyExamsMenu(false);
                                    setShowAgenciesMenu(false);
                                    setIsSidebarOpen(false);
                                }}
                                className={`w-full flex items-center justify-between p-5 rounded-[25px] border-2 font-black italic transition-all mt-2
                                    ${activeStaff === 'extraHours' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'}`}
                            >
                                <span className="flex items-center gap-2">⏰ الساعات الإضافية</span>
                                <Clock size={16} />
                            </button>
                        </div>
                    </aside>
                </div>
            )}
        </div>
    );
}

// ==========================================
// Fleet Control Panel (Fleet Operations)
// ==========================================
function ManagerFleetOperations() {
    const [records, setRecords] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [vehicleFilter, setVehicleFilter] = useState('Clio 4');

    const [isFleetModalOpen, setIsFleetModalOpen] = useState(false);
    const [fleetImages, setFleetImages] = useState<File[]>([]);
    const [fleetFormData, setFleetFormData] = useState({
        action_type: 'handover',
        vehicle_name: 'Clio 4',
        operator_name: '',
        counterparty_name: '',
        log_date: new Date().toISOString().split('T')[0],
        log_time: new Date().toTimeString().split(' ')[0].slice(0, 5),
        km_reading: '',
        fuel_expenses: ''
    });

    const fetchRecords = async (filter: string) => {
        setLoading(true);
        const cleanFilter = filter.split(' ')[0].trim();

        const { data } = await supabase
            .from('fleet_operations')
            .select('*')
            .ilike('vehicle_name', `%${cleanFilter}%`)
            .order('created_at', { ascending: false });

        if (data) setRecords(data);
        setLoading(false);
    };

    useEffect(() => { fetchRecords(vehicleFilter); }, [vehicleFilter]);

    const handleVehicleChange = (val: string) => {
        setVehicleFilter(val);
    };

    const handleSave = async (id: string, max_vitesse: string, manager_notes: string) => {
        const { error } = await supabase
            .from('fleet_operations')
            .update({ max_vitesse, manager_notes })
            .eq('id', id);
        if (!error) {
            alert('✅ تم تحديث بيانات المراقبة بنجاح');
            fetchRecords(vehicleFilter);
        } else {
            alert('Error: ' + error.message);
        }
    };

    const handleDeleteFleet = async (id: string) => {
        try {
            const { error } = await supabase
                .from('fleet_operations')
                .delete()
                .eq('id', id);

            if (error) throw error;
            alert('✅ تم حذف العملية بنجاح');
            fetchRecords(vehicleFilter);
        } catch (error: any) {
            alert('❌ خطأ في الحذف: ' + error.message);
        }
    };

    const uploadImages = async (files: File[]) => {
        const urls: string[] = [];
        if (!files || files.length === 0) return urls;

        for (const file of files) {
            const fileExt = file.name.split('.').pop();
            const fileName = `${Math.random()}.${fileExt}`;
            const filePath = `fleet/${fileName}`;
            const { error: uploadError } = await supabase.storage.from('images').upload(filePath, file);

            if (!uploadError) {
                const { data: urlData } = supabase.storage.from('images').getPublicUrl(filePath);
                urls.push(urlData.publicUrl);
            }
        }
        return urls;
    };

    const handleFleetSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            if (fleetFormData.action_type === 'handover') {
                const uploadedHandoverUrls = await uploadImages(fleetImages);
                const handoverMapped = uploadedHandoverUrls.map(url => JSON.stringify({ type: 'handover', url }));

                const { error } = await supabase.from('fleet_operations').insert([{
                    vehicle_name: fleetFormData.vehicle_name,
                    action_type: 'handover',
                    operator_name: fleetFormData.operator_name || 'يونس (المدير)',
                    counterparty_name: fleetFormData.counterparty_name,
                    log_date: fleetFormData.log_date,
                    log_time: fleetFormData.log_time,
                    km_reading: Number(fleetFormData.km_reading),
                    status: 'open',
                    images_urls: handoverMapped
                }]);
                if (error) throw error;

            } else {
                const { data: openRow, error: fetchErr } = await supabase.from('fleet_operations')
                    .select('*')
                    .eq('vehicle_name', fleetFormData.vehicle_name)
                    .eq('status', 'open')
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .single();

                if (fetchErr || !openRow) {
                    throw new Error(`لا توجد عملية تسليم مفتوحة للسيارة (${fleetFormData.vehicle_name}) لتسجيل إرجاعها.`);
                }

                const uploadedReturnUrls = await uploadImages(fleetImages);
                const returnMapped = uploadedReturnUrls.map(url => JSON.stringify({ type: 'return', url }));

                const existingImages = openRow.images_urls || [];
                const finalCombinedImages = [...existingImages, ...returnMapped];
                const distance = Number(fleetFormData.km_reading) - Number(openRow.km_reading);

                const { error: updateErr } = await supabase.from('fleet_operations')
                    .update({
                        log_date_return: fleetFormData.log_date,
                        log_time_return: fleetFormData.log_time,
                        km_reading_return: Number(fleetFormData.km_reading),
                        fuel_expenses: Number(fleetFormData.fuel_expenses) || 0,
                        images_urls: finalCombinedImages,
                        distance_traveled: distance >= 0 ? distance : 0,
                        status: 'closed'
                    })
                    .eq('id', openRow.id);

                if (updateErr) throw updateErr;
            }

            let agencyVal = 'Boudinar';
            if (fleetFormData.vehicle_name.includes('Clio')) agencyVal = 'Krona';
            else if (fleetFormData.vehicle_name.includes('Opel')) agencyVal = 'Tazaghine';
            else if (fleetFormData.vehicle_name.includes('Dacia')) agencyVal = 'Azghar';
            else if (fleetFormData.vehicle_name.includes('Peugeot')) agencyVal = 'Boudinar';
            else if (fleetFormData.vehicle_name.includes('Mercedes 250')) agencyVal = 'Boudinar';

            const notifMsg = fleetFormData.action_type === 'handover'
                ? `📥 تم تسليم سيارة: ${fleetFormData.vehicle_name}`
                : `📤 تم إرجاع سيارة: ${fleetFormData.vehicle_name}`;

            await supabase.from('fleet_operations_notifications').insert([{
                agency: agencyVal,
                vehicle_name: fleetFormData.vehicle_name,
                message: notifMsg,
                is_read: false
            }]);

            alert('✅ تم تسجيل العملية بنجاح');
            setIsFleetModalOpen(false);

            setFleetFormData({
                action_type: 'handover',
                vehicle_name: fleetFormData.vehicle_name,
                operator_name: '',
                counterparty_name: '',
                log_date: new Date().toISOString().split('T')[0],
                log_time: new Date().toTimeString().split(' ')[0].substring(0, 5),
                km_reading: '',
                fuel_expenses: '',
            });
            setFleetImages([]);
            fetchRecords(vehicleFilter);

        } catch (error: any) {
            alert('❌ خطأ: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleEditFleet = (row: any) => {
        setFleetFormData({
            action_type: row.status === 'open' ? 'return' : 'handover',
            vehicle_name: row.vehicle_name || vehicleFilter,
            operator_name: row.operator_name || '',
            counterparty_name: row.counterparty_name || '',
            log_date: row.log_date || new Date().toISOString().split('T')[0],
            log_time: (row.log_time || '08:00').slice(0, 5),
            km_reading: row.km_reading != null ? String(row.km_reading) : '',
            fuel_expenses: row.fuel_expenses != null ? String(row.fuel_expenses) : '',
        });
        setFleetImages([]);
        setIsFleetModalOpen(true);
    };

    const getDriverBadge = () => {
        if (vehicleFilter === 'Dacia') return "👤 السائق: بلال • وكالة كرونا";
        if (vehicleFilter === 'Peugeot') return "👤 السائق: حمزة • وكالة بودينار";
        if (vehicleFilter === 'Opel') return "👤 السائق: بلقاسمي • وكالة تازغين";
        if (vehicleFilter === 'Clio') return "👤 السائق: إسماعيل • وكالة ازغار";
        if (vehicleFilter === 'Mercedes 250') return "👤 السائق: يونس (المدير)";
        return "🗂️ سيارة الأسطول الحالية";
    };

    return (
        <div className="bg-white p-6 md:p-8 rounded-[35px] shadow-sm border border-slate-200 w-full" dir="rtl">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b border-slate-100 pb-6">
                <div className="text-right">
                    <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-2 flex items-center gap-2 justify-start">
                        <Car size={22} className="text-slate-700" /> طلبات تسليم وارجاع السيارات
                    </h2>
                    <span className="text-xs font-bold text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100 inline-block">
                        {getDriverBadge()}
                    </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                    <button
                        type="button"
                        onClick={() => setIsFleetModalOpen(true)}
                        className="flex items-center justify-center gap-1.5 text-white bg-slate-900 hover:bg-black px-4 py-2.5 rounded-xl text-xs font-black transition-colors shadow-sm whitespace-nowrap border-none cursor-pointer"
                    >
                        <span>📋 تسجيل عملية جديدة</span>
                    </button>

                    <div className="w-full md:w-56 text-right">
                        <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">تصفية حسب السيارة</label>
                        <select
                            value={vehicleFilter}
                            onChange={(e) => handleVehicleChange(e.target.value)}
                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300 cursor-pointer"
                        >
                            <option value="Clio">Clio</option>
                            <option value="Peugeot">Peugeot</option>
                            <option value="Opel">Opel</option>
                            <option value="Dacia">Dacia</option>
                            <option value="Mercedes 250">Mercedes 250</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="overflow-x-auto w-full">
                <table className="w-full text-right border-collapse text-xs font-black" style={{ minWidth: '1300px' }}>
                    <thead>
                        <tr className="bg-slate-50 border-b-2 border-slate-200 text-slate-400 text-[11px] uppercase">
                            <th className="p-3 rounded-tr-xl">الحالة</th>
                            <th className="p-3">السيارة</th>
                            <th className="p-3">من</th>
                            <th className="p-3">الى</th>
                            <th className="p-3">📥 تسليم (KM / تاريخ)</th>
                            <th className="p-3">📤 إرجاع (KM / تاريخ)</th>
                            <th className="p-3">مسافة</th>
                            <th className="p-3">البنزين</th>
                            <th className="p-3 text-center">📸 صور التسليم</th>
                            <th className="p-3 text-center">📸 صور الإرجاع</th>
                            <th className="p-3">السرعة القصوى</th>
                            <th className="p-3">ملاحظات</th>
                            <th className="p-3 text-center rounded-tl-xl">🛠️ الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800">
                        {loading ? (
                            <tr>
                                <td colSpan={13} className="p-8 text-center text-slate-400 font-black">
                                    جاري التحميل...
                                </td>
                            </tr>
                        ) : records.length === 0 ? (
                            <tr>
                                <td colSpan={13} className="p-8 text-center text-slate-400 font-black">
                                    لا توجد عمليات مسجلة لهذه السيارة
                                </td>
                            </tr>
                        ) : (
                            records.map(row => (
                                <FleetRow
                                    key={row.id}
                                    row={row}
                                    onSave={handleSave}
                                    onDelete={handleDeleteFleet}
                                    onEdit={handleEditFleet}
                                />
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {isFleetModalOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl w-full max-w-lg border border-slate-200 text-right max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-black text-slate-800">📋 طلب تسليم أو إرجاع سيارة</h2>
                            <button
                                type="button"
                                onClick={() => { setIsFleetModalOpen(false); setFleetImages([]); }}
                                className="p-2 bg-slate-100 rounded-full hover:bg-slate-200 text-slate-500 font-bold border-none cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleFleetSubmit} className="space-y-5">
                            <div className="flex bg-slate-100 p-1 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => { setFleetFormData({ ...fleetFormData, action_type: 'handover' }); setFleetImages([]); }}
                                    className={`flex-1 py-2 text-xs font-black rounded-lg transition-all border-none cursor-pointer ${fleetFormData.action_type === 'handover' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'}`}
                                >
                                    📥 تسليم (خروج)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setFleetFormData({ ...fleetFormData, action_type: 'return' }); setFleetImages([]); }}
                                    className={`flex-1 py-2 text-xs font-black rounded-lg transition-all border-none cursor-pointer ${fleetFormData.action_type === 'return' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'}`}
                                >
                                    📤 إرجاع (دخول)
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">السيارة</label>
                                    <select
                                        required
                                        value={fleetFormData.vehicle_name}
                                        onChange={(e) => setFleetFormData({ ...fleetFormData, vehicle_name: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300 cursor-pointer"
                                    >
                                        <option value="Clio">Clio</option>
                                        <option value="Peugeot">Peugeot</option>
                                        <option value="Opel">Opel</option>
                                        <option value="Dacia">Dacia</option>
                                        <option value="Mercedes 250">Mercedes 250</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                                        {fleetFormData.action_type === 'handover' ? '👤 المسؤول عن التسليم (مِن)' : '👤 السائق لي جاب السيارة (مِن)'}
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={fleetFormData.operator_name}
                                        onChange={(e) => setFleetFormData({ ...fleetFormData, operator_name: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                        placeholder="مثال: يونس، حمزة، بلال..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                                        {fleetFormData.action_type === 'handover' ? '👤 السائق لي شد السيارة (إلى)' : '👤 المسؤول لي استلم السيارة (إلى)'}
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={fleetFormData.counterparty_name}
                                        onChange={(e) => setFleetFormData({ ...fleetFormData, counterparty_name: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                        placeholder="مثال: بلال، يونس..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">التاريخ</label>
                                    <input
                                        type="date"
                                        required
                                        value={fleetFormData.log_date}
                                        onChange={(e) => setFleetFormData({ ...fleetFormData, log_date: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300 cursor-pointer"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">الوقت</label>
                                    <input
                                        type="time"
                                        required
                                        value={fleetFormData.log_time}
                                        onChange={(e) => setFleetFormData({ ...fleetFormData, log_time: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300 cursor-pointer"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                                        {fleetFormData.action_type === 'handover' ? 'الكيلومتراج عند الخروج (KM)' : 'الكيلومتراج عند الرجوع (KM)'}
                                    </label>
                                    <input
                                        type="number"
                                        required
                                        value={fleetFormData.km_reading}
                                        onChange={(e) => setFleetFormData({ ...fleetFormData, km_reading: e.target.value })}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                        placeholder="0"
                                    />
                                </div>

                                {fleetFormData.action_type === 'return' && (
                                    <div className="sm:col-span-2">
                                        <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">مصاريف الوقود (DH)</label>
                                        <input
                                            type="number"
                                            required
                                            value={fleetFormData.fuel_expenses}
                                            onChange={(e) => setFleetFormData({ ...fleetFormData, fuel_expenses: e.target.value })}
                                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300"
                                            placeholder="0"
                                        />
                                    </div>
                                )}

                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">📸 صور السيارة</label>
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/*"
                                        onChange={(e) => {
                                            if (e.target.files) {
                                                const newFiles = Array.from(e.target.files);
                                                setFleetImages((prev) => [...prev, ...newFiles]);
                                            }
                                        }}
                                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2 text-sm font-bold text-slate-800 outline-none focus:border-slate-300 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-slate-200 cursor-pointer"
                                    />
                                    {fleetImages.length > 0 && (
                                        <p className="text-[10px] font-black text-emerald-600 mt-1">📊 تم اختيار {fleetImages.length} صور جاهزة للرفع.</p>
                                    )}
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-slate-900 text-white rounded-xl py-3.5 text-sm font-black mt-2 hover:bg-slate-800 transition-colors disabled:opacity-50 border-none cursor-pointer"
                            >
                                {loading ? 'جاري الحفظ والرفع...' : '✅ تأكيد العملية وإدراجها'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

function FleetRow({
    row,
    onSave,
    onDelete,
    onEdit
}: {
    row: any;
    onSave: (id: string, max_vitesse: string, manager_notes: string) => void;
    onDelete?: (id: string) => void;
    onEdit?: (row: any) => void;
}) {
    const [maxVitesse, setMaxVitesse] = useState(row.max_vitesse || '');
    const [managerNotes, setManagerNotes] = useState(row.manager_notes || '');
    const [isEditable, setIsEditable] = useState(false);

    const isClosed = row.status === 'closed';

    const parsedImages: any[] = [];

    if (row.images_urls) {
        if (Array.isArray(row.images_urls)) {
            row.images_urls.forEach((item: any) => {
                if (typeof item === 'string' && (item.startsWith('[') || item.startsWith('{'))) {
                    try {
                        const p = JSON.parse(item);
                        if (Array.isArray(p)) parsedImages.push(...p);
                        else parsedImages.push(p);
                    } catch { parsedImages.push(item); }
                } else {
                    parsedImages.push(item);
                }
            });
        } else if (typeof row.images_urls === 'string') {
            try {
                const p = JSON.parse(row.images_urls);
                if (Array.isArray(p)) parsedImages.push(...p);
                else parsedImages.push(p);
            } catch {
                parsedImages.push(row.images_urls);
            }
        }
    }

    const handleConfirmSave = () => {
        onSave(row.id, maxVitesse, managerNotes);
        setIsEditable(false);
    };

    const getImageUrl = (imgItem: any) => {
        if (!imgItem) return '';
        if (typeof imgItem === 'string') {
            if (imgItem.includes('||')) return imgItem.split('||')[0];
            return imgItem;
        }
        return imgItem.url || '';
    };

    const handoverImages = parsedImages.filter(img => {
        if (!img) return false;
        if (typeof img === 'string') {
            if (img.includes('||return')) return false;
            if (img.includes('||handover')) return true;
            try {
                const p = JSON.parse(img);
                return p.type === 'handover' || !p.type;
            } catch { return true; }
        }
        return img.type === 'handover' || !img.type;
    });

    const returnImages = parsedImages.filter(img => {
        if (!img) return false;
        if (typeof img === 'string') {
            if (img.includes('||return')) return true;
            try {
                const p = JSON.parse(img);
                return p.type === 'return';
            } catch { return false; }
        }
        return img.type === 'return';
    });

    return (
        <tr className={`hover:bg-slate-50/60 transition-colors align-top border-b border-slate-100 ${isEditable ? 'bg-amber-50/20' : ''}`}>
            <td className="p-3">
                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black tracking-wide whitespace-nowrap ${isClosed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {isClosed ? '✅ مغلق' : '🟡 مفتوح'}
                </span>
            </td>
            <td className="p-3 text-slate-700 whitespace-nowrap font-black">{row.vehicle_name || '---'}</td>
            <td className="p-3 text-slate-700 whitespace-nowrap">{row.operator_name || '---'}</td>
            <td className="p-3 text-slate-600 whitespace-nowrap">{row.counterparty_name || '---'}</td>
            <td className="p-3" dir="ltr">
                <div className="flex flex-col items-end gap-0.5">
                    <span className="font-bold text-slate-900">{row.km_reading ?? '---'} km</span>
                    <span className="text-[10px] text-slate-400 whitespace-nowrap">{row.log_date} {row.log_time}</span>
                </div>
            </td>
            <td className="p-3" dir="ltr">
                {isClosed ? (
                    <div className="flex flex-col items-end gap-0.5">
                        <span className="font-bold text-slate-900">{row.km_reading_return ?? '---'} km</span>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap">{row.log_date_return} {row.log_time_return}</span>
                    </div>
                ) : (
                    <span className="text-slate-300 italic text-[10px] whitespace-nowrap">لم يُرجع بعد</span>
                )}
            </td>
            <td className="p-3">
                {isClosed && row.distance_traveled != null ? (
                    <span className="bg-blue-50 text-blue-800 px-2.5 py-1 rounded-lg text-[10px] font-black whitespace-nowrap">
                        {row.distance_traveled} km
                    </span>
                ) : <span className="text-slate-300">---</span>}
            </td>
            <td className="p-3">
                {isClosed && row.fuel_expenses != null ? (
                    <span className="bg-orange-50 text-orange-800 px-2.5 py-1 rounded-lg text-[10px] font-black whitespace-nowrap">
                        {row.fuel_expenses} DH
                    </span>
                ) : <span className="text-slate-300">---</span>}
            </td>

            <td className="p-3 text-center align-middle">
                <div className="flex justify-center items-center gap-1.5 min-w-[90px]">
                    {handoverImages.length > 0 ? (
                        handoverImages.map((img, i) => {
                            const url = getImageUrl(img);
                            if (!url) return null;
                            return (
                                <img
                                    key={i}
                                    src={url}
                                    alt="تسليم"
                                    className="w-9 h-9 min-w-[36px] min-h-[36px] aspect-square object-cover rounded-xl border border-slate-200 shadow-sm cursor-pointer hover:scale-110 transition-transform shrink-0"
                                    onClick={() => window.open(url, '_blank')}
                                />
                            );
                        })
                    ) : (
                        <span className="text-slate-300 font-bold select-none">—</span>
                    )}
                </div>
            </td>

            <td className="p-3 text-center align-middle">
                <div className="flex justify-center items-center gap-1.5 min-w-[90px]">
                    {returnImages.length > 0 ? (
                        returnImages.map((img, i) => {
                            const url = getImageUrl(img);
                            if (!url) return null;
                            return (
                                <img
                                    key={i}
                                    src={url}
                                    alt="إرجاع"
                                    className="w-9 h-9 min-w-[36px] min-h-[36px] aspect-square object-cover rounded-xl border border-slate-200 shadow-sm cursor-pointer hover:scale-110 transition-transform shrink-0"
                                    onClick={() => window.open(url, '_blank')}
                                />
                            );
                        })
                    ) : (
                        <span className="text-slate-300 font-bold select-none">—</span>
                    )}
                </div>
            </td>

            <td className="p-3">
                <input
                    type="text"
                    disabled={!isEditable}
                    value={maxVitesse}
                    onChange={e => setMaxVitesse(e.target.value)}
                    placeholder="km/h"
                    className={`w-16 border-2 rounded-lg px-2 py-1.5 outline-none text-center text-xs font-bold transition-colors ${isEditable ? 'bg-white border-amber-400 focus:border-amber-500' : 'bg-slate-50 border-slate-100 text-slate-500 cursor-not-allowed'}`}
                />
            </td>
            <td className="p-3">
                <input
                    type="text"
                    disabled={!isEditable}
                    value={managerNotes}
                    onChange={e => setManagerNotes(e.target.value)}
                    placeholder="ملاحظات..."
                    className={`w-36 border-2 rounded-lg px-2 py-1.5 outline-none text-xs font-bold transition-colors ${isEditable ? 'bg-white border-amber-400 focus:border-amber-500' : 'bg-slate-50 border-slate-100 text-slate-500 cursor-not-allowed'}`}
                />
            </td>

            <td className="p-3 text-center">
                <div className="flex flex-col items-center gap-1 min-w-[120px]">
                    {isEditable ? (
                        <button
                            type="button"
                            onClick={handleConfirmSave}
                            className="w-full px-2 py-1 text-[10px] font-black text-white bg-amber-600 hover:bg-amber-700 rounded-md transition-colors shadow-sm border-none cursor-pointer"
                        >
                            💾 حفظ التغييرات
                        </button>
                    ) : (
                        <div className="w-full text-center text-[10px] font-bold text-slate-400 py-1 bg-slate-50 rounded-md border border-slate-100 select-none">
                            🔒 السطر مقفول
                        </div>
                    )}
                    <div className="flex gap-1 w-full">
                        <button
                            type="button"
                            onClick={() => {
                                if (isEditable) {
                                    setMaxVitesse(row.max_vitesse || '');
                                    setManagerNotes(row.manager_notes || '');
                                    setIsEditable(false);
                                } else {
                                    setIsEditable(true);
                                }
                            }}
                            className={`flex-1 py-0.5 text-[10px] font-black rounded-md transition-colors border cursor-pointer ${isEditable ? 'text-slate-700 bg-slate-100 border-slate-300 hover:bg-slate-200' : 'text-emerald-700 bg-emerald-50 border-emerald-100 hover:bg-emerald-100'}`}
                        >
                            {isEditable ? 'إلغاء' : 'تعديل'}
                        </button>
                        {onEdit && (
                            <button
                                type="button"
                                onClick={() => onEdit(row)}
                                className="flex-1 py-0.5 text-[10px] font-black text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors border border-blue-100 cursor-pointer"
                            >
                                عملية
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => { if (confirm('واش بصح باغي تمسح هاد السطر؟')) onDelete?.(row.id); }}
                            className="flex-1 py-0.5 text-[10px] font-black text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-md transition-colors border border-rose-100 cursor-pointer"
                        >
                            حذف
                        </button>
                    </div>
                </div>
            </td>
        </tr>
    );
}