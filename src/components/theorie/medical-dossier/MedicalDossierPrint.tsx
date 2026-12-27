'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import type { FormData as TheoryFormData } from '../TheorieForm';
import { Page1Identification } from './Page1Identification';
import { Page2Exams } from './Page2Exams';
import { Page3Specialist } from './Page3Specialist';
import { Page4Conclusions } from './Page4Conclusions';

interface MedicalDossierPrintProps {
  isOpen: boolean;
  onClose: () => void;
  candidate?: Partial<TheoryFormData> & Record<string, any>;
  agenceName?: string;
}

const pick = (obj: Record<string, any> | undefined, ...keys: string[]) => {
  if (!obj) return '';
  for (const k of keys) {
    const v = obj[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
};

const hasArabic = (v: string) => /[\u0600-\u06FF]/.test(v);
const latinOnly = (v: string) => {
  const s = String(v || '').trim();
  return !s || hasArabic(s) ? '' : s;
};

const fmtDate = (v?: string | null) => {
  if (!v) return '';
  const clean = String(v).split('T')[0];
  const p = clean.split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : clean;
};

export default function MedicalDossierPrint({
  isOpen,
  onClose,
  candidate,
  agenceName,
}: MedicalDossierPrintProps) {
  const [mounted, setMounted] = useState(false);

  const [orderNum, setOrderNum] = useState('');
  const [orderYear, setOrderYear] = useState('');
  const [sex, setSex] = useState<'M' | 'F' | ''>('');
  const [profession, setProfession] = useState('');
  const [address, setAddress] = useState('');
  const [examDate, setExamDate] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [anamnesisNotes, setAnamnesisNotes] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  const [odFar, setOdFar] = useState('');
  const [ogFar, setOgFar] = useState('');
  const [odNear, setOdNear] = useState('');
  const [ogNear, setOgNear] = useState('');

  const [conclusion, setConclusion] = useState<'none' | 'apte' | 'restricted'>('none');
  const [apteCats, setApteCats] = useState('');
  const [restrictedCats, setRestrictedCats] = useState('');
  const [restriction1, setRestriction1] = useState('');
  const [restriction2, setRestriction2] = useState('');
  const [restriction3, setRestriction3] = useState('');
  const [faitCity, setFaitCity] = useState('');
  const [faitDate, setFaitDate] = useState('');
  const [doctorSign, setDoctorSign] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  const card =
    candidate?.candidate_card && typeof candidate.candidate_card === 'object'
      ? (candidate.candidate_card as Record<string, any>)
      : undefined;

  const firstNameFr =
    latinOnly(pick(candidate, 'firstNameFr', 'first_name_fr')) ||
    latinOnly(pick(card, 'firstNameFr', 'first_name_fr')) ||
    latinOnly(pick(candidate, 'firstName', 'first_name'));

  const lastNameFr =
    latinOnly(pick(candidate, 'lastNameFr', 'last_name_fr')) ||
    latinOnly(pick(card, 'lastNameFr', 'last_name_fr')) ||
    latinOnly(pick(candidate, 'lastName', 'last_name'));

  const birthDate = fmtDate(
    pick(candidate, 'birthDate', 'birth_date') || pick(card, 'birthDate', 'birth_date')
  );
  const cin = latinOnly(pick(candidate, 'cin') || pick(card, 'cin')).toUpperCase();
  const candidateAddress =
    latinOnly(pick(candidate, 'addressFr', 'address_fr')) ||
    latinOnly(pick(card, 'addressFr', 'address_fr')) ||
    latinOnly(pick(candidate, 'address', 'residence'));

  useEffect(() => {
    if (!isOpen) return;
    setOrderNum('');
    setOrderYear('');
    setSex('');
    setProfession('');
    setAddress(candidateAddress);
    setExamDate('');
    setWeightKg('');
    setHeightCm('');
    setAnamnesisNotes('');
    setSelectedCategories([]);
    setOdFar('');
    setOgFar('');
    setOdNear('');
    setOgNear('');
    setConclusion('none');
    setApteCats('');
    setRestrictedCats('');
    setRestriction1('');
    setRestriction2('');
    setRestriction3('');
    setFaitCity('');
    setFaitDate('');
    setDoctorSign('');
  }, [isOpen, candidate, candidateAddress]);

  if (!isOpen) return null;

  const toggleCategory = (code: string) => {
    setSelectedCategories((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const renderPages = () => (
    <div dir="ltr" className="dossier-pages space-y-6 text-black">
      <div className="dossier-page bg-white border border-black px-7 py-6">
        <Page1Identification
          orderNum={orderNum}
          setOrderNum={setOrderNum}
          orderYear={orderYear}
          setOrderYear={setOrderYear}
          lastNameFr={lastNameFr}
          firstNameFr={firstNameFr}
          sex={sex}
          setSex={setSex}
          birthDate={birthDate}
          address={address}
          setAddress={setAddress}
          profession={profession}
          setProfession={setProfession}
          cin={cin}
          selectedCategories={selectedCategories}
          toggleCategory={toggleCategory}
          examDate={examDate}
          setExamDate={setExamDate}
          weightKg={weightKg}
          setWeightKg={setWeightKg}
          heightCm={heightCm}
          setHeightCm={setHeightCm}
          anamnesisNotes={anamnesisNotes}
          setAnamnesisNotes={setAnamnesisNotes}
        />
      </div>

      <div className="dossier-page bg-white border border-black px-7 py-6">
        <Page2Exams
          odFar={odFar}
          setOdFar={setOdFar}
          ogFar={ogFar}
          setOgFar={setOgFar}
          odNear={odNear}
          setOdNear={setOdNear}
          ogNear={ogNear}
          setOgNear={setOgNear}
        />
      </div>

      <div className="dossier-page bg-white border border-black px-7 py-6 flex items-center justify-center">
        <Page3Specialist />
      </div>

      <div className="dossier-page bg-white border border-black px-7 py-6">
        <Page4Conclusions
          conclusion={conclusion}
          setConclusion={setConclusion}
          apteCats={apteCats}
          setApteCats={setApteCats}
          restrictedCats={restrictedCats}
          setRestrictedCats={setRestrictedCats}
          restriction1={restriction1}
          setRestriction1={setRestriction1}
          restriction2={restriction2}
          setRestriction2={setRestriction2}
          restriction3={restriction3}
          setRestriction3={setRestriction3}
          faitCity={faitCity}
          setFaitCity={setFaitCity}
          faitDate={faitDate}
          setFaitDate={setFaitDate}
          doctorSign={doctorSign}
          setDoctorSign={setDoctorSign}
        />
      </div>
    </div>
  );

  return (
    <>
      <div className="fixed inset-0 z-[500] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white w-full max-w-[880px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[95vh] flex flex-col">
          <div
            className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2"
            dir="rtl"
          >
            <span className="text-sm font-black text-black">
              ملف طبي (4 صفحات A4) — {`${firstNameFr} ${lastNameFr}`.trim() || agenceName || 'مترشح'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Printer size={15} />
                <span>تحميل / طباعة PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-black cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 overflow-y-auto bg-slate-50 flex justify-center">
            <div className="w-full max-w-[210mm]">{renderPages()}</div>
          </div>
        </div>
      </div>

      {mounted &&
        createPortal(
          <div className="dossier-print-portal">{renderPages()}</div>,
          document.body
        )}

      <style jsx global>{`
        .dossier-print-portal { display: none; }
        @media print {
          @page { size: A4 portrait; margin: 6mm; }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > *:not(.dossier-print-portal) { display: none !important; }
          .dossier-print-portal {
            display: block !important;
            position: static !important;
            width: 100% !important;
          }
          .dossier-pages { margin: 0 !important; }
          .dossier-page {
            width: 198mm !important;
            min-height: 282mm !important;
            border: none !important;
            box-sizing: border-box !important;
            page-break-after: always;
            break-after: page;
          }
          .dossier-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>
    </>
  );
}