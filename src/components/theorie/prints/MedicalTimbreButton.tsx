'use client';

import { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, FileText, X } from 'lucide-react';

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

const parseMedicalAmount = (raw: unknown, paidFlag: boolean): number => {
  if (raw === true) return 100;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : paidFlag ? 100 : 0;
  }

  if (typeof raw === 'string') {
    const cleaned = raw.trim().toLowerCase();
    if (
      !cleaned ||
      cleaned === '-' ||
      cleaned === '0' ||
      cleaned === 'non' ||
      cleaned === 'no' ||
      cleaned === 'false'
    ) {
      return paidFlag ? 100 : 0;
    }

    const numericMatch = cleaned.replace(',', '.').match(/(\d+(?:\.\d+)?)/);
    if (numericMatch) {
      const val = Number(numericMatch[1]);
      if (val > 0) return val;
    }

    // أي نص مؤكد (بحال إكرام، oui، ✓، vm...) يُعتبر 100 درهم
    return 100;
  }

  return paidFlag ? 100 : 0;
};

export default function MedicalTimbreButton({
  students,
  agenceName = 'Boudinar',
  selectedDate,
}: Props) {
  const [openPicker, setOpenPicker] = useState(false);
  const [pickerDate, setPickerDate] = useState<Date>(() =>
    selectedDate instanceof Date && !Number.isNaN(selectedDate.getTime())
      ? selectedDate
      : new Date()
  );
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

  const { monday, sunday, startIso, endIso } = getWeekBounds(pickerDate);

  const downloadReport = async () => {
    if (generating) return;
    setGenerating(true);

    try {
      const html2pdfModule = await import('html2pdf.js');
      const html2pdf = html2pdfModule.default as any;

      const isInWeek = (rawDate: unknown) => {
        const dayIso = toIsoDay(rawDate);
        if (!dayIso || !startIso || !endIso) return false;
        return dayIso >= startIso && dayIso <= endIso;
      };

      // 🔒 صنف B فقط
      const bStudents = (students || []).filter((s) => {
        const code = String(s?.license_type || s?.licenseType || 'B')
          .trim()
          .toUpperCase();
        return code === 'B';
      });

      const weeklyIncomes = bStudents
        .map((s) => {
          const card =
            s?.candidate_card && typeof s.candidate_card === 'object' ? s.candidate_card : {};
          const fees = card?.fees && typeof card.fees === 'object' ? card.fees : {};
          const paidMedicalTranche = Number(s?.paid_medical_in ?? s?.paidMedicalIn ?? 0) || 0;

          const getTimbre = (n: number) =>
            Number(
              fees?.[`t${n}`]?.tb ?? s?.[`t${n}_timbre_amount`] ?? s?.[`t${n}_timbre`] ?? 0
            ) || 0;

          const getMedicalAmount = (n: number) => {
            const feeEntry = fees?.[`t${n}`];
            const rawVm =
              feeEntry && Object.prototype.hasOwnProperty.call(feeEntry, 'vm')
                ? feeEntry.vm
                : s?.[`t${n}_medical`];
            const paidFlag =
              s?.[`t${n}_medical_paid`] === true ||
              feeEntry?.medical_paid === true ||
              paidMedicalTranche === n;
            return parseMedicalAmount(rawVm, paidFlag);
          };

          const getRawTrancheDate = (n: number) =>
            s?.[`t${n}_date`] ??
            s?.[`tranche_${n}_date`] ??
            fees?.[`t${n}`]?.date ??
            card?.[`t${n}_date`] ??
            null;

          const getEffectiveDateIso = (n: number) =>
            toIsoDay(getRawTrancheDate(n)) || toIsoDay(s?.registration_date);

          const totalTimbreEver = [1, 2, 3, 4, 5, 6].reduce((sum, n) => sum + getTimbre(n), 0);

          let paidTimbreThisWeek = 0;
          let latestTimbreIso = '';

          let paidMedicalThisWeek = 0;
          let latestMedicalIso = '';

          [1, 2, 3, 4, 5, 6].forEach((n) => {
            const effectiveIso = getEffectiveDateIso(n);
            const tb = getTimbre(n);
            if (tb > 0 && effectiveIso && isInWeek(effectiveIso)) {
              paidTimbreThisWeek += tb;
              if (effectiveIso > latestTimbreIso) latestTimbreIso = effectiveIso;
            }

            const vmAmount = getMedicalAmount(n);
            const medIso =
              toIsoDay(
                fees?.[`t${n}`]?.vm_date ??
                  fees?.[`t${n}`]?.date ??
                  s?.[`t${n}_medical_date`]
              ) || effectiveIso;
            if (vmAmount > 0 && medIso && isInWeek(medIso)) {
              paidMedicalThisWeek += vmAmount;
              if (medIso > latestMedicalIso) latestMedicalIso = medIso;
            }
          });

          const timbreRest = 700 - totalTimbreEver;

          const formatFrDay = (iso: string) => {
            if (!iso) return '-';
            const [y, m, d] = iso.split('-');
            return `${d}/${m}/${y}`;
          };

          return {
            fullName: `${s?.first_name || ''} ${s?.last_name || ''}`.trim(),
            timbre: paidTimbreThisWeek,
            timbreRest,
            medical: paidMedicalThisWeek,
            tDateStr: formatFrDay(latestTimbreIso),
            mDateStr: formatFrDay(latestMedicalIso),
            totalRow: paidTimbreThisWeek + paidMedicalThisWeek,
          };
        })
        .filter((item) => item.totalRow > 0);

      const totalTimbres = weeklyIncomes.reduce((acc, item) => acc + item.timbre, 0);
      const totalMedical = weeklyIncomes.reduce((acc, item) => acc + item.medical, 0);

      const element = document.createElement('div');
      element.innerHTML = `
        <div style="padding: 20px; font-family: 'Arial', sans-serif; direction: rtl; text-align: right; width: 100%;">
          <h1 style="text-align: center; text-decoration: underline; font-size: 20px; margin-bottom: 5px;">تقرير التمبر والفحص الطبي الأسبوعي (Permis B) - ${agenceName}</h1>
          <p style="text-align: center; color: #1e293b; font-weight: bold; font-size: 13px; margin-bottom: 25px;">
            الفترة: من الاثنين ${monday.getDate()} إلى الأحد ${sunday.getDate()} ${getArabicMonth(sunday)} ${sunday.getFullYear()}
          </p>

          <table style="width: 100%; border-collapse: collapse; border: 2px solid black; font-size: 10px;">
            <thead>
              <tr style="background-color: #f8fafc; height: 45px;">
                <th style="border: 1px solid black; width: 22%; padding: 5px;">اسم المترشح</th>
                <th style="border: 1px solid black; width: 12%; text-align: center;">المبلغ المدفوع (تمبر)</th>
                <th style="border: 1px solid black; width: 10%; text-align: center;">المبلغ المتبقي</th>
                <th style="border: 1px solid black; width: 15%; text-align: center;">تاريخ الدفع</th>
                <th style="border: 1px solid black; width: 8%; text-align: center;">الفحص</th>
                <th style="border: 1px solid black; width: 12%; text-align: center;">واجب الفحص</th>
                <th style="border: 1px solid black; width: 15%; text-align: center;">تاريخ الفحص</th>
              </tr>
            </thead>
            <tbody>
              ${
                weeklyIncomes.length > 0
                  ? weeklyIncomes
                      .map(
                        (item) => `
                  <tr style="height: 38px;">
                    <td style="border: 1px solid black; padding: 5px; font-weight: bold; font-size: 12px;">${item.fullName}</td>
                    <td style="border: 1px solid black; text-align: center; font-weight: bold; color: #15803d;">
                      ${item.timbre > 0 ? item.timbre + ' درهم' : '-'}
                    </td>
                    <td style="border: 1px solid black; text-align: center; color: ${item.timbreRest <= 0 ? '#15803d' : '#b91c1c'}; font-weight: bold;">
                      ${item.timbreRest <= 0 ? 'خالص' : item.timbreRest + ' درهم'}
                    </td>
                    <td style="border: 1px solid black; text-align: center; font-size: 9px;">${item.tDateStr}</td>
                    <td style="border: 1px solid black; text-align: center; font-weight: bold;">${item.medical > 0 ? '✓' : ''}</td>
                    <td style="border: 1px solid black; text-align: center;">${item.medical > 0 ? item.medical + ' درهم' : '-'}</td>
                    <td style="border: 1px solid black; text-align: center; font-size: 9px;">${item.mDateStr}</td>
                  </tr>
                `
                      )
                      .join('')
                  : `<tr><td colspan="7" style="padding: 20px; text-align: center; color: #64748b; font-weight: bold;">لا توجد دفعات تمبر أو فحص طبي لصنف B خلال هذا الأسبوع.</td></tr>`
              }
            </tbody>
            <tfoot>
              <tr style="height: 45px; background-color: #f1f5f9; font-weight: bold;">
                <td style="border: 1px solid black; text-align: center;">مجموع السيولة</td>
                <td colspan="3" style="border: 1px solid black; text-align: center; color: #b91c1c; font-size: 13px;">مجموع التمبر: ${totalTimbres} درهم</td>
                <td colspan="3" style="border: 1px solid black; text-align: center; color: #1d4ed8; font-size: 13px;">مجموع الفحص: ${totalMedical} درهم</td>
              </tr>
              <tr style="height: 45px; background-color: #000; color: #fff; font-weight: bold;">
                <td colspan="4" style="border: 1px solid black; text-align: center; font-size: 14px;">إجمالي المبالغ المحصلة هذا الأسبوع</td>
                <td colspan="3" style="border: 1px solid black; text-align: center; font-size: 18px;">${totalTimbres + totalMedical} درهم</td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;

      const opt: Record<string, any> = {
        margin: 0.2,
        filename: `timbre-medical-B-${startIso}-to-${endIso}-${agenceName.toLowerCase()}.pdf`,
        html2canvas: { scale: 3 },
        jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' },
      };

      const worker = html2pdf().from(element).set(opt);
      const finish = () => {
        setGenerating(false);
        setOpenPicker(false);
      };

      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        worker.toPdf().get('pdf').then((pdf: any) => {
          const blob = pdf.output('blob');
          const url = URL.createObjectURL(blob);
          const newWindow = window.open(url, '_blank');
          if (newWindow) {
            newWindow.onload = () => {
              setTimeout(() => {
                URL.revokeObjectURL(url);
              }, 100);
            };
          }
          finish();
        });
      } else {
        await worker.save();
        finish();
      }
    } catch {
      setGenerating(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openModalWithCurrentDate}
        className="flex items-center gap-2 bg-blue-600 text-white px-5 py-3 rounded-xl hover:bg-blue-700 transition-all font-black shadow-lg"
      >
        <FileText size={20} />
        <span>تقرير التمبر والفحص (أسبوعي - B)</span>
      </button>

      {openPicker && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 text-right">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-black text-slate-900">
                <Calendar size={18} className="text-blue-600" />
                <span>اختيار أسبوع التمبر والفحص (B)</span>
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

            <div className="flex items-center justify-between rounded-2xl bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-900">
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
                onClick={downloadReport}
                className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-black text-white hover:bg-blue-700 disabled:opacity-50"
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