'use client';

import { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, FileDown, X } from 'lucide-react';

interface Props {
  students: any[];
  agenceName?: string;
  selectedDate: Date;
}

const toIsoDay = (raw: unknown): string => {
  if (!raw) return '';
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return '';
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(raw).trim();
  const match = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return '';
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getWeekBounds = (refDate: Date) => {
  const safeDate =
    refDate instanceof Date && !Number.isNaN(refDate.getTime()) ? refDate : new Date();
  const dayOfWeek = safeDate.getDay();
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  const monday = new Date(
    safeDate.getFullYear(),
    safeDate.getMonth(),
    safeDate.getDate() - diffToMonday
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6
  );

  return {
    monday,
    sunday,
    startIso: toIsoDay(monday),
    endIso: toIsoDay(sunday),
  };
};

export default function PdfButton({ students, agenceName = 'Boudinar', selectedDate }: Props) {
  const [openPicker, setOpenPicker] = useState(false);
  const [pickerDate, setPickerDate] = useState<Date>(() => selectedDate || new Date());
  const [generating, setGenerating] = useState(false);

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

  const { monday: lastMonday, sunday: lastSunday, startIso, endIso } = getWeekBounds(pickerDate);

  const generatePdfReport = () => {
    if (generating) return;
    setGenerating(true);

    import('html2pdf.js')
      .then((html2pdfModule) => {
        const html2pdf = html2pdfModule.default as any;

        const isInSelectedWeek = (rawDate: unknown) => {
          const dayIso = toIsoDay(rawDate);
          if (!dayIso || !startIso || !endIso) return false;
          return dayIso >= startIso && dayIso <= endIso;
        };

        const getTrancheDate = (student: any, index: number) => {
          const card =
            student?.candidate_card && typeof student.candidate_card === 'object'
              ? student.candidate_card
              : {};
          const fees = card?.fees && typeof card.fees === 'object' ? card.fees : {};

          return (
            student?.[`t${index}_date`] ??
            student?.[`tranche_${index}_date`] ??
            fees?.[`t${index}`]?.date ??
            card?.[`t${index}_date`] ??
            null
          );
        };

        const getValidTrancheAmount = (student: any, index: number, amountField: string) => {
          const amount = Number(student?.[amountField] ?? student?.[`t${index}`] ?? 0) || 0;
          if (amount <= 0) return 0;

          const trancheDate = getTrancheDate(student, index);
          if (trancheDate) {
            return isInSelectedWeek(trancheDate) ? amount : 0;
          }

          return isInSelectedWeek(student?.registration_date) ? amount : 0;
        };

        const filteredIncomes = students
          .map((s): any => {
            const sType = String(s?.license_type || s?.licenseType || 'B').trim().toUpperCase();
            if (sType !== 'B') return { weeklyTotal: 0 };

            const p1 = getValidTrancheAmount(s, 1, 'tranche_1');
            const p2 = getValidTrancheAmount(s, 2, 'tranche_2');
            const p3 = getValidTrancheAmount(s, 3, 'tranche_3');
            const p4 = getValidTrancheAmount(s, 4, 'tranche_4');
            const p5 = getValidTrancheAmount(s, 5, 'tranche_5');
            const p6 = getValidTrancheAmount(s, 6, 'tranche_6');

            const weeklyTotal = p1 + p2 + p3 + p4 + p5 + p6;

            return {
              fullName: `${s?.first_name || ''} ${s?.last_name || ''}`.trim(),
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

        const opt: Record<string, any> = {
          margin: 0.3,
          filename: `rapport-semaine-${startIso}-to-${endIso}-${agenceName.toLowerCase()}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' },
        };

        const worker = html2pdf().from(element).set(opt);
        const finish = () => {
          setGenerating(false);
          setOpenPicker(false);
        };

        if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
          worker.output('bloburl').then((pdfUrl: string) => {
            window.open(pdfUrl, '_blank');
            finish();
          });
        } else {
          worker.save().then(finish).catch(finish);
        }
      })
      .catch(() => {
        setGenerating(false);
      });
  };

  return (
    <>
      <button
        type="button"
        onClick={openModalWithCurrentDate}
        className="flex items-center gap-2 bg-slate-900 text-white px-5 py-3 rounded-xl hover:bg-emerald-700 transition-all font-bold shadow-lg border-none cursor-pointer"
      >
        <FileDown size={20} />
        <span>التقرير الاسبوعي للدفعات (PDF)</span>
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
                <span>اختيار أسبوع التقرير (PDF)</span>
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
                disabled={generating}
                onClick={generatePdfReport}
                className="flex-1 rounded-xl bg-[#0F5A3E] px-4 py-2.5 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {generating ? 'جاري التحميل...' : 'تأكيد وتحميل PDF'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}