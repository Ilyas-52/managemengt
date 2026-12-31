export interface ContractAlertItem {
  id: string;
  studentId: string | number;
  studentName: string;
  licenseType: string;
  registrationDate: string;
  daysElapsed: number;
  missingContract: boolean;
  missingDeclaration: boolean;
  studentRow: any;
}

export const MIN_REGISTRATION_DATE_ISO = '2027-01-01';
const CONTRACT_ALLOWED_LICENSES = new Set(['A', 'B']);

const daysSinceIsoDate = (isoDate?: string | null): number => {
  if (!isoDate) return 0;
  const clean = String(isoDate).split('T')[0];
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!m) return 0;

  const reg = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today.getTime() - reg.getTime()) / (1000 * 60 * 60 * 24));
};

export const buildContractAlerts = (
  students: any[],
  parseContract: (row: any) => { contractSigned: boolean; trainingCompleted: boolean },
  minDays = 3,
  minRegistrationDateIso = MIN_REGISTRATION_DATE_ISO
): ContractAlertItem[] => {
  const alerts: ContractAlertItem[] = [];

  for (const s of students) {
    if (!s || s.status === 'archived') continue;

    const licenseCode = String(s.license_type || 'B').trim().toUpperCase();
    if (!CONTRACT_ALLOWED_LICENSES.has(licenseCode)) continue;

    const regDate = String(s.registration_date || '').split('T')[0];
    if (!regDate) continue;

    // يتفعل غير ابتداءً من 2027-01-01 (أي ملف من 2026 كيتجاهل)
    if (regDate < minRegistrationDateIso) continue;

    const daysElapsed = daysSinceIsoDate(regDate);
    if (daysElapsed < minDays) continue;

    const { contractSigned, trainingCompleted } = parseContract(s);
    const missingContract = !contractSigned;
    const missingDeclaration = !trainingCompleted;

    if (!missingContract && !missingDeclaration) continue;

    alerts.push({
      id: `${s.source_table || 'row'}-${s.id}`,
      studentId: s.id,
      studentName: `${s.first_name || ''} ${s.last_name || ''}`.trim() || 'مترشح',
      licenseType: licenseCode,
      registrationDate: regDate,
      daysElapsed,
      missingContract,
      missingDeclaration,
      studentRow: s,
    });
  }

  return alerts.sort((a, b) => b.daysElapsed - a.daysElapsed);
};