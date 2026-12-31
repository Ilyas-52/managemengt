export type AgencyKey = 'boudinar' | 'krona' | 'azghar' | 'tazaghine';

export interface ResolvedRegisterProfile {
  key: AgencyKey;
  label: string;
  monitorName: string;
  licenseNumber: string;
  vehiclePlateB: string;
  vehiclePlateA: string | null;
  vehiclePlate: string;
  registerAgencyKey: AgencyKey;
  isTazaghineManager: boolean;
}

export interface ExamPayload {
  theory_date: string;
  practical_date: string;
  theory_result: string;
  theory_result_2: string;
  practical_result: string;
  practical_result_2: string;
  success_date: string;
}

export interface PassEvaluation {
  isPassed: boolean;
  passedDate: string;
  statusLabel: string;
  sessionLabel: '01' | '02' | 'none';
  isEliminated: boolean;
}

export const REGISTER_CUTOFF_DATE = '2027-01-01';

const AGENCY_UUID_MAP: Record<string, AgencyKey> = {
  'bbd012f4-77fc-4452-9bb6-6a275328ac0e': 'boudinar',
};

const BASE_PROFILES: Record<AgencyKey, Omit<ResolvedRegisterProfile, 'registerAgencyKey'>> = {
  boudinar: {
    key: 'boudinar',
    label: 'بودينار',
    monitorName: 'حمزة متموري',
    licenseNumber: '8536',
    vehiclePlateB: 'peugoet 9165/أ/76',
    vehiclePlateA: null,
    vehiclePlate: 'peugoet 9165/أ/76',
    isTazaghineManager: false,
  },
  krona: {
    key: 'krona',
    label: 'كرونة',
    monitorName: 'مروان بنخليفة',
    licenseNumber: '7018',
    vehiclePlateB: 'dacia 11351. أ. 76',
    vehiclePlateA: null,
    vehiclePlate: 'dacia 11351. أ. 76',
    isTazaghineManager: false,
  },
  azghar: {
    key: 'azghar',
    label: 'أزغار',
    monitorName: 'الياس الفاهمي',
    licenseNumber: '6834',
    vehiclePlateB: 'opel 76/8633/أ',
    vehiclePlateA: null,
    vehiclePlate: 'opel 76/أ/8633',
    isTazaghineManager: false,
  },
  tazaghine: {
    key: 'tazaghine',
    label: 'تازغين',
    monitorName: 'محمد بن يعقوب',
    licenseNumber: '696',
    vehiclePlateB: 'clio 76/أ/10638',
    vehiclePlateA: 'yamax/أ/12350',
    vehiclePlate: 'clio 76/أ/10638',
    isTazaghineManager: true,
  },
};

export function normalizeText(val: unknown): string {
  return String(val || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function toIsoDateTimestamp(rawDate?: string | null): number {
  if (!rawDate) return 0;
  const clean = String(rawDate).split('T')[0].trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (isoMatch) {
    return new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
      12,
      0,
      0
    ).getTime();
  }
  const parsed = new Date(rawDate);
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
}

export function isExamDateOnOrAfterCutoff(
  rawDate?: string | null,
  cutoffIsoDate: string = REGISTER_CUTOFF_DATE
): boolean {
  const examTs = toIsoDateTimestamp(rawDate);
  if (!examTs) return false;
  const cutoffTs = toIsoDateTimestamp(cutoffIsoDate);
  return examTs >= cutoffTs;
}

export function resolveAgencyKey(
  agenceId?: string,
  agenceName?: string,
  pathname?: string
): AgencyKey {
  const pathNorm = normalizeText(pathname);
  if (pathNorm.includes('brahim') || pathNorm.includes('azghar')) return 'azghar';
  if (pathNorm.includes('tazaghine') || pathNorm.includes('wafae') || pathNorm.includes('zakaria')) {
    return 'tazaghine';
  }
  if (pathNorm.includes('krona') || pathNorm.includes('mohammed') || pathNorm.includes('mohamed')) {
    return 'krona';
  }
  if (pathNorm.includes('boudinar')) return 'boudinar';

  const idNorm = normalizeText(agenceId);
  if (idNorm && AGENCY_UUID_MAP[idNorm]) return AGENCY_UUID_MAP[idNorm];

  const combined = `${idNorm} ${normalizeText(agenceName)}`;
  if (combined.includes('krona') || combined.includes('كرونة')) return 'krona';
  if (combined.includes('azghar') || combined.includes('أزغار') || combined.includes('ازغار')) {
    return 'azghar';
  }
  if (combined.includes('tazaghine') || combined.includes('تازغين')) return 'tazaghine';

  return 'boudinar';
}

export function resolveAgencyProfile(
  agenceId?: string,
  agenceName?: string,
  pathname?: string
): ResolvedRegisterProfile {
  const key = resolveAgencyKey(agenceId, agenceName, pathname);
  return { ...BASE_PROFILES[key], registerAgencyKey: key };
}

/**
 * السجل المؤسساتي:
 * - أزغار -> معطيات تازغين (محمد بن يعقوب / 696 / opel 76/أ/8633 + A: yamax/أ/12350)
 * - تازغين -> معطيات أزغار (الياس الفاهمي / 6834 / clio 76/أ/10638)
 * - بودينار / كرونة -> معطياتهما الأصلية
 */
export function resolveInstitutionalRegisterProfile(
  agenceId?: string,
  agenceName?: string,
  pathname?: string
): ResolvedRegisterProfile {
  const key = resolveAgencyKey(agenceId, agenceName, pathname);
  const targetKey: AgencyKey =
    key === 'azghar' ? 'tazaghine' : key === 'tazaghine' ? 'azghar' : key;

  return { ...BASE_PROFILES[targetKey], registerAgencyKey: targetKey };
}

export function resolveRegisterProfile(
  agenceId?: string,
  agenceName?: string,
  pathname?: string
): ResolvedRegisterProfile {
  return resolveInstitutionalRegisterProfile(agenceId, agenceName, pathname);
}

export function resolveVehiclePlate(
  licenseType: unknown,
  profile: ResolvedRegisterProfile,
  customPlate?: string
): string {
  if (customPlate && String(customPlate).trim()) return String(customPlate).trim();
  const type = String(licenseType || '').trim().toUpperCase();
  if (type === 'A' || type === 'A1') {
    return profile.vehiclePlateA || '';
  }
  return profile.vehiclePlateB || profile.vehiclePlate;
}

export function parseExamNotes(student: any): Partial<ExamPayload> {
  if (!student || typeof student.notes !== 'string') return {};
  const match = student.notes.match(/\[EXAM_DATA:({.*?})\]/);
  if (!match) return {};
  try {
    const p = JSON.parse(match[1]);
    return {
      theory_date: String(p?.theory_date || '').trim(),
      practical_date: String(p?.practical_date || '').trim(),
      theory_result: String(p?.theory_result || '').trim(),
      theory_result_2: String(p?.theory_result_2 || '').trim(),
      practical_result: String(p?.practical_result || '').trim(),
      practical_result_2: String(p?.practical_result_2 || '').trim(),
      success_date: String(p?.success_date || '').trim(),
    };
  } catch {
    return {};
  }
}

export function matchExamResult(student: any, examResults: any[] = []): any | null {
  if (!student || !Array.isArray(examResults) || examResults.length === 0) return null;

  const studentId = student?.id != null ? String(student.id).trim() : '';
  const studentCin = normalizeText(student?.cin || student?.national_id);
  const fullName = normalizeText(`${student?.first_name || ''} ${student?.last_name || ''}`);

  return (
    examResults.find((r) => {
      const rStudentId = r?.student_id != null ? String(r.student_id).trim() : '';
      if (studentId && rStudentId && studentId === rStudentId) return true;

      const rCin = normalizeText(r?.cin || r?.national_id);
      if (studentCin && rCin && studentCin === rCin) return true;

      const rName = normalizeText(r?.student_name || r?.studentName);
      return Boolean(fullName && rName && fullName === rName);
    }) || null
  );
}

export function extractExamPayload(student: any, examResults: any[] = []): ExamPayload {
  const fromTable = matchExamResult(student, examResults) || {};
  const fromNotes = parseExamNotes(student);

  return {
    theory_date: String(fromTable.theory_date || fromNotes.theory_date || student?.theory_date || '').trim(),
    practical_date: String(
      fromTable.practical_date || fromNotes.practical_date || student?.practical_date || ''
    ).trim(),
    theory_result: normalizeText(
      fromTable.theory_result || fromNotes.theory_result || student?.theory_result
    ),
    theory_result_2: normalizeText(
      fromTable.theory_result_2 || fromNotes.theory_result_2 || student?.theory_result_2
    ),
    practical_result: normalizeText(
      fromTable.practical_result || fromNotes.practical_result || student?.practical_result
    ),
    practical_result_2: normalizeText(
      fromTable.practical_result_2 || fromNotes.practical_result_2 || student?.practical_result_2
    ),
    success_date: String(
      fromTable.success_date ||
        fromTable.exam_date ||
        fromNotes.success_date ||
        student?.sessionPassedDate ||
        student?.exam_date ||
        ''
    ).trim(),
  };
}

export function evaluatePassStatus(student: any, payload: ExamPayload): PassEvaluation {
  const t1 = payload.theory_result === 'admis';
  const t2 = payload.theory_result_2 === 'admis';
  const p1 = payload.practical_result === 'admis';
  const p2 = payload.practical_result_2 === 'admis';

  const fT1 = payload.theory_result === 'echoue';
  const fT2 = payload.theory_result_2 === 'echoue';
  const fP1 = payload.practical_result === 'echoue';
  const fP2 = payload.practical_result_2 === 'echoue';

  const statusField = normalizeText(student?.exam_status || student?.status);
  const explicitPass =
    statusField.includes('admis') ||
    statusField.includes('ناجح') ||
    statusField.includes('passed') ||
    Boolean(student?.sessionPassed);

  const theoryOk = t1 || t2;
  const practicalOk = p1 || p2;

  const isEliminated =
    (fT1 && fT2) || (fT1 && t2 && fP1) || (fP1 && fP2) || (t1 && fP1 && fP2);

  let isPassed = false;
  let sessionLabel: '01' | '02' | 'none' = 'none';
  let statusLabel = '---';

  if (t1 && p1) {
    isPassed = true;
    sessionLabel = '01';
    statusLabel = 'ناجح في الامتحان 01';
  } else if (fT1 && t2 && p1) {
    isPassed = true;
    sessionLabel = '01';
    statusLabel = 'ناجح في الامتحان 01';
  } else if (theoryOk && practicalOk) {
    isPassed = true;
    sessionLabel = '02';
    statusLabel = 'ناجح في الامتحان 02';
  } else if (explicitPass && !isEliminated) {
    isPassed = true;
    sessionLabel = '01';
    statusLabel = 'ناجح';
  } else if (isEliminated) {
    statusLabel = 'راسب نهائياً';
  } else if (theoryOk) {
    statusLabel = 'في الانتظار (تطبيقي)';
  }

  // كنعتمدو على تاريخ الامتحان فقط وما كنرجعوش لتاريخ التسجيل
  const passedDate = (
    payload.success_date ||
    payload.practical_date ||
    payload.theory_date ||
    student?.exam2_date ||
    student?.exam_date ||
    ''
  )
    .split('T')[0]
    .trim();

  return { isPassed, passedDate, statusLabel, sessionLabel, isEliminated };
}

export function resolveCategoryASessionLabel(
  student: any,
  payload?: Partial<ExamPayload> | null,
  evalResult?: Partial<PassEvaluation> | null
): string {
  const p = payload || {};
  const t1 = normalizeText(p.theory_result ?? student?.theory_result);
  const t2 = normalizeText(p.theory_result_2 ?? student?.theory_result_2);
  const p1 = normalizeText(p.practical_result ?? student?.practical_result);
  const p2 = normalizeText(p.practical_result_2 ?? student?.practical_result_2);

  const isFailed =
    (t1 === 'echoue' && t2 === 'echoue') ||
    (p1 === 'echoue' && p2 === 'echoue') ||
    Boolean(evalResult?.isEliminated);

  if (isFailed) return 'راسب';

  const hasRound2Signal =
    t2 === 'admis' ||
    p2 === 'admis' ||
    evalResult?.sessionLabel === '02' ||
    Boolean(String(student?.exam2_date || student?.exam2Date || '').trim());

  if (hasRound2Signal) return 'ناجح في الدورة 2';

  if (t1 === 'admis' || p1 === 'admis' || evalResult?.isPassed) {
    return 'ناجح في الدورة 1';
  }

  return 'قيد الانتظار';
}

export function formatSessionPassedLabel(
  student: any,
  payload?: Partial<ExamPayload> | null,
  evalResult?: Partial<PassEvaluation> | null,
  isFailed?: boolean
): string {
  const category = String(student?.license_type || student?.licenseType || '').trim().toUpperCase();
  if (category === 'A' || category === 'A1') {
    if (isFailed) return 'راسب';
    return resolveCategoryASessionLabel(student, payload, evalResult);
  }

  if (isFailed || evalResult?.isEliminated) return 'راسب';
  if (evalResult?.sessionLabel === '02') return 'ناجح في الدورة 2';
  if (evalResult?.sessionLabel === '01' || evalResult?.isPassed) return 'ناجح في الدورة 1';

  const raw = String(student?.sessionPassed ?? student?.session_passed ?? '').trim();
  if (raw.includes('راسب')) return 'راسب';
  if (raw.includes('2') || raw === '02') return 'ناجح في الدورة 2';
  if (raw.includes('1') || raw === '01' || raw === 'ناجح') return 'ناجح في الدورة 1';
  return raw || 'قيد الانتظار';
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}