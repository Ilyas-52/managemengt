// 📄 src/components/theorie/prints/PrintDetailedResults.tsx
import { ExamResult } from '@/types/dashboard';

const isSameYearMonth = (rawDate: unknown, targetYear: number, targetMonth: number) => {
  if (!rawDate) return false;
  const d = new Date(String(rawDate));
  if (Number.isNaN(d.getTime())) return false;
  return d.getFullYear() === targetYear && d.getMonth() === targetMonth;
};

const isPermisBStudent = (student: any) => {
  const rawLic = student?.license_type ?? student?.licenseType;
  if (rawLic !== undefined && rawLic !== null && String(rawLic).trim() !== '') {
    return String(rawLic).trim().toUpperCase() === 'B';
  }
  return student?.source_table !== 'truck_students';
};

export const generateDetailedExamsPrint = (
  students: any[],
  examResults: any[],
  agencyName?: string,
  reportDate?: Date
) => {
  // ✅ Iframe مخفي باش يهرب من بلوكاج Android و Honor
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '1px';
  iframe.style.height = '1px';
  document.body.appendChild(iframe);
  const printWindow = iframe.contentWindow;

  if (!printWindow) return;

  // 📅 توقيت الشهر والعام المختار
  const currentDate =
    reportDate instanceof Date && !Number.isNaN(reportDate.getTime())
      ? reportDate
      : new Date();
  const targetYear = currentDate.getFullYear();
  const targetMonth = currentDate.getMonth();

  const monthNames = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو',
    'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نوفمبر', 'دجنبر',
  ];
  const currentMonth = monthNames[targetMonth];

  const resultsList = Array.isArray(examResults) ? examResults : [];

  // 🔒 صنف B فقط (نفس الـ Logic والتصميم بلا تغيير)
  const bStudents = (students || []).filter(isPermisBStudent);

  const rows = bStudents
    .map((student) => {
      const name = `${student.first_name || ''} ${student.last_name || ''}`.trim();
      const normalizedName = name.replace(/\s+/g, ' ').toLowerCase();

      const r =
        (resultsList.find((res: any) => {
          const sameId =
            student?.id && res?.student_id && String(res.student_id) === String(student.id);
          const resName = String(res?.student_name || res?.studentName || '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
          return sameId || (normalizedName && resName === normalizedName);
        }) as Partial<ExamResult> & Record<string, any>) || {};

      const passT1 = r.theory_result === 'admis';
      const failT1 = r.theory_result === 'echoue';
      const passT2 = r.theory_result_2 === 'admis';
      const failT2 = r.theory_result_2 === 'echoue';

      const passP1 = r.practical_result === 'admis';
      const failP1 = r.practical_result === 'echoue';
      const passP2 = r.practical_result_2 === 'admis';

      // 🛡️ Logic الحصيلة (نفسه بلا تغيير)
      let status = '---';
      let isPassed = false;

      if (passT1 && passP1) {
        status = 'ناجح في الامتحان 01';
        isPassed = true;
      } else if (failT1 && passT2 && passP1) {
        status = 'ناجح في الامتحان 01';
        isPassed = true;
      } else if (passT1 && failP1 && passP2) {
        status = 'ناجح في الامتحان 02';
        isPassed = true;
      } else if (failT2 || (failT1 && passT2 && failP1)) {
        status = 'راسب نهائياً';
      } else if (passT1 || passT2) {
        status = 'في الانتظار (تطبيقي)';
      }

      if (!isPassed) return null;

      // 📅 فلترة شهرية على تاريخ النجاح / الامتحان
      const candidateDates = [
        r.practical_date,
        r.practical_date_2,
        r.theory_date,
        r.theory_date_2,
        r.exam_date,
        r.updated_at,
        student.exam2_date,
        student.exam_date,
      ].filter(Boolean);

      if (candidateDates.length > 0) {
        const matchesMonth = candidateDates.some((dt) =>
          isSameYearMonth(dt, targetYear, targetMonth)
        );
        if (!matchesMonth) return null;
      }

      return `
        <tr>
          <td class="student-name">${name}</td>
          <td class="cell">${passT1 ? '✓' : failT1 ? 'X' : '-'}</td>
          <td class="cell">${passP1 ? '✓' : failP1 ? 'X' : '-'}</td>
          <td class="cell">${passT2 ? '✓' : failT2 ? 'X' : '-'}</td>
          <td class="cell">${passP2 ? '✓' : r.practical_result_2 === 'echoue' ? 'X' : '-'}</td>
          <td class="status-cell" style="color: #0f5a3e; font-weight: 900;">
            ${status}
          </td>
        </tr>
      `;
    })
    .filter(Boolean)
    .join('');

  printWindow.document.write(`
    <html dir="rtl">
    <head>
      <title>الناجحون (صنف B) - ${currentMonth} ${targetYear}</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&display=swap');
        body { font-family: 'Tajawal', sans-serif; padding: 30px; background: white; }
        .main-header { text-align: center; margin-bottom: 25px; }
        .main-header h1 { border-bottom: 3px solid #000; display: inline-block; padding-bottom: 5px; font-size: 26px; font-weight: 900; }

        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border: 2px solid #000; padding: 10px; text-align: center; font-size: 13px; }

        .header-row th { background-color: #f8f9fa; font-weight: 900; }
        .student-name { text-align: right; width: 220px; font-weight: 900; padding-right: 15px; }
        .cell { font-size: 18px; font-weight: 900; width: 70px; }
        .status-cell { font-weight: 700; width: 180px; }

        .footer { margin-top: 30px; text-align: left; font-size: 11px; font-weight: 900; border-top: 1px solid #000; padding-top: 10px; }
        @media print { body { padding: 10px; } }
      </style>
    </head>
    <body>
      <div class="main-header">
        <h1>مؤسسة ${agencyName || 'بودينار'} لتعليم السياقة</h1>
        <h2 style="margin-top: -10px; font-size: 16px;">قائمة الناجحين (Permis B) لشهر ${currentMonth} ${targetYear}</h2>
      </div>

      <table>
        <thead>
          <tr class="header-row">
            <th rowspan="2">الأسماء</th>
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
            `<tr><td colspan="6" style="padding: 20px; color: #64748b; font-weight: 700;">لا يوجد ناجحون (صنف B) مسجلون في ${currentMonth} ${targetYear}.</td></tr>`
          }
        </tbody>
      </table>

      <div class="footer">مؤسسة ${agencyName || 'بودينار'} لتعليم السياقة - تاريخ الطباعة: ${new Date().toLocaleDateString('ar-MA')}</div>

      <script>
        window.onload = () => {
          setTimeout(() => {
            window.print();
          }, 800);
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
  }, 5000);
};