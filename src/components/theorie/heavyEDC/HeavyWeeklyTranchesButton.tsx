'use client';

import { Printer } from 'lucide-react';

interface HeavyWeeklyTranchesButtonProps {
  students: any[];
  agenceName?: string;
  selectedDate: Date;
}

const HEAVY_EDC_TYPES = new Set(['C', 'D', 'E']);

export default function HeavyWeeklyTranchesButton({
  students,
  agenceName = '',
  selectedDate,
}: HeavyWeeklyTranchesButtonProps) {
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

    return { start, end };
  };

  const parseDateTimestamp = (rawDate: any): number => {
    if (!rawDate) return 0;
    const match = String(rawDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const dt = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        12,
        0,
        0,
        0
      );
      return Number.isNaN(dt.getTime()) ? 0 : dt.getTime();
    }
    const parsed = new Date(rawDate).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const isInSelectedWeek = (rawDate: any, start: Date, end: Date) => {
    const ts = parseDateTimestamp(rawDate);
    if (!ts) return false;
    return ts >= start.getTime() && ts <= end.getTime();
  };

  const handlePrintHeavyEDCTranches = () => {
    const { start, end } = getWeekBounds(selectedDate);

    // 🔒 C / D / E فقط (بلا A وبلا B)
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
    }[] = [];

    for (const st of filteredStudents) {
      const fullName =
        `${st?.first_name || st?.firstName || ''} ${st?.last_name || st?.lastName || ''}`.trim() ||
        '-';
      const licenseType =
        String(st?.license_type || st?.licenseType || '').trim().toUpperCase() || '-';

      for (let i = 1; i <= 6; i++) {
        const amount = Number(st?.[`t${i}`] ?? st?.[`tranche_${i}`] ?? 0) || 0;
        const tDate =
          st?.[`t${i}_date`] ||
          st?.[`tranche_${i}_date`] ||
          st?.registration_date ||
          null;

        if (amount > 0 && isInSelectedWeek(tDate, start, end)) {
          const ts = parseDateTimestamp(tDate);
          rows.push({
            studentName: fullName,
            licenseType,
            trancheLabel: `الدفعة ${i}`,
            amount,
            dateStr: ts ? new Date(ts).toLocaleDateString('fr-FR') : '-',
          });
        }
      }
    }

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
          الوكالة: ${agenceName || 'الوكالة'} | من ${start.toLocaleDateString('fr-FR')} إلى ${end.toLocaleDateString('fr-FR')}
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
        onClick={handlePrintHeavyEDCTranches}
        className="h-11 px-5 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
      >
        <Printer size={15} />
        <span>دفعات الأسبوع (C/D/E)</span>
      </button>
    </div>
  );
}