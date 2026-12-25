import type { StudentRecord } from '../core/types';
import { escapeHtml } from '../core/security';
import { calcRemainingBalance, extractTranches, isHeavyLicense, sumTranches } from '../core/payments';

export function buildCandidatePrintHtml(student: StudentRecord, agenceName: string): string {
  const heavy = isHeavyLicense(student.license_type);
  const tranches = extractTranches(student as unknown as Record<string, unknown>, heavy);
  const paid = sumTranches(tranches);
  const remaining = calcRemainingBalance(student.total_price, tranches);

  const fullName = escapeHtml(`${student.first_name || ''} ${student.last_name || ''}`.trim());
  const agency = escapeHtml(student.agence_name || student.agency || agenceName || 'المؤسسة');
  const license = escapeHtml(student.license_type || 'B');
  const regDate = escapeHtml(student.registration_date || '');

  return `
    <!doctype html>
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>بطاقة المترشح - ${fullName}</title>
        <style>
          body { font-family: system-ui, sans-serif; padding: 24px; color: #0f172a; }
          .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; }
          .row { display: flex; justify-content: space-between; margin: 8px 0; }
        </style>
      </head>
      <body>
        <div class="box">
          <h2>بطاقة المترشح — ${agency}</h2>
          <div class="row"><span>الاسم الكامل:</span><strong>${fullName}</strong></div>
          <div class="row"><span>الصنف:</span><strong>${license}</strong></div>
          <div class="row"><span>تاريخ التسجيل:</span><strong>${regDate}</strong></div>
          <div class="row"><span>المؤدى:</span><strong>${paid.toLocaleString()} DH</strong></div>
          <div class="row"><span>الباقي:</span><strong>${remaining.toLocaleString()} DH</strong></div>
        </div>
      </body>
    </html>
  `;
}
