'use client';

import { FileDown } from 'lucide-react';

declare module 'html2pdf.js';

interface Props {
  students: any[];
  agenceName?: string;
  selectedDate: Date; // 🚀 الساروت اللي كيربطنا بالهيدر
}

export default function PdfButton({ students, agenceName = 'Boudinar', selectedDate }: Props) {
  const generatePdfReport = () => {
    // استدعاء html2pdf ديناميكياً
    import('html2pdf.js').then((html2pdfModule) => {
      const html2pdf = html2pdfModule.default;

      // 🕒 1. تحديد بداية الأسبوع ونهايته (الاثنين 00:00:00 تال الأحد 23:59:59)
      const now = selectedDate;
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

      const lastMonday = new Date(now);
      lastMonday.setDate(now.getDate() - diffToMonday);
      lastMonday.setHours(0, 0, 0, 0);
      const limitTime = lastMonday.getTime();

      const sundayEnd = new Date(lastMonday);
      sundayEnd.setDate(lastMonday.getDate() + 6);
      sundayEnd.setHours(23, 59, 59, 999);
      const endTime = sundayEnd.getTime();

      const lastSunday = new Date(lastMonday);
      lastSunday.setDate(lastMonday.getDate() + 6);

      const isInSelectedWeek = (rawDate: unknown) => {
        if (!rawDate) return false;
        const d = new Date(String(rawDate)).getTime();
        if (Number.isNaN(d)) return false;
        return d >= limitTime && d <= endTime;
      };

      // 2. دالة الفلترة: تاريخ الشطر (tX_date) أولاً، وإلا registration_date كـ احتياط إذا كانت الدفعة > 0
      const getValidTrancheAmount = (student: any, dateField: string, amountField: string) => {
        const amount = Number(student[amountField]) || 0;
        if (amount <= 0) return 0;

        if (student[dateField]) {
          return isInSelectedWeek(student[dateField]) ? amount : 0;
        }

        return isInSelectedWeek(student.registration_date) ? amount : 0;
      };

      // 🚗 فرز صنف B فقط وقراءة دفعاته من tranche_1..tranche_6 عبر t1_date..t6_date
      const filteredIncomes = students
        .map((s): any => {
          const sType = String(s.license_type || s.licenseType || 'B').trim().toUpperCase();
          if (sType !== 'B') return { weeklyTotal: 0 };

          const p1 = getValidTrancheAmount(s, 't1_date', 'tranche_1');
          const p2 = getValidTrancheAmount(s, 't2_date', 'tranche_2');
          const p3 = getValidTrancheAmount(s, 't3_date', 'tranche_3');
          const p4 = getValidTrancheAmount(s, 't4_date', 'tranche_4');
          const p5 = getValidTrancheAmount(s, 't5_date', 'tranche_5');
          const p6 = getValidTrancheAmount(s, 't6_date', 'tranche_6');

          const weeklyTotal = p1 + p2 + p3 + p4 + p5 + p6;

          return {
            fullName: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
            licenseType: sType,
            p1,
            p2,
            p3,
            p4,
            p5,
            p6,
            weeklyTotal,
          };
        })
        .filter((item) => item.weeklyTotal > 0);

      // 3. تصميم الـ PDF لصنف السيارات (B) فقط
      const element = document.createElement('div');
      const tableHtml = `
        <h2 style="text-align: center; color: #0f172a; margin-bottom: 5px; font-family: Arial, sans-serif;">مداخيل الأسبوع الحقيقية (صنف السيارات B) - ${agenceName}</h2>
        <p style="text-align: center; color: #64748b; font-size: 10px; margin-bottom: 20px; font-family: Arial, sans-serif;">
          الفترة: من ${lastMonday.toLocaleDateString('ar-MA')} إلى ${lastSunday.toLocaleDateString('ar-MA')}
        </p>        
        <table style="width: 100%; border-collapse: collapse; font-size: 10px; direction: rtl; font-family: Arial, sans-serif;">
          <thead>
            <tr style="background-color: #1e293b; color: white;">
              <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">المرشح</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">T1</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">T2</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">T3</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">T4</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">T5</th> 
              <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">T6</th> 
              <th style="padding: 8px; border: 1px solid #ddd; background-color: #059669; text-align: center;">المجموع</th>
            </tr>
          </thead>
          <tbody>
            ${
              filteredIncomes.length > 0
                ? filteredIncomes
                    .map(
                      (item) => `
                <tr>
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: right; font-weight: bold;">${item.fullName}</td>
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">${item.p1 > 0 ? item.p1 : '-'}</td>
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">${item.p2 > 0 ? item.p2 : '-'}</td>
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">${item.p3 > 0 ? item.p3 : '-'}</td>
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">${item.p4 > 0 ? item.p4 : '-'}</td>
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">${item.p5 > 0 ? item.p5 : '-'}</td> 
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">${item.p6 > 0 ? item.p6 : '-'}</td> 
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center; font-weight: bold; color: #059669;">${item.weeklyTotal} DH</td>
                </tr>
              `
                    )
                    .join('')
                : `<tr><td colspan="8" style="padding: 20px; text-align: center; color: #94a3b8; font-style: italic;">لا توجد مداخيل مسجلة لصنف السيارات (B) خلال هذا الأسبوع.</td></tr>`
            }
          </tbody>
          <tfoot>
            <tr style="background-color: #f8fafc; font-weight: bold;">
              <td style="padding: 10px; border: 1px solid #ddd; text-align: right;">إجمالي الأسبوع (Permis B)</td>
              <td colspan="6" style="border: 1px solid #ddd;"></td> 
              <td style="padding: 10px; border: 1px solid #ddd; text-align: center; color: #059669; font-size: 14px;">
                ${filteredIncomes.reduce((acc, item) => acc + item.weeklyTotal, 0)} DH
              </td>
            </tr>
          </tfoot>
        </table>
      `;

      element.innerHTML = `<div style="padding: 15px; font-family: Arial, sans-serif; direction: rtl; text-align: right; width: 100%;">${tableHtml}</div>`;

      const opt = {
        margin: 0.3,
        filename: `rapport-semaine-b_only-${agenceName.toLowerCase()}-${new Date().toISOString().split('T')[0]}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' },
      };

      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        // @ts-ignore
        html2pdf().from(element).set(opt).output('bloburl').then((pdfUrl: string) => {
          window.open(pdfUrl, '_blank');
        });
      } else {
        // @ts-ignore
        html2pdf().from(element).set(opt).save();
      }
    });
  };

  return (
    <button
      type="button"
      onClick={generatePdfReport}
      className="flex items-center gap-2 bg-slate-900 text-white px-5 py-3 rounded-xl hover:bg-emerald-700 transition-all font-bold shadow-lg border-none cursor-pointer"
    >
      <FileDown size={20} />
      <span>التقرير الاسبوعي للدفعات (PDF)</span>
    </button>
  );
}