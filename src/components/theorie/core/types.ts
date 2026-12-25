export type LicenseType = 'A' | 'A1' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface CandidateCardData {
  birthDate?: string;
  birthPlace?: string;
  cin?: string;
  cinExpiry?: string;
  phone?: string;
  address?: string;
  dossierNumber?: string;
  webReference?: string;
  declarationNumber?: string;
  trainingCertificateNumber?: string;
  institutionName?: string;
  institutionPermitNumber?: string;
  theoryHours?: number | string;
  practicalHours?: number | string;
  exam1Date?: string;
  exam2Date?: string;
  extensionPermitNumber?: string;
  extensionPermitDate?: string;
  extensionPermitCategory?: string;
  nationalRegisterNumber?: string;
  trainingEndDate?: string;
  contractRef?: string;
  sessionPassed?: string;
  sessionPassedDate?: string;
}

export interface StudentRecord {
  id: string;
  first_name: string;
  last_name: string;
  total_price: number;
  registration_date: string;
  exam_date: string | null;
  created_at?: string;
  agence_id?: string;
  agence_name?: string;
  agency?: string;
  license_type?: LicenseType | string;
  training_location?: string;
  status?: 'active' | 'archived' | string;
  notes?: string | null;
  pratique_note?: string | null;
  paid_timbre_in?: number;
  paid_medical_in?: number;
  phone?: string | null;
  address?: string | null;
  candidate_card?: CandidateCardData | null;

  tranche_1?: number;
  tranche_2?: number;
  tranche_3?: number;
  tranche_4?: number;
  tranche_5?: number;
  tranche_6?: number;
  t1?: number;
  t2?: number;
  t3?: number;
  t4?: number;
  t5?: number;
  t6?: number;

  t1_date?: string | null;
  t2_date?: string | null;
  t3_date?: string | null;
  t4_date?: string | null;
  t5_date?: string | null;
  t6_date?: string | null;

  t1_timbre_amount?: number | null;
  t2_timbre_amount?: number | null;
  t3_timbre_amount?: number | null;
  t4_timbre_amount?: number | null;
  t5_timbre_amount?: number | null;
  t6_timbre_amount?: number | null;

  t1_medical_paid?: string | boolean | null;
  t2_medical_paid?: string | boolean | null;
  t3_medical_paid?: string | boolean | null;
  t4_medical_paid?: string | boolean | null;
  t5_medical_paid?: string | boolean | null;
  t6_medical_paid?: string | boolean | null;
}

export interface TheoryFormData extends CandidateCardData {
  id?: string | number;
  firstName: string;
  lastName: string;
  totalPrice: string | number;
  pratiqueNote: string;
  registrationDate: string;
  examDate: string | null;
  t1: string | number;
  t2: string | number;
  t3: string | number;
  t4: string | number;
  t5: string | number;
  t6: string | number;
  t1_date?: string | null;
  t2_date?: string | null;
  t3_date?: string | null;
  t4_date?: string | null;
  t5_date?: string | null;
  t6_date?: string | null;
  t1_timbre: number;
  t2_timbre: number;
  t3_timbre: number;
  t4_timbre: number;
  t5_timbre: number;
  t6_timbre: number;
  t1_medical: string;
  t2_medical: string;
  t3_medical: string;
  t4_medical: string;
  t5_medical: string;
  t6_medical: string;
  licenseType?: LicenseType | string;
  trainingLocation?: string;
  paidTimbreIn?: number;
  paidMedicalIn?: number;
  notes?: string;
  status?: 'active' | 'archived' | string;
  contractSigned?: boolean;
  trainingCompleted?: boolean;
}

export interface HeavyExamData {
  theory_date: string;
  theory_result: 'admis' | 'echoue' | '';
  theory_result_2: 'admis' | 'echoue' | '';
  practical_date: string;
  practical_result: 'admis' | 'echoue' | '';
  practical_result_2: 'admis' | 'echoue' | '';
}

export interface TrainingContractData {
  contractSigned: boolean;
  trainingCompleted: boolean;
}
