'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import TheorieHeader from '@/components/theorie/TheorieHeader';
import { Printer, Search, Save, User, CheckCircle2, X, GraduationCap, Car, LockIcon, FileCheck2, AlertCircle, ClipboardList, BookOpen, Bike, Truck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import MotoAReportsPanel from '@/components/theorie/moto-a/MotoAReportsPanel';
import HeavyWeeklyTranchesButton from '@/components/theorie/heavyEDC/HeavyWeeklyTranchesButton';

const PdfButton = dynamic(() => import('@/components/theorie/trancheButton'), {
  ssr: false,
  loading: () => <div className="animate-pulse bg-slate-200 h-10 w-32 rounded-xl"></div>
});
const ExamScheduleButton = dynamic(() => import('@/components/theorie/ExamScheduleButton'), {
  ssr: false,
  loading: () => <div className="animate-pulse bg-slate-200 h-10 w-32 rounded-xl"></div>
});
const MedicalTimbreButton = dynamic(() => import('@/components/theorie/MedicalTimbreButton'), {
  ssr: false,
  loading: () => <div className="animate-pulse bg-slate-200 h-10 w-32 rounded-xl"></div>
});

import { ExamResult } from '@/types/dashboard';
import { generateDetailedExamsPrint } from '@/components/manager/PrintDetailedResults';
import TheorieForm, { FormData as TheoryFormData } from '@/components/theorie/TheorieForm';
import CandidateCardPrint from '@/components/theorie/CandidateCardPrint';
import RegisterBookPrint from '@/components/theorie/RegisterBookPrint';
import EndTrainingCertPrint from '@/components/theorie/EndTrainingCertPrint';
import TrainingRegisterPrint from '@/components/theorie/TrainingRegisterPrint';

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  total_price: number;
  tranche_1: number;
  tranche_2: number;
  tranche_3: number;
  tranche_4: number;
  tranche_5: number;
  t1_date?: string | null;
  t2_date?: string | null;
  t3_date?: string | null;
  t4_date?: string | null;
  t5_date?: string | null;
  t1_timbre_amount?: number | null;
  t2_timbre_amount?: number | null;
  t3_timbre_amount?: number | null;
  t4_timbre_amount?: number | null;
  t5_timbre_amount?: number | null;
  t1_medical_paid?: string | boolean | null;
  t2_medical_paid?: string | boolean | null;
  t3_medical_paid?: string | boolean | null;
  t4_medical_paid?: string | boolean | null;
  t5_medical_paid?: string | boolean | null;
  pratique_note?: string | null;
  registration_date: string;
  exam_date: string | null;
  created_at?: string;
  agence_id?: string;
  agence_name?: string;
  license_type?: string;
  training_location?: string;
  notes?: string | null;
  paid_timbre_in?: number;
  paid_medical_in?: number;
  t1?: number;
  t2?: number;
  t3?: number;
  t4?: number;
  t5?: number;
  tranche_6?: number;
  t6_date?: string | null;
  t6_timbre_amount?: number | null;
  t6_medical_paid?: string | boolean | null;
  t6?: number;
  candidate_card?: Record<string, any> | null;
  phone?: string | null;
  address?: string | null;
  status?: string | null;
}

interface TheoryTerminalProps {
  instructorName: string;
  agenceId: string;
  agenceName: string;
}

export interface HeavyExamData {
  theory_date: string;
  theory_result: 'admis' | 'echoue' | '';
  theory_result_2: 'admis' | 'echoue' | '';
  practical_date: string;
  practical_result: 'admis' | 'echoue' | '';
  practical_result_2: 'admis' | 'echoue' | '';
}

const ARCHIVE_RANGE_START = '2026-01-01';
const ARCHIVE_RANGE_END = '2026-12-14';

const getTodayIsoDate = () => new Date().toISOString().split('T')[0];

const cleanDateIso = (raw?: string | null): string => {
  if (!raw) return '';
  const str = String(raw).trim();
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(str);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().split('T')[0];
};

const shouldAutoArchivePermisB = (licenseType: string | null | undefined, isAdmis: boolean, passedDate: string | null): boolean => {
  const normalizedType = String(licenseType || 'B').trim().toUpperCase();
  if (normalizedType !== 'B' || !isAdmis || !passedDate) return false;
  return passedDate >= ARCHIVE_RANGE_START && passedDate <= ARCHIVE_RANGE_END;
};

export function parseHeavyExamData(student: any): HeavyExamData {
  const defaultData: HeavyExamData = {
    theory_date: cleanDateIso(student.exam_date),
    theory_result: '',
    theory_result_2: '',
    practical_date: '',
    practical_result: '',
    practical_result_2: ''
  };
  if (!student.notes) return defaultData;
  const match = student.notes.match(/\[EXAM_DATA:({.*?})\]/);
  if (match) {
    try {
      const parsed = JSON.parse(match[1]);
      return {
        theory_date: cleanDateIso(parsed.theory_date || student.exam_date),
        theory_result: parsed.theory_result || '',
        theory_result_2: parsed.theory_result_2 || '',
        practical_date: cleanDateIso(parsed.practical_date),
        practical_result: parsed.practical_result || '',
        practical_result_2: parsed.practical_result_2 || ''
      };
    } catch (e) {
      console.error("Error parsing EXAM_DATA:", e);
    }
  }
  return defaultData;
}

export function serializeHeavyExamData(existingNotes: string | null | undefined, data: HeavyExamData): string {
  const cleanNotes = (existingNotes || '').replace(/\[EXAM_DATA:.*?\]/g, '').trim();
  const jsonStr = JSON.stringify(data);
  return `[EXAM_DATA:${jsonStr}] ${cleanNotes}`.trim();
}

export interface TrainingContractData {
  contractSigned: boolean;
  trainingCompleted: boolean;
}

export function parseTrainingContractData(student: any): TrainingContractData {
  const defaultData: TrainingContractData = {
    contractSigned: false,
    trainingCompleted: false,
  };
  const sourceText = `${student?.notes || ''} ${student?.pratique_note || ''}`.trim();
  if (!sourceText) return defaultData;
  const match = String(sourceText).match(/\[CONTRACT_DATA:({.*?})\]/);
  if (match) {
    try {
      const parsed = JSON.parse(match[1]);
      return {
        contractSigned: Boolean(parsed.contractSigned),
        trainingCompleted: Boolean(parsed.trainingCompleted),
      };
    } catch (e) {
      console.error("Error parsing CONTRACT_DATA:", e);
    }
  }
  return defaultData;
}

export function serializeTrainingContractData(existingNotes: string | null | undefined, data: TrainingContractData): string {
  const cleanNotes = (existingNotes || '').replace(/\[CONTRACT_DATA:.*?\]/g, '').trim();
  const jsonStr = JSON.stringify(data);
  return `[CONTRACT_DATA:${jsonStr}] ${cleanNotes}`.trim();
}

const isTruckLicenseType = (licenseType?: string | null) => {
  const t = String(licenseType || '').trim().toUpperCase();
  return ['C', 'D', 'E'].includes(t);
};

const resolveUnifiedDeclRef = (source: any, card: any = {}) => {
  return String(
    source?.declarationNumber ??
    source?.declaration_number ??
    card?.declarationNumber ??
    source?.contractRef ??
    source?.contract_ref ??
    card?.contractRef ??
    source?.trainingCertificateNumber ??
    source?.training_certificate_number ??
    card?.trainingCertificateNumber ??
    ''
  ).trim();
};

const resolveUnifiedWebRef = (source: any, card: any = {}) => {
  return String(
    source?.webReference ??
    source?.web_reference ??
    card?.webReference ??
    card?.web_reference ??
    source?.dossierNumber ??
    source?.dossier_number ??
    card?.dossierNumber ??
    source?.nationalRegisterNumber ??
    source?.national_register_number ??
    card?.nationalRegisterNumber ??
    ''
  ).trim();
};

const extractPassedInfoFromExamResult = (res: any, student?: any): { sessionPassed: string; sessionPassedDate: string } => {
  const parsedHeavy = student ? parseHeavyExamData(student) : null;

  const theoryRes1 = res?.theory_result || parsedHeavy?.theory_result || '';
  const theoryRes2 = res?.theory_result_2 || parsedHeavy?.theory_result_2 || '';
  const practicalRes1 = res?.practical_result || parsedHeavy?.practical_result || '';
  const practicalRes2 = res?.practical_result_2 || parsedHeavy?.practical_result_2 || '';

  const passT1 = theoryRes1 === 'admis';
  const failT1 = theoryRes1 === 'echoue';
  const passT2 = theoryRes2 === 'admis';
  const passP1 = practicalRes1 === 'admis';
  const failP1 = practicalRes1 === 'echoue';
  const passP2 = practicalRes2 === 'admis';

  const isAdmis =
    (passT1 && passP1) ||
    (failT1 && passT2 && passP1) ||
    (passT1 && failP1 && passP2);

  if (!isAdmis) {
    return { sessionPassed: '', sessionPassedDate: '' };
  }

  const sessionPassed = passT1 && passP1 ? 'الدورة 01' : 'الدورة 02';
  const passedDate =
    cleanDateIso(res?.success_date) ||
    cleanDateIso(parsedHeavy?.practical_date) ||
    cleanDateIso(parsedHeavy?.theory_date) ||
    cleanDateIso(res?.updated_at) ||
    cleanDateIso(student?.exam_date) ||
    getTodayIsoDate();

  return { sessionPassed, sessionPassedDate: passedDate };
};

function buildCandidateCardPayload(data: TheoryFormData, fallbackAgencyName: string) {
  if (isTruckLicenseType(data.licenseType)) {
    return null;
  }

  const declVal = resolveUnifiedDeclRef(data, data);
  const webRefVal = resolveUnifiedWebRef(data, data);

  return {
    birthDate: data.birthDate || '',
    birthPlace: (data.birthPlace || '').trim(),
    cin: (data.cin || '').trim().toUpperCase(),
    cinExpiry: data.cinExpiry || '',
    phone: (data.phone || '').trim(),
    address: (data.address || '').trim(),
    dossierNumber: webRefVal,
    webReference: webRefVal,
    declarationNumber: declVal,
    trainingCertificateNumber: declVal,
    institutionName: (data.institutionName || fallbackAgencyName || '').trim(),
    institutionPermitNumber: (data.institutionPermitNumber || '').trim(),
    theoryHours: Number(data.theoryHours ?? 20),
    practicalHours: Number(data.practicalHours ?? 20),
    exam1Date: data.exam1Date || '',
    exam2Date: data.exam2Date || '',
    extensionPermitNumber: (data.extensionPermitNumber || '').trim(),
    extensionPermitDate: data.extensionPermitDate || '',
    extensionPermitCategory: (data.extensionPermitCategory || '').trim().toUpperCase(),
    nationalRegisterNumber: webRefVal,
    trainingEndDate: data.trainingEndDate || '',
    contractRef: declVal,
    sessionPassed: (data.sessionPassed || '').trim(),
    sessionPassedDate: data.sessionPassedDate || '',
  };
}

function StudentExamCard({
  student,
  onSave,
  getAgencyName
}: {
  student: Student;
  onSave: (id: string, data: HeavyExamData) => Promise<void>;
  getAgencyName: (id: string | null | undefined) => string;
}) {
  void getAgencyName;
  const examData = useMemo(() => parseHeavyExamData(student), [student]);

  const [theoryDate, setTheoryDate] = useState(examData.theory_date);
  const [theoryResult, setTheoryResult] = useState(examData.theory_result);
  const [theoryResult2, setTheoryResult2] = useState(examData.theory_result_2);

  const [practicalDate, setPracticalDate] = useState(examData.practical_date);
  const [practicalResult, setPracticalResult] = useState(examData.practical_result);
  const [practicalResult2, setPracticalResult2] = useState(examData.practical_result_2);

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fresh = parseHeavyExamData(student);
    setTheoryDate(fresh.theory_date);
    setTheoryResult(fresh.theory_result);
    setTheoryResult2(fresh.theory_result_2);
    setPracticalDate(fresh.practical_date);
    setPracticalResult(fresh.practical_result);
    setPracticalResult2(fresh.practical_result_2);
  }, [student]);

  const hasChanges = theoryDate !== examData.theory_date ||
    theoryResult !== examData.theory_result ||
    theoryResult2 !== examData.theory_result_2 ||
    practicalDate !== examData.practical_date ||
    practicalResult !== examData.practical_result ||
    practicalResult2 !== examData.practical_result_2;

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(student.id, {
        theory_date: theoryDate,
        theory_result: theoryResult,
        theory_result_2: theoryResult2,
        practical_date: practicalDate || (theoryResult === 'admis' || theoryResult2 === 'admis' ? getTodayIsoDate() : ''),
        practical_result: practicalResult,
        practical_result_2: practicalResult2
      });
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleLocalUpdate = (field: string, value: any) => {
    if (field === 'theory_result') {
      setTheoryResult(value);
      if (value !== 'echoue') {
        setTheoryResult2('');
      }
      if (value !== 'admis') {
        setPracticalDate('');
        setPracticalResult('');
        setPracticalResult2('');
      }
    } else if (field === 'theory_result_2') {
      setTheoryResult2(value);
      if (value !== 'admis') {
        setPracticalDate('');
        setPracticalResult('');
        setPracticalResult2('');
      }
    } else if (field === 'practical_result') {
      setPracticalResult(value);
      if (value !== 'echoue') {
        setPracticalResult2('');
      }
      if (value === 'admis' && !practicalDate) {
        setPracticalDate(getTodayIsoDate());
      }
    } else if (field === 'practical_result_2') {
      setPracticalResult2(value);
      if (value === 'admis' && !practicalDate) {
        setPracticalDate(getTodayIsoDate());
      }
    } else if (field === 'theory_date') {
      setTheoryDate(value);
    } else if (field === 'practical_date') {
      setPracticalDate(value);
    }
  };

  const totalFailures =
    (theoryResult === 'echoue' ? 1 : 0) +
    (theoryResult2 === 'echoue' ? 1 : 0) +
    (practicalResult === 'echoue' ? 1 : 0) +
    (practicalResult2 === 'echoue' ? 1 : 0);

  const savedFailures =
    (examData.theory_result === 'echoue' ? 1 : 0) +
    (examData.theory_result_2 === 'echoue' ? 1 : 0) +
    (examData.practical_result === 'echoue' ? 1 : 0) +
    (examData.practical_result_2 === 'echoue' ? 1 : 0);

  const isTotalFailure = totalFailures >= 2;
  const isTheoryPassed = theoryResult === 'admis' || theoryResult2 === 'admis';
  const isPracticalPassed = practicalResult === 'admis' || practicalResult2 === 'admis';
  const isWinner = isTheoryPassed && isPracticalPassed;

  const isTheory1Failed = theoryResult === 'echoue';
  const isTheory2Passed = theoryResult2 === 'admis';
  const isEliminatedTheory = isTheory1Failed && theoryResult2 === 'echoue';

  const isLocked = (field: string) => {
    if (savedFailures >= 2) return true;
    return !!examData[field as keyof HeavyExamData];
  };

  const name = `${student.first_name} ${student.last_name}`;

  return (
    <div className={`bg-white border-2 rounded-[35px] overflow-hidden transition-all duration-500 text-right ${isWinner ? 'border-emerald-500 shadow-xl' : isTotalFailure ? 'border-red-500 opacity-90' : 'border-slate-100 shadow-sm'
      }`} dir="rtl">
      <div className={`px-6 py-5 flex justify-between items-center ${isWinner ? 'bg-emerald-50' : isTotalFailure ? 'bg-red-50' : 'bg-slate-50'}`}>
        <div className="flex items-center gap-4">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm ${isWinner ? 'bg-emerald-500 text-white' : isTotalFailure ? 'bg-red-500 text-white' : 'bg-white text-slate-400'
            }`}>
            <User size={18} />
          </div>
          <div className="flex flex-col text-right">
            <span className="text-base font-black text-slate-800 tracking-tight uppercase leading-none mb-1.5 block">
              {name}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-slate-900 text-white text-[9px] px-2.5 py-0.5 rounded-md font-black uppercase italic">
                Permis {student.license_type || 'C'}
              </span>
              <span className="text-[10px] font-bold italic text-slate-500">
                موعد الامتحان: {theoryDate || 'غير محدد'}
              </span>
            </div>
          </div>
        </div>
        {isWinner ? (
          <div className="bg-emerald-500 text-white px-5 py-2 rounded-2xl flex items-center gap-2 shadow-lg">
            <span className="text-[11px] font-black italic">نـاجـح نـهـائـيـاً</span>
            <CheckCircle2 size={18} className="animate-pulse" />
          </div>
        ) : isTotalFailure ? (
          <div className="bg-red-500 text-white px-5 py-2 rounded-2xl flex items-center gap-2 shadow-lg">
            <span className="text-[11px] font-black italic">راسب نهائياً</span>
            <AlertCircle size={18} />
          </div>
        ) : null}
      </div>

      <div className="p-6 space-y-10">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-50 pb-2">
            <div className="flex items-center gap-2 bg-slate-100/80 w-fit px-4 py-1.5 rounded-full border border-slate-200/50">
              <GraduationCap size={14} className="text-slate-600" />
              <span className="text-[11px] text-slate-700 font-black uppercase tracking-wider">الامتحان النظري</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400 font-black">تاريخ النظري:</span>
              <input
                type="date"
                value={theoryDate}
                disabled={isLocked('theory_result')}
                onChange={(e) => handleLocalUpdate('theory_date', e.target.value)}
                className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-[#0F5A3E] transition-all text-center"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <span className="text-[10px] text-slate-400 font-black uppercase pr-2">الدورة 01</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleLocalUpdate('theory_result', 'admis')}
                  disabled={isLocked('theory_result')}
                  className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${theoryResult === 'admis' ? 'bg-[#1dbf73] border-[#1dbf73] text-white' : 'bg-white border-slate-100 text-slate-300'
                    }`}
                >
                  ناجح
                </button>
                <button
                  type="button"
                  onClick={() => handleLocalUpdate('theory_result', 'echoue')}
                  disabled={isLocked('theory_result')}
                  className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${theoryResult === 'echoue' ? 'bg-[#ef4444] border-[#ef4444] text-white' : 'bg-white border-slate-100 text-slate-300'
                    }`}
                >
                  راسب
                </button>
              </div>
            </div>

            <div className={`space-y-3 ${theoryResult !== 'echoue' ? 'opacity-30' : ''}`}>
              <span className="text-[10px] text-slate-400 font-black uppercase pr-2">الدورة 02</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleLocalUpdate('theory_result_2', 'admis')}
                  disabled={isLocked('theory_result_2') || theoryResult !== 'echoue'}
                  className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${theoryResult2 === 'admis' ? 'bg-[#1dbf73] border-[#1dbf73] text-white' : 'bg-white border-slate-100 text-slate-300'
                    }`}
                >
                  ناجح
                </button>
                <button
                  type="button"
                  onClick={() => handleLocalUpdate('theory_result_2', 'echoue')}
                  disabled={isLocked('theory_result_2') || theoryResult !== 'echoue'}
                  className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${theoryResult2 === 'echoue' ? 'bg-[#ef4444] border-[#ef4444] text-white' : 'bg-white border-slate-100 text-slate-300'
                    }`}
                >
                  راسب
                </button>
              </div>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {!isTheoryPassed || isEliminatedTheory ? (
            <motion.div
              key="lock1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-8 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[30px] flex flex-col items-center justify-center gap-3 text-center"
            >
              <LockIcon size={20} className="text-slate-300 mx-auto" />
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">
                {isEliminatedTheory ? "المرشح رسب نهائياً في النظري" : "في انتظار النجاح في النظري لفتح التطبيقي"}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="section2"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="space-y-10"
            >
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-50 pb-2">
                  <div className="flex items-center gap-2 bg-slate-100/80 w-fit px-4 py-1.5 rounded-full border border-slate-200/50">
                    <Car size={14} className="text-slate-600" />
                    <span className="text-[11px] text-slate-700 font-black uppercase tracking-wider">الامتحان التطبيقي</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400 font-black">تاريخ التطبيقي:</span>
                    <input
                      type="date"
                      value={practicalDate}
                      disabled={isLocked('practical_result')}
                      onChange={(e) => handleLocalUpdate('practical_date', e.target.value)}
                      className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-[#0F5A3E] transition-all text-center"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <span className="text-[10px] text-slate-400 font-black uppercase pr-2">الدورة 01</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleLocalUpdate('practical_result', 'admis')}
                        disabled={isLocked('practical_result')}
                        className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${practicalResult === 'admis' ? 'bg-[#1dbf73] border-[#1dbf73] text-white' : 'bg-white border-slate-100 text-slate-300'
                          }`}
                      >
                        ناجح
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLocalUpdate('practical_result', 'echoue')}
                        disabled={isLocked('practical_result')}
                        className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${practicalResult === 'echoue' ? 'bg-[#ef4444] border-[#ef4444] text-white' : 'bg-white border-slate-100 text-slate-300'
                          }`}
                      >
                        راسب
                      </button>
                    </div>
                  </div>

                  <div className={`space-y-3 ${(practicalResult !== 'echoue' || (isTheory1Failed && isTheory2Passed)) ? 'opacity-30' : ''}`}>
                    <span className="text-[10px] text-slate-400 font-black uppercase pr-2">الدورة 02</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleLocalUpdate('practical_result_2', 'admis')}
                        disabled={isLocked('practical_result_2') || practicalResult !== 'echoue' || (isTheory1Failed && isTheory2Passed)}
                        className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${practicalResult2 === 'admis' ? 'bg-[#1dbf73] border-[#1dbf73] text-white' : 'bg-white border-slate-100 text-slate-300'
                          }`}
                      >
                        ناجح
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLocalUpdate('practical_result_2', 'echoue')}
                        disabled={isLocked('practical_result_2') || practicalResult !== 'echoue' || (isTheory1Failed && isTheory2Passed)}
                        className={`flex-1 h-12 rounded-2xl text-[11px] font-black border-2 transition-all ${practicalResult2 === 'echoue' ? 'bg-[#ef4444] border-[#ef4444] text-white' : 'bg-white border-slate-100 text-slate-300'
                          }`}
                      >
                        راسب
                      </button>
                    </div>
                    {(isTheory1Failed && isTheory2Passed) && practicalResult === 'echoue' && (
                      <p className="text-[9px] text-red-500 font-bold mt-1 text-center font-black">⚠️ مقصي نهائياً</p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {hasChanges && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={`w-full h-16 rounded-[25px] font-black text-sm flex items-center justify-center gap-3 shadow-2xl transition-all ${saving ? 'bg-slate-400 cursor-not-allowed' : 'bg-[#0F5A3E] text-white hover:bg-emerald-800'
              }`}
          >
            {saving ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Save size={18} />
            )}
            {saving ? 'جـاري الـحـفـظ...' : 'تـأكـيـد وحـفـظ الـنـتـائـج'}
          </button>
        )}
      </div>
    </div>
  );
}

function buildStudentUpdateDetails(
  existingStudent: Student | undefined,
  formData: TheoryFormData,
  isHeavy: boolean,
  cleanNotes: string
): string[] {
  if (!existingStudent) return [];

  const changes: string[] = [];
  const oldIsHeavy = Boolean(existingStudent.license_type && existingStudent.license_type !== 'B');

  const oldFirst = (existingStudent.first_name || '').trim();
  const newFirst = (formData.firstName || '').trim();
  const oldLast = (existingStudent.last_name || '').trim();
  const newLast = (formData.lastName || '').trim();
  if (oldFirst !== newFirst || oldLast !== newLast) {
    changes.push(`تعديل الاسم إلى ${newFirst} ${newLast}`.trim());
  }

  const oldLicense = existingStudent.license_type || 'B';
  const newLicense = formData.licenseType || 'B';
  if (oldLicense !== newLicense) {
    changes.push(`تغيير الصنف من ${oldLicense} إلى ${newLicense}`);
  }

  const oldTotal = Number(existingStudent.total_price) || 0;
  const newTotal = Number(formData.totalPrice) || 0;
  if (oldTotal !== newTotal) {
    changes.push(`تعديل المبلغ الإجمالي من ${oldTotal} إلى ${newTotal} DH`);
  }

  for (let n = 1; n <= 6; n++) {
    const oldVal = Number(
      oldIsHeavy
        ? ((existingStudent as any)[`t${n}`] ?? 0)
        : ((existingStudent as any)[`tranche_${n}`] ?? (existingStudent as any)[`t${n}`] ?? 0)
    ) || 0;
    const newVal = Number((formData as any)[`t${n}`]) || 0;

    if (oldVal !== newVal) {
      if (newVal > oldVal) {
        const diff = newVal - oldVal;
        changes.push(
          oldVal === 0
            ? `إضافة الدفعة ${n} بقيمة ${newVal} DH`
            : `زيادة الدفعة ${n} بـ +${diff} DH (أصبحت ${newVal} DH)`
        );
      } else {
        changes.push(`تعديل الدفعة ${n} من ${oldVal} إلى ${newVal} DH`);
      }
    }

    if (!isHeavy) {
      const oldTimbre = Number((existingStudent as any)[`t${n}_timbre_amount`] ?? 0) || 0;
      const newTimbre = Number((formData as any)[`t${n}_timbre`] ?? 0) || 0;
      if (oldTimbre !== newTimbre) {
        changes.push(`تحديث التمبر في الدفعة ${n} إلى ${newTimbre} DH`);
      }

      const rawOldMed = (existingStudent as any)[`t${n}_medical_paid`];
      const oldMed = typeof rawOldMed === 'string' ? rawOldMed : (rawOldMed ? 'نعم' : '');
      const newMed = String((formData as any)[`t${n}_medical`] || '');
      if (oldMed !== newMed) {
        changes.push(newMed ? `تحديد الفحص الطبي في الدفعة ${n} (${newMed})` : `إزالة الفحص الطبي من الدفعة ${n}`);
      }
    }
  }

  if (isHeavy) {
    const oldPaidTb = Number(existingStudent.paid_timbre_in || 0);
    const newPaidTb = Number(formData.paidTimbreIn || 0);
    if (oldPaidTb !== newPaidTb) {
      changes.push(`تحديث خانة التمبر (الدفعة ${newPaidTb || '—'})`);
    }

    const oldPaidMed = Number(existingStudent.paid_medical_in || 0);
    const newPaidMed = Number(formData.paidMedicalIn || 0);
    if (oldPaidMed !== newPaidMed) {
      changes.push(`تحديث خانة الفحص الطبي (الدفعة ${newPaidMed || '—'})`);
    }

    const oldLoc = existingStudent.training_location || '';
    const newLoc = formData.licenseType === 'A' ? 'YOUNESS' : (formData.trainingLocation || '');
    if (oldLoc !== newLoc) {
      changes.push(`تغيير مكان التدريب إلى ${newLoc}`);
    }
  }

  const oldExamDate = (existingStudent.exam_date || '').split('T')[0];
  const newExamDate = (formData.examDate || '').split('T')[0];
  if (oldExamDate !== newExamDate) {
    changes.push(newExamDate ? `تحديد/تغيير تاريخ الامتحان إلى ${newExamDate}` : 'حذف تاريخ الامتحان');
  }

  const oldRegDate = (existingStudent.registration_date || '').split('T')[0];
  const newRegDate = (formData.registrationDate || '').split('T')[0];
  if (oldRegDate !== newRegDate) {
    changes.push(`تعديل تاريخ التسجيل إلى ${newRegDate}`);
  }

  const oldStatus = existingStudent.status || 'active';
  const newStatus = formData.status || 'active';
  if (oldStatus !== newStatus) {
    changes.push(newStatus === 'archived' ? 'نقل الملف إلى الأرشيف' : 'إعادة تفعيل الملف');
  }

  const oldContract = parseTrainingContractData(existingStudent);
  const newContractSigned = Boolean(formData.contractSigned);
  const newTrainingCompleted = Boolean(formData.trainingCompleted);

  if (oldContract.contractSigned !== newContractSigned) {
    changes.push(newContractSigned ? 'تأكيد عقد التكوين' : 'إلغاء تأكيد عقد التكوين');
  }
  if (oldContract.trainingCompleted !== newTrainingCompleted) {
    changes.push(newTrainingCompleted ? 'تأكيد نهاية التكوين' : 'إلغاء تأكيد نهاية التكوين');
  }

  const oldNotes = `${existingStudent.notes || ''} ${existingStudent.pratique_note || ''}`
    .replace(/\[CONTRACT_DATA:.*?\]/g, '')
    .replace(/\[EXAM_DATA:.*?\]/g, '')
    .trim();
  if (oldNotes !== cleanNotes.trim()) {
    changes.push('تحديث الملاحظات');
  }

  if (!isHeavy) {
    const oldCardStr = JSON.stringify(existingStudent.candidate_card || {});
    const newCardStr = JSON.stringify(buildCandidateCardPayload(formData, existingStudent.agence_id || ''));
    if (oldCardStr !== newCardStr) {
      changes.push('تحديث بيانات بطاقة المترشح');
    }
  }

  return changes;
}

export default function TheoryTerminal({ instructorName, agenceId, agenceName }: TheoryTerminalProps) {
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [examResults, setExamResults] = useState<ExamResult[]>([]);
  const [agencies, setAgencies] = useState<{ id: string; name: string }[]>([]);
  const [activePanel, setActivePanel] = useState<'registration' | 'moto_a_reports' | 'heavy_reports' | 'exams'>('registration');
  const [examSearchTerm, setExamSearchTerm] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const isSubmitting = useRef(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isCandidateCardOpen, setIsCandidateCardOpen] = useState(false);
  const [isRegisterBookOpen, setIsRegisterBookOpen] = useState(false);
  const [registerBookCandidates] = useState<TheoryFormData[]>([]);
  const [selectedPrintType, setSelectedPrintType] = useState('B');
  const [isTrainingRegisterOpen, setIsTrainingRegisterOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [registerBookCount, setRegisterBookCount] = useState(0);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [isFleetModalOpen, setIsFleetModalOpen] = useState(false);
  const [fleetFormData, setFleetFormData] = useState({
    action_type: 'handover',
    vehicle_name: 'Peugeot',
    counterparty_name: '',
    log_date: new Date().toISOString().split('T')[0],
    log_time: new Date().toTimeString().split(' ')[0].substring(0, 5),
    km_reading: '',
    fuel_expenses: '',
  });
  const [fleetImages, setFleetImages] = useState<File[]>([]);

  const normAgency = String(agenceName || '').trim().toLowerCase();
  const isTazaghine = normAgency === 'tazaghine' || String(agenceName || '').includes('تازغين');

  const getEmptyFormData = (): TheoryFormData => ({
    firstName: '',
    lastName: '',
    totalPrice: '',
    t1: '', t2: '', t3: '', t4: '', t5: '', t6: '',
    t1_date: null, t2_date: null, t3_date: null, t4_date: null, t5_date: null, t6_date: null,
    t1_timbre: 0, t2_timbre: 0, t3_timbre: 0, t4_timbre: 0, t5_timbre: 0, t6_timbre: 0,
    t1_medical: '', t2_medical: '', t3_medical: '', t4_medical: '', t5_medical: '', t6_medical: '',
    pratiqueNote: '',
    registrationDate: new Date().toISOString().split('T')[0],
    examDate: '',
    licenseType: 'B',
    trainingLocation: 'lboubsi',
    paidTimbreIn: 0,
    paidMedicalIn: 0,
    notes: '',
    status: 'active',
    contractSigned: false,
    trainingCompleted: false,
    birthDate: '',
    birthPlace: '',
    cin: '',
    cinExpiry: '',
    phone: '',
    address: '',
    dossierNumber: '',
    webReference: '',
    declarationNumber: '',
    trainingCertificateNumber: '',
    institutionName: agenceName || 'المؤسسة',
    institutionPermitNumber: '',
    theoryHours: 20,
    practicalHours: 20,
    exam1Date: '',
    exam2Date: '',
    extensionPermitNumber: '',
    extensionPermitDate: '',
    extensionPermitCategory: '',
    nationalRegisterNumber: '',
    trainingEndDate: '',
    contractRef: '',
    sessionPassed: '',
    sessionPassedDate: '',
  });

  const [formData, setFormData] = useState<TheoryFormData>(getEmptyFormData);

  const getAgencyName = (id: string | null | undefined) => {
    if (!id) return agenceName || 'الوكالة';
    const found = agencies.find((a) => String(a.id) === String(id));
    return found?.name || agenceName || 'الوكالة';
  };

  const fetchAgencies = async () => {
    const { data } = await supabase.from('agencies').select('id, name');
    if (data) setAgencies(data);
  };

  const fetchStudents = async () => {
    try {
      const isBoudinar = normAgency === 'boudinar';

      const truckQuery = isBoudinar
        ? supabase.from('truck_students').select('*').order('created_at', { ascending: false })
        : isTazaghine
          ? supabase.from('truck_students').select('*').eq('license_type', 'A').order('created_at', { ascending: false })
          : supabase.from('truck_students').select('*').eq('agence_id', agenceId).order('created_at', { ascending: false });

      const examQuery = isTazaghine
        ? supabase.from('exam_results').select('*')
        : supabase.from('exam_results').select('*').eq('agence_id', agenceId);

      const [stRes, truckRes, examRes, agRes] = await Promise.all([
        supabase.from('students').select('*').eq('agence_id', agenceId).order('created_at', { ascending: false }),
        truckQuery,
        examQuery,
        supabase.from('agencies').select('id, name'),
      ]);

      const agencyMap = new Map<string, string>(
        (agRes.data || []).map((a: any) => [String(a.id), String(a.name)])
      );

      const normalStudents = (stRes.data || []).map((s: any) => ({
        ...s,
        license_type: s.license_type || 'B',
        agence_name: s.agence_name || s.agency || agencyMap.get(String(s.agence_id)) || agenceName,
      }));

      const heavyStudents = (truckRes.data || []).map((s: any) => ({
        ...s,
        license_type: s.license_type || (isTazaghine ? 'A' : 'C'),
        agence_name: s.agence_name || s.agency || agencyMap.get(String(s.agence_id)) || '',
      }));

      const allMerged = [...normalStudents, ...heavyStudents].sort(
        (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );

      setStudents(allMerged);
      if (examRes.data) setExamResults(examRes.data as ExamResult[]);
    } catch (err) {
      console.error("❌ Error fetching data:", err);
    }
  };

  useEffect(() => {
    setStudents([]);
    setExamResults([]);
    fetchAgencies();
    fetchStudents();

    const channel = supabase.channel(`theory-sync-${agenceId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students', filter: `agence_id=eq.${agenceId}` }, () => fetchStudents())
      .on(
        'postgres_changes',
        isTazaghine
          ? { event: '*', schema: 'public', table: 'truck_students' }
          : { event: '*', schema: 'public', table: 'truck_students', filter: `agence_id=eq.${agenceId}` },
        () => fetchStudents()
      )
      .on(
        'postgres_changes',
        isTazaghine
          ? { event: '*', schema: 'public', table: 'exam_results' }
          : { event: '*', schema: 'public', table: 'exam_results', filter: `agence_id=eq.${agenceId}` },
        () => fetchStudents()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [agenceId, agenceName, isTazaghine]);
const visibleStudents = useMemo(() => {
  return students.filter((s) => {
    if (String(s.status || '').trim().toLowerCase() === 'archived') return false;

    const sType = String(s.license_type || 'B').trim().toUpperCase();
    if (sType === 'B') {
      const matched = examResults.find((r: any) => {
        const sameId = s.id && r?.student_id && String(r.student_id) === String(s.id);
        const rName = String(r?.student_name || r?.studentName || '').trim().toLowerCase();
        const sName = `${s.first_name || ''} ${s.last_name || ''}`.trim().toLowerCase();
        return sameId || (sName && rName === sName);
      });
      const passed = extractPassedInfoFromExamResult(matched, s);
      if (passed.sessionPassed && passed.sessionPassedDate) {
        if (
          passed.sessionPassedDate >= ARCHIVE_RANGE_START &&
          passed.sessionPassedDate <= ARCHIVE_RANGE_END
        ) {
          return false;
        }
      }
    }
    return true;
  });
}, [students, examResults]);

  const resetForm = () => {
    setSelectedStudentId(null);
    setFormData(getEmptyFormData());
  };

  useEffect(() => {
    setIsEditing(false);
  }, [selectedStudentId]);

  useEffect(() => {
    if (isEditing || isSubmitting.current) return;
    const s = students.find(st => String(st.id) === String(selectedStudentId));
    if (selectedStudentId && s) {
      const contractData = parseTrainingContractData(s);
      const isHeavy = Boolean(s.license_type && s.license_type !== 'B');
      const card = (!isHeavy && s.candidate_card && typeof s.candidate_card === 'object') ? s.candidate_card : {};

      const declVal = resolveUnifiedDeclRef(s, card);
      const webRefVal = resolveUnifiedWebRef(s, card);

      const fullName = `${s.first_name || ''} ${s.last_name || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();
      const matchedResult = examResults.find((r: any) => {
        const sameId = s.id && r.student_id && String(r.student_id) === String(s.id);
        const rName = String(r.student_name || r.studentName || '').replace(/\s+/g, ' ').trim().toLowerCase();
        return sameId || (fullName && rName === fullName);
      });
      const passedInfo = extractPassedInfoFromExamResult(matchedResult, s);

      setFormData({
        id: s.id,
        firstName: s.first_name || '',
        lastName: s.last_name || '',
        totalPrice: s.total_price || '',
        t1: isHeavy ? (s.t1 || '') : (s.tranche_1 || ''),
        t2: isHeavy ? (s.t2 || '') : (s.tranche_2 || ''),
        t3: isHeavy ? (s.t3 || '') : (s.tranche_3 || ''),
        t4: isHeavy ? (s.t4 || '') : (s.tranche_4 || ''),
        t5: isHeavy ? (s.t5 || '') : (s.tranche_5 || ''),
        t6: isHeavy ? (s.t6 || '') : (s.tranche_6 || ''),
        t1_date: s.t1_date || null,
        t2_date: s.t2_date || null,
        t3_date: s.t3_date || null,
        t4_date: s.t4_date || null,
        t5_date: s.t5_date || null,
        t6_date: s.t6_date || null,
        t1_timbre: isHeavy ? 0 : (Number(s.t1_timbre_amount) || 0),
        t2_timbre: isHeavy ? 0 : (Number(s.t2_timbre_amount) || 0),
        t3_timbre: isHeavy ? 0 : (Number(s.t3_timbre_amount) || 0),
        t4_timbre: isHeavy ? 0 : (Number(s.t4_timbre_amount) || 0),
        t5_timbre: isHeavy ? 0 : (Number(s.t5_timbre_amount) || 0),
        t6_timbre: isHeavy ? 0 : (Number(s.t6_timbre_amount) || 0),
        t1_medical: isHeavy ? "" : (typeof s.t1_medical_paid === 'string' ? s.t1_medical_paid : (s.t1_medical_paid ? "نعم" : "")),
        t2_medical: isHeavy ? "" : (typeof s.t2_medical_paid === 'string' ? s.t2_medical_paid : (s.t2_medical_paid ? "نعم" : "")),
        t3_medical: isHeavy ? "" : (typeof s.t3_medical_paid === 'string' ? s.t3_medical_paid : (s.t3_medical_paid ? "نعم" : "")),
        t4_medical: isHeavy ? "" : (typeof s.t4_medical_paid === 'string' ? s.t4_medical_paid : (s.t4_medical_paid ? "نعم" : "")),
        t5_medical: isHeavy ? "" : (typeof s.t5_medical_paid === 'string' ? s.t5_medical_paid : (s.t5_medical_paid ? "نعم" : "")),
        t6_medical: isHeavy ? "" : (typeof s.t6_medical_paid === 'string' ? s.t6_medical_paid : (s.t6_medical_paid ? "نعم" : "")),
        pratiqueNote: (s.pratique_note || '').replace(/\[CONTRACT_DATA:.*?\]/g, '').trim(),
        registrationDate: s.registration_date ? s.registration_date.split('T')[0] : '',
        examDate: s.exam_date || '',
        licenseType: s.license_type || 'B',
        trainingLocation: s.license_type === 'A' ? 'YOUNESS' : (s.training_location || 'lboubsi'),
        paidTimbreIn: s.paid_timbre_in || 0,
        paidMedicalIn: s.paid_medical_in || 0,
        notes: (s.notes || '').replace(/\[CONTRACT_DATA:.*?\]/g, '').trim(),
        status: s.status || 'active',
        contractSigned: contractData.contractSigned,
        trainingCompleted: contractData.trainingCompleted,

        birthDate: card.birthDate || '',
        birthPlace: card.birthPlace || '',
        cin: card.cin || '',
        cinExpiry: card.cinExpiry || '',
        phone: card.phone || s.phone || '',
        address: card.address || s.address || '',
        dossierNumber: webRefVal,
        webReference: webRefVal,
        nationalRegisterNumber: webRefVal,
        declarationNumber: declVal,
        contractRef: declVal,
        trainingCertificateNumber: declVal,
        institutionName: card.institutionName || agenceName || 'المؤسسة',
        institutionPermitNumber: card.institutionPermitNumber || '',
        theoryHours: card.theoryHours ?? 20,
        practicalHours: card.practicalHours ?? 20,
        exam1Date: card.exam1Date || s.exam_date || '',
        exam2Date: card.exam2Date || '',
        extensionPermitNumber: card.extensionPermitNumber || '',
        extensionPermitDate: card.extensionPermitDate || '',
        extensionPermitCategory: card.extensionPermitCategory || '',
        trainingEndDate: card.trainingEndDate || '',
        sessionPassed: passedInfo.sessionPassed,
        sessionPassedDate: passedInfo.sessionPassedDate,
      });
    } else if (!selectedStudentId) {
      resetForm();
    }
  }, [selectedStudentId, students, examResults, isEditing, agenceName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.firstName?.trim() || !formData.lastName?.trim() || !formData.totalPrice) {
      alert("⚠️ لا يمكن حفظ تلميذ دون معلومات");
      return;
    }
    if (loading || isSubmitting.current) return;
    setLoading(true);
    isSubmitting.current = true;

    const isHeavy = Boolean(formData.licenseType && formData.licenseType !== 'B');
    const existingStudent = students.find(st => String(st.id) === String(selectedStudentId));

    const sourceTable = selectedStudentId
      ? ((existingStudent?.license_type && existingStudent.license_type !== 'B') ? 'truck_students' : 'students')
      : null;

    const destinationTable = isHeavy ? 'truck_students' : 'students';
    const rawNotes = isHeavy
      ? (formData.notes || formData.pratiqueNote || '')
      : (formData.pratiqueNote || formData.notes || '');

    const mergedNotes = serializeTrainingContractData(rawNotes, {
      contractSigned: Boolean(formData.contractSigned),
      trainingCompleted: Boolean(formData.trainingCompleted),
    });

    const candidateCardPayload = isHeavy ? null : buildCandidateCardPayload(formData, agenceName);

    const payload = destinationTable === 'truck_students' ? {
      first_name: formData.firstName,
      last_name: formData.lastName,
      agence_id: agenceId,
      notes: mergedNotes,
      registration_date: formData.registrationDate,
      exam_date: formData.examDate || null,
      license_type: formData.licenseType,
      training_location: formData.licenseType === 'A' ? 'YOUNESS' : formData.trainingLocation,
      total_price: Number(formData.totalPrice),
      paid_timbre_in: formData.paidTimbreIn || 0,
      paid_medical_in: formData.paidMedicalIn || 0,
      t1: Number(formData.t1) || 0,
      t2: Number(formData.t2) || 0,
      t3: Number(formData.t3) || 0,
      t4: Number(formData.t4) || 0,
      t5: Number(formData.t5) || 0,
      t6: Number(formData.t6) || 0,
      t1_date: formData.t1_date || null,
      t2_date: formData.t2_date || null,
      t3_date: formData.t3_date || null,
      t4_date: formData.t4_date || null,
      t5_date: formData.t5_date || null,
      t6_date: formData.t6_date || null,
      status: formData.status || 'active',
    } : {
      first_name: formData.firstName,
      last_name: formData.lastName,
      agence_id: agenceId,
      agency: agenceName,
      total_price: Number(formData.totalPrice),
      tranche_1: Number(formData.t1) || 0,
      tranche_2: Number(formData.t2) || 0,
      tranche_3: Number(formData.t3) || 0,
      tranche_4: Number(formData.t4) || 0,
      tranche_5: Number(formData.t5) || 0,
      tranche_6: Number(formData.t6) || 0,
      t1_date: formData.t1_date || null,
      t2_date: formData.t2_date || null,
      t3_date: formData.t3_date || null,
      t4_date: formData.t4_date || null,
      t5_date: formData.t5_date || null,
      t6_date: formData.t6_date || null,
      t1_timbre_amount: Number(formData.t1_timbre || 0),
      t2_timbre_amount: Number(formData.t2_timbre || 0),
      t3_timbre_amount: Number(formData.t3_timbre || 0),
      t4_timbre_amount: Number(formData.t4_timbre || 0),
      t5_timbre_amount: Number(formData.t5_timbre || 0),
      t6_timbre_amount: Number(formData.t6_timbre || 0),
      t1_medical_paid: formData.t1_medical || null,
      t2_medical_paid: formData.t2_medical || null,
      t3_medical_paid: formData.t3_medical || null,
      t4_medical_paid: formData.t4_medical || null,
      t5_medical_paid: formData.t5_medical || null,
      t6_medical_paid: formData.t6_medical || null,
      pratique_note: mergedNotes,
      registration_date: formData.registrationDate,
      exam_date: formData.examDate || null,
      status: formData.status || 'active',
      candidate_card: candidateCardPayload,
    };

    try {
      if (selectedStudentId && sourceTable && sourceTable !== destinationTable) {
        const { error: insertError } = await supabase.from(destinationTable).insert([payload]);
        if (insertError) throw insertError;

        const { error: deleteError } = await supabase.from(sourceTable).delete().eq('id', selectedStudentId);
        if (deleteError) throw deleteError;
      } else if (selectedStudentId) {
        const { error: updateError } = await supabase.from(destinationTable).update(payload).eq('id', selectedStudentId);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase.from(destinationTable).insert([payload]);
        if (insertError) throw insertError;
      }

      const updateDetails = selectedStudentId
        ? buildStudentUpdateDetails(existingStudent, formData, isHeavy, rawNotes)
        : [];

      const notifMsg = selectedStudentId
        ? (updateDetails.length > 0
          ? `📝 ${instructorName} عدل ملف المترشح: ${formData.firstName} ${formData.lastName} (صنف ${formData.licenseType || 'B'}) — ${updateDetails.join(' | ')}`
          : `📝 ${instructorName} حفظ ملف المترشح: ${formData.firstName} ${formData.lastName} (صنف ${formData.licenseType || 'B'}) بدون تغييرات جديدة`)
        : (isHeavy
          ? `${instructorName} سجل تلميذ صنف Permis ${formData.licenseType}: ${formData.firstName} ${formData.lastName}`
          : `🆕 ${instructorName} سجل مترشح جديد: ${formData.firstName} ${formData.lastName}`);

      await supabase.from('notifications').insert([{
        agence_id: agenceId,
        agency: agenceName,
        staff_name: instructorName,
        message: notifMsg,
        is_read: false,
        type: selectedStudentId ? 'STUDENT_UPDATE' : 'STUDENT_ADD',
        category: 'registration',
        created_at: new Date().toISOString()
      }]);

      await fetchStudents();
      resetForm();
      alert("تمت العملية بنجاح! ✅");
    } catch (err: any) {
      alert("خطأ: " + err.message);
    } finally {
      setLoading(false);
      isSubmitting.current = false;
      setIsEditing(false);
    }
  };

  const handleSaveStudentExam = async (studentId: string, data: HeavyExamData) => {
    const target = students.find((s) => String(s.id) === String(studentId));
    if (!target) return;

    const isHeavy = Boolean(target.license_type && target.license_type !== 'B');
    const tableName = isHeavy ? 'truck_students' : 'students';
    const nextNotes = serializeHeavyExamData(target.notes, data);

    const isTheoryPassed = data.theory_result === 'admis' || data.theory_result_2 === 'admis';
    const isPracticalPassed = data.practical_result === 'admis' || data.practical_result_2 === 'admis';
    const isAdmis = isTheoryPassed && isPracticalPassed;
    const passedDate = isAdmis
      ? (cleanDateIso(data.practical_date) || cleanDateIso(data.theory_date) || getTodayIsoDate())
      : null;

    const shouldArchive = shouldAutoArchivePermisB(target.license_type, isAdmis, passedDate);

    const studentUpdatePayload: Record<string, any> = {
      notes: nextNotes,
      exam_date: data.theory_date || target.exam_date || null,
    };
    if (shouldArchive) {
      studentUpdatePayload.status = 'archived';
    }

    const { error } = await supabase
      .from(tableName)
      .update(studentUpdatePayload)
      .eq('id', studentId);

    if (error) throw error;

    const fullName = `${target.first_name || ''} ${target.last_name || ''}`.replace(/\s+/g, ' ').trim();
    const existingResult = examResults.find((r: any) => {
      const sameId = r.student_id && String(r.student_id) === String(target.id);
      const rName = String(r.student_name || r.studentName || '').replace(/\s+/g, ' ').trim().toLowerCase();
      return sameId || (fullName && rName === fullName.toLowerCase());
    }) as any;

    const examPayload: Record<string, any> = {
      agence_id: target.agence_id || agenceId,
      student_id: target.id,
      student_name: fullName,
      theory_result: data.theory_result || null,
      theory_result_2: data.theory_result_2 || null,
      practical_result: data.practical_result || null,
      practical_result_2: data.practical_result_2 || null,
      success_date: passedDate || existingResult?.success_date || null,
      updated_at: new Date().toISOString(),
    };

    if (existingResult?.id) {
      await supabase.from('exam_results').update(examPayload).eq('id', existingResult.id);
    } else {
      await supabase.from('exam_results').insert([examPayload]);
    }

    await fetchStudents();
  };

  const uploadFleetImages = async (files: File[]): Promise<string[]> => {
    const urls: string[] = [];
    for (const file of files) {
      const filePath = `fleet/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from('fleet-images').upload(filePath, file);
      if (!error) {
        const { data } = supabase.storage.from('fleet-images').getPublicUrl(filePath);
        if (data?.publicUrl) urls.push(data.publicUrl);
      }
    }
    return urls;
  };

  const handleFleetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const uploadedUrls = await uploadFleetImages(fleetImages);
      const mappedUrls = uploadedUrls.map((url) =>
        JSON.stringify({ type: fleetFormData.action_type, url })
      );

      if (fleetFormData.action_type === 'handover') {
        const { error: insertErr } = await supabase.from('fleet_operations').insert([
          {
            action_type: 'handover',
            vehicle_name: fleetFormData.vehicle_name,
            counterparty_name: fleetFormData.counterparty_name,
            log_date: fleetFormData.log_date,
            log_time: fleetFormData.log_time,
            km_reading: Number(fleetFormData.km_reading) || 0,
            images_urls: mappedUrls,
            status: 'open',
          },
        ]);
        if (insertErr) throw insertErr;
      } else {
        const { data: openRows } = await supabase
          .from('fleet_operations')
          .select('*')
          .eq('vehicle_name', fleetFormData.vehicle_name)
          .eq('status', 'open')
          .order('created_at', { ascending: false })
          .limit(1);

        const openRow = openRows?.[0];
        if (!openRow) {
          throw new Error('لا يوجد تسليم مفتوح لهذه السيارة');
        }

        const existingImages = openRow.images_urls || [];
        const finalCombinedImages = [...existingImages, ...mappedUrls];
        const distance = Number(fleetFormData.km_reading) - Number(openRow.km_reading);

        const { error: updateErr } = await supabase
          .from('fleet_operations')
          .update({
            log_date_return: fleetFormData.log_date,
            log_time_return: fleetFormData.log_time,
            km_reading_return: Number(fleetFormData.km_reading),
            fuel_expenses: Number(fleetFormData.fuel_expenses) || 0,
            images_urls: finalCombinedImages,
            distance_traveled: distance,
            status: 'closed',
          })
          .eq('id', openRow.id);

        if (updateErr) throw updateErr;
      }

      let agencyVal = 'Boudinar';
      if (fleetFormData.vehicle_name.includes('Clio')) agencyVal = 'Krona';
      else if (fleetFormData.vehicle_name.includes('Opel')) agencyVal = 'Tazaghine';
      else if (fleetFormData.vehicle_name.includes('Dacia')) agencyVal = 'Azghar';
      else if (fleetFormData.vehicle_name.includes('Peugeot')) agencyVal = 'Boudinar';
      else if (fleetFormData.vehicle_name.includes('Mercedes 250')) agencyVal = 'Boudinar';

      const notifMsg =
        fleetFormData.action_type === 'handover'
          ? `📥 تم تسليم سيارة: ${fleetFormData.vehicle_name}`
          : `📤 تم إرجاع سيارة: ${fleetFormData.vehicle_name}`;

      await supabase.from('fleet_operations_notifications').insert([
        {
          agency: agencyVal,
          vehicle_name: fleetFormData.vehicle_name,
          message: notifMsg,
          is_read: false,
        },
      ]);

      alert('✅ تم تسجيل العملية بنجاح');
      setIsFleetModalOpen(false);

      setFleetFormData({
        action_type: 'handover',
        vehicle_name: 'Peugeot',
        counterparty_name: '',
        log_date: new Date().toISOString().split('T')[0],
        log_time: new Date().toTimeString().split(' ')[0].substring(0, 5),
        km_reading: '',
        fuel_expenses: '',
      });
      setFleetImages([]);
    } catch (error: any) {
      alert('Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredHeavyStudents = useMemo(() => {
    const currentAgencyNorm = String(agenceName || '').trim().toLowerCase();

    return visibleStudents
      .filter((s) => s.license_type && s.license_type !== 'B')
      .filter((s) => {
        if (isTazaghine && String(s.license_type || '').toUpperCase() === 'A') {
          return true;
        }
        if (agenceId && s.agence_id) {
          return String(s.agence_id) === String(agenceId);
        }
        const stAgencyNorm = String(s.agence_name || (s as any).agency || '').trim().toLowerCase();
        return !stAgencyNorm || stAgencyNorm === currentAgencyNorm;
      })
      .filter((s) => s.exam_date && s.exam_date.trim() !== '')
      .filter((s) => {
        if (!examSearchTerm) return true;
        const term = examSearchTerm.toLowerCase();
        return (
          (s.first_name || '').toLowerCase().includes(term) ||
          (s.last_name || '').toLowerCase().includes(term)
        );
      })
      .sort((a, b) => new Date(a.exam_date!).getTime() - new Date(b.exam_date!).getTime());
  }, [visibleStudents, examSearchTerm, agenceId, agenceName, isTazaghine]);

  const selectedMonthStudentsForPrint = useMemo(() => {
    const targetYear = selectedDate.getFullYear();
    const targetMonth = selectedDate.getMonth();

    return [...visibleStudents]
      .filter((s) => {
        const firstExamDateStr = String(
          s.exam_date ||
          (s as any).examDate ||
          (s as any).exam1Date ||
          ''
        ).trim();
        if (!firstExamDateStr) return false;
        const parsed = new Date(firstExamDateStr);
        if (Number.isNaN(parsed.getTime())) return false;
        return parsed.getFullYear() === targetYear && parsed.getMonth() === targetMonth;
      })
      .sort((a, b) => {
        const aDate = new Date(String(a.exam_date || (a as any).examDate || (a as any).exam1Date)).getTime();
        const bDate = new Date(String(b.exam_date || (b as any).examDate || (b as any).exam1Date)).getTime();
        return aDate - bDate;
      });
  }, [visibleStudents, selectedDate]);

  const passedCandidatesFromResults = useMemo(() => {
    const targetYear = selectedDate.getFullYear();
    const targetMonth = selectedDate.getMonth();

    const list: TheoryFormData[] = [];

    for (const student of students) {
      const fullName = `${student.first_name || ''} ${student.last_name || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();
      const matched = examResults.find((r: any) => {
        const sameId = student.id && r.student_id && String(r.student_id) === String(student.id);
        const rName = String(r.student_name || r.studentName || '').replace(/\s+/g, ' ').trim().toLowerCase();
        return sameId || (fullName && rName === fullName);
      });

      const passedInfo = extractPassedInfoFromExamResult(matched, student);
      if (!passedInfo.sessionPassed || !passedInfo.sessionPassedDate) continue;

      const parsedSuccessDate = new Date(`${passedInfo.sessionPassedDate}T12:00:00`);
      if (Number.isNaN(parsedSuccessDate.getTime())) continue;
      if (parsedSuccessDate.getFullYear() !== targetYear || parsedSuccessDate.getMonth() !== targetMonth) {
        continue;
      }

      const isHeavy = Boolean(student.license_type && student.license_type !== 'B');
      const card = !isHeavy && student.candidate_card && typeof student.candidate_card === 'object'
        ? student.candidate_card
        : {};

      const declVal = resolveUnifiedDeclRef(student, card);
      const webRefVal = resolveUnifiedWebRef(student, card);

      list.push({
        id: student.id,
        firstName: student.first_name || '',
        lastName: student.last_name || '',
        totalPrice: student.total_price || '',
        t1: isHeavy ? (student.t1 || '') : (student.tranche_1 || ''),
        t2: isHeavy ? (student.t2 || '') : (student.tranche_2 || ''),
        t3: isHeavy ? (student.t3 || '') : (student.tranche_3 || ''),
        t4: isHeavy ? (student.t4 || '') : (student.tranche_4 || ''),
        t5: isHeavy ? (student.t5 || '') : (student.tranche_5 || ''),
        t6: isHeavy ? (student.t6 || '') : (student.tranche_6 || ''),
        t1_date: student.t1_date || null,
        t2_date: student.t2_date || null,
        t3_date: student.t3_date || null,
        t4_date: student.t4_date || null,
        t5_date: student.t5_date || null,
        t6_date: student.t6_date || null,
        t1_timbre: Number(student.t1_timbre_amount) || 0,
        t2_timbre: Number(student.t2_timbre_amount) || 0,
        t3_timbre: Number(student.t3_timbre_amount) || 0,
        t4_timbre: Number(student.t4_timbre_amount) || 0,
        t5_timbre: Number(student.t5_timbre_amount) || 0,
        t6_timbre: Number(student.t6_timbre_amount) || 0,
        t1_medical: typeof student.t1_medical_paid === 'string' ? student.t1_medical_paid : '',
        t2_medical: typeof student.t2_medical_paid === 'string' ? student.t2_medical_paid : '',
        t3_medical: typeof student.t3_medical_paid === 'string' ? student.t3_medical_paid : '',
        t4_medical: typeof student.t4_medical_paid === 'string' ? student.t4_medical_paid : '',
        t5_medical: typeof student.t5_medical_paid === 'string' ? student.t5_medical_paid : '',
        t6_medical: typeof student.t6_medical_paid === 'string' ? student.t6_medical_paid : '',
        pratiqueNote: student.pratique_note || '',
        registrationDate: student.registration_date ? student.registration_date.split('T')[0] : '',
        examDate: student.exam_date || '',
        licenseType: student.license_type || 'B',
        trainingLocation: student.training_location || 'lboubsi',
        paidTimbreIn: student.paid_timbre_in || 0,
        paidMedicalIn: student.paid_medical_in || 0,
        notes: student.notes || '',
        status: student.status || 'active',
        birthDate: card.birthDate || (student as any).birth_date || '',
        birthPlace: card.birthPlace || (student as any).birth_place || '',
        cin: card.cin || (student as any).cin || '',
        cinExpiry: card.cinExpiry || (student as any).cin_expiry || '',
        phone: card.phone || student.phone || '',
        address: card.address || student.address || '',
        dossierNumber: webRefVal,
        webReference: webRefVal,
        nationalRegisterNumber: webRefVal,
        declarationNumber: declVal,
        contractRef: declVal,
        trainingCertificateNumber: declVal,
        institutionName: card.institutionName || agenceName || 'المؤسسة',
        institutionPermitNumber: card.institutionPermitNumber || '',
        theoryHours: card.theoryHours ?? 20,
        practicalHours: card.practicalHours ?? 20,
        exam1Date: card.exam1Date || student.exam_date || '',
        exam2Date: card.exam2Date || '',
        extensionPermitNumber: card.extensionPermitNumber || (student as any).extension_permit_number || '',
        extensionPermitDate: card.extensionPermitDate || (student as any).extension_permit_date || '',
        extensionPermitCategory: card.extensionPermitCategory || (student as any).extension_permit_category || '',
        trainingEndDate: card.trainingEndDate || (student as any).training_end_date || '',
        sessionPassed: passedInfo.sessionPassed,
        sessionPassedDate: passedInfo.sessionPassedDate,
      });
    }

    return list;
  }, [students, examResults, selectedDate, agenceName]);

  void registerBookCandidates;

  return (
    <div className="min-h-screen w-full bg-[#F4F7F5] flex flex-col font-black italic uppercase tracking-tighter" dir="rtl">

      <TheorieHeader
        students={visibleStudents}
        selectedStudentId={selectedStudentId}
        setSelectedStudentId={setSelectedStudentId}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
      />

      <main className="flex-1 p-4 md:p-8">
        <div className="max-w-4xl mx-auto mt-24 md:mt-12 mb-8 px-4">
          <div className="bg-white/80 backdrop-blur-xl p-1.5 rounded-full border border-slate-200/50 shadow-sm flex items-center justify-between gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActivePanel('registration')}
              className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 h-10 px-3 rounded-full text-[11px] whitespace-nowrap transition-all font-black cursor-pointer ${
                activePanel === 'registration'
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'text-slate-400 hover:bg-slate-50'
              }`}
            >
              <User size={14} />
              تسجيل المترشحين
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('moto_a_reports')}
              className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 h-10 px-3 rounded-full text-[11px] whitespace-nowrap transition-all font-black cursor-pointer ${
                activePanel === 'moto_a_reports'
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'text-slate-400 hover:bg-slate-50'
              }`}
            >
              <Bike size={14} />
              تقرير الدراجات
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('heavy_reports')}
              className={`flex-1 min-w-[145px] flex items-center justify-center gap-1.5 h-10 px-3 rounded-full text-[11px] whitespace-nowrap transition-all font-black cursor-pointer ${
                activePanel === 'heavy_reports'
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'text-slate-400 hover:bg-slate-50'
              }`}
            >
              <Truck size={14} />
              تقرير الوزن الثقيل
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('exams')}
              className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 h-10 px-3 rounded-full text-[11px] whitespace-nowrap transition-all font-black cursor-pointer ${
                activePanel === 'exams'
                  ? 'bg-[#0F5A3E] text-white shadow-md'
                  : 'text-slate-400 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 size={14} />
              إدارة الامتحانات
            </button>
          </div>
        </div>

        {activePanel === 'registration' && (
          <>
            <div className="max-w-6xl mx-auto mb-10 px-4">
              <div className="text-center mb-8 flex flex-wrap justify-center items-center gap-3">
                <span className="bg-emerald-100 text-emerald-800 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest">
                  وكالة: {agenceName} | المسئول: {instructorName}
                </span>
                <button
                  type="button"
                  onClick={() => setIsFleetModalOpen(true)}
                  className="flex items-center justify-center gap-1.5 text-slate-700 bg-slate-100 hover:bg-slate-200 px-4 py-1.5 rounded-full text-xs font-black transition-colors border border-slate-200 shadow-sm cursor-pointer"
                >
                  <ClipboardList size={14} />
                  <span>📋 طلب تسليم أو إرجاع سيارة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCandidateCardOpen(true)}
                  className="flex items-center justify-center gap-1.5 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-4 py-1.5 rounded-full text-xs font-black transition-colors border border-emerald-200 shadow-sm cursor-pointer"
                >
                  <span>🪪 بطاقة المترشح</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsRegisterBookOpen(true)}
                  className="flex items-center justify-center gap-1.5 text-slate-900 bg-amber-50 hover:bg-amber-100 px-4 py-1.5 rounded-full text-xs font-black transition-colors border border-amber-200 shadow-sm cursor-pointer"
                >
                  <BookOpen size={14} />
                  <span>📖 سجل المؤسسة ({registerBookCount}/5)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCertModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileCheck2 size={15} />
                  <span>شهادة نهاية التكوين</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsTrainingRegisterOpen(true)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-black transition-colors cursor-pointer"
                >
                  سجل شهادة التكوين النظري والتطبيقي
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-4">
                <div className="flex justify-center w-full">
                  <PdfButton
                    students={visibleStudents}
                    agenceName={agenceName}
                    selectedDate={selectedDate}
                  />
                </div>
                <div className="flex justify-center w-full">
                  <MedicalTimbreButton
                    students={visibleStudents}
                    agenceName={agenceName}
                    selectedDate={selectedDate}
                  />
                </div>
                <div className="flex justify-center w-full">
                  <ExamScheduleButton
                    students={visibleStudents}
                    agenceName={agenceName}
                    selectedDate={selectedDate}
                  />
                </div>
                <div className="flex justify-center w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPrintType('B');
                      setIsPrintModalOpen(true);
                    }}
                    className="w-full bg-slate-900 text-white h-[45px] px-4 rounded-xl text-[10px] font-black shadow-lg hover:bg-emerald-600 transition-all active:scale-95 flex items-center justify-center gap-2 border-2 border-slate-900"
                  >
                    <Printer size={14} /> استخراج النتائج (PDF)
                  </button>
                </div>
              </div>
            </div>
            <div className="max-w-6xl mx-auto">
              <TheorieForm
                key={selectedStudentId || 'new'}
                formData={formData}
                setFormData={(val) => {
                  setIsEditing(true);
                  setFormData(val);
                }}
                handleSubmit={handleSubmit}
                loading={loading}
                students={visibleStudents}
                setSelectedStudentId={setSelectedStudentId}
                agenceName={agenceName}
              />
            </div>
          </>
        )}

        {activePanel === 'moto_a_reports' && (
          <div className="max-w-6xl mx-auto px-4">
            <MotoAReportsPanel
              students={visibleStudents}
              examResults={examResults}
              agenceName={agenceName}
              selectedDate={selectedDate}
            />
          </div>
        )}

        {activePanel === 'heavy_reports' && (
          <div className="max-w-6xl mx-auto px-4">
            <div className="bg-white/85 backdrop-blur-md border border-slate-200 rounded-[35px] p-6 shadow-xl text-center space-y-2">
              <HeavyWeeklyTranchesButton
                students={visibleStudents}
                agenceName={agenceName}
                selectedDate={selectedDate}
              />
            </div>
          </div>
        )}

        {activePanel === 'exams' && (
          <div className="max-w-6xl mx-auto px-4">
            <div className="bg-white/80 backdrop-blur-md border border-slate-200 rounded-[35px] p-6 shadow-xl space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  🚛 إدارة امتحانات الوزن الثقيل (A, C, D, E)
                </h2>
                <div className="relative w-full md:w-80">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="text"
                    placeholder="بحث عن مترشح..."
                    value={examSearchTerm}
                    onChange={(e) => setExamSearchTerm(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-full py-2.5 pr-10 pl-4 outline-none text-xs font-bold text-slate-900 focus:bg-white focus:border-[#0F5A3E] transition-all text-right"
                    style={{ color: '#0f172a', fontWeight: 900, caretColor: '#0F5A3E' }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredHeavyStudents.length > 0 ? (
                  filteredHeavyStudents.map((student) => (
                    <StudentExamCard
                      key={student.id}
                      student={student}
                      onSave={handleSaveStudentExam}
                      getAgencyName={getAgencyName}
                    />
                  ))
                ) : (
                  <div className="col-span-full py-20 flex flex-col items-center justify-center bg-slate-50 rounded-[40px] border-2 border-dashed border-slate-200">
                    <CheckCircle2 size={40} className="text-slate-300 mb-4" />
                    <p className="text-slate-400 italic">لا توجد امتحانات مبرمجة حالياً</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <CandidateCardPrint
        isOpen={isCandidateCardOpen}
        onClose={() => setIsCandidateCardOpen(false)}
        formData={formData}
        agenceName={agenceName}
      />

      <RegisterBookPrint
        isOpen={isRegisterBookOpen}
        onClose={() => setIsRegisterBookOpen(false)}
        currentCandidate={formData}
        onClearCurrentCandidate={resetForm}
        agenceId={agenceId}
        onConfirmedCountChange={setRegisterBookCount}
        students={passedCandidatesFromResults}
        examResults={examResults}
        reportDate={selectedDate}
      />

      <EndTrainingCertPrint
        isOpen={isCertModalOpen}
        onClose={() => setIsCertModalOpen(false)}
        candidate={formData}
        agenceId={agenceId}
      />

      <TrainingRegisterPrint
        isOpen={isTrainingRegisterOpen}
        onClose={() => setIsTrainingRegisterOpen(false)}
        candidates={passedCandidatesFromResults}
        activeCandidate={formData}
        agenceId={agenceName}
        students={passedCandidatesFromResults}
        examResults={examResults}
      />

      {isFleetModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" dir="rtl">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl w-full max-w-lg border border-slate-200">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black text-slate-800">📋 طلب تسليم أو إرجاع سيارة</h2>
              <button
                type="button"
                onClick={() => {
                  setIsFleetModalOpen(false);
                  setFleetImages([]);
                }}
                className="p-2 bg-slate-100 rounded-full hover:bg-slate-200 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFleetSubmit} className="space-y-5">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setFleetFormData({ ...fleetFormData, action_type: 'handover' });
                    setFleetImages([]);
                  }}
                  className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${fleetFormData.action_type === 'handover' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'}`}
                >
                  📥 تسليم
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFleetFormData({ ...fleetFormData, action_type: 'return' });
                    setFleetImages([]);
                  }}
                  className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${fleetFormData.action_type === 'return' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'}`}
                >
                  📤 إرجاع
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">السيارة</label>
                  <select required value={fleetFormData.vehicle_name} onChange={(e) => setFleetFormData({ ...fleetFormData, vehicle_name: e.target.value })} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300">
                    <option value="Peugeot">Peugeot</option>
                    <option value="Dacia">Dacia</option>
                    <option value="Clio">Clio</option>
                    <option value="Opel">Opel</option>
                    <option value="Mercedes 250">Mercedes 250</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">الطرف المستلم للسيارة</label>
                  <input type="text" required value={fleetFormData.counterparty_name} onChange={(e) => setFleetFormData({ ...fleetFormData, counterparty_name: e.target.value })} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300" placeholder="مثال: حمزة، يوسف..." />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">التاريخ</label>
                  <input type="date" required value={fleetFormData.log_date} onChange={(e) => setFleetFormData({ ...fleetFormData, log_date: e.target.value })} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">الوقت</label>
                  <input type="time" required value={fleetFormData.log_time} onChange={(e) => setFleetFormData({ ...fleetFormData, log_time: e.target.value })} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">الكيلومتراج (KM)</label>
                  <input type="number" required value={fleetFormData.km_reading} onChange={(e) => setFleetFormData({ ...fleetFormData, km_reading: e.target.value })} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300" placeholder="0" />
                </div>

                {fleetFormData.action_type === 'return' && (
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">مصاريف الوقود (DH)</label>
                    <input type="number" required value={fleetFormData.fuel_expenses} onChange={(e) => setFleetFormData({ ...fleetFormData, fuel_expenses: e.target.value })} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-slate-300" placeholder="0" />
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                    📸 صور السيارة ({fleetFormData.action_type === 'handover' ? 'حالة التسليم' : 'حالة الإرجاع'})
                  </label>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files) {
                        const newFiles = Array.from(e.target.files);
                        setFleetImages((prev) => [...prev, ...newFiles]);
                      }
                    }}
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2 text-sm font-bold text-slate-800 outline-none focus:border-slate-300 file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-slate-200 file:text-slate-700 hover:file:bg-slate-300 cursor-pointer"
                  />

                  {fleetImages.length > 0 && (
                    <p className="text-[10px] font-black text-emerald-600 mt-1 bg-emerald-50 px-2 py-1 rounded-lg inline-block border border-emerald-100">
                      📊 تم اختيار {fleetImages.length} صور بنجاح.
                    </p>
                  )}
                </div>
              </div>

              <button type="submit" disabled={loading} className="w-full bg-slate-900 text-white rounded-xl py-3.5 text-sm font-black mt-2 hover:bg-slate-800 transition-colors disabled:opacity-50">
                {loading ? 'جاري الحفظ والرفع...' : '✅ تأكيد العملية'}
              </button>
            </form>
          </div>
        </div>
      )}

      <AnimatePresence>
        {isPrintModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center px-4 bg-slate-900/50 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-6 shadow-2xl w-full max-w-sm border border-slate-100"
              dir="rtl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <Printer size={18} className="text-[#0F5A3E]" /> طباعة النتائج
                </h3>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="text-sm text-slate-600 mb-4 font-bold">
                اختر صنف الرخصة المراد طباعة تقريرها:
              </p>

              <div className="grid grid-cols-2 gap-3 mb-6">
                {['B', 'C', 'D', 'E', 'A'].map((type) => {
                  return (
                    <button
                      type="button"
                      key={type}
                      onClick={() => setSelectedPrintType(type)}
                      className={`h-12 rounded-xl border-2 text-sm font-black transition-all flex items-center justify-center gap-2 ${selectedPrintType === type
                        ? 'border-[#0F5A3E] bg-emerald-50 text-[#0F5A3E]'
                        : 'border-slate-100 bg-white text-slate-400 hover:border-slate-200'
                        }`}
                    >
                      Permis {type}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  const filtered = selectedMonthStudentsForPrint.filter(
                    (s) => (s.license_type || 'B') === selectedPrintType
                  );
                  generateDetailedExamsPrint(filtered, examResults, agenceName, selectedDate);
                  setIsPrintModalOpen(false);
                }}
                className="w-full bg-[#0F5A3E] text-white h-12 rounded-xl text-sm font-black shadow-lg hover:bg-emerald-800 transition-all flex items-center justify-center gap-2"
              >
                تأكيد وطباعة
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}