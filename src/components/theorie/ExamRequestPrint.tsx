'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import type { FormData as TheoryFormData } from './TheorieForm';

interface ExamRequestPrintProps {
  isOpen: boolean;
  onClose: () => void;
  candidate?: Partial<TheoryFormData> & Record<string, any>;
  agenceName?: string;
}

const CATEGORIES = ['A1', 'A', 'B', 'C', 'D', 'E(B)', 'E(C)', 'E(D)'] as const;

const pick = (obj: Record<string, any> | undefined, ...keys: string[]) => {
  if (!obj) return '';
  for (const k of keys) {
    const v = obj[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
};

const hasArabic = (v: string) => /[\u0600-\u06FF]/.test(v);

const fmtDate = (v?: string | null) => {
  if (!v) return '';
  const clean = String(v).split('T')[0];
  const p = clean.split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : clean;
};

const normalizeCatCode = (raw: string) => {
  const up = raw.toUpperCase().replace(/\s+/g, '');
  if (up === 'EB') return 'E(B)';
  if (up === 'EC') return 'E(C)';
  if (up === 'ED') return 'E(D)';
  return up;
};

const DottedField = ({
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
  className?: string;
}) => (
  <input
    type="text"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    aria-label={ariaLabel}
    dir="ltr"
    className={`bg-transparent outline-none border-b border-dotted border-black px-1 text-[10.5px] font-black text-black text-left ${className}`}
  />
);

export default function ExamRequestPrint({
  isOpen,
  onClose,
  candidate,
  agenceName,
}: ExamRequestPrintProps) {
  const [mounted, setMounted] = useState(false);

  const [reference, setReference] = useState('');
  const [depositCenter, setDepositCenter] = useState('Midar');
  const [requestType, setRequestType] = useState<'first' | 'extension' | ''>('');

  const [firstNameFr, setFirstNameFr] = useState('');
  const [lastNameFr, setLastNameFr] = useState('');
  const [cinFr, setCinFr] = useState('');
  const [nationalityFr, setNationalityFr] = useState('Marocaine');
  const [birthInfoFr, setBirthInfoFr] = useState('');
  const [residenceFr, setResidenceFr] = useState('');

  const [firstNameAr, setFirstNameAr] = useState('');
  const [lastNameAr, setLastNameAr] = useState('');
  const [cinAr, setCinAr] = useState('');
  const [nationalityAr, setNationalityAr] = useState('مغربية');
  const [birthInfoAr, setBirthInfoAr] = useState('');
  const [residenceAr, setResidenceAr] = useState('');

  const [permitNumber, setPermitNumber] = useState('');
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [catPlaces, setCatPlaces] = useState<Record<string, string>>({});
  const [catDates, setCatDates] = useState<Record<string, string>>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const card =
      candidate?.candidate_card && typeof candidate.candidate_card === 'object'
        ? (candidate.candidate_card as Record<string, any>)
        : undefined;

    setReference('');
    setDepositCenter('Midar');

    const extNum =
      pick(candidate, 'extensionPermitNumber', 'extension_permit_number') ||
      pick(card, 'extensionPermitNumber', 'extension_permit_number');
    const extDate = fmtDate(
      pick(candidate, 'extensionPermitDate', 'extension_permit_date') ||
        pick(card, 'extensionPermitDate', 'extension_permit_date')
    );
    const extCatRaw =
      pick(candidate, 'extensionPermitCategory', 'extension_permit_category') ||
      pick(card, 'extensionPermitCategory', 'extension_permit_category');
setRequestType(extNum || extDate || extCatRaw ? 'extension' : 'first');

    const cinVal = (pick(candidate, 'cin') || pick(card, 'cin')).toUpperCase();
    const bDate = fmtDate(
      pick(candidate, 'birthDate', 'birth_date') || pick(card, 'birthDate', 'birth_date')
    );

    const rawFirstA = pick(candidate, 'firstName', 'first_name');
    const rawFirstB =
      pick(candidate, 'firstNameFr', 'first_name_fr') ||
      pick(card, 'firstNameFr', 'first_name_fr');

    let frFirst = rawFirstB || rawFirstA;
    let arFirst = rawFirstA || rawFirstB;
    if (hasArabic(rawFirstB) && !hasArabic(rawFirstA)) {
      frFirst = rawFirstA;
      arFirst = rawFirstB;
    }

    const frLast =
      pick(candidate, 'lastName', 'last_name') ||
      pick(candidate, 'lastNameFr', 'last_name_fr') ||
      pick(card, 'lastNameFr', 'last_name_fr');
    const arLast =
      pick(candidate, 'lastNameFr', 'last_name_fr') ||
      pick(candidate, 'lastNameFr', 'last_name_fr') ||
      frLast;

    const frBirthPlace =
      pick(candidate, 'birthPlaceFr', 'birth_place_fr', 'birthPlace', 'birth_place') ||
      pick(card, 'birthPlaceFr', 'birth_place_fr', 'birthPlace');
    const arBirthPlace = pick(candidate, 'birthPlace', 'birth_place') || frBirthPlace;

    const frAddress =
      pick(candidate, 'address', 'residence') ||
      pick(candidate, 'addressFr', 'address_fr') ||
      pick(card, 'addressFr', 'address_fr');
    const arAddress =
      pick(candidate, 'addressFr', 'address_fr') ||
      pick(candidate, 'addressFr', 'address_fr') ||
      frAddress;

    setFirstNameFr(frFirst);
    setLastNameFr(frLast);
    setCinFr(cinVal);
    setNationalityFr('Marocaine');
    setBirthInfoFr([bDate, frBirthPlace].filter(Boolean).join(' à '));
    setResidenceFr(frAddress);

    setFirstNameAr(arFirst);
    setLastNameAr(arLast);
    setCinAr(cinVal);
    setNationalityAr('مغربية');
    setBirthInfoAr([bDate, arBirthPlace].filter(Boolean).join(' بـ '));
    setResidenceAr(arAddress);

    setPermitNumber(extNum);

    const parsedCats = extCatRaw
      .split(/[,;/\s]+/)
      .map(normalizeCatCode)
      .filter((c) => (CATEGORIES as readonly string[]).includes(c));

    setSelectedCats(parsedCats);

    const nextPlaces: Record<string, string> = {};
    const nextDates: Record<string, string> = {};
    for (const cat of parsedCats) {
      if (extDate) nextDates[cat] = extDate;
    }
    setCatPlaces(nextPlaces);
    setCatDates(nextDates);
  }, [isOpen, candidate, agenceName]);

  if (!isOpen) return null;

  const toggleCat = (cat: string) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const hideBrokenImg = (e: React.SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.style.display = 'none';
  };

  const renderSheet = () => (
    <div dir="ltr" className="exam-req-sheet bg-white text-black px-7 pt-5 pb-3 font-bold">
      {/* Official Header: FR Left / Coat Center / AR Right */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3 mb-3">
        <div className="text-center text-[10.5px] leading-[1.35] font-black" dir="ltr">
          <div>Royaume du Maroc</div>
          <div>Ministère du Transport et de la Logistique</div>
          <div>Agence Nationale de la Sécurité Routière</div>
        </div>

        <div className="flex flex-col items-center justify-center px-2">
          <img
            src="/images/morocco-coat-of-arms.png"
            alt="Royaume du Maroc"
            onError={hideBrokenImg}
            className="h-12 w-auto object-contain"
          />
        </div>

        <div className="text-center text-[11px] leading-[1.4] font-black" dir="rtl">
          <div>المملكة المغربية</div>
          <div>وزارة النقل واللوجستيك</div>
          <div>الوكالة الوطنية للسلامة الطرقية</div>
        </div>
      </div>

      {/* Main Title */}
      <div className="text-center mb-3.5 space-y-0.5">
        <h1 className="text-[13.5px] font-black tracking-wide underline underline-offset-4">
          DEMANDE DE PASSAGE D&apos;EXAMEN DU PERMIS DE CONDUIRE
        </h1>
        <div className="text-[13px] font-black" dir="rtl">
          طلب اجتياز امتحان رخصة السياقة
        </div>
      </div>

      {/* Reference (Left) + Photo Box (Right) */}
      <div className="grid grid-cols-[1fr_112px] gap-4 items-start mb-3.5">
        <div className="space-y-2 pt-0.5">
          <div className="flex items-baseline gap-2">
            <span className="text-[10.5px] font-black whitespace-nowrap">Référence :</span>
            <DottedField
              value={reference}
              onChange={setReference}
              ariaLabel="Référence"
              className="flex-1"
            />
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[10.5px] font-black whitespace-nowrap">Centre de dépôt :</span>
            <DottedField
              value={depositCenter}
              onChange={setDepositCenter}
              ariaLabel="Centre de dépôt"
              className="flex-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="border border-black px-2.5 py-1.5 flex items-start justify-between gap-2 cursor-pointer text-[10px]">
              <span className="flex items-start gap-1.5">
                <input
                  type="checkbox"
                  checked={requestType === 'first'}
                  onChange={() => setRequestType(requestType === 'first' ? '' : 'first')}
                  className="mt-0.5 accent-black"
                />
                <span className="font-black leading-tight">Pour la première fois</span>
              </span>
              <span className="font-black whitespace-nowrap" dir="rtl">
                لأول مرة
              </span>
            </label>

            <label className="border border-black px-2.5 py-1.5 flex items-start justify-between gap-2 cursor-pointer text-[10px]">
              <span className="flex items-start gap-1.5">
                <input
                  type="checkbox"
                  checked={requestType === 'extension'}
                  onChange={() => setRequestType(requestType === 'extension' ? '' : 'extension')}
                  className="mt-0.5 accent-black"
                />
                <span className="font-black leading-tight">
                  Pour l&apos;extension du permis de conduire
                </span>
              </span>
              <span className="font-black whitespace-nowrap" dir="rtl">
                لتمديد رخصة السياقة
              </span>
            </label>
          </div>
        </div>

        <div className="border border-black h-[118px] flex flex-col items-center justify-center text-center p-2">
          <div className="text-[10.5px] font-black">Photo</div>
          <div className="text-[9px] font-bold text-black mt-0.5">(3,5 x 4,5 cm)</div>
        </div>
      </div>

      {/* Section 1: FR Left (FR value) / AR Right (AR value) */}
      <div className="mb-4">
        <div className="border-y border-black bg-neutral-100 px-2.5 py-1 flex items-center justify-between text-[10.5px] font-black mb-2">
          <span>1. Informations sur le demandeur</span>
          <span dir="rtl">معلومات حول صاحب الطلب</span>
        </div>

        <div className="space-y-1.5 text-[10.5px]">
          {[
            {
              frLabel: 'Prénom',
              frVal: firstNameFr,
              setFr: setFirstNameFr,
              arVal: firstNameAr,
              setAr: setFirstNameAr,
              arLabel: 'الاسم الشخصي',
            },
            {
              frLabel: 'Nom',
              frVal: lastNameFr,
              setFr: setLastNameFr,
              arVal: lastNameAr,
              setAr: setLastNameAr,
              arLabel: 'الاسم العائلي',
            },
            {
              frLabel: 'CNIE',
              frVal: cinFr,
              setFr: (v: string) => setCinFr(v.toUpperCase()),
              arVal: cinAr,
              setAr: (v: string) => setCinAr(v.toUpperCase()),
              arLabel: 'ب.ت.و',
            },
            {
              frLabel: 'Nationalité',
              frVal: nationalityFr,
              setFr: setNationalityFr,
              arVal: nationalityAr,
              setAr: setNationalityAr,
              arLabel: 'الجنسية',
            },
            {
              frLabel: 'Né(e) le / à',
              frVal: birthInfoFr,
              setFr: setBirthInfoFr,
              arVal: birthInfoAr,
              setAr: setBirthInfoAr,
              arLabel: 'المزداد(ة) بتاريخ و في',
            },
            {
              frLabel: 'Résidant à',
              frVal: residenceFr,
              setFr: setResidenceFr,
              arVal: residenceAr,
              setAr: setResidenceAr,
              arLabel: 'القاطن(ة) بـ',
            },
          ].map((row) => (
            <div key={row.frLabel} className="grid grid-cols-[88px_1fr_1fr_134px] items-baseline gap-2">
              <span className="font-black text-left whitespace-nowrap">{row.frLabel} :</span>
              <input
                type="text"
                dir="ltr"
                value={row.frVal}
                onChange={(e) => row.setFr(e.target.value)}
                aria-label={row.frLabel}
                className="bg-transparent outline-none border-b border-dotted border-black px-1 text-[10.5px] font-black text-black text-left w-full"
              />
              <input
                type="text"
                dir="rtl"
                value={row.arVal}
                onChange={(e) => row.setAr(e.target.value)}
                aria-label={row.arLabel}
                className="bg-transparent outline-none border-b border-dotted border-black px-1 text-[10.5px] font-black text-black text-right w-full"
              />
              <span className="font-black text-right whitespace-nowrap" dir="rtl">
                {row.arLabel} :
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: FR Left / AR Right */}
      <div className="mb-4">
        <div className="border-y border-black bg-neutral-100 px-2.5 py-1 flex items-center justify-between text-[10.5px] font-black mb-2">
          <span>2. Permis de conduire (en cas d&apos;extension)</span>
          <span dir="rtl">معلومات حول رخصة السياقة في حالة التمديد</span>
        </div>

        <div className="flex items-center justify-between gap-3 mb-2 text-[10.5px]">
          <div className="flex items-baseline gap-2 flex-1">
            <span className="font-black whitespace-nowrap">Permis de conduire N° :</span>
            <DottedField
              value={permitNumber}
              onChange={setPermitNumber}
              ariaLabel="Permis de conduire N°"
              className="flex-1"
            />
          </div>
          <span className="font-black whitespace-nowrap" dir="rtl">
            رخصة السياقة عدد :
          </span>
        </div>

        <table className="w-full border-collapse border border-black text-[10px]">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1 text-center font-black w-[22%]">
                <div>Catégorie</div>
                <div dir="rtl">الصنف</div>
              </th>
              {CATEGORIES.map((cat) => (
                <th key={cat} className="border border-black px-1 py-1 text-center font-black">
                  <label className="inline-flex flex-col items-center gap-0.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedCats.includes(cat)}
                      onChange={() => toggleCat(cat)}
                      className="accent-black"
                    />
                    <span>{cat}</span>
                  </label>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-1 font-black">
                <div>Lieu de délivrance</div>
                <div className="text-[9px]" dir="rtl">
                  مكان التسليم
                </div>
              </td>
              {CATEGORIES.map((cat) => (
                <td key={cat} className="border border-black p-0.5">
                  <input
                    type="text"
                    value={catPlaces[cat] || ''}
                    onChange={(e) => setCatPlaces((p) => ({ ...p, [cat]: e.target.value }))}
                    aria-label={`Lieu ${cat}`}
                    dir="ltr"
                    className="w-full bg-transparent outline-none text-center text-[9.5px] font-black"
                  />
                </td>
              ))}
            </tr>
            <tr>
              <td className="border border-black px-2 py-1 font-black">
                <div>Date de délivrance</div>
                <div className="text-[9px]" dir="rtl">
                  تاريخ التسليم
                </div>
              </td>
              {CATEGORIES.map((cat) => (
                <td key={cat} className="border border-black p-0.5">
                  <input
                    type="text"
                    value={catDates[cat] || ''}
                    onChange={(e) => setCatDates((d) => ({ ...d, [cat]: e.target.value }))}
                    aria-label={`Date ${cat}`}
                    dir="ltr"
                    className="w-full bg-transparent outline-none text-center text-[9.5px] font-black"
                  />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Signature */}
      <div className="mb-3.5">
        <div className="flex items-center justify-between text-[10.5px] font-black mb-1">
          <span>Signature du demandeur :</span>
          <span dir="rtl">توقيع صاحب الطلب :</span>
        </div>
        <div className="flex justify-center">
          <div className="w-[220px] h-[48px] border border-black" />
        </div>
      </div>

      {/* Stamps / Taxes Box */}
      <div className="border border-black mb-3">
        <div className="border-b border-black px-2.5 py-1 flex items-center justify-between text-[10px] font-black">
          <span>Cadre réservé au paiement des droits de timbres et taxes</span>
          <span dir="rtl">إطار خاص بأداء واجبات التنبر والرسوم</span>
        </div>
        <div className="h-[84px]" />
      </div>

      {/* Footer with enlarged NARSA logo */}
      <div className="mt-3 border-t border-black pt-2.5 flex items-center justify-between gap-3 text-black">
        <img
          src="/images/narsa-logo.png"
          alt="NARSA"
          onError={hideBrokenImg}
          className="narsa-logo h-20 w-auto object-contain shrink-0"
        />
        <div className="text-center leading-snug text-[10px] font-black">
          <div>Avenue Al Araâr, Hay Riad - Rabat</div>
          <div>Tél. : +(212) 5 37 71 22 80 / 01 · Fax : +(212) 5 37 71 69 53 / 71 20 13</div>
          <div>contact@narsa.gov.ma · www.narsa.ma</div>
        </div>
        <div className="w-20" />
      </div>
    </div>
  );

  return (
    <>
      <div className="fixed inset-0 z-[500] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white w-full max-w-[860px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[95vh] flex flex-col">
          <div
            className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2"
            dir="rtl"
          >
            <span className="text-sm font-black text-black">
              طلب اجتياز امتحان رخصة السياقة (NARSA) — {`${firstNameAr || firstNameFr} ${lastNameAr || lastNameFr}`.trim() || 'مترشح'}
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
            <div className="w-full max-w-[210mm] border border-black bg-white shadow-sm">
              {renderSheet()}
            </div>
          </div>
        </div>
      </div>

      {mounted &&
        createPortal(
          <div className="exam-req-print-portal">{renderSheet()}</div>,
          document.body
        )}

      <style jsx global>{`
        .exam-req-print-portal { display: none; }
        .exam-req-sheet,
        .exam-req-print-portal {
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
          body > *:not(.exam-req-print-portal) { display: none !important; }
          .exam-req-print-portal {
            display: block !important;
            position: static !important;
            width: 100% !important;
          }
          .exam-req-sheet {
            width: 200mm !important;
            height: auto !important;
            min-height: 0 !important;
            box-sizing: border-box !important;
          }
          .exam-req-print-portal img {
            display: block !important;
            max-width: 100% !important;
          }
          .exam-req-sheet .narsa-logo,
          .exam-req-print-portal .narsa-logo {
            height: 92px !important;
          }
        }
      `}</style>
    </>
  );
}