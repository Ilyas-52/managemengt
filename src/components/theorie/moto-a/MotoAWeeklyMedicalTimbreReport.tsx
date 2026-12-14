'use client';

import { FileText } from 'lucide-react';

interface MotoAWeeklyMedicalTimbreReportProps {
  students: any[];
  agenceName?: string;
  selectedDate: Date;
}

export default function MotoAWeeklyMedicalTimbreReport({
  students,
  agenceName = '',
  selectedDate,
}: MotoAWeeklyMedicalTimbreReportProps) {
  const getWeekBounds = (dateInput: Date) => {
    const base = dateInput instanceof Date && !Number.isNaN(dateInput.getTime()) ? dateInput : new Date();
    const dayOfWeek = base.getDay();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - diffToMonday, 0, 0, 0, 0);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6, 23, 59, 59, 999);

    return {
      monday,
      sunday,
      startTime: monday.getTime(),
      endTime: sunday.getTime(),
    };
  };

  const getArabicMonth = (date: Date) => {
    const months = [
      'يناير',
      'فبراير',
      'مارس',
      'أبريل',
      'مايو',
      'يونيو',
      'يوليو',
      'أغسطس',
      'سبتمبر',
      'أكتوبر',
      'نوفمبر',
      'ديسمبر',
    ];
    return months[date.getMonth()];
  };

  const getTrancheTimestamp = (st: any, index: number): number => {
    const raw = st?.[`t${index}_date`] || st?.[`tranche_${index}_date`] || null;
    if (!raw) return 0;
    const match = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
      return Number.isNaN(dt.getTime()) ? 0 : dt.getTime();
    }
    const parsed = new Date(raw).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const handlePrintMotoAMedicalTimbre = () => {
    const { monday, sunday, startTime, endTime } = getWeekBounds(selectedDate);

    const motoAStudents = (students || []).filter((s) => {
      const sType = String(s?.license_type || s?.licenseType || '').trim().toUpperCase();
      return sType === 'A';
    });

    const rows = motoAStudents
      .map((s) => {
        const fullName = `${s?.first_name || s?.firstName || ''} ${s?.last_name || s?.lastName || ''}`.trim() || '-';
        const institution =
          String(
            s?.training_center ||
              s?.trainingCenter ||
              s?.institution_name ||
              s?.institutionName ||
              s?.training_location ||
              s?.agence_name ||
              agenceName ||
              '-'
          ).trim() || '-';

        const paidTimbreTranche = Number(s?.paidTimbreIn ?? s?.paid_timbre_in ?? 0) || 0;
        const paidMedicalTranche = Number(s?.paidMedicalIn ?? s?.paid_medical_in ?? 0) || 0;

        let totalTimbreEver = 0;
        let paidTimbreThisWeek = 0;
        let latestTimbreDate = 0;

        let paidMedicalThisWeek = 0;
        let latestMedicalDate = 0;

        for (let n = 1; n <= 6; n++) {
          const ts = getTrancheTimestamp(s, n);
          const inWeek = ts > 0 && ts >= startTime && ts <= endTime;

          const directTimbre = Number(s?.[`t${n}_timbre_amount`] ?? s?.[`t${n}_timbre`] ?? 0) || 0;
          const trancheTimbre = directTimbre > 0 ? directTimbre : paidTimbreTranche === n ? 700 : 0;
          totalTimbreEver += trancheTimbre;

          if (inWeek && trancheTimbre > 0) {
            paidTimbreThisWeek += trancheTimbre;
            if (ts > latestTimbreDate) latestTimbreDate = ts;
          }

          const hasMedical = Boolean(s?.[`t${n}_medical_paid`] || s?.[`t${n}_medical`] || paidMedicalTranche === n);
          if (inWeek && hasMedical) {
            paidMedicalThisWeek = 100;
            if (ts > latestMedicalDate) latestMedicalDate = ts;
          }
        }

        const timbreRest = 700 - totalTimbreEver;
        const totalRow = paidTimbreThisWeek + paidMedicalThisWeek;

        return {
          fullName,
          institution,
          timbre: paidTimbreThisWeek,
          timbreRest,
          medical: paidMedicalThisWeek,
          tDateStr: latestTimbreDate > 0 ? new Date(latestTimbreDate).toLocaleDateString('fr-FR') : '-',
          mDateStr: latestMedicalDate > 0 ? new Date(latestMedicalDate).toLocaleDateString('fr-FR') : '-',
          totalRow,
        };
      })
      .filter((item) => item.totalRow > 0);

    const totalTimbres = rows.reduce((acc, item) => acc + item.timbre, 0);
    const totalMedical = rows.reduce((acc, item) => acc + item.medical, 0);

    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    document.body.appendChild(iframe);
    const printWindow = iframe.contentWindow;
    if (!printWindow) return;

    printWindow.document.write(`
      <html dir="rtl">
      <head>
        <title>تقرير التمبر والفحص الطبي الأسبوعي - صنف (A)</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap');
          body { font-family: 'Tajawal', Arial, sans-serif; padding: 20px; background: white; direction: rtl; text-align: right; }
          h1 { text-align: center; text-decoration: underline; font-size: 20px; margin-bottom: 5px; font-weight: 900; }
          .period { text-align: center; color: #1e293b; font-weight: bold; font-size: 13px; margin-bottom: 22px; }
          table { width: 100%; border-collapse: collapse; border: 2px solid black; font-size: 11px; }
          th, td { border: 1px solid black; padding: 6px; }
          thead tr { background-color: #f8fafc; height: 40px; }
          .center { text-align: center; }
          .bold { font-weight: 900; }
          .timbre-ok { color: #15803d; font-weight: 900; }
          .rest-ok { color: #15803d; font-weight: 900; }
          .rest-due { color: #b91c1c; font-weight: 900; }
          .foot-sum { height: 40px; background-color: #f1f5f9; font-weight: 900; }
          .foot-total { height: 42px; background-color: #000; color: #fff; font-weight: 900; }
          @media print { body { padding: 8px; } }
        </style>
      </head>
      <body>
        <h1>تقرير التمبر والفحص الطبي الأسبوعي (A) - ${agenceName || 'الوكالة'}</h1>
        <p class="period">
          الفترة: من الاثنين ${monday.getDate()} إلى الأحد ${sunday.getDate()} ${getArabicMonth(monday)} ${monday.getFullYear()}
        </p>

        <table>
          <thead>
            <tr>
              <th style="width: 22%;">اسم المترشح</th>
              <th class="center" style="width: 12%;">المبلغ المدفوع (تمبر)</th>
              <th class="center" style="width: 10%;">المبلغ المتبقي</th>
              <th class="center" style="width: 15%;">تاريخ الدفع</th>
              <th class="center" style="width: 8%;">الفحص</th>
              <th class="center" style="width: 12%;">واجب الفحص</th>
              <th class="center" style="width: 17%;">تاريخ الفحص</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length > 0
                ? rows
                    .map(
                      (item) => `
                <tr style="height: 36px;">
                  <td class="bold" style="font-size: 12px;">${item.fullName}</td>
                  <td class="center ${item.timbre > 0 ? 'timbre-ok' : ''}">
                    ${item.timbre > 0 ? `${item.timbre} درهم` : '-'}
                  </td>
                  <td class="center ${item.timbreRest <= 0 ? 'rest-ok' : 'rest-due'}">
                    ${item.timbreRest <= 0 ? 'خالص' : `${item.timbreRest} درهم`}
                  </td>
                  <td class="center">${item.tDateStr}</td>
                  <td class="center bold">${item.medical > 0 ? '✓' : ''}</td>
                  <td class="center">${item.medical > 0 ? '100 درهم' : '-'}</td>
                  <td class="center">${item.mDateStr}</td>
                </tr>
              `
                    )
                    .join('')
                : `<tr><td colspan="7" class="center bold" style="padding: 28px;">لا توجد عمليات فحص طبي أو تنبر لصنف (A) خلال هذا الأسبوع</td></tr>`
            }
          </tbody>
          <tfoot>
            <tr class="foot-sum">
              <td class="center">مجموع السيولة</td>
              <td colspan="3" class="center" style="color: #b91c1c; font-size: 13px;">مجموع التمبر: ${totalTimbres} درهم</td>
              <td colspan="3" class="center" style="color: #1d4ed8; font-size: 13px;">مجموع الفحص: ${totalMedical} درهم</td>
            </tr>
            <tr class="foot-total">
              <td colspan="4" class="center" style="font-size: 14px;">إجمالي المبالغ المحصلة هذا الأسبوع</td>
              <td colspan="3" class="center" style="font-size: 17px;">${totalTimbres + totalMedical} درهم</td>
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
    <button
      type="button"
      onClick={handlePrintMotoAMedicalTimbre}
      className="h-11 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
    >
      <FileText size={15} />
      <span>التنبر والفحص الأسبوعي (A) — طباعة</span>
    </button>
  );
}