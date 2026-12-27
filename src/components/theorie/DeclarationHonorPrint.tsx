'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import type { FormData as TheoryFormData } from './TheorieForm';

interface DeclarationHonorPrintProps {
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

const hasArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

const splitByScript = (a: string, b: string) => {
  if (a && b) {
    if (hasArabic(a) && !hasArabic(b)) return { ar: a, fr: b };
    if (hasArabic(b) && !hasArabic(a)) return { ar: b, fr: a };
  }
  return { ar: a || b, fr: b || a };
};

const fmtDate = (v?: string | null) => {
  if (!v) return '';
  const clean = String(v).split('T')[0];
  const p = clean.split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : clean;
};

export default function DeclarationHonorPrint({
  isOpen,
  onClose,
  candidate,
}: DeclarationHonorPrintProps) {
  const [mounted, setMounted] = useState(false);
  const [noDiseaseChecked, setNoDiseaseChecked] = useState(false);
  const [hasDiseaseChecked, setHasDiseaseChecked] = useState(false);
  const [diseaseLine1, setDiseaseLine1] = useState('');
  const [diseaseLine2, setDiseaseLine2] = useState('');
  const [diseaseLine3, setDiseaseLine3] = useState('');
  const [city, setCity] = useState('');
  const [dateStr, setDateStr] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setNoDiseaseChecked(false);
    setHasDiseaseChecked(false);
    setDiseaseLine1('');
    setDiseaseLine2('');
    setDiseaseLine3('');
    setCity('');
    setDateStr('');
  }, [isOpen, candidate]);

  if (!isOpen) return null;

  const baseFullName =
    `${pick(candidate, 'firstName', 'first_name')} ${pick(candidate, 'lastName', 'last_name')}`.trim();

  const rawNameAr =
    pick(candidate, 'fullNameAr', 'full_name_ar', 'nameAr', 'name_ar') ||
    `${pick(candidate, 'firstNameAr', 'first_name_ar')} ${pick(candidate, 'lastNameAr', 'last_name_ar')}`.trim() ||
    baseFullName;

  const rawNameFr =
    pick(candidate, 'fullNameFr', 'full_name_fr', 'nameFr', 'name_fr') ||
    `${pick(candidate, 'firstNameFr', 'first_name_fr')} ${pick(candidate, 'lastNameFr', 'last_name_fr')}`.trim() ||
    baseFullName;

  const { ar: fullNameAr, fr: fullNameFr } = splitByScript(rawNameAr, rawNameFr);

  const birthDate = fmtDate(pick(candidate, 'birthDate', 'birth_date'));

  const baseBirthPlace = pick(candidate, 'birthPlace', 'birth_place');
  const rawBirthPlaceAr = pick(candidate, 'birthPlaceAr', 'birth_place_ar') || baseBirthPlace;
  const rawBirthPlaceFr = pick(candidate, 'birthPlaceFr', 'birth_place_fr') || baseBirthPlace;
  const { ar: birthPlaceAr, fr: birthPlaceFr } = splitByScript(rawBirthPlaceAr, rawBirthPlaceFr);

  const cin = pick(candidate, 'cin').toUpperCase();

  const baseAddress = pick(candidate, 'address', 'residence');
  const rawAddressAr = pick(candidate, 'addressAr', 'address_ar') || baseAddress;
  const rawAddressFr = pick(candidate, 'addressFr', 'address_fr') || baseAddress;
  const { ar: addressAr, fr: addressFr } = splitByScript(rawAddressAr, rawAddressFr);

  const renderSheet = () => (
    <div className="decl-sheet bg-white text-slate-950 font-bold px-8 py-10 sm:px-10 sm:py-12 text-[12.5px] leading-[1.7] border border-slate-950 flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="text-center mb-7 space-y-1">
          <div className="text-[15.5px] font-black text-slate-950" dir="rtl">
            تصريح بالشرف للمرشح أو السائق
          </div>
          <div className="text-[15px] font-black tracking-wide text-slate-950" dir="ltr">
            DECLARATION SUR L&apos;HONNEUR DU CANDIDAT / CONDUCTEUR
          </div>
          <div className="text-[11.5px] font-bold text-slate-900" dir="rtl">
            (شهادة طبية للحصول على أو تجديد رخصة السياقة)
          </div>
          <div className="text-[11.5px] font-bold text-slate-900" dir="ltr">
            (visite médicale pour l&apos;obtention ou le renouvellement du permis de conduire)
          </div>
        </div>

        {/* Identity Block: AR (Right) | FR (Left) */}
        <div className="grid grid-cols-2 gap-x-9 gap-y-3 mb-9">
          {/* Right: AR */}
          <div dir="rtl" className="space-y-2.5 text-right font-bold">
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap">أنا الموقع(ة) أسفله :</span>
              <span className="flex-1 border-b border-dotted border-slate-900 px-1 font-black text-slate-950">
                {fullNameAr}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap">المزداد(ة) في :</span>
              <span className="w-24 border-b border-dotted border-slate-900 px-1 text-center font-black text-slate-950">
                {birthDate}
              </span>
              <span className="whitespace-nowrap">بـ</span>
              <span className="flex-1 border-b border-dotted border-slate-900 px-1 font-black text-slate-950">
                {birthPlaceAr}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap">ب. و. ت. إ :</span>
              <span className="flex-1 border-b border-dotted border-slate-900 px-1 font-black uppercase text-slate-950">
                {cin}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap">المهنة :</span>
              <span className="flex-1 border-b border-dotted border-slate-900 h-4" />
            </div>
            <div className="space-y-2.5 pt-0.5">
              <div className="flex items-baseline gap-1.5">
                <span className="whitespace-nowrap">القاطن(ة) بـ :</span>
                <span className="flex-1 border-b border-dotted border-slate-900 px-1 font-black text-slate-950">
                  {addressAr}
                </span>
              </div>
              <div className="border-b border-dotted border-slate-900 h-4" />
            </div>
          </div>

          {/* Left: FR */}
          <div dir="ltr" className="space-y-2.5 text-left font-bold">
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap">Je soussigné(e), Mlle, Mme, Mr :</span>
              <span className="flex-1 border-b border-dotted border-slate-900 px-1 font-black text-slate-950">
                {fullNameFr}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap">Né(e) le :</span>
              <span className="w-24 border-b border-dotted border-slate-900 px-1 text-center font-black text-slate-950">
                {birthDate}
              </span>
              <span className="whitespace-nowrap">à</span>
              <span className="flex-1 border-b border-dotted border-slate-900 px-1 font-black text-slate-950">
                {birthPlaceFr}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap">CNIE :</span>
              <span className="flex-1 border-b border-dotted border-slate-900 px-1 font-black uppercase text-slate-950">
                {cin}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap">Profession :</span>
              <span className="flex-1 border-b border-dotted border-slate-900 h-4" />
            </div>
            <div className="space-y-2.5 pt-0.5">
              <div className="flex items-baseline gap-1.5">
                <span className="whitespace-nowrap">Résidant(e) à :</span>
                <span className="flex-1 border-b border-dotted border-slate-900 px-1 font-black text-slate-950">
                  {addressFr}
                </span>
              </div>
              <div className="border-b border-dotted border-slate-900 h-4" />
            </div>
          </div>
        </div>

        {/* Atteste sur l'honneur */}
        <div className="grid grid-cols-2 gap-x-9 mb-6">
          <div dir="rtl" className="space-y-1.5 text-right">
            <div className="font-black text-[13px] text-slate-950">أشهد بشرفي بما يلي :</div>
            <div className="text-[11.5px] font-bold text-slate-900">
              - أن المعلومات التي سأدلي بها للطبيب المكلف بالفحص الطبي للأهلية لرخصة السياقة ستكون صحيحة.
            </div>
          </div>
          <div dir="ltr" className="space-y-1.5 text-left">
            <div className="font-black text-[13px] text-slate-950">Atteste sur l&apos;honneur les faits suivants :</div>
            <div className="text-[11.5px] font-bold text-slate-900">
              - Toutes les informations que je communiquerai au médecin en charge de la visite médicale
              d&apos;aptitude pour permis de conduire seront exactes.
            </div>
          </div>
        </div>

        {/* A ce jour (empty boxes by default) */}
        <div className="grid grid-cols-2 gap-x-9 mb-4 font-bold">
          <div dir="rtl" className="space-y-2 text-right">
            <div className="font-black text-[13px] text-slate-950">أنه لتاريخ هذا اليوم (1) :</div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={noDiseaseChecked}
                onChange={(e) => setNoDiseaseChecked(e.target.checked)}
                className="accent-slate-950"
              />
              <span>لا أعاني من أي مرض</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasDiseaseChecked}
                onChange={(e) => setHasDiseaseChecked(e.target.checked)}
                className="accent-slate-950"
              />
              <span>أعاني من المرض أو الأمراض التالية :</span>
            </label>
          </div>

          <div dir="ltr" className="space-y-2 text-left">
            <div className="font-black text-[13px] text-slate-950">A ce jour (1) :</div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={noDiseaseChecked}
                onChange={(e) => setNoDiseaseChecked(e.target.checked)}
                className="accent-slate-950"
              />
              <span>Je ne souffre d&apos;aucune maladie</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasDiseaseChecked}
                onChange={(e) => setHasDiseaseChecked(e.target.checked)}
                className="accent-slate-950"
              />
              <span>Je souffre de la (des) maladie(s) citée(s) ci-après :</span>
            </label>
          </div>
        </div>

        {/* Dotted lines */}
        <div className="space-y-3.5 mb-7">
          <input
            type="text"
            value={diseaseLine1}
            onChange={(e) => setDiseaseLine1(e.target.value)}
            aria-label="تفاصيل المرض 1"
            className="w-full border-b border-dotted border-slate-900 bg-transparent outline-none text-[12.5px] font-black text-slate-950 px-1"
          />
          <input
            type="text"
            value={diseaseLine2}
            onChange={(e) => setDiseaseLine2(e.target.value)}
            aria-label="تفاصيل المرض 2"
            className="w-full border-b border-dotted border-slate-900 bg-transparent outline-none text-[12.5px] font-black text-slate-950 px-1"
          />
          <input
            type="text"
            value={diseaseLine3}
            onChange={(e) => setDiseaseLine3(e.target.value)}
            aria-label="تفاصيل المرض 3"
            className="w-full border-b border-dotted border-slate-900 bg-transparent outline-none text-[12.5px] font-black text-slate-950 px-1"
          />
        </div>

        {/* Engagement */}
        <div className="grid grid-cols-2 gap-x-9 mb-8 text-[11.5px] font-bold text-slate-900">
          <div dir="rtl" className="text-right">
            من خلال هذا الالتزام، أحطت علماً بالنتائج والمتابعات التي أتعرض لها في حالة الإدلاء بتصريحات كاذبة.
          </div>
          <div dir="ltr" className="text-left">
            Par le présent engagement, je prends connaissance des conséquences et poursuites auxquelles
            je m&apos;expose en cas de fausses déclarations.
          </div>
        </div>

        {/* Fait à / le (empty by default) */}
        <div className="grid grid-cols-2 gap-x-9 mb-10 font-bold">
          <div dir="rtl" className="flex items-baseline gap-2 text-right">
            <span className="whitespace-nowrap">حرر بـ</span>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="حرر بـ"
              className="w-32 border-b border-dotted border-slate-900 bg-transparent outline-none px-1 font-black text-slate-950"
            />
            <span className="whitespace-nowrap">في</span>
            <input
              type="text"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              aria-label="تاريخ التحرير"
              className="w-24 border-b border-dotted border-slate-900 bg-transparent outline-none px-1 text-center font-black text-slate-950"
            />
          </div>

          <div dir="ltr" className="flex items-baseline gap-2 text-left">
            <span className="whitespace-nowrap">Fait à</span>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="Fait à"
              className="w-32 border-b border-dotted border-slate-900 bg-transparent outline-none px-1 font-black text-slate-950"
            />
            <span className="whitespace-nowrap">, le</span>
            <input
              type="text"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              aria-label="Date"
              className="w-24 border-b border-dotted border-slate-900 bg-transparent outline-none px-1 text-center font-black text-slate-950"
            />
          </div>
        </div>

        {/* Signature */}
        <div className="flex justify-start mb-12">
          <div className="text-center space-y-1 pl-8">
            <div className="font-black text-[12.5px] text-slate-950" dir="ltr">Signature légalisée</div>
            <div className="font-black text-[12.5px] text-slate-950" dir="rtl">التوقيع مصادق عليه</div>
          </div>
        </div>
      </div>

      {/* Footnote */}
      <div className="flex justify-between text-[10.5px] font-bold text-slate-900 pt-4">
        <span dir="rtl">(1) يشطب على الإشارة غير المفيدة</span>
        <span dir="ltr">(1) Rayer la mention inutile</span>
      </div>
    </div>
  );

  return (
    <>
      <div className="fixed inset-0 z-[500] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white w-full max-w-[860px] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[95vh] flex flex-col">
          <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2" dir="rtl">
            <span className="text-sm font-black text-slate-950">
              تصريح بالشرف — {fullNameAr || 'مترشح'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Printer size={15} />
                <span>تحميل / طباعة PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-900 cursor-pointer"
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
          <div className="decl-print-portal">
            <div className="decl-print-page">{renderSheet()}</div>
          </div>,
          document.body
        )}

      <style jsx global>{`
        .decl-print-portal { display: none; }
        .decl-sheet,
        .decl-print-portal {
          font-family: "Cairo", "Tajawal", "Noto Sans Arabic", system-ui, -apple-system, "Segoe UI", sans-serif;
        }
        @media print {
          @page { size: A4 portrait; margin: 6mm; }
          html, body {
            background: #ffffff !important;
            color: #020617 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > *:not(.decl-print-portal) { display: none !important; }
          .decl-print-portal {
            display: block !important;
            position: static !important;
            width: 100% !important;
          }
          .decl-print-page, .decl-sheet {
            width: 198mm !important;
            min-height: 280mm !important;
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