'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, Menu, X } from 'lucide-react';
import type { ContractAlertItem } from '@/components/theorie/core/contractAlerts';
import type { DossierExamAlertItem } from '@/components/theorie/core/dossierAlerts';

interface TheoryTerminalHeaderProps {
  agenceName: string;
  showMonthPicker: boolean;
  selectedDate: Date;
  onChangeMonth: (nextDate: Date) => void;
  onOpenDrawer: () => void;
  alerts: ContractAlertItem[];
  onSelectAlert: (alert: ContractAlertItem) => void;
  dossierAlerts: DossierExamAlertItem[];
  onToggleDossierSettled: (alertKey: string) => void;
}

export function TheoryTerminalHeader({
  agenceName,
  showMonthPicker,
  selectedDate,
  onChangeMonth,
  onOpenDrawer,
  alerts,
  onSelectAlert,
  dossierAlerts,
  onToggleDossierSettled,
}: TheoryTerminalHeaderProps) {
  const [alertsOpen, setAlertsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!alertsOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setAlertsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [alertsOpen]);

  const pendingDossierCount = dossierAlerts.filter((d) => !d.settled).length;
  const totalBadgeCount = alerts.length + pendingDossierCount;
  const monthValue = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}`;

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm md:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="فتح القائمة"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
        >
          <Menu size={18} />
        </button>
        <span className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-xs font-black">
          وكالة: {agenceName}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div ref={popoverRef} className="relative">
          <button
            type="button"
            onClick={() => setAlertsOpen((prev) => !prev)}
            aria-label="الإشعارات"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          >
            <Bell size={18} />
            {totalBadgeCount > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex min-w-5 h-5 px-1 items-center justify-center rounded-full bg-amber-600 text-[10px] font-black text-white">
                {totalBadgeCount}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div className="absolute left-0 top-12 z-50 w-96 max-w-[92vw] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl text-right space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-black text-slate-900">
                  الإشعارات ({totalBadgeCount})
                </span>
                <button
                  type="button"
                  onClick={() => setAlertsOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-3">
                {/* 1. العقود والتصاريح (A و B) */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-black text-slate-500 px-1">
                    تنبيهات العقود والتصاريح ({alerts.length})
                  </div>
                  {alerts.length === 0 ? (
                    <p className="py-2 text-center text-[11px] font-bold text-slate-400">
                      لا توجد تنبيهات معلقة (ابتداءً من 2027-01-01).
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {alerts.map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setAlertsOpen(false);
                            onSelectAlert(alert);
                          }}
                          className="w-full py-2.5 px-2 text-right hover:bg-slate-50 rounded-xl transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-slate-900 truncate">
                              {alert.studentName}
                            </span>
                            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                              {alert.daysElapsed} أيام
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                            <span className="text-slate-400">صنف {alert.licenseType}</span>
                            {alert.missingContract && (
                              <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700 border border-rose-200">
                                عقد التكوين
                              </span>
                            )}
                            {alert.missingDeclaration && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700 border border-amber-200">
                                تصريح بالشرف
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. تذكير تسوية الملف قبل الامتحان (جميع الأصناف) */}
                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  <div className="text-[11px] font-black text-slate-500 px-1">
                    تذكير تسوية الملف قبل الامتحان ({pendingDossierCount})
                  </div>
                  {dossierAlerts.length === 0 ? (
                    <p className="py-2 text-center text-[11px] font-bold text-slate-400">
                      لا يوجد تذكير قريب للامتحان (ابتداءً من 2027-01-01).
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {dossierAlerts.map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-2.5 space-y-1.5 transition-colors ${
                            item.settled
                              ? 'border-emerald-200 bg-emerald-50/70'
                              : 'border-amber-200 bg-amber-50/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-slate-900 truncate">
                              {item.studentName}
                            </span>
                            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-slate-700 border border-slate-200">
                              صنف {item.licenseType} · {item.daysUntilExam <= 0 ? 'اليوم/فات' : `${item.daysUntilExam}أ`}
                            </span>
                          </div>

                          <p className="text-[10px] font-bold text-slate-600 leading-relaxed">
                            المرجو تسوية جميع وثائق المترشح بسبب قرب الامتحان ({item.examDate}).
                          </p>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => onToggleDossierSettled(item.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-black transition-colors ${
                                item.settled
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white text-emerald-700 border border-emerald-300 hover:bg-emerald-600 hover:text-white'
                              }`}
                            >
                              <CheckCircle2 size={12} />
                              <span>{item.settled ? 'تم التسوية' : 'تأكيد التسوية'}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {showMonthPicker && (
          <input
            type="month"
            value={monthValue}
            onChange={(e) => {
              const [yr, mo] = e.target.value.split('-').map(Number);
              if (yr && mo) onChangeMonth(new Date(yr, mo - 1, 1));
            }}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-black text-slate-700"
          />
        )}
      </div>
    </header>
  );
}