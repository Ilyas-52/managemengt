'use client';

const DottedBlock = () => (
  <div className="space-y-2.5 py-1">
    <div className="border-b border-dotted border-black h-3.5 w-full" />
    <div className="border-b border-dotted border-black h-3.5 w-full" />
    <div className="border-b border-dotted border-black h-3.5 w-full" />
  </div>
);

export function Page3Specialist() {
  return (
    <div className="w-full max-w-[600px] mx-auto text-[10.5px] leading-[1.45] text-black space-y-6 py-4">
      <div>
        <div className="font-black text-[11px] mb-2">AVIS MEDICAL SPECIALISE</div>
        <table className="w-full border-collapse border border-black text-[10px]">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1.5 text-center font-bold w-[30%]">
                Avis demandé
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-bold w-[28%]">
                Résultats
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-bold w-[42%]">
                Observations
              </th>
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2].map((row) => (
              <tr key={row}>
                <td className="border border-black px-2 py-2 align-top">
                  <DottedBlock />
                </td>
                <td className="border border-black px-2 py-2 align-top">
                  <DottedBlock />
                </td>
                <td className="border border-black px-2 py-2 align-top">
                  <DottedBlock />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <div className="font-black text-[11px] mb-2">EXAMENS COMPLEMENTAIRES DEMANDES</div>
        <table className="w-full border-collapse border border-black text-[10px]">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1.5 text-center font-bold w-[30%]">
                Examen demandé
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-bold w-[28%]">
                Résultats
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-bold w-[42%]">
                Observations
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-2 align-top">
                <DottedBlock />
              </td>
              <td className="border border-black px-2 py-2 align-top">
                <DottedBlock />
              </td>
              <td className="border border-black px-2 py-2 align-top">
                <DottedBlock />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}