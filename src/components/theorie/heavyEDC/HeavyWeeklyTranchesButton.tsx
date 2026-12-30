'use client';

import { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Printer, X } from 'lucide-react';

interface HeavyWeeklyTranchesButtonProps {
  students: any[];
  agenceName?: string;
  selectedDate: Date;
}

const HEAVY_EDC_TYPES = new Set(['C', 'D', 'E']);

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

export default function HeavyWeeklyTranchesButton({
  students,
  agenceName = '',
  selectedDate,
}: HeavyWeeklyTranchesButtonProps) {
  const [openPicker, setOpenPicker] = useState(false);
  const [pickerDate, setPickerDate] = useState<Date>(() =>
    selectedDate instanceof Date && !Number.isNaN(selectedDate.getTime())
      ? selectedDate
      : new Date()
  );

  const getWeekBounds = (dateInput: Date) => {
    const base =
      dateInput instanceof Date && !Number.isNaN(dateInput.getTime())
        ? dateInput
        : new Date();
    const dayOfWeek = base.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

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

  const { start, end, startIso, endIso } = getWeekBounds(pickerDate);

  const openModalWithCurrentDate = () => {
    setPickerDate(
      selectedDate instanceof Date && !Number.isNaN(selectedDate.getTime())
        ? selectedDate
        : new Date()
    );
    setOpenPicker(true);
  };

  const shiftWeek = (deltaWeeks: number) => {
    setPickerDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + deltaWeeks * 7)
    );
  };

  const handlePrintHeavyEDCTranches = () => {
    const bounds = getWeekBounds(pickerDate);

    // C / D / E فقط (بلا A وبلا B)
    const filteredStudents = (students || []).filter((s) => {
      const sType = String(s?.license_type || s?.licenseType || '')
        .trim()
        .toUpperCase();
      return HEAVY_EDC_TYPES.has(sType);
    });

    const rows: {
      studentName: string;
      licenseType: string;
      trancheLabel: string;
      amount: number;
      dateStr: string;
      sortIso: string;
    }[] = [];

    for (const st of filteredStudents) {
      const fullName =
        `${st?.first_name || st?.firstName || ''} ${st?.last_name || st?.lastName || ''}`.trim() ||
        '-';
      const licenseType =
        String(st?.license_type || st?.licenseType || '').trim().toUpperCase() || '-';

      const card =
        st?.candidate_card && typeof st.candidate_card === 'object' ? st.candidate_card : {};
      const fees = card?.fees && typeof card.fees === 'object' ? card.fees : {};

      for (let i = 1; i <= 6; i++) {
        const amount = Number(st?.[`t${i}`] ?? st?.[`tranche_${i}`] ?? 0) || 0;
        if (amount <= 0) continue;

        const rawTrancheDate =
          st?.[`t${i}_date`] ||
          st?.[`tranche_${i}_date`] ||
          fees?.[`t${i}`]?.date ||
          card?.[`t${i}_date`] ||
          null;

        const trancheIso = toIsoDay(rawTrancheDate);
        const fallbackIso = trancheIso || toIsoDay(st?.registration_date);

        if (!fallbackIso) continue;
        if (fallbackIso < bounds.startIso || fallbackIso > bounds.endIso) continue;

        const [y, m, d] = fallbackIso.split('-');
        rows.push({
          studentName: fullName,
          licenseType,
          trancheLabel: `الدفعة ${i}`,
          amount,
          dateStr: `${d}/${m}/${y}`,
          sortIso: fallbackIso,
        });
      }
    }

    rows.sort((a, b) => a.sortIso.localeCompare(b.sortIso));
    const totalAmount = rows.reduce((sum, r) => sum + r.amount, 0);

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
        <title>تقرير الدفعات الأسبوعي - الأوزان الثقيلة (C / D / E)</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap');
          body { font-family: 'Tajawal', Arial, sans-serif; padding: 32px; background: white; direction: rtl; text-align: center; }
          h1 { font-size: 22px; margin-bottom: 6px; color: #000; font-weight: 900; }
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
        <h1>تقرير الدفعات الأسبوعي - الأوزان الثقيلة (C / D / E)</h1>
        <p class="period">
          الوكالة: ${agenceName || 'الوكالة'} | من ${bounds.start.toLocaleDateString('fr-FR')} إلى ${bounds.end.toLocaleDateString('fr-FR')}
        </p>

        <table>
          <thead>
            <tr>
              <th class="right">المترشح</th>
              <th class="center">الصنف</th>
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
                    <td class="center bold">${r.licenseType}</td>
                    <td class="center">${r.trancheLabel}</td>
                    <td class="center">${r.dateStr}</td>
                    <td class="center bold">${r.amount}</td>
                  </tr>
                `
                    )
                    .join('')
                : `<tr><td colspan="5" class="center bold" style="padding: 36px;">لا توجد دفعات مؤداة للأوزان الثقيلة (C / D / E) خلال هذا الأسبوع</td></tr>`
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
    setOpenPicker(false);

    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 3000);
  };

  return (
    <div className="w-full flex items-center justify-center py-2">
      <button
        type="button"
        onClick={openModalWithCurrentDate}
        className="h-11 px-5 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
      >
        <Printer size={15} />
        <span>دفعات الأسبوع (C/D/E)</span>
      </button>

      {openPicker && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 text-right">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-black text-slate-900">
                <Calendar size={18} className="text-emerald-700" />
                <span>اختيار أسبوع دفعات (C / D / E)</span>
              </h3>
              <button
                type="button"
                onClick={() => setOpenPicker(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2">
              <button
                type="button"
                onClick={() => shiftWeek(-1)}
                className="flex items-center gap-1 rounded-xl border bg-white px-3 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-100"
              >
                <ChevronRight size={14} />
                <span>السابق</span>
              </button>

              <input
                type="date"
                value={toIsoDay(pickerDate)}
                onChange={(e) => {
                  if (!e.target.value) return;
                  const [y, m, d] = e.target.value.split('-').map(Number);
                  if (y && m && d) setPickerDate(new Date(y, m - 1, d));
                }}
                className="flex-1 rounded-xl border bg-white px-2.5 py-1.5 text-center text-xs font-black text-slate-800"
              />

              <button
                type="button"
                onClick={() => shiftWeek(1)}
                className="flex items-center gap-1 rounded-xl border bg-white px-3 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-100"
              >
                <span>التالي</span>
                <ChevronLeft size={14} />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
              <span>الفترة المختارة:</span>
              <span dir="ltr" className="font-black">
                {startIso} → {endIso}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPickerDate(new Date())}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-100"
              >
                هذا الأسبوع
              </button>

              <button
                type="button"
                onClick={handlePrintHeavyEDCTranches}
                className="flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-black text-white hover:bg-emerald-700"
              >
                تأكيد وطباعة PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}