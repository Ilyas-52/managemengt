'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';

interface MotoAWeeklyTranchesReportProps {
  students: any[];
  agenceName?: string;
  selectedDate: Date;
}

const toIsoDay = (rawDate: any): string => {
  if (!rawDate) return '';
  if (rawDate instanceof Date) {
    if (Number.isNaN(rawDate.getTime())) return '';
    const y = rawDate.getFullYear();
    const m = String(rawDate.getMonth() + 1).padStart(2, '0');
    const d = String(rawDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const match = String(rawDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  const dt = new Date(rawDate);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toDateInputValue = (d: Date) => toIsoDay(d);

export default function MotoAWeeklyTranchesReport({
  students,
  agenceName = '',
  selectedDate,
}: MotoAWeeklyTranchesReportProps) {
  const [weekDate, setWeekDate] = useState<Date>(() => selectedDate || new Date());

  useEffect(() => {
    if (selectedDate instanceof Date && !Number.isNaN(selectedDate.getTime())) {
      setWeekDate(selectedDate);
    }
  }, [selectedDate]);

  const getWeekBounds = (dateInput: Date) => {
    const base =
      dateInput instanceof Date && !Number.isNaN(dateInput.getTime())
        ? dateInput
        : new Date();
    const day = base.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const start = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() + diffToMonday,
      0,
      0,
      0,
      0
    );
    const end = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + 6,
      23,
      59,
      59,
      999
    );
    return {
      start,
      end,
      startIso: toIsoDay(start),
      endIso: toIsoDay(end),
    };
  };

  const shiftWeek = (deltaDays: number) => {
    setWeekDate((prev) => {
      const base =
        prev instanceof Date && !Number.isNaN(prev.getTime()) ? prev : new Date();
      return new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays);
    });
  };

  const handlePrintMotoAWeeklyTranches = () => {
    const { start, end, startIso, endIso } = getWeekBounds(weekDate);

    const motoAStudents = (students || []).filter((s) => {
      const sType = String(s?.license_type || s?.licenseType || '')
        .trim()
        .toUpperCase();
      return sType === 'A';
    });

    const rows: {
      studentName: string;
      institution: string;
      trancheLabel: string;
      amount: number;
      dateStr: string;
      sortIso: string;
    }[] = [];

    for (const st of motoAStudents) {
      const fullName = `${st?.first_name || st?.firstName || ''} ${
        st?.last_name || st?.lastName || ''
      }`.trim();

      const inst = String(
        st?.training_center ||
          st?.trainingCenter ||
          st?.institution_name ||
          st?.institutionName ||
          st?.training_location ||
          st?.agence_name ||
          agenceName ||
          '-'
      ).trim();

      const card =
        st?.candidate_card && typeof st.candidate_card === 'object' ? st.candidate_card : {};
      const fees = card?.fees && typeof card.fees === 'object' ? card.fees : {};

      for (let i = 1; i <= 6; i++) {
        const val = Number(st?.[`t${i}`] ?? st?.[`tranche_${i}`] ?? 0) || 0;
        if (val <= 0) continue;

        const rawTrancheDate =
          st?.[`t${i}_date`] ||
          st?.[`tranche_${i}_date`] ||
          fees?.[`t${i}`]?.date ||
          card?.[`t${i}_date`] ||
          null;

        const trancheIso = toIsoDay(rawTrancheDate);
        if (!trancheIso) continue;
        if (trancheIso < startIso || trancheIso > endIso) continue;

        const [y, m, d] = trancheIso.split('-');
        rows.push({
          studentName: fullName || '-',
          institution: inst || '-',
          trancheLabel: `الدفعة ${i}`,
          amount: val,
          dateStr: `${d}/${m}/${y}`,
          sortIso: trancheIso,
        });
      }
    }

    rows.sort((a, b) => a.sortIso.localeCompare(b.sortIso));
    const totalAmount = rows.reduce((acc, r) => acc + r.amount, 0);

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    document.body.appendChild(iframe);
    const printWindow = iframe.contentWindow;
    if (!printWindow) return;

    printWindow.document.write(`
      <html dir="rtl">
      <head>
        <title>التقرير الأسبوعي للدفعات - صنف (A)</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap');
          body { font-family: 'Tajawal', Arial, sans-serif; padding: 32px; background: white; direction: rtl; text-align: center; }
          h1 { font-size: 23px; margin-bottom: 6px; color: #000; font-weight: 900; }
          .period { font-size: 14px; margin-bottom: 22px; color: #333; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; border: 2px solid #000; }
          th, td { border: 2px solid #000; padding: 11px; font-size: 13px; }
          thead tr { background-color: #f8fafc; font-weight: 900; }
          .right { text-align: right; }
          .center { text-align: center; }
          .bold { font-weight: 900; }
          tfoot tr { background-color: #f8fafc; font-weight: 900; }
          @media print { body { padding: 10px; } }
        </style>
      </head>
      <body>
        <h1>التقرير الأسبوعي للدفعات - صنف الدراجات (A)</h1>
        <p class="period">
          الوكالة: ${agenceName || 'الوكالة'} | من ${start.toLocaleDateString('fr-FR')} إلى ${end.toLocaleDateString('fr-FR')}
        </p>

        <table>
          <thead>
            <tr>
              <th class="right">المترشح</th>
              <th class="center">المؤسسة</th>
              <th class="center">الدفعة</th>
              <th class="center">التاريخ</th>
              <th class="center">المبلغ (DH)</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length > 0
                ? rows
                    .map(
                      (r) => `
                  <tr>
                    <td class="right bold">${r.studentName}</td>
                    <td class="center">${r.institution}</td>
                    <td class="center">${r.trancheLabel}</td>
                    <td class="center">${r.dateStr}</td>
                    <td class="center bold">${r.amount}</td>
                  </tr>
                `
                    )
                    .join('')
                : `<tr><td colspan="5" class="center bold" style="padding: 36px;">لا توجد دفعات مؤداة لصنف (A) خلال هذا الأسبوع</td></tr>`
            }
          </tbody>
          <tfoot>
            <tr>
              <td colspan="4" class="right">المجموع</td>
              <td class="center">${totalAmount} DH</td>
            </tr>
          </tfoot>
        </table>

        <script>
          window.onload = () => {
            setTimeout(() => {
              window.print();
            }, 600);
          };
        </script>
      </body>
      </html>
    `);

    printWindow.document.close();

    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 3000);
  };

  const { start, end } = getWeekBounds(weekDate);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1">
        <button
          type="button"
          onClick={() => shiftWeek(-7)}
          title="الأسبوع السابق"
          className="h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <ChevronRight size={14} />
        </button>
        <input
          type="date"
          value={toDateInputValue(weekDate)}
          onChange={(e) => {
            if (!e.target.value) return;
            const [y, m, d] = e.target.value.split('-').map(Number);
            setWeekDate(new Date(y, m - 1, d, 12, 0, 0));
          }}
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700"
        />
        <button
          type="button"
          onClick={() => shiftWeek(7)}
          title="الأسبوع التالي"
          className="h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <ChevronLeft size={14} />
        </button>
        <span className="hidden sm:inline px-1.5 text-[11px] font-semibold text-slate-500">
          {start.toLocaleDateString('fr-FR')} - {end.toLocaleDateString('fr-FR')}
        </span>
      </div>

      <button
        type="button"
        onClick={handlePrintMotoAWeeklyTranches}
        className="h-11 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
      >
        <Printer size={15} />
        <span>دفعات الأسبوع (A) — طباعة</span>
      </button>
    </div>
  );
}