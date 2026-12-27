'use client';

interface Page4ConclusionsProps {
  conclusion: 'none' | 'apte' | 'restricted';
  setConclusion: (v: 'none' | 'apte' | 'restricted') => void;
  apteCats: string;
  setApteCats: (v: string) => void;
  restrictedCats: string;
  setRestrictedCats: (v: string) => void;
  restriction1: string;
  setRestriction1: (v: string) => void;
  restriction2: string;
  setRestriction2: (v: string) => void;
  restriction3: string;
  setRestriction3: (v: string) => void;
  faitCity: string;
  setFaitCity: (v: string) => void;
  faitDate: string;
  setFaitDate: (v: string) => void;
  doctorSign: string;
  setDoctorSign: (v: string) => void;
}

export function Page4Conclusions({
  conclusion,
  setConclusion,
  apteCats,
  setApteCats,
  restrictedCats,
  setRestrictedCats,
  restriction1,
  setRestriction1,
  restriction2,
  setRestriction2,
  restriction3,
  setRestriction3,
  faitCity,
  setFaitCity,
  faitDate,
  setFaitDate,
  doctorSign,
  setDoctorSign,
}: Page4ConclusionsProps) {
  return (
    <div
      className="dossier-page4 w-full max-w-[620px] mx-auto text-[11.5px] leading-[1.58] text-black font-bold pt-6 space-y-5"
      style={{
        fontFamily: '"Cairo", "Tajawal", "Noto Sans Arabic", system-ui, -apple-system, "Segoe UI", sans-serif',
      }}
    >
      <div className="space-y-1">
        <div className="font-black text-[12.5px]">CONCLUSIONS MEDICALES</div>
        <div className="text-[10.5px] font-bold leading-snug">
          (Se référer à la liste des affections incompatibles avec l&apos;obtention du permis de conduire et décider en conséquence en cochant une des cases ci-après)
        </div>
      </div>

      <div className="space-y-3.5">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={conclusion === 'apte'}
            onChange={() => setConclusion(conclusion === 'apte' ? 'none' : 'apte')}
            className="mt-1 accent-black"
          />
          <span className="flex-1">
            <strong className="font-black">APTE</strong> sans restrictions à la conduite d&apos;un véhicule à moteur de la ou des catégories demandées suivantes :
            <input
              type="text"
              value={apteCats}
              onChange={(e) => setApteCats(e.target.value)}
              aria-label="Catégories aptes sans restrictions"
              className="w-full border-b border-dotted border-black bg-transparent outline-none px-1 mt-1.5 font-black text-black"
            />
          </span>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={conclusion === 'restricted'}
            onChange={() => setConclusion(conclusion === 'restricted' ? 'none' : 'restricted')}
            className="mt-1 accent-black"
          />
          <span className="flex-1">
            <strong className="font-black">APTE</strong> à la conduite d&apos;un véhicule à moteur de la ou des catégories demandées suivantes :
            <input
              type="text"
              value={restrictedCats}
              onChange={(e) => setRestrictedCats(e.target.value)}
              aria-label="Catégories aptes avec restrictions"
              className="w-full border-b border-dotted border-black bg-transparent outline-none px-1 mt-1.5 font-black text-black"
            />
          </span>
        </label>

        <div className="pl-7 space-y-2">
          <div className="font-black underline">
            avec les restrictions ou conditions{' '}
            <span className="font-bold no-underline">
              (limitation de la durée, appareillage ou aménagements) :
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-black">*</span>
            <input
              type="text"
              value={restriction1}
              onChange={(e) => setRestriction1(e.target.value)}
              aria-label="Restriction 1"
              className="flex-1 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-black">*</span>
            <input
              type="text"
              value={restriction2}
              onChange={(e) => setRestriction2(e.target.value)}
              aria-label="Restriction 2"
              className="flex-1 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>
          <div className="flex items-baseline gap-2">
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

      <div className="pt-8 space-y-4">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-black">Fait à</span>
          <input
            type="text"
            value={faitCity}
            onChange={(e) => setFaitCity(e.target.value)}
            aria-label="Fait à"
            className="w-40 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
          />
          <span className="font-black">, le</span>
          <input
            type="text"
            value={faitDate}
            onChange={(e) => setFaitDate(e.target.value)}
            aria-label="Date"
            className="w-44 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
          />
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-4 pt-2">
          <div className="flex items-baseline gap-1.5">
            <span className="font-black">Médecin signataire :</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-black">Dr</span>
            <input
              type="text"
              value={doctorSign}
              onChange={(e) => setDoctorSign(e.target.value)}
              aria-label="Dr signataire"
              className="w-56 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
            />
          </div>
        </div>

        <div className="text-right pr-10 pt-2 text-[11px] font-black">
          Signature et cachet
        </div>
      </div>
    </div>
  );
}