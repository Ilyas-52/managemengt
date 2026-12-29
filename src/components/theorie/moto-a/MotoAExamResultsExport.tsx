'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import { ExamResult } from '@/types/dashboard';
import { supabase } from '@/lib/supabase';

interface MotoAExamResultsButtonProps {
  students: any[];
  examResults?: any[];
  agenceName?: string;
  selectedDate: Date;
  isTazaghineManager?: boolean;
}

const isTazaghineAgency = (name: string, explicitFlag?: boolean): boolean => {
  if (typeof explicitFlag === 'boolean') return explicitFlag;
  const norm = String(name || '').trim().toLowerCase();
  return norm === 'tazaghine' || String(name || '').includes('تازغين');
};

const formatYearMonth = (dateInput: Date): string => {
  const d =
    dateInput instanceof Date && !Number.isNaN(dateInput.getTime())
      ? dateInput
      : new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const shiftYearMonth = (ym: string, deltaMonths: number): string => {
  const [yStr, mStr] = String(ym || '').split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || new Date().getMonth() + 1) - 1;
  return formatYearMonth(new Date(y, m + deltaMonths, 1));
};

const parseStudentExamNotes = (
  student: any
): Partial<ExamResult> & {
  exam_date?: string;
  theory_date?: string;
  practical_date?: string;
} => {
  if (!student || typeof student.notes !== 'string') return {};
  const match = student.notes.match(/\[EXAM_DATA:({.*?})\]/);
  if (!match) return {};
  try {
    const parsed = JSON.parse(match[1]);
    return {
      exam_date: parsed?.theory_date || parsed?.practical_date || undefined,
      theory_date: parsed?.theory_date || undefined,
      practical_date: parsed?.practical_date || undefined,
      theory_result: parsed?.theory_result || undefined,
      theory_result_2: parsed?.theory_result_2 || undefined,
      practical_result: parsed?.practical_result || undefined,
      practical_result_2: parsed?.practical_result_2 || undefined,
    };
  } catch {
    return {};
  }
};

const extractExamDateValue = (
  student: any,
  fromTable: any,
  fromNotes: Partial<ExamResult> & {
    exam_date?: string;
    theory_date?: string;
    practical_date?: string;
  }
): string => {
  const candidate =
    fromTable?.exam_date ||
    fromTable?.examDate ||
    fromTable?.success_date ||
    fromNotes?.exam_date ||
    fromNotes?.theory_date ||
    fromNotes?.practical_date ||
    student?.exam_date ||
    student?.examDate ||
    student?.theory_date ||
    student?.practical_date ||
    '';

  return String(candidate).trim();
};

const isInSelectedMonthYear = (dateStr: string, targetDate: Date): boolean => {
  if (!dateStr) return false;

  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    return year === targetDate.getFullYear() && month === targetDate.getMonth();
  }

  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;
  return (
    parsed.getFullYear() === targetDate.getFullYear() &&
    parsed.getMonth() === targetDate.getMonth()
  );
};

export default function MotoAExamResultsButton({
  students,
  examResults = [],
  agenceName = '',
  selectedDate,
  isTazaghineManager,
}: MotoAExamResultsButtonProps) {
  const [filterMonth, setFilterMonth] = useState<string>(() =>
    formatYearMonth(selectedDate)
  );

  useEffect(() => {
    setFilterMonth(formatYearMonth(selectedDate));
  }, [selectedDate]);

  const isTazaghine = useMemo(
    () => isTazaghineAgency(agenceName, isTazaghineManager),
    [agenceName, isTazaghineManager]
  );

  const motoAStudents = useMemo(() => {
    const targetAgencyNorm = String(agenceName || '').trim().toLowerCase();

    return (students || []).filter((s) => {
      const sType = String(s?.license_type || s?.licenseType || '')
        .trim()
        .toUpperCase();
      if (sType !== 'A') return false;

      if (isTazaghine || !targetAgencyNorm) return true;

      const stAgency = String(
        s?.agence_name || s?.agenceName || s?.agency || ''
      )
        .trim()
        .toLowerCase();
      return !stAgency || stAgency === targetAgencyNorm;
    });
  }, [students, agenceName, isTazaghine]);

  const handlePrintMotoAResults = async () => {
    const [yStr, mStr] = String(filterMonth || formatYearMonth(selectedDate)).split(
      '-'
    );
    const targetYear = Number(yStr) || new Date().getFullYear();
    const targetMonthIndex = (Number(mStr) || new Date().getMonth() + 1) - 1;
    const currentDate = new Date(targetYear, targetMonthIndex, 1);

    let candidatesList: any[] = [...motoAStudents];
    let safeResults: any[] = Array.isArray(examResults) ? [...examResults] : [];

    if (isTazaghine) {
      const [truckRes, examRes, agenciesRes] = await Promise.all([
        supabase.from('truck_students').select('*').eq('license_type', 'A'),
        supabase.from('exam_results').select('*'),
        supabase.from('agencies').select('id, name'),
      ]);

      const agencyMap = new Map<string, string>();
      for (const ag of agenciesRes.data || []) {
        if (ag?.id) agencyMap.set(String(ag.id), String(ag.name || ''));
      }

      const allMotoA = (truckRes.data || []).map((row: any) => ({
        ...row,
        license_type: 'A',
        agence_name:
          row?.agence_name ||
          agencyMap.get(String(row?.agence_id || '')) ||
          row?.agency ||
          '',
      }));

      candidatesList = [...candidatesList, ...allMotoA];
      if (Array.isArray(examRes.data) && examRes.data.length > 0) {
        safeResults = examRes.data;
      }
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    document.body.appendChild(iframe);
    const printWindow = iframe.contentWindow;
    if (!printWindow) return;

    const monthNames = [
      'يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو',
      'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نوفمبر', 'دجنبر',
    ];
    const currentMonth = monthNames[currentDate.getMonth()];
    const currentYear = currentDate.getFullYear();

    const uniqueStudents = Array.from(
      new Map(
        candidatesList.map((st, idx) => {
          const fullName = `${String(st?.first_name || '').trim()} ${String(
            st?.last_name || ''
          ).trim()}`
            .replace(/\s+/g, ' ')
            .toLowerCase();
          const key = fullName ? `name-${fullName}` : st?.id ? `id-${st.id}` : `row-${idx}`;
          return [key, st];
        })
      ).values()
    );

    const rows = uniqueStudents
      .map((student) => {
        const name = `${student?.first_name || ''} ${student?.last_name || ''}`.trim();
        const normalizedName = name.replace(/\s+/g, ' ').toLowerCase();

        const fromTable =
          safeResults.find((res: any) => {
            const sameId =
              student?.id &&
              res?.student_id &&
              String(res.student_id) === String(student.id);
            const resName = String(res?.student_name || res?.studentName || '')
              .replace(/\s+/g, ' ')
              .trim()
              .toLowerCase();
            return sameId || (normalizedName && resName === normalizedName);
          }) || {};

        const fromNotes = parseStudentExamNotes(student);
        const examDateStr = extractExamDateValue(student, fromTable, fromNotes);

        if (!isInSelectedMonthYear(examDateStr, currentDate)) return null;

        const r: Partial<ExamResult> = {
          theory_result:
            fromTable.theory_result ||
            fromNotes.theory_result ||
            student?.theory_result,
          theory_result_2:
            fromTable.theory_result_2 ||
            fromNotes.theory_result_2 ||
            student?.theory_result_2,
          practical_result:
            fromTable.practical_result ||
            fromNotes.practical_result ||
            student?.practical_result,
          practical_result_2:
            fromTable.practical_result_2 ||
            fromNotes.practical_result_2 ||
            student?.practical_result_2,
        };

        const studentAgency =
          String(
            student?.agence_name ||
              student?.agenceName ||
              student?.agency ||
              fromTable?.agence_name ||
              fromTable?.agenceName ||
              agenceName ||
              '-'
          ).trim() || '-';

        const passT1 = r.theory_result === 'admis';
        const failT1 = r.theory_result === 'echoue';
        const passT2 = r.theory_result_2 === 'admis';
        const failT2 = r.theory_result_2 === 'echoue';

        const passP1 = r.practical_result === 'admis';
        const failP1 = r.practical_result === 'echoue';
        const passP2 = r.practical_result_2 === 'admis';
        const failP2 = r.practical_result_2 === 'echoue';

        let status = '---';
        if (passT1 && passP1) {
          status = 'ناجح في الامتحان 01';
        } else if (failT1 && passT2 && passP1) {
          status = 'ناجح في الامتحان 01';
        } else if (passT1 && failP1 && passP2) {
          status = 'ناجح في الامتحان 02';
        } else if (failT2 || (failT1 && passT2 && failP1)) {
          status = 'راسب نهائياً';
        } else if (passT1 || passT2) {
          status = 'في الانتظار (تطبيقي)';
        }

        return {
          sortTime: new Date(examDateStr).getTime() || 0,
          html: `
            <tr>
              <td class="student-name">${name || '-'}</td>
              <td class="agency-cell">${studentAgency}</td>
              <td class="cell">${passT1 ? '✓' : failT1 ? 'X' : '-'}</td>
              <td class="cell">${passP1 ? '✓' : failP1 ? 'X' : '-'}</td>
              <td class="cell">${passT2 ? '✓' : failT2 ? 'X' : '-'}</td>
              <td class="cell">${passP2 ? '✓' : failP2 ? 'X' : '-'}</td>
              <td class="status-cell" style="${
                status === 'راسب نهائياً' ? 'color: red; font-weight: 900;' : ''
              }">
                ${status}
              </td>
            </tr>
          `,
        };
      })
      .filter((item): item is { sortTime: number; html: string } => Boolean(item))
      .sort((a, b) => a.sortTime - b.sortTime)
      .map((item) => item.html)
      .join('');

    const headerTitle = isTazaghine
      ? `وكالة التسيير (تازغين) — نتائج الدراجات (Permis A) لجميع الوكالات`
      : `مؤسسة ${agenceName || 'الوكالة'} — نتائج الدراجات (Permis A)`;

    printWindow.document.write(`
      <html dir="rtl">
      <head>
        <title>نتائج امتحان الدراجات (A) - ${currentMonth} ${currentYear}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap');
          body { font-family: 'Tajawal', sans-serif; padding: 30px; background: white; }
          .main-header { text-align: center; margin-bottom: 25px; }
          .main-header h1 { border-bottom: 3px solid #000; display: inline-block; padding-bottom: 5px; font-size: 22px; font-weight: 900; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { border: 2px solid #000; padding: 10px; text-align: center; font-size: 13px; }
          .header-row th { background-color: #f8f9fa; font-weight: 900; }
          .student-name { text-align: right; width: 200px; font-weight: 900; padding-right: 12px; }
          .agency-cell { font-weight: 700; width: 120px; }
          .cell { font-size: 18px; font-weight: 900; width: 65px; }
          .status-cell { font-weight: 700; width: 170px; }
          .footer { margin-top: 30px; text-align: left; font-size: 11px; font-weight: 900; border-top: 1px solid #000; padding-top: 10px; }
          @media print { body { padding: 10px; } }
        </style>
      </head>
      <body>
        <div class="main-header">
          <h1>${headerTitle}</h1>
          <h2 style="margin-top: 4px; font-size: 16px;">نتائج الامتحان لشهر ${currentMonth} ${currentYear}</h2>
        </div>

        <table>
          <thead>
            <tr class="header-row">
              <th rowspan="2">الأسماء</th>
              <th rowspan="2">الوكالة</th>
              <th colspan="2">الامتحان الأول</th>
              <th colspan="2">الامتحان الثاني</th>
              <th rowspan="2">الحصيلة</th>
            </tr>
            <tr class="header-row">
              <th>نظري</th>
              <th>تطبيقي</th>
              <th>نظري</th>
              <th>تطبيقي</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows ||
              `<tr><td colspan="7" style="padding: 24px;">لا توجد نتائج امتحانات لصنف (A) في شهر ${currentMonth} ${currentYear}</td></tr>`
            }
          </tbody>
        </table>

        <div class="footer">الوكالة الحالية: ${
          agenceName || 'الوكالة'
        } - تاريخ الطباعة: ${new Date().toLocaleDateString('ar-MA')}</div>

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
          onChange={(e) =>
            setFilterMonth(e.target.value || formatYearMonth(selectedDate))
          }
          aria-label="تصفية نتائج الامتحان حسب الشهر والسنة"
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-800 outline-none focus:border-emerald-700"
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
        onClick={handlePrintMotoAResults}
        className="h-11 px-4 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
      >
        <Printer size={15} />
        <span>نتائج امتحان (A) — طباعة</span>
      </button>
    </div>
  );
}