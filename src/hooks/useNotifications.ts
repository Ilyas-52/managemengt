'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Notification } from '@/components/NotificationDropdown';

const VEHICLE_AGENCY_MAP: { vehicle: string; agency: string }[] = [
    { vehicle: 'Peugeot 208', agency: 'Boudinar' },
    { vehicle: 'Clio 4', agency: 'Krona' },
    { vehicle: 'Opel Corsa', agency: 'Tazaghine' },
    { vehicle: 'Dacia Sandero', agency: 'Azghar' },
];

// 📅 تاريخ بداية تطبيق التنبيهات المثبتة لعقد التكوين ونهاية التكوين (ابتداءً من 14 دجنبر 2026 فما فوق)
const TRAINING_ALERTS_START_DATE = new Date('2026-12-14T00:00:00');

export function useNotifications(agencyName: string) {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const [selectedDate, setSelectedDate] = useState<string>('');
    const prevContractStatesRef = useRef<Record<string, { contractSigned: boolean; trainingCompleted: boolean }>>({});

    const buildPinnedFleetAlerts = useCallback(async (): Promise<Notification[]> => {
        if (!agencyName) return [];

        const matchedVehicles = VEHICLE_AGENCY_MAP
            .filter(item => item.agency.toLowerCase().trim() === agencyName.toLowerCase().trim())
            .map(item => item.vehicle);

        if (matchedVehicles.length === 0) return [];

        const [{ data: dbAgencies }, { data: logs = [] }, { data: vids = [] }, { data: docs = [] }] = await Promise.all([
            supabase.from('agencies').select('*'),
            supabase.from('vehicle_logs').select('*'),
            supabase.from('vehicle_vidange').select('*').in('vehicle_name', matchedVehicles),
            supabase.from('vehicle_documents').select('*').in('vehicle_name', matchedVehicles),
        ]);

        const mileages: Record<string, number> = {};
        matchedVehicles.forEach(vName => {
            const agencyMatch = (dbAgencies || []).find(a =>
                String(a.name || '').toLowerCase().trim() === agencyName.toLowerCase().trim() ||
                String(a.name || '').includes(agencyName)
            );
            if (agencyMatch && logs) {
                const logsForAgency = logs.filter((l: any) => l.agence_id === agencyMatch.id);
                if (logsForAgency.length > 0) {
                    mileages[vName] = Math.max(...logsForAgency.map((l: any) =>
                        Math.max(Number(l.mileage_end || 0), Number(l.mileage_start || 0))
                    ));
                } else {
                    mileages[vName] = 0;
                }
            } else {
                mileages[vName] = 0;
            }
        });

        const pinnedAlerts: Notification[] = [];
        const nowIso = new Date().toISOString();
        const today = new Date();

        matchedVehicles.forEach(vName => {
            // 1. تنبيهات الفيدونج (أقل من أو يساوي 500 كم أو متجاوز)
            const vid = (vids || []).find((v: any) => v.vehicle_name === vName);
            const currentKm = mileages[vName] || 0;
            if (vid && currentKm > 0 && vid.target_km != null) {
                const remainingKm = Number(vid.target_km) - currentKm;
                if (remainingKm <= 500 && remainingKm > 0) {
                    pinnedAlerts.push({
                        id: `pinned-vidange-${vName}`,
                        staff_name: 'نظام المراقبة',
                        agency: agencyName,
                        message: `السيارة 🚗 ${vName}: المسافة المتبقية أقل من ${remainingKm.toFixed(0)} كم على موعد تغيير الزيت المستهدف!`,
                        is_read: false,
                        created_at: nowIso,
                        isFleet: true,
                        isPinned: true,
                        isCritical: true,
                    });
                } else if (remainingKm <= 0) {
                    pinnedAlerts.push({
                        id: `pinned-vidange-overdue-${vName}`,
                        staff_name: 'نظام المراقبة',
                        agency: agencyName,
                        message: `السيارة 🚗 ${vName}: تم تجاوز المسافة المحددة لتغيير الزيت بـ ${Math.abs(remainingKm).toFixed(0)} كم! يجب التحديث فوراً!`,
                        is_read: false,
                        created_at: nowIso,
                        isFleet: true,
                        isPinned: true,
                        isCritical: true,
                    });
                }
            }

            // 2. تنبيهات الوثائق (10 أيام أو أقل أو منتهية الصلاحية)
            const vehicleDocs = (docs || []).filter((d: any) => d.vehicle_name === vName);
            vehicleDocs.forEach((d: any) => {
                if (!d.expiry_date) return;
                const expDate = new Date(d.expiry_date);
                const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                const docLabel = d.document_type === 'assurance'
                    ? 'التأمين'
                    : d.document_type === 'vignette'
                        ? 'الضريبة السنوية'
                        : 'الفحص التقني';

                if (diffDays <= 0) {
                    pinnedAlerts.push({
                        id: `pinned-doc-expired-${d.id || `${vName}-${d.document_type}`}`,
                        staff_name: 'نظام المراقبة',
                        agency: agencyName,
                        message: `السيارة 🚗 ${vName}: انتهت صلاحية وثيقة ${docLabel} تماماً! يجب التجديد فوراً!`,
                        is_read: false,
                        created_at: nowIso,
                        isFleet: true,
                        isPinned: true,
                        isCritical: true,
                    });
                } else if (diffDays <= 10) {
                    pinnedAlerts.push({
                        id: `pinned-doc-soon-${d.id || `${vName}-${d.document_type}`}`,
                        staff_name: 'نظام المراقبة',
                        agency: agencyName,
                        message: `السيارة 🚗 ${vName}: متبقي ${diffDays} أيام فقط على انتهاء صلاحية وثيقة ${docLabel}!`,
                        is_read: false,
                        created_at: nowIso,
                        isFleet: true,
                        isPinned: true,
                        isCritical: true,
                    });
                }
            });
        });

        return pinnedAlerts;
    }, [agencyName]);

    const buildPinnedTrainingAlerts = useCallback(async (): Promise<Notification[]> => {
        if (!agencyName) return [];

        const { data: agenciesData } = await supabase.from('agencies').select('id, name');
        const matchedAgency = (agenciesData || []).find((a: any) =>
            String(a.name || '').toLowerCase().trim() === agencyName.toLowerCase().trim() ||
            String(a.name || '').includes(agencyName)
        );

        const isBoudinar = agencyName.toLowerCase().trim() === 'boudinar' || agencyName === 'Boudinar';

        const [stRes, truckRes] = await Promise.all([
            matchedAgency?.id
                ? supabase.from('students').select('*').eq('agence_id', matchedAgency.id)
                : supabase.from('students').select('*'),
            isBoudinar
                ? supabase.from('truck_students').select('*')
                : matchedAgency?.id
                    ? supabase.from('truck_students').select('*').eq('agence_id', matchedAgency.id)
                    : supabase.from('truck_students').select('*'),
        ]);

        const allStudents = [
            ...(stRes.data || []).map((s: any) => ({ ...s, _src: 'students' })),
            ...(truckRes.data || []).map((s: any) => ({ ...s, _src: 'truck_students' })),
        ].filter((s: any) => s.status !== 'archived');

        const alerts: Notification[] = [];
        const now = new Date();
        const nowIso = now.toISOString();

        for (const s of allStudents) {
            const key = `${s._src}-${s.id}`;
            const sourceText = `${s.notes || ''} ${s.pratique_note || ''}`;
            let contractSigned = false;
            let trainingCompleted = false;

            const match = sourceText.match(/\[CONTRACT_DATA:({.*?})\]/);
            if (match) {
                try {
                    const parsed = JSON.parse(match[1]);
                    contractSigned = Boolean(parsed.contractSigned);
                    trainingCompleted = Boolean(parsed.trainingCompleted);
                } catch {
                    // تجاهل خطأ التحليل
                }
            }

            // 🔔 إشعار تلقائي عند تقليز عقد التكوين أو نهاية التكوين
            const prevState = prevContractStatesRef.current[key];
            if (prevState) {
                const studentFullName = `${s.first_name || ''} ${s.last_name || ''}`.trim();
                if (!prevState.contractSigned && contractSigned) {
                    await supabase.from('notifications').insert([{
                        ...(matchedAgency?.id ? { agence_id: matchedAgency.id } : {}),
                        agency: agencyName,
                        staff_name: 'نظام المراقبة',
                        message: `✅ تم تقليز عقد التكوين للمترشح: ${studentFullName}`,
                        is_read: false,
                        type: 'STUDENT_UPDATE',
                        category: 'registration',
                        created_at: new Date().toISOString(),
                    }]);
                }
                if (!prevState.trainingCompleted && trainingCompleted) {
                    await supabase.from('notifications').insert([{
                        ...(matchedAgency?.id ? { agence_id: matchedAgency.id } : {}),
                        agency: agencyName,
                        staff_name: 'نظام المراقبة',
                        message: `✅ تم تقليز نهاية التكوين للمترشح: ${studentFullName}`,
                        is_read: false,
                        type: 'STUDENT_UPDATE',
                        category: 'registration',
                        created_at: new Date().toISOString(),
                    }]);
                }
            }
            prevContractStatesRef.current[key] = { contractSigned, trainingCompleted };

            const baseDateStr = s.registration_date || s.created_at;
            if (!baseDateStr) continue;
            const regDate = new Date(baseDateStr);
            if (isNaN(regDate.getTime())) continue;

            // 🛡️ استبعاد المترشحين المسجلين قبل 14 دجنبر 2026 من التنبيهات المثبتة
            if (regDate.getTime() < TRAINING_ALERTS_START_DATE.getTime()) continue;

            const diffDays = Math.floor((now.getTime() - regDate.getTime()) / (1000 * 60 * 60 * 24));
            const fullName = `${s.first_name || ''} ${s.last_name || ''}`.trim();

            if (diffDays >= 3 && !contractSigned) {
                alerts.push({
                    id: `pinned-contract-3d-${key}`,
                    staff_name: 'نظام المراقبة',
                    agency: agencyName,
                    message: `📄 تنبيه مثبت: المترشح ${fullName} تجاوز ${diffDays} أيام من التسجيل ولم يُنجز عقد التكوين بعد!`,
                    is_read: false,
                    created_at: nowIso,
                    isFleet: false,
                    isPinned: true,
                    isCritical: true,
                });
            }

            if (diffDays >= 30 && !trainingCompleted) {
                alerts.push({
                    id: `pinned-training-30d-${key}`,
                    staff_name: 'نظام المراقبة',
                    agency: agencyName,
                    message: `🎓 تنبيه مثبت: المترشح ${fullName} تجاوز شهراً (${diffDays} يوم) من التسجيل ولم يُنجز نهاية التكوين بعد!`,
                    is_read: false,
                    created_at: nowIso,
                    isFleet: false,
                    isPinned: true,
                    isCritical: true,
                });
            }
        }

        return alerts;
    }, [agencyName]);

    const fetchNotifications = useCallback(async (dateFilter?: string) => {
        if (!agencyName) return;

        const targetDate = dateFilter !== undefined ? dateFilter : selectedDate;

        let regularQuery = supabase
            .from('notifications')
            .select('*')
            .eq('agency', agencyName)
            .not('message', 'ilike', '%بمبلغ%')
            .order('created_at', { ascending: false });

        let fleetQuery = supabase
            .from('fleet_operations_notifications')
            .select('*')
            .eq('agency', agencyName)
            .order('created_at', { ascending: false });

        if (targetDate) {
            const startOfDay = `${targetDate}T00:00:00`;
            const endOfDay = `${targetDate}T23:59:59`;

            regularQuery = regularQuery.gte('created_at', startOfDay).lte('created_at', endOfDay);
            fleetQuery = fleetQuery.gte('created_at', startOfDay).lte('created_at', endOfDay);
        } else {
            regularQuery = regularQuery.limit(15);
            fleetQuery = fleetQuery.limit(5);
        }

        // تنبيهات السيارات المثبتة مخصصة للقائمة الجانبية فوق تسيير مصاريف الصيانة ولا تظهر داخل القائمة المنبثقة
        const [regularRes, fleetRes, _fleetPinnedAlerts, trainingPinnedAlerts] = await Promise.all([
            regularQuery,
            fleetQuery,
            buildPinnedFleetAlerts(),
            buildPinnedTrainingAlerts()
        ]);

        const pinnedAlerts = [...trainingPinnedAlerts];

        const normalizedRegular: Notification[] = (regularRes.data || []).map(n => ({
            ...n,
            isFleet: false,
            isPinned: false,
        }));
        const normalizedFleet: Notification[] = (fleetRes.data || []).map(n => ({
            ...n,
            isFleet: true,
            isPinned: false,
        }));

        let combined: Notification[] = [...normalizedRegular, ...normalizedFleet]
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        if (!targetDate) {
            combined = combined.slice(0, 15);
        }

        if (regularRes.error) {
            console.error("❌ [FETCH ERROR]:", regularRes.error.message);
            return;
        }

        setNotifications([...pinnedAlerts, ...combined]);

        const { count: realUnreadCount, error: countError } = await supabase
            .from('notifications')
            .select('*', { count: 'exact', head: true })
            .eq('agency', agencyName)
            .eq('is_read', false)
            .not('message', 'ilike', '%بمبلغ%');

        const { count: fleetUnreadCount } = await supabase
            .from('fleet_operations_notifications')
            .select('*', { count: 'exact', head: true })
            .eq('agency', agencyName)
            .eq('is_read', false);

        if (!countError) {
            const totalUnread = (realUnreadCount || 0) + (fleetUnreadCount || 0) + pinnedAlerts.length;
            setUnreadCount(totalUnread);
        }
    }, [agencyName, selectedDate, buildPinnedFleetAlerts, buildPinnedTrainingAlerts]);

    const handleDateChange = (date: string) => {
        setSelectedDate(date);
        fetchNotifications(date);
    };

    const markAllAsRead = async () => {
        const pinnedCount = notifications.filter(n => n.isPinned).length;
        setUnreadCount(pinnedCount);
        setNotifications(prev => prev.map(n => (n.isPinned ? n : { ...n, is_read: true })));
        await supabase.from('notifications').update({ is_read: true }).eq('agency', agencyName).eq('is_read', false);
        await supabase.from('fleet_operations_notifications').update({ is_read: true }).eq('agency', agencyName).eq('is_read', false);
        fetchNotifications();
    };

    const markSingleAsRead = async (id: string, isFleet?: boolean) => {
        const target = notifications.find(n => n.id === id && !!n.isFleet === !!isFleet);
        if (target?.isPinned) return;

        setNotifications(prev => prev.map(n => (n.id === id && !!n.isFleet === !!isFleet) ? { ...n, is_read: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));

        if (isFleet) {
            await supabase.from('fleet_operations_notifications').update({ is_read: true }).eq('id', id);
        } else {
            await supabase.from('notifications').update({ is_read: true }).eq('id', id);
        }
        fetchNotifications();
    };

    const deleteNotification = async (id: string, isFleet?: boolean) => {
        const deletedNotif = notifications.find(n => n.id === id && !!n.isFleet === !!isFleet);
        if (deletedNotif?.isPinned) return;

        setNotifications(prev => prev.filter(n => !(n.id === id && !!n.isFleet === !!isFleet)));
        if (deletedNotif && !deletedNotif.is_read) {
            setUnreadCount(prev => Math.max(0, prev - 1));
        }

        if (isFleet) {
            await supabase.from('fleet_operations_notifications').delete().eq('id', id);
        } else {
            await supabase.from('notifications').delete().eq('id', id);
        }
        fetchNotifications();
    };

    useEffect(() => {
        if (!agencyName) return;
        fetchNotifications();

        const channel = supabase.channel(`global-notifs-${agencyName}`)
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'notifications', filter: `agency=eq.${agencyName}` },
                () => fetchNotifications()
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'fleet_operations_notifications', filter: `agency=eq.${agencyName}` },
                () => fetchNotifications()
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'students' },
                () => fetchNotifications()
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'truck_students' },
                () => fetchNotifications()
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'vehicle_vidange' },
                () => fetchNotifications()
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'vehicle_documents' },
                () => fetchNotifications()
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'vehicle_logs' },
                () => fetchNotifications()
            )
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [agencyName, fetchNotifications]);

    return {
        notifications,
        unreadCount,
        selectedDate,
        handleDateChange,
        markAllAsRead,
        markSingleAsRead,
        deleteNotification,
        fetchNotifications
    };
}