export interface DossierExamAlertItem {
  id: string;
  studentId: string | number;
  studentName: string;
  licenseType: string;
  registrationDate: string;
  examDate: string;
  daysUntilExam: number;
  settled: boolean;
}

export const DOSSIER_MIN_REGISTRATION_DATE_ISO = '2027-01-01';

const parseIsoDay = (isoDate?: string | null): Date | null => {
  if (!isoDate) return null;
  const clean = String(isoDate).split('T')[0];
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};

const diffDaysFromToday = (targetDay: Date): number => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((targetDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
};

export const getDossierAlertKey = (
  agenceId: string,
  student: any,
  examDateIso: string
): string => {
  const table = student?.source_table || 'row';
  return `dossier-settled:${agenceId}:${table}:${student?.id}:${examDateIso}`;
};

export const buildDossierExamAlerts = (
  students: any[],
  agenceId: string,
  settledKeys: Set<string>,
  daysThreshold = 10,
  minRegistrationDateIso = DOSSIER_MIN_REGISTRATION_DATE_ISO
): DossierExamAlertItem[] => {
  const items: DossierExamAlertItem[] = [];

  for (const s of students) {
    if (!s || s.status === 'archived') continue;

    const regDate = String(s.registration_date || '').split('T')[0];
    if (!regDate || regDate < minRegistrationDateIso) continue;

    const examDay = parseIsoDay(s.exam_date);
    if (!examDay) continue;

    const examDateIso = String(s.exam_date).split('T')[0];
    const daysUntilExam = diffDaysFromToday(examDay);

    if (daysUntilExam > daysThreshold) continue;

    const key = getDossierAlertKey(agenceId, s, examDateIso);
    const settled = settledKeys.has(key);

    items.push({
      id: key,
      studentId: s.id,
      studentName: `${s.first_name || ''} ${s.last_name || ''}`.trim() || 'مترشح',
      licenseType: String(s.license_type || 'B').trim().toUpperCase(),
      registrationDate: regDate,
      examDate: examDateIso,
      daysUntilExam,
      settled,
    });
  }

  return items.sort((a, b) => a.daysUntilExam - b.daysUntilExam);
};