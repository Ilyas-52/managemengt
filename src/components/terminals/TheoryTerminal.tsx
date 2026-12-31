'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Archive, Printer, RotateCcw, Search, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { TheoryNavDrawer, type TheorySection } from '@/components/theorie/TheoryNavDrawer';
import { TheoryTerminalHeader } from '@/components/theorie/TheoryTerminalHeader';
import { TheoryDashboardView } from '@/components/theorie/TheoryDashboardView';
import { TheoryReportsPanel } from '@/components/theorie/TheoryReportsPanel';
import { TheoryRegistersPanel } from '@/components/theorie/TheoryRegistersPanel';
import { TheoryFleetPanel } from '@/components/theorie/TheoryFleetPanel';
import MotoAReportsPanel from '@/components/theorie/moto-a/MotoAReportsPanel';
import HeavyWeeklyTranchesButton from '@/components/theorie/heavyEDC/HeavyWeeklyTranchesButton';
import CandidateCardPrint from '@/components/theorie/CandidateCardPrint';
import RegisterBookPrint from '@/components/theorie/RegisterBookPrint';
import EndTrainingCertPrint from '@/components/theorie/EndTrainingCertPrint';
import TrainingRegisterPrint from '@/components/theorie/TrainingRegisterPrint';
import DeclarationHonorPrint from '@/components/theorie/DeclarationHonorPrint';
import MedicalCertPrint from '@/components/theorie/MedicalCertPrint';
import MedicalDossierPrint from '@/components/theorie/medical-dossier/MedicalDossierPrint';
import ExamRequestPrint from '@/components/theorie/ExamRequestPrint';
import type { FormData as TheoryFormData } from '@/components/theorie/TheorieForm';
import { generateDetailedExamsPrint } from '@/components/theorie/prints/PrintDetailedResults';
import type { ExamResult } from '@/types/dashboard';
import { cleanDateIso, toLocalIsoDate } from '@/components/theorie/core/dates';
import {
  extractPassedInfoFromExamResult,
  parseTrainingContractData,
  serializeHeavyExamData,
  serializeTrainingContractData,
} from '@/components/theorie/core/parsers';
import { buildContractAlerts, MIN_REGISTRATION_DATE_ISO } from '@/components/theorie/core/contractAlerts';
import {
  buildDossierExamAlerts,
  DOSSIER_MIN_REGISTRATION_DATE_ISO,
} from '@/components/theorie/core/dossierAlerts';
import type { HeavyExamData } from '@/components/theorie/core/types';
import { StudentExamCard } from '@/components/theorie/exams/StudentExamCard';

const TheorieForm = dynamic(() => import('@/components/theorie/TheorieForm'), {
  ssr: false,
  loading: () => <div className="h-96 rounded-3xl bg-white/80 animate-pulse border border-slate-200" />,
});

interface TheoryTerminalProps {
  instructorName: string;
  agenceId: string;
  agenceName: string;
}

const HEAVY_LICENSES = ['C', 'D', 'E'];
const EXAM_LICENSES = ['A', 'C', 'D', 'E'] as const;
const TRANCHES = [1, 2, 3, 4, 5, 6] as const;

const DATE_KEYS = new Set([
  'registration_date',
  'exam_date',
  'exam2_date',
  'birth_date',
  'cin_expiry',
  'training_end_date',
  'extension_permit_date',
  'session_passed_date',
  't1_date',
  't2_date',
  't3_date',
  't4_date',
  't5_date',
  't6_date',
  'tranche_1_date',
  'tranche_2_date',
  'tranche_3_date',
  'tranche_4_date',
  'tranche_5_date',
  'tranche_6_date',
]);

const normalizeLicense = (t?: string | null) => String(t || 'B').trim().toUpperCase();

const isTruckTableLicense = (t?: string | null) => {
  const code = normalizeLicense(t);
  return code === 'A' || HEAVY_LICENSES.includes(code);
};

const resolveStudentTable = (student: any): 'students' | 'truck_students' => {
  if (student?.source_table === 'students' || student?.source_table === 'truck_students') {
    return student.source_table;
  }
  return isTruckTableLicense(student?.license_type) ? 'truck_students' : 'students';
};

const isMovedRow = (s: any) =>
  /\[MOVED_TO:[^\]]+\]/.test(`${s?.notes || ''} ${s?.pratique_note || ''}`);

const hasCandidateCard = (t?: string | null) => {
  const code = normalizeLicense(t);
  return code === 'A' || code === 'B';
};

const pickStr = (obj: Record<string, any> | null | undefined, ...keys: string[]) => {
  if (!obj) return '';
  for (const k of keys) {
    const v = obj[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
};

const toDateOrEmpty = (v: unknown) => (v ? String(v).split('T')[0] : '');

const sanitizeDatesInPayload = (payload: Record<string, any>) => {
  const cleaned: Record<string, any> = { ...payload };
  for (const key of Object.keys(cleaned)) {
    if (DATE_KEYS.has(key)) {
      const normalized = toDateOrEmpty(cleaned[key]);
      cleaned[key] = normalized || null;
    }
  }
  return cleaned;
};

function createEmptyForm(agenceName: string): TheoryFormData {
  return {
    firstName: '', firstNameFr: '', lastName: '', lastNameFr: '', totalPrice: '',
    t1: '', t2: '', t3: '', t4: '', t5: '', t6: '',
    t1_date: null, t2_date: null, t3_date: null, t4_date: null, t5_date: null, t6_date: null,
    t1_timbre: 0, t2_timbre: 0, t3_timbre: 0, t4_timbre: 0, t5_timbre: 0, t6_timbre: 0,
    t1_medical: '', t2_medical: '', t3_medical: '', t4_medical: '', t5_medical: '', t6_medical: '',
    pratiqueNote: '', registrationDate: toLocalIsoDate(), examDate: '',
    licenseType: 'B', trainingLocation: 'lboubsi', paidTimbreIn: 0, paidMedicalIn: 0,
    notes: '', status: 'active', contractSigned: false, trainingCompleted: false,
    birthDate: '', birthPlace: '', birthPlaceFr: '', cin: '', cinExpiry: '', phone: '', address: '', addressFr: '',
    dossierNumber: '', webReference: '', declarationNumber: '', trainingCertificateNumber: '',
    institutionName: agenceName || 'المؤسسة', institutionPermitNumber: '',
    theoryHours: 20, practicalHours: 20, exam1Date: '', exam2Date: '',
    extensionPermitNumber: '', extensionPermitDate: '', extensionPermitCategory: '',
    nationalRegisterNumber: '', trainingEndDate: '', contractRef: '',
    sessionPassed: '', sessionPassedDate: '',
  };
}

function buildCandidateCardPayload(data: TheoryFormData, fallbackAgencyName: string) {
  const decl = pickStr(data, 'declarationNumber', 'contractRef', 'trainingCertificateNumber');
  const webRef = pickStr(data, 'webReference', 'dossierNumber', 'nationalRegisterNumber');
  const trancheDateFields = Object.fromEntries(
    TRANCHES.map((n) => [`t${n}_date`, toDateOrEmpty((data as any)[`t${n}_date`])])
  );

  if (!hasCandidateCard(data.licenseType)) {
    return trancheDateFields;
  }

  return {
    firstNameFr: pickStr(data, 'firstNameFr', 'first_name_fr'),
    lastNameFr: pickStr(data, 'lastNameFr', 'last_name_fr'),
    birthDate: toDateOrEmpty(data.birthDate),
    birthPlace: pickStr(data, 'birthPlace'),
    birthPlaceFr: pickStr(data, 'birthPlaceFr', 'birth_place_fr'),
    cin: pickStr(data, 'cin').toUpperCase(),
    cinExpiry: toDateOrEmpty(data.cinExpiry),
    phone: pickStr(data, 'phone'),
    address: pickStr(data, 'address'),
    addressFr: pickStr(data, 'addressFr', 'address_fr'),
    dossierNumber: webRef,
    webReference: webRef,
    declarationNumber: decl,
    trainingCertificateNumber: decl,
    institutionName: pickStr(data, 'institutionName') || fallbackAgencyName,
    institutionPermitNumber: pickStr(data, 'institutionPermitNumber'),
    theoryHours: Number(data.theoryHours ?? 20),
    practicalHours: Number(data.practicalHours ?? 20),
    exam1Date: toDateOrEmpty(data.exam1Date || data.examDate),
    exam2Date: toDateOrEmpty(data.exam2Date),
    extensionPermitNumber: pickStr(data, 'extensionPermitNumber'),
    extensionPermitDate: toDateOrEmpty(data.extensionPermitDate),
    extensionPermitCategory: pickStr(data, 'extensionPermitCategory').toUpperCase(),
    nationalRegisterNumber: webRef,
    trainingEndDate: toDateOrEmpty(data.trainingEndDate),
    contractRef: decl,
    sessionPassed: pickStr(data, 'sessionPassed'),
    sessionPassedDate: toDateOrEmpty(data.sessionPassedDate),
    ...trancheDateFields,
  };
}

function hydrateFormFromRow(
  s: any,
  examResults: ExamResult[],
  agenceName: string
): TheoryFormData {
  const base = createEmptyForm(agenceName);
  const contract = parseTrainingContractData(s);
  const licenseCode = normalizeLicense(s.license_type);
  const isTruckRow = resolveStudentTable(s) === 'truck_students';
  const card = s.candidate_card && typeof s.candidate_card === 'object' ? s.candidate_card : {};
  const cardFees = card?.fees && typeof card.fees === 'object' ? card.fees : {};

  const fullName = `${s.first_name || ''} ${s.last_name || ''}`.trim().toLowerCase();
  const matched = examResults.find(
    (r: any) =>
      String(r.student_id) === String(s.id) ||
      String(r.student_name || '').trim().toLowerCase() === fullName
  );
  const passed = extractPassedInfoFromExamResult(matched as Record<string, unknown> | undefined, s);

  const decl =
    pickStr(s, 'declaration_number', 'declarationNumber', 'contract_ref', 'contractRef') ||
    pickStr(card, 'declarationNumber', 'declaration_number', 'contractRef');
  const webRef =
    pickStr(s, 'web_reference', 'webReference', 'dossier_number', 'dossierNumber') ||
    pickStr(card, 'webReference', 'web_reference', 'dossierNumber');

  const trancheDates: Record<string, string | null> = {};
  for (const n of TRANCHES) {
    const rawDate =
      pickStr(s, `t${n}_date`, `tranche_${n}_date`) ||
      pickStr(cardFees?.[`t${n}`], 'date') ||
      pickStr(card, `t${n}_date`);
    trancheDates[`t${n}_date`] = rawDate ? toDateOrEmpty(rawDate) : null;
  }

  const trancheFees: Record<string, any> = {};
  let detectedTimbreIn = Number(s?.paid_timbre_in ?? s?.paidTimbreIn ?? 0) || 0;
  let detectedMedicalIn = Number(s?.paid_medical_in ?? s?.paidMedicalIn ?? 0) || 0;

  for (const n of TRANCHES) {
    const feeEntry = cardFees?.[`t${n}`] || {};
    const tb = Number(feeEntry?.tb ?? s[`t${n}_timbre_amount`] ?? s[`t${n}_timbre`] ?? 0) || 0;
    const vm = String(feeEntry?.vm ?? s[`t${n}_medical_paid`] ?? s[`t${n}_medical`] ?? '');
    trancheFees[`t${n}_timbre`] = tb;
    trancheFees[`t${n}_medical`] = vm;

    if (!detectedTimbreIn && tb > 0) detectedTimbreIn = n;
    if (!detectedMedicalIn && vm.trim()) detectedMedicalIn = n;
  }

  const matchedAny = matched as Record<string, any> | undefined;
  const theoryResult = String(matchedAny?.theory_result ?? s?.theory_result ?? '').trim().toLowerCase();
  const theoryResult2 = String(matchedAny?.theory_result_2 ?? s?.theory_result_2 ?? '').trim().toLowerCase();
  const practicalResult = String(matchedAny?.practical_result ?? s?.practical_result ?? '').trim().toLowerCase();
  const practicalResult2 = String(matchedAny?.practical_result_2 ?? s?.practical_result_2 ?? '').trim().toLowerCase();

  const exam2DateVal = toDateOrEmpty(
    s.exam2_date || card.exam2Date || matchedAny?.exam2_date || ''
  );

  const computedSessionLabel =
    licenseCode === 'A'
      ? (theoryResult2 === 'admis' || practicalResult2 === 'admis' || exam2DateVal)
        ? '02'
        : (theoryResult === 'admis' || practicalResult === 'admis')
          ? '01'
          : 'none'
      : 'none';

  const fallbackSessionPassed =
    passed.sessionPassed || pickStr(s, 'session_passed', 'sessionPassed') || pickStr(card, 'sessionPassed');

  const sessionPassedVal =
    licenseCode === 'A'
      ? (
          (theoryResult === 'echoue' && theoryResult2 === 'echoue') ||
          (practicalResult === 'echoue' && practicalResult2 === 'echoue')
            ? 'راسب'
            : computedSessionLabel === '02'
              ? 'ناجح في الدورة 2'
              : computedSessionLabel === '01'
                ? 'ناجح في الدورة 1'
                : fallbackSessionPassed
        )
      : fallbackSessionPassed;

  const sessionPassedDateVal =
    toDateOrEmpty(passed.sessionPassedDate) ||
    toDateOrEmpty(matchedAny?.success_date) ||
    toDateOrEmpty(pickStr(s, 'session_passed_date', 'sessionPassedDate') || pickStr(card, 'sessionPassedDate')) ||
    (licenseCode === 'A' ? (exam2DateVal || toDateOrEmpty(s.exam_date)) : '') ||
    (sessionPassedVal ? toLocalIsoDate() : '');

  return {
    ...base,
    ...trancheDates,
    ...trancheFees,
    paidTimbreIn: detectedTimbreIn,
    paidMedicalIn: detectedMedicalIn,
    id: s.id,
    firstName: s.first_name || '',
    firstNameFr: pickStr(s, 'first_name_fr', 'firstNameFr') || pickStr(card, 'firstNameFr', 'first_name_fr'),
    lastName: s.last_name || '',
    lastNameFr: pickStr(s, 'last_name_fr', 'lastNameFr') || pickStr(card, 'lastNameFr', 'last_name_fr'),
    totalPrice: s.total_price ?? '',
    t1: isTruckRow ? (s.t1 ?? s.tranche_1 ?? '') : (s.tranche_1 ?? s.t1 ?? ''),
    t2: isTruckRow ? (s.t2 ?? s.tranche_2 ?? '') : (s.tranche_2 ?? s.t2 ?? ''),
    t3: isTruckRow ? (s.t3 ?? s.tranche_3 ?? '') : (s.tranche_3 ?? s.t3 ?? ''),
    t4: isTruckRow ? (s.t4 ?? s.tranche_4 ?? '') : (s.tranche_4 ?? s.t4 ?? ''),
    t5: isTruckRow ? (s.t5 ?? s.tranche_5 ?? '') : (s.tranche_5 ?? s.t5 ?? ''),
    t6: isTruckRow ? (s.t6 ?? s.tranche_6 ?? '') : (s.tranche_6 ?? s.t6 ?? ''),
    registrationDate: toDateOrEmpty(s.registration_date) || toLocalIsoDate(),
    examDate: toDateOrEmpty(s.exam_date),
    exam2Date: exam2DateVal,
    licenseType: licenseCode,
    trainingLocation: licenseCode === 'A' ? 'YOUNESS' : s.training_location || 'lboubsi',
    notes: (s.notes || '').replace(/\[CONTRACT_DATA:.*?\]/g, '').trim(),
    pratiqueNote: (s.pratique_note || '').replace(/\[CONTRACT_DATA:.*?\]/g, '').trim(),
    contractSigned: contract.contractSigned,
    trainingCompleted: contract.trainingCompleted,
    declarationNumber: decl,
    contractRef: decl,
    trainingCertificateNumber: decl,
    webReference: webRef,
    dossierNumber: webRef,
    nationalRegisterNumber: webRef,
    birthDate: toDateOrEmpty(pickStr(s, 'birth_date', 'birthDate') || pickStr(card, 'birthDate')),
    birthPlace: pickStr(s, 'birth_place', 'birthPlace') || pickStr(card, 'birthPlace'),
    birthPlaceFr: pickStr(s, 'birth_place_fr', 'birthPlaceFr') || pickStr(card, 'birthPlaceFr', 'birth_place_fr'),
    cin: pickStr(s, 'cin') || pickStr(card, 'cin'),
    cinExpiry: toDateOrEmpty(pickStr(s, 'cin_expiry', 'cinExpiry') || pickStr(card, 'cinExpiry')),
    phone: pickStr(s, 'phone') || pickStr(card, 'phone'),
    address: pickStr(s, 'address') || pickStr(card, 'address'),
    addressFr: pickStr(s, 'address_fr', 'addressFr') || pickStr(card, 'addressFr', 'address_fr'),
    theoryHours: Number(pickStr(s, 'theory_hours', 'theoryHours') || pickStr(card, 'theoryHours') || 20),
    practicalHours: Number(pickStr(s, 'practical_hours', 'practicalHours') || pickStr(card, 'practicalHours') || 20),
    trainingEndDate: toDateOrEmpty(pickStr(s, 'training_end_date', 'trainingEndDate') || pickStr(card, 'trainingEndDate')),
    extensionPermitNumber: pickStr(s, 'extension_permit_number', 'extensionPermitNumber') || pickStr(card, 'extensionPermitNumber'),
    extensionPermitDate: toDateOrEmpty(pickStr(s, 'extension_permit_date', 'extensionPermitDate') || pickStr(card, 'extensionPermitDate')),
    extensionPermitCategory: pickStr(s, 'extension_permit_category', 'extensionPermitCategory') || pickStr(card, 'extensionPermitCategory'),
    theory_result: theoryResult,
    theory_result_2: theoryResult2,
    practical_result: practicalResult,
    practical_result_2: practicalResult2,
    sessionLabel: computedSessionLabel,
    sessionPassed: sessionPassedVal,
    sessionPassedDate: sessionPassedDateVal,
    status: s.status === 'archived' ? 'active' : s.status || 'active',
  };
}

export default function TheoryTerminal({ instructorName, agenceId, agenceName }: TheoryTerminalProps) {
  const formRef = useRef<HTMLDivElement | null>(null);
  const isSubmitting = useRef(false);

  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [motoABudgetStudents, setMotoABudgetStudents] = useState<any[]>([]);
  const [tazaghineAStudents, setTazaghineAStudents] = useState<any[]>([]);
  const [examResults, setExamResults] = useState<ExamResult[]>([]);
  const [activeSection, setActiveSection] = useState<TheorySection>('registration');
  const [registrationTab, setRegistrationTab] = useState<'active' | 'archive'>('active');
  const [archiveSearch, setArchiveSearch] = useState('');
  const [viewMode, setViewMode] = useState<'dashboard' | 'form'>('dashboard');
  const [examSearchTerm, setExamSearchTerm] = useState('');
  const [examLicenseFilter, setExamLicenseFilter] = useState<'ALL' | 'A' | 'C' | 'D' | 'E'>('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [registerBookCount, setRegisterBookCount] = useState(0);
  const [formData, setFormData] = useState<TheoryFormData>(() => createEmptyForm(agenceName));

  const [pendingRestoreStudent, setPendingRestoreStudent] = useState<any | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const loadSettledDossierKeys = useCallback((targetAgenceId: string): Set<string> => {
  if (typeof window === 'undefined') return new Set();
  const prefix = `dossier-settled:${targetAgenceId}:`;
  const found = new Set<string>();
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(prefix) && window.localStorage.getItem(k) === '1') {
      found.add(k);
    }
  }
  return found;
}, []);

const [settledDossierKeys, setSettledDossierKeys] = useState<Set<string>>(() =>
  loadSettledDossierKeys(agenceId)
);

useEffect(() => {
  setSettledDossierKeys(loadSettledDossierKeys(agenceId));
}, [agenceId, loadSettledDossierKeys]);

  const [modals, setModals] = useState({
    print: false, card: false, book: false, cert: false, register: false, honor: false, medical: false, dossier: false, examRequest: false,
  });

  const normAgency = String(agenceName || '').trim().toLowerCase();
  const isTazaghine = normAgency === 'tazaghine' || String(agenceName || '').includes('تازغين');
  const isAzghar = normAgency === 'azghar' || String(agenceName || '').includes('أزغار');

  const showNotice = useCallback((msg: string) => {
    setActionNotice(msg);
    window.setTimeout(() => {
      setActionNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const resetForm = useCallback(() => {
    setSelectedStudentId(null);
    setFormData(createEmptyForm(agenceName));
  }, [agenceName]);

  const jumpToRegistrationForm = useCallback(
    (asNew = false) => {
      if (asNew) resetForm();
      setActiveSection('registration');
      setRegistrationTab('active');
      setViewMode('form');
      requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    },
    [resetForm]
  );

  const fetchStudents = useCallback(async () => {
    const examQuery = supabase.from('exam_results').select('*');

    const [stRes, truckRes, examRes, agRes] = await Promise.all([
      supabase.from('students').select('*').eq('agence_id', agenceId).order('created_at', { ascending: false }),
      supabase.from('truck_students').select('*').eq('agence_id', agenceId).order('created_at', { ascending: false }),
      examQuery,
      supabase.from('agencies').select('id, name'),
    ]);

    const agencyMap = new Map((agRes.data || []).map((a: any) => [String(a.id), String(a.name)]));
    const normal = (stRes.data || [])
      .filter((s: any) => !isMovedRow(s))
      .map((s: any) => ({
        ...s,
        source_table: 'students',
        license_type: s.license_type || 'B',
        agence_name: s.agence_name || s.agency || agencyMap.get(String(s.agence_id)) || agenceName,
      }));
    const heavy = (truckRes.data || [])
      .filter((s: any) => !isMovedRow(s))
      .map((s: any) => ({
        ...s,
        source_table: 'truck_students',
        license_type: s.license_type || (isTazaghine ? 'A' : 'C'),
        agence_name: s.agence_name || s.agency || agencyMap.get(String(s.agence_id)) || agenceName,
      }));

    setStudents(
      [...normal, ...heavy].sort(
        (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      )
    );

    if (isTazaghine || isAzghar) {
      const { data: motoAData } = await supabase
        .from('truck_students')
        .select('*')
        .eq('license_type', 'A')
        .order('created_at', { ascending: false });

      const mappedMotoA = (motoAData || [])
        .filter((s: any) => !isMovedRow(s))
        .map((s: any) => ({
          ...s,
          source_table: 'truck_students',
          license_type: 'A',
          agence_name: s.agence_name || s.agency || agencyMap.get(String(s.agence_id)) || 'تازغين',
        }));

      setMotoABudgetStudents(mappedMotoA);
      setTazaghineAStudents(isAzghar ? mappedMotoA : []);
    } else {
      setMotoABudgetStudents([]);
      setTazaghineAStudents([]);
    }

    if (examRes.data) setExamResults(examRes.data as ExamResult[]);
  }, [agenceId, agenceName, isAzghar, isTazaghine]);

  useEffect(() => {
    fetchStudents();
    const channel = supabase
      .channel(`theory-sync-${agenceId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students', filter: `agence_id=eq.${agenceId}` }, fetchStudents)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'truck_students' }, fetchStudents)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exam_results' }, fetchStudents)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [agenceId, fetchStudents]);

  useEffect(() => {
    if (!selectedStudentId) {
      setFormData(createEmptyForm(agenceName));
      return;
    }
    const cleanId = String(selectedStudentId).trim();
    const s =
      students.find((st) => String(st.id).trim() === cleanId) ||
      motoABudgetStudents.find((st) => String(st.id).trim() === cleanId);
    if (!s || isSubmitting.current) return;
    setFormData(hydrateFormFromRow(s, examResults, agenceName));
  }, [selectedStudentId, students, motoABudgetStudents, examResults, agenceName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.firstName?.trim() || !formData.lastName?.trim() || !formData.totalPrice || loading || isSubmitting.current) return;
    setLoading(true);
    isSubmitting.current = true;
    try {
      const licenseCode = normalizeLicense(formData.licenseType);
      const isTruckTable = isTruckTableLicense(licenseCode);
      const table = isTruckTable ? 'truck_students' : 'students';
      const mergedNotes = serializeTrainingContractData(formData.pratiqueNote || formData.notes || '', {
        contractSigned: Boolean(formData.contractSigned),
        trainingCompleted: Boolean(formData.trainingCompleted),
      });

      const cleanSelectedId = selectedStudentId ? String(selectedStudentId).trim() : '';

      const existingStudent = cleanSelectedId
        ? students.find((s) => String(s.id).trim() === cleanSelectedId) ||
          motoABudgetStudents.find((s) => String(s.id).trim() === cleanSelectedId)
        : null;

      if (existingStudent && ((existingStudent as any).isReadOnlyForeign || String(existingStudent.agence_id) !== String(agenceId))) {
        throw new Error(`هذا الملف تابع لوكالة ${(existingStudent as any).agence_name || 'أخرى'} وهو للعرض فقط.`);
      }

      const previousTable = existingStudent ? resolveStudentTable(existingStudent) : null;
      const isTableSwitch = Boolean(cleanSelectedId && previousTable && previousTable !== table);
      const isSwitchingToTruck = previousTable === 'students' && table === 'truck_students';

      const sourceTranches = TRANCHES.map((n) => {
        const formVal = (formData as any)[`t${n}`];
        if (formVal !== '' && formVal !== undefined && formVal !== null) {
          return Number(formVal) || 0;
        }
        if (existingStudent) {
          return isSwitchingToTruck
            ? Number(existingStudent[`tranche_${n}`] ?? existingStudent[`t${n}`] ?? 0) || 0
            : Number(existingStudent[`t${n}`] ?? existingStudent[`tranche_${n}`] ?? 0) || 0;
        }
        return 0;
      });

      const existingCard =
        existingStudent?.candidate_card && typeof existingStudent.candidate_card === 'object'
          ? existingStudent.candidate_card
          : {};
      const existingFees =
        existingCard?.fees && typeof existingCard.fees === 'object'
          ? existingCard.fees
          : {};

      const cardPayload = buildCandidateCardPayload(formData, agenceName) || {};
      const feesPayload = Object.fromEntries(
        TRANCHES.map((n) => {
          const prevFee = existingFees?.[`t${n}`] || {};
          const rawTb = (formData as any)[`t${n}_timbre`];
          const rawVm = (formData as any)[`t${n}_medical`];
          const rawDate = (formData as any)[`t${n}_date`];

          const tb =
            rawTb !== undefined && rawTb !== '' && rawTb !== null
              ? Number(rawTb) || 0
              : Number(prevFee?.tb) || 0;
          const vm =
            rawVm !== undefined && rawVm !== null
              ? String(rawVm)
              : String(prevFee?.vm || '');

          const formDateIso = toDateOrEmpty(rawDate);
          const existingRowDateIso =
            toDateOrEmpty(existingStudent?.[`t${n}_date`]) ||
            toDateOrEmpty(existingStudent?.[`tranche_${n}_date`]);
          const tDate =
            formDateIso ||
            existingRowDateIso ||
            toDateOrEmpty(existingCard?.[`t${n}_date`]) ||
            toDateOrEmpty(prevFee?.date) ||
            null;

          return [
            `t${n}`,
            {
              tb,
              vm,
              ...(tDate ? { date: tDate } : {}),
            },
          ];
        })
      );

      const mergedCandidateCard = {
        ...existingCard,
        ...cardPayload,
        fees: {
          ...existingFees,
          ...feesPayload,
        },
      };

      const inferredPaidTimbreIn =
        Number(formData.paidTimbreIn) ||
        TRANCHES.find((n) => Number(mergedCandidateCard.fees?.[`t${n}`]?.tb) > 0) ||
        0;
      const inferredPaidMedicalIn =
        Number(formData.paidMedicalIn) ||
        TRANCHES.find((n) => Boolean(String(mergedCandidateCard.fees?.[`t${n}`]?.vm || '').trim())) ||
        0;

      const commonDates = {
        registration_date: toDateOrEmpty(formData.registrationDate) || null,
        exam_date: toDateOrEmpty(formData.examDate) || null,
      };

      const rawPayload: Record<string, any> = isTruckTable
        ? {
            first_name: formData.firstName,
            last_name: formData.lastName,
            agence_id: agenceId,
            notes: mergedNotes,
            ...commonDates,
            license_type: licenseCode,
            training_location: licenseCode === 'A' ? 'YOUNESS' : formData.trainingLocation || 'lboubsi',
            total_price: Number(formData.totalPrice),
            paid_timbre_in: inferredPaidTimbreIn,
            paid_medical_in: inferredPaidMedicalIn,
            t1: sourceTranches[0],
            t2: sourceTranches[1],
            t3: sourceTranches[2],
            t4: sourceTranches[3],
            t5: sourceTranches[4],
            t6: sourceTranches[5],
            status: formData.status === 'archived' ? 'active' : formData.status || 'active',
            candidate_card: mergedCandidateCard,
          }
        : {
            first_name: formData.firstName,
            last_name: formData.lastName,
            agence_id: agenceId,
            agency: agenceName,
            total_price: Number(formData.totalPrice),
            tranche_1: sourceTranches[0],
            tranche_2: sourceTranches[1],
            tranche_3: sourceTranches[2],
            tranche_4: sourceTranches[3],
            tranche_5: sourceTranches[4],
            tranche_6: sourceTranches[5],
            pratique_note: mergedNotes,
            ...commonDates,
            status: formData.status === 'archived' ? 'active' : formData.status || 'active',
            candidate_card: mergedCandidateCard,
          };

      const payload = sanitizeDatesInPayload(rawPayload);

      let op;
      if (!cleanSelectedId) {
        op = await supabase.from(table).insert([payload]).select('*').maybeSingle();
      } else if (isTableSwitch) {
        const insertPayload = { ...payload };
        delete insertPayload.id;

        op = await supabase.from(table).insert([insertPayload]).select('*').maybeSingle();
        if (!op.error && previousTable) {
          const movedTag = `[MOVED_TO:${table}:${op.data?.id || ''}]`;
          const oldNotesCol = previousTable === 'students' ? 'pratique_note' : 'notes';
          const oldTrancheReset =
            previousTable === 'students'
              ? { tranche_1: 0, tranche_2: 0, tranche_3: 0, tranche_4: 0, tranche_5: 0, tranche_6: 0 }
              : { t1: 0, t2: 0, t3: 0, t4: 0, t5: 0, t6: 0 };

          await supabase
            .from(previousTable)
            .update({
              status: 'archived',
              ...oldTrancheReset,
              [oldNotesCol]: `${String(existingStudent?.[oldNotesCol] || '')} ${movedTag}`.trim(),
            })
            .eq('id', cleanSelectedId);

          const { error: deleteErr } = await supabase
            .from(previousTable)
            .delete()
            .eq('id', cleanSelectedId);

          if (deleteErr) {
            console.warn('Could not delete old moved row (check RLS policy):', deleteErr.message);
          }

          if (op.data?.id) {
            await supabase
              .from('exam_results')
              .update({ student_id: String(op.data.id) })
              .eq('student_id', cleanSelectedId);
          }
        }
      } else {
        op = await supabase.from(table).update(payload).eq('id', cleanSelectedId).select('*').maybeSingle();
      }

      if (op.error) throw op.error;

      await fetchStudents();
      resetForm();
      setRegistrationTab('active');
      setViewMode('dashboard');
      showNotice('تم حفظ التعديلات بنجاح ✅');
    } catch (err: any) {
      alert('خطأ: ' + (err?.message || String(err)));
    } finally {
      setLoading(false);
      isSubmitting.current = false;
    }
  };

  const handleArchiveStudent = async (student: any) => {
    if (!student?.id) return;
    if (student?.isReadOnlyForeign || String(student?.agence_id) !== String(agenceId)) {
      alert(`هذا الملف تابع لوكالة ${student?.agence_name || 'أخرى'} وهو للعرض فقط.`);
      return;
    }

    const primaryTable = resolveStudentTable(student);
    const secondaryTable = primaryTable === 'students' ? 'truck_students' : 'students';

    const { error } = await supabase
      .from(primaryTable)
      .update({ status: 'archived' })
      .eq('id', student.id);

    if (error) {
      const { error: fallbackError } = await supabase
        .from(secondaryTable)
        .update({ status: 'archived' })
        .eq('id', student.id);

      if (fallbackError) {
        alert('خطأ في الأرشفة: ' + error.message);
        return;
      }
    }

    await fetchStudents();
    showNotice(`تم أرشفة ملف ${student.first_name || ''} ${student.last_name || ''} في الأرشيف ✅`);
  };

  const confirmRestoreStudent = useCallback(
    async (student: any) => {
      if (!student?.id || restoring) return;
      setRestoring(true);
      try {
        const primaryTable = resolveStudentTable(student);
        const secondaryTable = primaryTable === 'students' ? 'truck_students' : 'students';

        const { error } = await supabase
          .from(primaryTable)
          .update({ status: 'active' })
          .eq('id', student.id);

        if (error) {
          const { error: fallbackError } = await supabase
            .from(secondaryTable)
            .update({ status: 'active' })
            .eq('id', student.id);

          if (fallbackError) {
            alert('خطأ في الاسترجاع: ' + error.message);
            return;
          }
        }

        await fetchStudents();
        showNotice(`تم استرجاع ملف ${student.first_name || ''} ${student.last_name || ''} إلى النشطين ✅`);
      } finally {
        setRestoring(false);
        setPendingRestoreStudent(null);
      }
    },
    [restoring, fetchStudents, showNotice]
  );

  const handleSaveStudentExam = async (studentId: string, data: HeavyExamData) => {
    const target = students.find((s) => String(s.id) === String(studentId));
    if (!target) return;
    const table = resolveStudentTable(target);

    await supabase
      .from(table)
      .update({
        notes: serializeHeavyExamData(target.notes, data),
        exam_date: data.theory_date || target.exam_date || null,
      })
      .eq('id', studentId);

    const passed =
      (data.theory_result === 'admis' || data.theory_result_2 === 'admis') &&
      (data.practical_result === 'admis' || data.practical_result_2 === 'admis');
    const fullName = `${target.first_name || ''} ${target.last_name || ''}`.trim();
    await supabase.from('exam_results').upsert([
      {
        agence_id: target.agence_id || agenceId,
        student_id: target.id,
        student_name: fullName,
        theory_result: data.theory_result || null,
        theory_result_2: data.theory_result_2 || null,
        practical_result: data.practical_result || null,
        practical_result_2: data.practical_result_2 || null,
        success_date: passed ? cleanDateIso(data.practical_date) || toLocalIsoDate() : null,
        updated_at: new Date().toISOString(),
      },
    ]);
    await fetchStudents();
  };

  const [printMonthDate, setPrintMonthDate] = useState<Date>(() => selectedDate || new Date());

  const shiftPrintMonth = (deltaMonths: number) => {
    setPrintMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + deltaMonths, 1));
  };

  const toMonthInputValue = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

  const ownAgencyStudents = useMemo(
    () => students.filter((s) => String(s.agence_id) === String(agenceId) && !isMovedRow(s)),
    [students, agenceId]
  );

  const dashboardStudents = useMemo(() => {
    if (!isTazaghine || motoABudgetStudents.length === 0) return ownAgencyStudents;

    const map = new Map<string, any>();
    for (const s of ownAgencyStudents) {
      map.set(`${resolveStudentTable(s)}-${s.id}`, { ...s, isReadOnlyForeign: false });
    }
    for (const s of motoABudgetStudents) {
      if (isMovedRow(s)) continue;
      const key = `truck_students-${s.id}`;
      if (!map.has(key)) {
        map.set(key, {
          ...s,
          source_table: 'truck_students',
          license_type: 'A',
          isReadOnlyForeign: String(s.agence_id) !== String(agenceId),
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  }, [ownAgencyStudents, motoABudgetStudents, isTazaghine, agenceId]);

  const activeStudents = useMemo(
    () => ownAgencyStudents.filter((s) => s.status !== 'archived'),
    [ownAgencyStudents]
  );

  const contractAlerts = useMemo(
    () => buildContractAlerts(activeStudents, parseTrainingContractData, 3, MIN_REGISTRATION_DATE_ISO),
    [activeStudents]
  );

  const handleToggleDossierSettled = useCallback((alertKey: string) => {
  setSettledDossierKeys((prev) => {
    const next = new Set(prev);
    if (next.has(alertKey)) {
      next.delete(alertKey);
      if (typeof window !== 'undefined') window.localStorage.removeItem(alertKey);
    } else {
      next.add(alertKey);
      if (typeof window !== 'undefined') window.localStorage.setItem(alertKey, '1');
    }
    return next;
  });
}, []);

const dossierAlerts = useMemo(
  () =>
    buildDossierExamAlerts(
      activeStudents,
      agenceId,
      settledDossierKeys,
      10,
      DOSSIER_MIN_REGISTRATION_DATE_ISO
    ),
  [activeStudents, agenceId, settledDossierKeys]
);
  const activeDashboardStudents = useMemo(
    () => dashboardStudents.filter((s) => s.status !== 'archived'),
    [dashboardStudents]
  );

  const archivedStudents = useMemo(
    () =>
      ownAgencyStudents
        .filter((s) => s.status === 'archived')
        .filter((s) => {
          if (!archiveSearch.trim()) return true;
          const q = archiveSearch.trim().toLowerCase();
          return `${s.first_name || ''} ${s.last_name || ''} ${s.license_type || ''}`.toLowerCase().includes(q);
        }),
    [ownAgencyStudents, archiveSearch]
  );

  const filteredHeavyStudents = useMemo(() => {
    const q = examSearchTerm.trim().toLowerCase();
    return activeStudents
      .filter((s) => {
        const code = normalizeLicense(s.license_type);
        if (!EXAM_LICENSES.includes(code as (typeof EXAM_LICENSES)[number])) return false;
        if (!s.exam_date) return false;
        if (examLicenseFilter !== 'ALL' && code !== examLicenseFilter) return false;
        if (!q) return true;
        return `${s.first_name || ''} ${s.last_name || ''} ${code}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const da = toDateOrEmpty(a.exam_date);
        const db = toDateOrEmpty(b.exam_date);
        if (da !== db) return db.localeCompare(da);
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      });
  }, [activeStudents, examSearchTerm, examLicenseFilter]);

  const registerStudents = useMemo(() => {
    if (!isAzghar || tazaghineAStudents.length === 0) return ownAgencyStudents;
    const seen = new Set(ownAgencyStudents.map((s) => `${resolveStudentTable(s)}-${s.id}`));
    const merged = [...ownAgencyStudents];
    for (const s of tazaghineAStudents) {
      if (isMovedRow(s)) continue;
      const key = `truck_students-${s.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(s);
      }
    }
    return merged;
  }, [ownAgencyStudents, tazaghineAStudents, isAzghar]);

  const openStudentModal = (student: any, modalKey: 'card' | 'cert' | 'honor' | 'medical' | 'dossier' | 'examRequest') => {
    setSelectedStudentId(String(student.id));
    setModals((m) => ({ ...m, [modalKey]: true }));
  };

  return (
    <div dir="rtl" className="min-h-screen w-full bg-[#F4F7F5] flex flex-col">
      <TheoryTerminalHeader
        agenceName={agenceName}
        showMonthPicker={activeSection !== 'registration'}
        selectedDate={selectedDate}
        onChangeMonth={setSelectedDate}
        onOpenDrawer={() => setDrawerOpen(true)}
        alerts={contractAlerts}
        onSelectAlert={(alert) => {
          setSelectedStudentId(String(alert.studentId));
          setActiveSection('registration');
          setRegistrationTab('active');
          setViewMode('form');
          requestAnimationFrame(() =>
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          );
        }}
        dossierAlerts={dossierAlerts}
        onToggleDossierSettled={handleToggleDossierSettled}
      />

      <TheoryNavDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (sec === 'registration') {
            setRegistrationTab('active');
            setViewMode('dashboard');
          }
          setDrawerOpen(false);
        }}
        agenceName={agenceName}
        instructorName={instructorName}
      />

      <main className="flex-1 p-4 md:p-8 space-y-6">
        {activeSection === 'registration' && (
          <div className="max-w-6xl mx-auto space-y-6">
            {viewMode === 'dashboard' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-2xl bg-white p-1 border border-slate-200 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setRegistrationTab('active')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-colors ${
                      registrationTab === 'active'
                        ? 'bg-[#0F5A3E] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    المترشحون النشطون ({activeDashboardStudents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegistrationTab('archive')}
                    className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors ${
                      registrationTab === 'archive'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Archive size={14} />
                    <span>الأرشيف ({archivedStudents.length})</span>
                  </button>
                </div>
              </div>
            )}

            {viewMode === 'dashboard' ? (
              registrationTab === 'active' ? (
                <TheoryDashboardView
                  students={activeDashboardStudents}
                  examResults={examResults}
                  onNewStudent={() => jumpToRegistrationForm(true)}
                  onEditStudent={(st) => {
                    if ((st as any).isReadOnlyForeign || String(st.agence_id) !== String(agenceId)) {
                      alert(`هذا الملف تابع لوكالة ${(st as any).agence_name || 'أخرى'} وهو للعرض فقط.`);
                      return;
                    }
                    setSelectedStudentId(String(st.id));
                    setViewMode('form');
                  }}
                  onArchiveStudent={handleArchiveStudent}
                  onPrintStudentCard={(st) => openStudentModal(st, 'card')}
                  onPrintStudentCert={(st) => openStudentModal(st, 'cert')}
                  onPrintStudentPdf={(st) => openStudentModal(st, 'card')}
                  onPrintStudentHonor={(st) => openStudentModal(st, 'honor')}
                  onPrintStudentMedical={(st) => openStudentModal(st, 'medical')}
                  onPrintStudentDossier={(st) => openStudentModal(st, 'dossier')}
                  onPrintStudentExamRequest={(st) => openStudentModal(st, 'examRequest')}
                />
              ) : (
                <div className="bg-white rounded-[32px] p-6 shadow-xl border border-slate-200 space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-black text-slate-900">📦 أرشيف المترشحين</h2>
                      <p className="text-xs text-slate-500 font-semibold">
                        يمكنك استرجاع المترشح للنشطين أو فتح ملفه لإضافة شطر (Tranche) أو تعديل البيانات.
                      </p>
                    </div>
                    <div className="relative w-full md:w-72">
                      <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input
                        type="text"
                        placeholder="بحث في الأرشيف..."
                        value={archiveSearch}
                        onChange={(e) => setArchiveSearch(e.target.value)}
                        className="w-full bg-slate-100 rounded-full py-2 pr-10 pl-4 text-xs font-bold"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-black">
                          <th className="py-3 px-3">الاسم الكامل</th>
                          <th className="py-3 px-3">الصنف</th>
                          <th className="py-3 px-3">الوكالة</th>
                          <th className="py-3 px-3">الثمن الإجمالي</th>
                          <th className="py-3 px-3 text-left">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {archivedStudents.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400 font-bold">
                              لا يوجد مترشحون في الأرشيف.
                            </td>
                          </tr>
                        ) : (
                          archivedStudents.map((st) => (
                            <tr key={`${resolveStudentTable(st)}-${st.id}`} className="hover:bg-slate-50">
                              <td className="py-3 px-3 font-black text-slate-900">
                                {st.first_name} {st.last_name}
                              </td>
                              <td className="py-3 px-3 font-bold text-slate-700">{st.license_type || 'B'}</td>
                              <td className="py-3 px-3 text-slate-600">{st.agence_name || agenceName}</td>
                              <td className="py-3 px-3 font-bold text-slate-800">{st.total_price ?? '-'}</td>
                              <td className="py-3 px-3">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={restoring}
                                    onClick={() => setPendingRestoreStudent(st)}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 font-black inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                  >
                                    <RotateCcw size={13} />
                                    <span>استرجاع</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedStudentId(String(st.id));
                                      setViewMode('form');
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-900 text-slate-700 hover:text-white font-black transition-colors"
                                  >
                                    فتح / شطر
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            ) : (
              <div ref={formRef} className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="bg-emerald-100 text-emerald-800 px-4 py-1.5 rounded-full text-xs font-black">
                    {selectedStudentId ? 'تعديل مترشح' : 'تسجيل مترشح جديد'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setViewMode('dashboard');
                    }}
                    className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-black text-slate-700"
                  >
                    ← رجوع للجدول
                  </button>
                </div>

                <TheorieForm
                  key={selectedStudentId || 'new'}
                  formData={formData}
                  setFormData={setFormData}
                  handleSubmit={handleSubmit}
                  loading={loading}
                  students={ownAgencyStudents}
                  setSelectedStudentId={setSelectedStudentId}
                  agenceName={agenceName}
                />
              </div>
            )}
          </div>
        )}

        {activeSection === 'reports' && (
          <TheoryReportsPanel
            students={activeStudents}
            agenceName={agenceName}
            selectedDate={selectedDate}
            onOpenResultsModal={() => {
              setPrintMonthDate(selectedDate || new Date());
              setModals((m) => ({ ...m, print: true }));
            }}
          />
        )}

        {activeSection === 'registers' && (
          <TheoryRegistersPanel
            registerBookCount={registerBookCount}
            onOpenBookModal={() => setModals((m) => ({ ...m, book: true }))}
            onOpenRegisterModal={() => setModals((m) => ({ ...m, register: true }))}
          />
        )}

        {activeSection === 'fleet' && (
          <div className="max-w-6xl mx-auto">
            <TheoryFleetPanel />
          </div>
        )}

        {activeSection === 'moto_a_reports' && (
          <div className="max-w-6xl mx-auto">
            <MotoAReportsPanel
              students={ownAgencyStudents}
              examResults={examResults}
              agenceId={agenceId}
              agenceName={agenceName}
              selectedDate={selectedDate}
            />
          </div>
        )}

        {activeSection === 'heavy_reports' && (
          <div className="max-w-6xl mx-auto bg-white rounded-[32px] p-6 shadow-xl text-center">
            <HeavyWeeklyTranchesButton
              students={activeStudents}
              agenceName={agenceName}
              selectedDate={selectedDate}
            />
          </div>
        )}

        {activeSection === 'exams' && (
          <div className="max-w-6xl mx-auto bg-white rounded-[32px] p-6 shadow-xl space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
              <div>
                <h2 className="text-xl font-black text-slate-900">🚛 إدارة امتحانات الأصناف (A / C / D / E)</h2>
                <p className="text-xs text-slate-500 font-semibold">
                  ترتيب تنازلي حسب تاريخ الامتحان — العدد: {filteredHeavyStudents.length}
                </p>
              </div>
              <div className="relative w-full md:w-80">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="بحث عن مترشح..."
                  value={examSearchTerm}
                  onChange={(e) => setExamSearchTerm(e.target.value)}
                  className="w-full bg-slate-100 rounded-full py-2.5 pr-10 pl-4 text-xs font-bold"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'A', 'C', 'D', 'E'] as const).map((code) => {
                const active = examLicenseFilter === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setExamLicenseFilter(code)}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-colors ${
                      active
                        ? 'bg-[#0F5A3E] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {code === 'ALL' ? 'الكل' : `صنف ${code}`}
                  </button>
                );
              })}
            </div>

            {filteredHeavyStudents.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-200 py-12 text-center text-xs font-bold text-slate-400">
                لا يوجد مترشحون مبرمجون للامتحان في هذا الصنف.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredHeavyStudents.map((st) => (
                  <StudentExamCard
                    key={`${resolveStudentTable(st)}-${st.id}`}
                    student={st}
                    onSave={handleSaveStudentExam}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <CandidateCardPrint
        isOpen={modals.card}
        onClose={() => setModals((m) => ({ ...m, card: false }))}
        formData={formData}
        agenceName={agenceName}
      />
      <RegisterBookPrint
        isOpen={modals.book}
        onClose={() => setModals((m) => ({ ...m, book: false }))}
        currentCandidate={formData}
        onClearCurrentCandidate={() => jumpToRegistrationForm(true)}
        agenceId={agenceId}
        agenceName={agenceName}
        onConfirmedCountChange={setRegisterBookCount}
        students={registerStudents}
        examResults={examResults}
        reportDate={selectedDate}
      />
      <EndTrainingCertPrint
        isOpen={modals.cert}
        onClose={() => setModals((m) => ({ ...m, cert: false }))}
        candidate={formData}
        agenceId={agenceId}
      />
      <TrainingRegisterPrint
        isOpen={modals.register}
        onClose={() => setModals((m) => ({ ...m, register: false }))}
        candidates={[]}
        activeCandidate={formData}
        agenceId={agenceId}
        agenceName={agenceName}
        students={registerStudents}
        examResults={examResults}
        reportDate={selectedDate}
      />
      <DeclarationHonorPrint
        isOpen={modals.honor}
        onClose={() => setModals((m) => ({ ...m, honor: false }))}
        candidate={formData}
        agenceName={agenceName}
      />
      <MedicalCertPrint
        isOpen={modals.medical}
        onClose={() => setModals((m) => ({ ...m, medical: false }))}
        candidate={formData}
        agenceName={agenceName}
      />
      <MedicalDossierPrint
        isOpen={modals.dossier}
        onClose={() => setModals((m) => ({ ...m, dossier: false }))}
        candidate={formData}
        agenceName={agenceName}
      />
      <ExamRequestPrint
        isOpen={modals.examRequest}
        onClose={() => setModals((m) => ({ ...m, examRequest: false }))}
        candidate={formData}
        agenceName={agenceName}
      />
      {modals.print && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-3xl p-6 shadow-2xl w-full max-w-sm space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-black flex items-center gap-2">
                <Printer size={16} /> طباعة الناجحين (Permis B)
              </h3>
              <button type="button" onClick={() => setModals((m) => ({ ...m, print: false }))}>
                <X size={16} />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => shiftPrintMonth(-1)}
                className="px-2.5 py-1.5 rounded-lg bg-white border text-xs font-black hover:bg-slate-100"
              >
                ← السابق
              </button>
              <input
                type="month"
                value={toMonthInputValue(printMonthDate)}
                onChange={(e) => {
                  if (!e.target.value) return;
                  const [y, m] = e.target.value.split('-').map(Number);
                  setPrintMonthDate(new Date(y, m - 1, 1));
                }}
                className="text-xs font-black bg-white border rounded-lg px-2 py-1.5 text-center flex-1"
              />
              <button
                type="button"
                onClick={() => shiftPrintMonth(1)}
                className="px-2.5 py-1.5 rounded-lg bg-white border text-xs font-black hover:bg-slate-100"
              >
                التالي →
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                generateDetailedExamsPrint(
                  ownAgencyStudents.filter((s) => normalizeLicense(s.license_type) === 'B'),
                  examResults,
                  agenceName,
                  printMonthDate
                );
                setModals((m) => ({ ...m, print: false }));
              }}
              className="w-full bg-[#0F5A3E] text-white h-11 rounded-xl text-sm font-black"
            >
              تأكيد وطباعة (Permis B)
            </button>
          </div>
        </div>
      )}

      {pendingRestoreStudent && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 text-right">
            <div className="flex items-center gap-2 text-emerald-700">
              <RotateCcw size={20} />
              <h3 className="text-base font-black">تأكيد استرجاع الملف</h3>
            </div>
            <p className="text-xs font-bold leading-relaxed text-slate-600">
              واش متأكد بغيتي ترجع الملف ديال{' '}
              <span className="text-slate-900 font-black">
                {pendingRestoreStudent.first_name} {pendingRestoreStudent.last_name}
              </span>{' '}
              للمترشحين النشطين؟
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={restoring}
                onClick={() => setPendingRestoreStudent(null)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => confirmRestoreStudent(pendingRestoreStudent)}
                className="rounded-xl bg-[#0F5A3E] px-4 py-2 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {restoring ? 'جاري الاسترجاع...' : 'نعم، استرجع'}
              </button>
            </div>
          </div>
        </div>
      )}

      {actionNotice && (
        <div
          dir="rtl"
          className="fixed bottom-5 left-5 z-[10000] rounded-2xl border border-emerald-200 bg-emerald-900 px-4 py-3 text-xs font-black text-white shadow-2xl"
        >
          {actionNotice}
        </div>
      )}
    </div>
  );
}