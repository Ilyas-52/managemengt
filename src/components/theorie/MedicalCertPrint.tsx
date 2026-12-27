'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import type { FormData as TheoryFormData } from './TheorieForm';

interface MedicalCertPrintProps {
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
  if (!s || hasArabic(s)) return '';
  return s;
};

const fmtDate = (v?: string | null) => {
  if (!v) return '';
  const clean = String(v).split('T')[0];
  const p = clean.split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : clean;
};

export default function MedicalCertPrint({
  isOpen,
  onClose,
  candidate,
  agenceName,
}: MedicalCertPrintProps) {
  const [mounted, setMounted] = useState(false);

  const [province, setProvince] = useState('Driouch');
  const [orderNum, setOrderNum] = useState('');
  const [orderYear, setOrderYear] = useState('');
  const [profession, setProfession] = useState('');
  const [addressOverride, setAddressOverride] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [doctorCity, setDoctorCity] = useState('');
  const [doctorProvince, setDoctorProvince] = useState('Driouch');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [aptitude, setAptitude] = useState<'none' | 'apte' | 'restricted'>('none');
  const [apteCategories, setApteCategories] = useState('');
  const [restrictedCategories, setRestrictedCategories] = useState('');
  const [restriction1, setRestriction1] = useState('');
  const [restriction2, setRestriction2] = useState('');
  const [restriction3, setRestriction3] = useState('');
  const [faitCity, setFaitCity] = useState('');
  const [faitDate, setFaitDate] = useState('');
  const [doctorSignName, setDoctorSignName] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  const card =
    candidate?.candidate_card && typeof candidate.candidate_card === 'object'
      ? (candidate.candidate_card as Record<string, any>)
      : undefined;

  const firstFr =
    latinOnly(pick(candidate, 'firstNameFr', 'first_name_fr')) ||
    latinOnly(pick(card, 'firstNameFr', 'first_name_fr')) ||
    latinOnly(pick(candidate, 'firstName', 'first_name'));

  const lastFr =
    latinOnly(pick(candidate, 'lastNameFr', 'last_name_fr')) ||
    latinOnly(pick(card, 'lastNameFr', 'last_name_fr')) ||
    latinOnly(pick(candidate, 'lastName', 'last_name'));

  const candidateFullName =
    latinOnly(pick(candidate, 'fullNameFr', 'full_name_fr', 'nameFr', 'name_fr')) ||
    latinOnly(pick(card, 'fullNameFr', 'full_name_fr')) ||
    `${firstFr} ${lastFr}`.trim();

  const birthDate = fmtDate(
    pick(candidate, 'birthDate', 'birth_date') || pick(card, 'birthDate', 'birth_date')
  );

  const birthPlace =
    latinOnly(pick(candidate, 'birthPlaceFr', 'birth_place_fr')) ||
    latinOnly(pick(card, 'birthPlaceFr', 'birth_place_fr')) ||
    latinOnly(pick(candidate, 'birthPlace', 'birth_place')) ||
    latinOnly(pick(card, 'birthPlace', 'birth_place'));

  const cin = latinOnly(pick(candidate, 'cin') || pick(card, 'cin')).toUpperCase();
  const licenseType = latinOnly(
    pick(candidate, 'licenseType', 'license_type') || pick(card, 'licenseType', 'license_type')
  ).toUpperCase();

  const candidateAddress =
    latinOnly(pick(candidate, 'addressFr', 'address_fr')) ||
    latinOnly(pick(card, 'addressFr', 'address_fr')) ||
    latinOnly(pick(candidate, 'address', 'residence')) ||
    latinOnly(pick(card, 'address', 'residence'));

  useEffect(() => {
    if (!isOpen) return;
    setProvince('Driouch');
    setDoctorProvince('Driouch');
    setFaitCity('');
    setDoctorCity('');
    setOrderNum('');
    setOrderYear('');
    setProfession('');
    setAddressOverride(candidateAddress);
    setDoctorName('');
    setSelectedCategories([]);
    setAptitude('none');
    setApteCategories('');
    setRestrictedCategories('');
    setRestriction1('');
    setRestriction2('');
    setRestriction3('');
    setFaitDate('');
    setDoctorSignName('');
  }, [isOpen, candidate, agenceName, candidateAddress]);

  if (!isOpen) return null;

  const toggleCategory = (code: string) => {
    setSelectedCategories((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const renderSheet = () => (
    <div
      dir="ltr"
      className="med-sheet bg-white text-black font-bold px-7 py-5 text-[11.5px] leading-[1.5] border border-black flex flex-col justify-between"
    >
      <div>
        {/* Top Header + Large Square Photo */}
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex-1 pt-1 text-center space-y-0.5">
            <div className="text-[14px] font-black tracking-wide text-black">
              CERTIFICAT MEDICAL D&apos;APTITUDE
            </div>
            <div className="text-[12.5px] font-black text-black">
              A LA CONDUITE DES VEHICULES A MOTEUR ETABLI
            </div>
            <div className="text-[12.5px] font-black text-black">
              PAR LE MEDECIN AGREE EXAMINATEUR
            </div>
            <div className="pt-1.5 text-[11px] font-black text-black">
              VOLET N°1
            </div>
          </div>

          <div className="w-[144px] h-[144px] border-2 border-black flex items-center justify-center shrink-0 text-[12px] font-black text-black">
            Photo
          </div>
        </div>

        {/* Prefecture + Order */}
        <div className="space-y-1.5 mb-3">
          <div className="flex items-baseline gap-1.5">
            <span className="whitespace-nowrap font-black">Préfecture/Province</span>
            <input
              type="text"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              aria-label="Préfecture/Province"
              className="w-64 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="whitespace-nowrap font-black">n° ordre</span>
            <input
              type="text"
              value={orderNum}
              onChange={(e) => setOrderNum(e.target.value)}
              aria-label="numéro d'ordre"
              className="w-20 border-b border-dotted border-black bg-transparent outline-none px-1 text-center font-black text-black"
            />
            <span className="font-black">/</span>
            <input
              type="text"
              value={orderYear}
              onChange={(e) => setOrderYear(e.target.value)}
              aria-label="année d'ordre"
              className="w-36 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>
        </div>

        {/* Partie réservée au candidat */}
        <div className="text-center font-black underline underline-offset-2 mb-2 text-[12.5px]">
          Partie réservée au candidat¹
        </div>

        <div className="space-y-1.5 mb-2">
          <div className="flex items-baseline gap-1.5">
            <span className="whitespace-nowrap font-black">Mlle, Mme, Mr :</span>
            <span className="flex-1 border-b border-dotted border-black px-1 font-black min-h-[18px]">
              {candidateFullName}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="whitespace-nowrap font-black">Né(e) le :</span>
            <span className="w-28 border-b border-dotted border-black px-1 text-center font-black min-h-[18px]">
              {birthDate}
            </span>
            <span className="whitespace-nowrap font-black">à</span>
            <span className="flex-1 border-b border-dotted border-black px-1 font-black min-h-[18px]">
              {birthPlace}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap font-black">CNIE :</span>
              <span className="flex-1 border-b border-dotted border-black px-1 font-black uppercase min-h-[18px]">
                {cin}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap font-black">Permis de conduire :</span>
              <span className="flex-1 border-b border-dotted border-black px-1 font-black uppercase min-h-[18px]">
                {licenseType}
              </span>
            </div>
          </div>

          <div className="flex items-baseline gap-1.5">
            <span className="whitespace-nowrap font-black">Profession :</span>
            <input
              type="text"
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              aria-label="Profession"
              className="flex-1 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>

          <div className="flex items-baseline gap-1.5">
            <span className="whitespace-nowrap font-black">Demeurant à² :</span>
            <input
              type="text"
              value={addressOverride}
              onChange={(e) => setAddressOverride(e.target.value)}
              aria-label="Demeurant à"
              className="flex-1 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>
        </div>

        <div className="text-right text-[11px] font-black mb-2.5 pr-2">
          Signature du candidat
        </div>

        {/* Partie réservée au médecin */}
        <div className="text-center font-black underline underline-offset-2 mb-2 text-[12.5px]">
          Partie réservée au médecin
        </div>

        <div className="space-y-1.5 mb-2.5 text-[11.5px] font-bold">
          <div className="flex flex-wrap items-baseline gap-1">
            <span>Je soussigné(e), Dr</span>
            <input
              type="text"
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              aria-label="Nom du médecin"
              className="flex-1 min-w-[180px] border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
            <span>médecin agréé pour l&apos;examen</span>
          </div>

          <div className="flex flex-wrap items-baseline gap-1">
            <span>médical d&apos;aptitude à la conduite de véhicules à moteur dans la ville de</span>
            <input
              type="text"
              value={doctorCity}
              onChange={(e) => setDoctorCity(e.target.value)}
              aria-label="Ville du médecin"
              className="flex-1 min-w-[120px] border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>

          <div className="flex flex-wrap items-baseline gap-1">
            <span>Province/Préfecture de</span>
            <input
              type="text"
              value={doctorProvince}
              onChange={(e) => setDoctorProvince(e.target.value)}
              aria-label="Province du médecin"
              className="w-48 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
            <span>, déclare avoir examiné le candidat susnommé pour la</span>
          </div>

          <div>conduite des véhicules à moteur de catégorie :</div>
        </div>

        {/* Categories Table (unchecked by default) */}
        <table className="w-full max-w-[490px] mx-auto border-collapse border border-black text-[11px] font-black mb-3">
          <thead>
            <tr className="bg-white">
              <th className="border border-black px-2 py-1 text-center font-black w-[34%]">Catégorie</th>
              <th className="border border-black px-2 py-1 text-center font-black w-[16%]">Cocher</th>
              <th className="border border-black px-2 py-1 text-center font-black w-[34%]">Catégorie</th>
              <th className="border border-black px-2 py-1 text-center font-black w-[16%]">Cocher</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-1">A1/A</td>
              <td className="border border-black px-2 py-1 text-center">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes('A')}
                  onChange={() => toggleCategory('A')}
                  className="accent-black"
                />
              </td>
              <td className="border border-black px-2 py-1">C</td>
              <td className="border border-black px-2 py-1 text-center">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes('C')}
                  onChange={() => toggleCategory('C')}
                  className="accent-black"
                />
              </td>
            </tr>
            <tr>
              <td className="border border-black px-2 py-1">B à usage privé / E (B)</td>
              <td className="border border-black px-2 py-1 text-center">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes('B')}
                  onChange={() => toggleCategory('B')}
                  className="accent-black"
                />
              </td>
              <td className="border border-black px-2 py-1">E (C)</td>
              <td className="border border-black px-2 py-1 text-center">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes('E')}
                  onChange={() => toggleCategory('E')}
                  className="accent-black"
                />
              </td>
            </tr>
            <tr>
              <td className="border border-black px-2 py-1">B à usage public</td>
              <td className="border border-black px-2 py-1 text-center">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes('BP')}
                  onChange={() => toggleCategory('BP')}
                  className="accent-black"
                />
              </td>
              <td className="border border-black px-2 py-1 leading-tight">
                <div>D</div>
                <div>E (D)</div>
              </td>
              <td className="border border-black px-2 py-1 text-center">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes('D')}
                  onChange={() => toggleCategory('D')}
                  className="accent-black"
                />
              </td>
            </tr>
          </tbody>
        </table>

        {/* Aptitude */}
        <div className="space-y-1.5 text-[11px] font-bold mb-3">
          <div>
            Au terme de cet examen, je certifie avoir vérifié l&apos;aptitude du candidat à la conduite et conclus que l&apos;intéressé(e) est :
          </div>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={aptitude === 'apte'}
              onChange={() => setAptitude(aptitude === 'apte' ? 'none' : 'apte')}
              className="mt-0.5 accent-black"
            />
            <span className="flex-1">
              <strong className="font-black">APTE</strong> sans restrictions à la conduite d&apos;un véhicule à moteur de la ou des catégories demandées suivantes :
              <input
                type="text"
                value={apteCategories}
                onChange={(e) => setApteCategories(e.target.value)}
                aria-label="Catégories aptes sans restrictions"
                className="w-full border-b border-dotted border-black bg-transparent outline-none px-1 mt-1 font-black text-black"
              />
            </span>
          </label>

          <label className="flex items-start gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={aptitude === 'restricted'}
              onChange={() => setAptitude(aptitude === 'restricted' ? 'none' : 'restricted')}
              className="mt-0.5 accent-black"
            />
            <span className="flex-1">
              <strong className="font-black">APTE</strong> à la conduite d&apos;un véhicule à moteur de la ou des catégories demandées suivantes :
              <input
                type="text"
                value={restrictedCategories}
                onChange={(e) => setRestrictedCategories(e.target.value)}
                aria-label="Catégories aptes avec restrictions"
                className="w-full border-b border-dotted border-black bg-transparent outline-none px-1 mt-1 font-black text-black"
              />
            </span>
          </label>

          <div className="pl-5 space-y-1 pt-0.5">
            <div className="font-black underline">
              avec les restrictions ou conditions <span className="font-bold no-underline">(limitation de la durée, appareillage ou aménagements) :</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-black">*</span>
              <input
                type="text"
                value={restriction1}
                onChange={(e) => setRestriction1(e.target.value)}
                aria-label="Restriction 1"
                className="flex-1 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
              />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-black">*</span>
              <input
                type="text"
                value={restriction2}
                onChange={(e) => setRestriction2(e.target.value)}
                aria-label="Restriction 2"
                className="flex-1 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
              />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-black">*</span>
              <input
                type="text"
                value={restriction3}
                onChange={(e) => setRestriction3(e.target.value)}
                aria-label="Restriction 3"
                className="flex-1 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
              />
            </div>
          </div>
        </div>

        {/* Footer Signature */}
        <div className="space-y-2 mt-3 text-[11px] font-bold">
          <div className="flex items-baseline justify-end gap-2 pr-8">
            <span>Fait à</span>
            <input
              type="text"
              value={faitCity}
              onChange={(e) => setFaitCity(e.target.value)}
              aria-label="Fait à"
              className="w-32 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
            <span>, le</span>
            <input
              type="text"
              value={faitDate}
              onChange={(e) => setFaitDate(e.target.value)}
              aria-label="Date de signature"
              className="w-28 border-b border-dotted border-black bg-transparent outline-none px-1 text-center font-black text-black"
            />
          </div>

          <div className="text-right pr-8 font-black">Signature et cachet</div>

          <div className="flex items-baseline gap-1.5 pt-1">
            <span className="font-black">Dr</span>
            <input
              type="text"
              value={doctorSignName}
              onChange={(e) => setDoctorSignName(e.target.value)}
              aria-label="Dr signature"
              className="w-56 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>
        </div>
      </div>

      {/* Footnotes */}
      <div className="border-t border-black pt-1.5 mt-3 text-[9.5px] font-bold space-y-0.5">
        <div>¹ Partie à remplir par le candidat.</div>
        <div>² Adresse mentionnée dans la CNIE.</div>
      </div>
    </div>
  );

  return (
    <>
      <div className="fixed inset-0 z-[500] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white w-full max-w-[860px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[95vh] flex flex-col">
          <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2" dir="rtl">
            <span className="text-sm font-black text-black">
              شهادة طبية (Volet N°1) — {candidateFullName || 'مترشح'}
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

          <div className="p-4 sm:p-6 overflow-y-auto bg-white flex justify-center">
            <div className="w-full max-w-[210mm]">{renderSheet()}</div>
          </div>
        </div>
      </div>

      {mounted &&
        createPortal(
          <div className="med-print-portal">
            <div className="med-print-page">{renderSheet()}</div>
          </div>,
          document.body
        )}

      <style jsx global>{`
        .med-print-portal { display: none; }
        .med-sheet,
        .med-print-portal {
          font-family: "Cairo", "Tajawal", "Noto Sans Arabic", system-ui, -apple-system, "Segoe UI", sans-serif;
        }
        @media print {
          @page { size: A4 portrait; margin: 5mm; }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > *:not(.med-print-portal) { display: none !important; }
          .med-print-portal {
            display: block !important;
            position: static !important;
            width: 100% !important;
          }
          .med-print-page, .med-sheet {
            width: 200mm !important;
            min-height: 286mm !important;
            border: none !important;
            box-sizing: border-box !important;
            page-break-after: avoid;
            break-after: avoid;
          }
        }
      `}</style>
    </>
  );
}