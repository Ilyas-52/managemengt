'use client';

interface Page2ExamsProps {
  odFar: string;
  setOdFar: (v: string) => void;
  ogFar: string;
  setOgFar: (v: string) => void;
  odNear: string;
  setOdNear: (v: string) => void;
  ogNear: string;
  setOgNear: (v: string) => void;
}

const DottedLine = () => (
  <div className="border-b border-dotted border-black h-4 w-full" />
);

const DottedCell = () => (
  <div className="px-1.5 py-2 space-y-3">
    <DottedLine />
    <DottedLine />
  </div>
);

export function Page2Exams({
  odFar,
  setOdFar,
  ogFar,
  setOgFar,
  odNear,
  setOdNear,
  ogNear,
  setOgNear,
}: Page2ExamsProps) {
  return (
    <div className="text-[10.5px] leading-[1.42] text-black space-y-3.5">
      {/* 3- Examen ophtalmologique */}
      <div>
        <div className="font-black text-[11px] mb-1">3- Examen ophtalmologique :</div>
        <table className="w-full border-collapse border border-black text-[10px] mb-1.5">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1 text-center font-bold w-[24%]">Examen</th>
              <th className="border border-black px-2 py-1 text-center font-bold w-[24%]">Résultats</th>
              <th className="border border-black px-2 py-1 text-center font-bold w-[52%]">Observations</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">Clinique</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">Vision des couleurs</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
          </tbody>
        </table>

        <div className="text-[10px] space-y-1 pl-2">
          <div className="font-medium">Acuité visuelle avec correction :</div>
          <div className="flex flex-wrap items-center gap-2 pl-4">
            <span>- De loin : OD</span>
            <input
              type="text"
              value={odFar}
              onChange={(e) => setOdFar(e.target.value)}
              aria-label="Acuité de loin OD"
              className="w-12 border-b border-dotted border-black bg-transparent outline-none text-center font-semibold"
            />
            <span>/10 et OG</span>
            <input
              type="text"
              value={ogFar}
              onChange={(e) => setOgFar(e.target.value)}
              aria-label="Acuité de loin OG"
              className="w-12 border-b border-dotted border-black bg-transparent outline-none text-center font-semibold"
            />
            <span>/10</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-4">
            <span>- De près : OD</span>
            <input
              type="text"
              value={odNear}
              onChange={(e) => setOdNear(e.target.value)}
              aria-label="Acuité de près OD"
              className="w-12 border-b border-dotted border-black bg-transparent outline-none text-center font-semibold"
            />
            <span>/10 et OG</span>
            <input
              type="text"
              value={ogNear}
              onChange={(e) => setOgNear(e.target.value)}
              aria-label="Acuité de près OG"
              className="w-12 border-b border-dotted border-black bg-transparent outline-none text-center font-semibold"
            />
            <span>/10</span>
          </div>
        </div>
      </div>

      {/* 4- Examen auditif */}
      <div>
        <div className="font-black text-[11px] mb-1">4- Examen auditif :</div>
        <table className="w-full border-collapse border border-black text-[10px] mb-1">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1 text-center font-bold w-[24%]">Examen</th>
              <th className="border border-black px-2 py-1 text-center font-bold w-[24%]">Résultats</th>
              <th className="border border-black px-2 py-1 text-center font-bold w-[52%]">Observations</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">Acuité auditive</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">Clinique</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
          </tbody>
        </table>
        <div className="text-[9.5px] italic">
          Audition : voix chuchotée au-delà de 1 mètre, voix haute à 5 mètres en cachant la bouche pour éviter la lecture sur les lèvres.
        </div>
      </div>

      {/* 5- Auscultation cardio-respiratoire */}
      <div>
        <div className="font-black text-[11px] mb-1">5- Auscultation cardio-respiratoire :</div>
        <table className="w-full border-collapse border border-black text-[10px]">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1 text-center font-bold w-[24%]">Examen</th>
              <th className="border border-black px-2 py-1 text-center font-bold w-[24%]">Résultats</th>
              <th className="border border-black px-2 py-1 text-center font-bold w-[52%]">Observations</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">Auscultation</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">TA</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">Pouls</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 6- Examen de locomotion */}
      <div>
        <div className="font-black text-[11px] mb-1">
          6- Examen de locomotion (membres supérieurs et inférieurs) :
        </div>
        <table className="w-full border-collapse border border-black text-[10px]">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1 text-center font-bold w-[24%]">Examen</th>
              <th className="border border-black px-2 py-1 text-center font-bold w-[24%]">Résultats</th>
              <th className="border border-black px-2 py-1 text-center font-bold w-[52%]">Observations</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">Membres supérieurs</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
            <tr>
              <td className="border border-black px-2 py-2 font-medium align-middle">Membres inférieurs</td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
              <td className="border border-black p-1">
                <DottedCell />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}