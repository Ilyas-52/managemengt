'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface MotoAMonthlyExamScheduleProps {
  students: any[];
  agenceName?: string;
  selectedDate: Date;
}

const formatYearMonth = (dateInput: Date): string => {
  const d = dateInput instanceof Date && !Number.isNaN(dateInput.getTime()) ? dateInput : new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const shiftYearMonth = (ym: string, deltaMonths: number): string => {
  const [yStr, mStr] = String(ym || '').split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || new Date().getMonth() + 1) - 1;
  const shifted = new Date(y, m + deltaMonths, 1);
  return formatYearMonth(shifted);
};

const extractFirstExamDate = (student: any): string => {
  const card = student?.candidate_card && typeof student.candidate_card === 'object' ? student.candidate_card : {};
  const raw =
    student?.exam_date ||
    student?.examDate ||
    student?.exam1Date ||
    student?.exam_1_date ||
    card?.exam1Date ||
    card?.exam_date ||
    '';
  return String(raw).trim();
};

const parseYearMonthFromDateStr = (rawDate: string): { year: number; monthIndex: number; timestamp: number } | null => {
  const clean = String(rawDate || '').trim();
  if (!clean) return null;

  const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIndex = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const dt = new Date(year, monthIndex, day, 12, 0, 0, 0);
    if (!Number.isNaN(dt.getTime()) && monthIndex >= 0 && monthIndex <= 11) {
      return { year, monthIndex, timestamp: dt.getTime() };
    }
  }

  const fallback = new Date(clean);
  if (Number.isNaN(fallback.getTime())) return null;
  return {
    year: fallback.getFullYear(),
    monthIndex: fallback.getMonth(),
    timestamp: fallback.getTime(),
  };
};

const isTazaghineAgency = (agenceName?: string): boolean => {
  const normalized = String(agenceName || '').trim().toLowerCase();
  return normalized === 'tazaghine' || String(agenceName || '').includes('تازغين');
};

export default function MotoAMonthlyExamSchedule({
  students,
  agenceName = '',
  selectedDate,
}: MotoAMonthlyExamScheduleProps) {
  const [filterMonth, setFilterMonth] = useState<string>(() => formatYearMonth(selectedDate));

  useEffect(() => {
    setFilterMonth(formatYearMonth(selectedDate));
  }, [selectedDate]);

  if (!isTazaghineAgency(agenceName)) {
    return null;
  }

  const getAgencyOrInstitutionLabel = (student: any): string => {
    const card = student?.candidate_card && typeof student.candidate_card === 'object' ? student.candidate_card : {};
    const raw =
      student?.agence_name ||
      student?.agenceName ||
      student?.agency ||
      student?.training_center ||
      student?.trainingCenter ||
      student?.institution_name ||
      student?.institutionName ||
      card?.institutionName ||
      student?.training_location ||
      '-';
    return String(raw).trim() || '-';
  };

  const handlePrintMotoAMonthlySchedule = async () => {
    const [yearStr, monthStr] = String(filterMonth || formatYearMonth(selectedDate)).split('-');
    const targetYear = Number(yearStr) || new Date().getFullYear();
    const targetMonthIndex = (Number(monthStr) || new Date().getMonth() + 1) - 1;
    const reportDate = new Date(targetYear, targetMonthIndex, 1);

    const [truckRes, agenciesRes] = await Promise.all([
      supabase.from('truck_students').select('*').eq('license_type', 'A'),
      supabase.from('agencies').select('id, name'),
    ]);

    const agencyMap = new Map<string, string>();
    for (const ag of agenciesRes.data || []) {
      if (ag?.id) agencyMap.set(String(ag.id), String(ag.name || ''));
    }

    const allAgenciesMotoA = (truckRes.data || []).map((row: any) => ({
      ...row,
      license_type: 'A',
      agence_name: row?.agence_name || agencyMap.get(String(row?.agence_id || '')) || row?.agency || '',
    }));

    const combinedCandidates = [...(students || []), ...allAgenciesMotoA];

    const filteredMotoAExams = combinedCandidates
      .map((s) => {
        const sType = String(s?.license_type || s?.licenseType || '').trim().toUpperCase();
        if (sType !== 'A') return null;

        const firstExamStr = extractFirstExamDate(s);
        const parsedDate = parseYearMonthFromDateStr(firstExamStr);
        if (!parsedDate) return null;

        if (parsedDate.year !== targetYear || parsedDate.monthIndex !== targetMonthIndex) {
          return null;
        }

        return {
          student: s,
          examDateStr: firstExamStr,
          timestamp: parsedDate.timestamp,
        };
      })
      .filter((item): item is { student: any; examDateStr: string; timestamp: number } => item !== null)
      .sort((a, b) => a.timestamp - b.timestamp);

    const uniqueMotoAExams = Array.from(
      new Map(
        filteredMotoAExams.map((entry, idx) => {
          const st = entry.student;
          const fullName = `${st?.first_name || st?.firstName || ''} ${st?.last_name || st?.lastName || ''}`
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
          const uniqueKey = fullName
            ? `name-${fullName}-${entry.examDateStr}`
            : st?.id
              ? `id-${String(st.id)}-${entry.examDateStr}`
              : `row-${idx}`;
          return [uniqueKey, entry];
        })
      ).values()
    );

    const rowsHtml =
      uniqueMotoAExams.length > 0
        ? uniqueMotoAExams
            .map(({ student: item, examDateStr }) => {
              const examDt = new Date(examDateStr);
              const formattedDate = Number.isNaN(examDt.getTime())
                ? examDateStr
                : examDt.toLocaleDateString('fr-FR');
              return `
                <tr style="height: 52px;">
                  <td style="padding: 12px; border: 2px solid #000; text-align: right; font-weight: bold; font-size: 15px;">
                    ${item.first_name || item.firstName || ''} ${item.last_name || item.lastName || ''}
                  </td>
                  <td style="padding: 12px; border: 2px solid #000; text-align: center; font-weight: bold; font-size: 14px;">
                    ${getAgencyOrInstitutionLabel(item)}
                  </td>
                  <td style="padding: 12px; border: 2px solid #000; text-align: center; font-weight: bold; font-size: 15px;">
                    ${formattedDate}
                  </td>
                </tr>
              `;
            })
            .join('')
        : `<tr><td colspan="3" style="padding: 45px; text-align: center; font-size: 17px;">لا توجد مواعيد مسجلة لصنف الدراجات (A) في هذا الشهر</td></tr>`;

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
        <title>مواعيد الامتحانات الشهرية - صنف (A) - ${targetMonthIndex + 1}/${targetYear}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap');
          body { font-family: 'Tajawal', Arial, sans-serif; padding: 36px; background: white; direction: rtl; text-align: center; width: 100%; }
          h1 { font-size: 25px; margin-bottom: 6px; color: #000; font-weight: 900; }
          .agency-sub { font-size: 15px; margin-bottom: 6px; color: #0F5A3E; font-weight: bold; }
          .month-sub { font-size: 16px; margin-bottom: 30px; color: #333; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; border: 2px solid #000; }
          th { padding: 13px; border: 2px solid #000; font-size: 15px; background-color: #f8fafc; font-weight: 900; }
          @media print { body { padding: 10px; } }
        </style>
      </head>
      <body>
        <h1>لائحة مواعيد الامتحانات الشهرية - صنف الدراجات (A)</h1>
        <p class="agency-sub">
          وكالة التسيير: تازغين (يشمل كافة الوكالات لصنف A)
        </p>
        <p class="month-sub">
          شهر: ${reportDate.toLocaleString('ar-MA', { month: 'long' })} ${targetYear}
        </p>

        <table>
          <thead>
            <tr>
              <th style="text-align: right; width: 45%;">اسم المترشح</th>
              <th style="text-align: center; width: 25%;">الوكالة / المؤسسة</th>
              <th style="text-align: center; width: 30%;">تاريخ الامتحان</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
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
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1">
        <button
          type="button"
          onClick={() => setFilterMonth((prev) => shiftYearMonth(prev, -1))}
          title="الشهر السابق"
          className="h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <ChevronRight size={14} />
        </button>
        <input
          type="month"
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value || formatYearMonth(selectedDate))}
          aria-label="تصفية مواعيد الامتحان حسب الشهر والسنة"
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-800 outline-none focus:border-teal-700"
        />
        <button
          type="button"
          onClick={() => setFilterMonth((prev) => shiftYearMonth(prev, 1))}
          title="الشهر التالي"
          className="h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <ChevronLeft size={14} />
        </button>
      </div>
      <button
        type="button"
        onClick={handlePrintMotoAMonthlySchedule}
        className="h-11 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
      >
        <Printer size={15} />
        <span>مواعيد الامتحان (A) — طباعة</span>
      </button>
    </div>
  );
}