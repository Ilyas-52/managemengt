import { cleanDateIso } from './dates';
import { extractPassedInfoFromExamResult, parseTrainingContractData } from './parsers';
import { extractTranches, isHeavyLicense, toSafeAmount } from './payments';
import { resolveUnifiedDeclRef, resolveUnifiedWebRef } from './sync';
import type { CandidateCardData, StudentRecord, TheoryFormData } from './types';

function toMedicalString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val === true) return 'paid';
  return '';
}

export function mapStudentToFormData(
  student: StudentRecord,
  agenceName: string,
  examResult?: Record<string, unknown> | null
): TheoryFormData {
  const row = student as unknown as Record<string, unknown>;
  const heavy = isHeavyLicense(student.license_type);
  const card: CandidateCardData =
    !heavy && student.candidate_card && typeof student.candidate_card === 'object'
      ? student.candidate_card
      : {};

  const tranches = extractTranches(row, heavy);
  const declVal = resolveUnifiedDeclRef(row, card);
  const webRefVal = resolveUnifiedWebRef(row, card);
  const contract = parseTrainingContractData(row);
  const passedInfo = extractPassedInfoFromExamResult(examResult, row);

  return {
    id: student.id,
    firstName: student.first_name || '',
    lastName: student.last_name || '',
    totalPrice: student.total_price ?? '',
    t1: tranches.t1,
    t2: tranches.t2,
    t3: tranches.t3,
    t4: tranches.t4,
    t5: tranches.t5,
    t6: tranches.t6,
    t1_date: cleanDateIso(student.t1_date) || null,
    t2_date: cleanDateIso(student.t2_date) || null,
    t3_date: cleanDateIso(student.t3_date) || null,
    t4_date: cleanDateIso(student.t4_date) || null,
    t5_date: cleanDateIso(student.t5_date) || null,
    t6_date: cleanDateIso(student.t6_date) || null,
    t1_timbre: toSafeAmount(student.t1_timbre_amount),
    t2_timbre: toSafeAmount(student.t2_timbre_amount),
    t3_timbre: toSafeAmount(student.t3_timbre_amount),
    t4_timbre: toSafeAmount(student.t4_timbre_amount),
    t5_timbre: toSafeAmount(student.t5_timbre_amount),
    t6_timbre: toSafeAmount(student.t6_timbre_amount),
    t1_medical: toMedicalString(student.t1_medical_paid),
    t2_medical: toMedicalString(student.t2_medical_paid),
    t3_medical: toMedicalString(student.t3_medical_paid),
    t4_medical: toMedicalString(student.t4_medical_paid),
    t5_medical: toMedicalString(student.t5_medical_paid),
    t6_medical: toMedicalString(student.t6_medical_paid),
    pratiqueNote: student.pratique_note || '',
    registrationDate: cleanDateIso(student.registration_date),
    examDate: cleanDateIso(student.exam_date) || null,
    licenseType: student.license_type || 'B',
    trainingLocation: student.training_location || 'lboubsi',
    paidTimbreIn: toSafeAmount(student.paid_timbre_in),
    paidMedicalIn: toSafeAmount(student.paid_medical_in),
    notes: student.notes || '',
    status: student.status || 'active',
    birthDate: card.birthDate || cleanDateIso(row.birth_date as string | undefined),
    birthPlace: card.birthPlace || String(row.birth_place || ''),
    cin: card.cin || String(row.cin || ''),
    cinExpiry: card.cinExpiry || cleanDateIso(row.cin_expiry as string | undefined),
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
    exam1Date: card.exam1Date || cleanDateIso(student.exam_date),
    exam2Date: card.exam2Date || '',
    extensionPermitNumber: card.extensionPermitNumber || String(row.extension_permit_number || ''),
    extensionPermitDate: card.extensionPermitDate || cleanDateIso(row.extension_permit_date as string | undefined),
    extensionPermitCategory: card.extensionPermitCategory || String(row.extension_permit_category || ''),
    trainingEndDate: card.trainingEndDate || cleanDateIso(row.training_end_date as string | undefined),
    sessionPassed: passedInfo.sessionPassed,
    sessionPassedDate: passedInfo.sessionPassedDate,
    contractSigned: contract.contractSigned,
    trainingCompleted: contract.trainingCompleted,
  };
}
