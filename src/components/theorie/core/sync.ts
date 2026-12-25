import { cleanDateIso } from './dates';
import type { CandidateCardData, TheoryFormData } from './types';

function firstNonEmpty(...values: unknown[]): string {
  for (const val of values) {
    if (val == null) continue;
    const str = String(val).trim();
    if (str !== '') return str;
  }
  return '';
}

export function resolveUnifiedDeclRef(
  student: Record<string, unknown> | null | undefined,
  card: CandidateCardData | null | undefined
): string {
  const s = student || {};
  const c = card || {};
  return firstNonEmpty(
    c.declarationNumber,
    c.contractRef,
    c.trainingCertificateNumber,
    s.declaration_number,
    s.contract_ref
  );
}

export function resolveUnifiedWebRef(
  student: Record<string, unknown> | null | undefined,
  card: CandidateCardData | null | undefined
): string {
  const s = student || {};
  const c = card || {};
  return firstNonEmpty(
    c.dossierNumber,
    c.webReference,
    c.nationalRegisterNumber,
    s.dossier_number,
    s.web_reference
  );
}

export function buildCandidateCardPayload(
  formData: TheoryFormData,
  agenceName: string
): CandidateCardData {
  const declVal = firstNonEmpty(
    formData.declarationNumber,
    formData.contractRef,
    formData.trainingCertificateNumber
  );
  const webRefVal = firstNonEmpty(
    formData.dossierNumber,
    formData.webReference,
    formData.nationalRegisterNumber
  );

  return {
    birthDate: cleanDateIso(formData.birthDate),
    birthPlace: String(formData.birthPlace || '').trim(),
    cin: String(formData.cin || '').trim(),
    cinExpiry: cleanDateIso(formData.cinExpiry),
    phone: String(formData.phone || '').trim(),
    address: String(formData.address || '').trim(),
    dossierNumber: webRefVal,
    webReference: webRefVal,
    nationalRegisterNumber: webRefVal,
    declarationNumber: declVal,
    contractRef: declVal,
    trainingCertificateNumber: declVal,
    institutionName: String(formData.institutionName || agenceName || 'المؤسسة').trim(),
    institutionPermitNumber: String(formData.institutionPermitNumber || '').trim(),
    theoryHours: formData.theoryHours ?? 20,
    practicalHours: formData.practicalHours ?? 20,
    exam1Date: cleanDateIso(formData.exam1Date || formData.examDate),
    exam2Date: cleanDateIso(formData.exam2Date),
    extensionPermitNumber: String(formData.extensionPermitNumber || '').trim(),
    extensionPermitDate: cleanDateIso(formData.extensionPermitDate),
    extensionPermitCategory: String(formData.extensionPermitCategory || '').trim(),
    trainingEndDate: cleanDateIso(formData.trainingEndDate),
    sessionPassed: String(formData.sessionPassed || '').trim(),
    sessionPassedDate: cleanDateIso(formData.sessionPassedDate),
  };
}
