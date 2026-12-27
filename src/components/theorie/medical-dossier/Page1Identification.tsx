'use client';

interface Page1IdentificationProps {
  orderNum: string;
  setOrderNum: (v: string) => void;
  orderYear: string;
  setOrderYear: (v: string) => void;
  lastNameFr: string;
  firstNameFr: string;
  sex: 'M' | 'F' | '';
  setSex: (v: 'M' | 'F' | '') => void;
  birthDate: string;
  address: string;
  setAddress: (v: string) => void;
  profession: string;
  setProfession: (v: string) => void;
  cin: string;
  selectedCategories: string[];
  toggleCategory: (code: string) => void;
  examDate: string;
  setExamDate: (v: string) => void;
  weightKg: string;
  setWeightKg: (v: string) => void;
  heightCm: string;
  setHeightCm: (v: string) => void;
  anamnesisNotes: string;
  setAnamnesisNotes: (v: string) => void;
}

export function Page1Identification({
  orderNum,
  setOrderNum,
  orderYear,
  setOrderYear,
  lastNameFr,
  firstNameFr,
  sex,
  setSex,
  birthDate,
  address,
  setAddress,
  profession,
  setProfession,
  cin,
  selectedCategories,
  toggleCategory,
  examDate,
  setExamDate,
  weightKg,
  setWeightKg,
  heightCm,
  setHeightCm,
  anamnesisNotes,
  setAnamnesisNotes,
}: Page1IdentificationProps) {
  const anamnesisLines = anamnesisNotes.split('\n');

  const handleLineChange = (idx: number, val: string) => {
    const next = [...anamnesisLines];
    while (next.length < 4) next.push('');
    next[idx] = val;
    setAnamnesisNotes(next.slice(0, 4).join('\n'));
  };

  return (
    <div
      className="dossier-page1 text-[11.5px] leading-[1.52] text-black font-bold"
      style={{
        fontFamily: '"Cairo", "Tajawal", "Noto Sans Arabic", system-ui, -apple-system, "Segoe UI", sans-serif',
      }}
    >
      {/* Header Box */}
      <div className="grid grid-cols-[1fr_170px] border border-black mb-4">
        <div className="px-3 py-2 text-center font-black underline underline-offset-2 text-[12px] flex items-center justify-center">
          DOSSIER MEDICAL DES CANDIDATS POUR L&apos;OBTENTION,
          <br />
          L&apos;EXTENSION OU LE MAINTIEN DU PERMIS DE CONDUIRE
        </div>
        <div className="border-l border-black px-2 py-2 flex flex-col justify-between text-[10.5px] font-black">
          <div>N° d&apos;ordre / an</div>
          <div className="flex items-center gap-1 pt-2">
            <input
              type="text"
              value={orderNum}
              onChange={(e) => setOrderNum(e.target.value)}
              aria-label="N° d'ordre"
              className="w-14 border-b border-dotted border-black bg-transparent outline-none text-center font-black text-black"
            />
            <span>/</span>
            <input
              type="text"
              value={orderYear}
              onChange={(e) => setOrderYear(e.target.value)}
              aria-label="Année"
              className="w-16 border-b border-dotted border-black bg-transparent outline-none text-center font-black text-black"
            />
          </div>
        </div>
      </div>

      {/* Identification */}
      <div className="font-black text-[12px] mb-2">IDENTIFICATION</div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 mb-3 font-bold">
        <div className="flex items-baseline gap-1.5">
          <span className="whitespace-nowrap font-black">Nom :</span>
          <span className="flex-1 border-b border-dotted border-black px-1 font-black min-h-[16px]">
            {lastNameFr}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="whitespace-nowrap font-black">Prénom :</span>
          <span className="flex-1 border-b border-dotted border-black px-1 font-black min-h-[16px]">
            {firstNameFr}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="whitespace-nowrap font-black">Sexe :</span>
          <label className="inline-flex items-center gap-1 cursor-pointer font-bold">
            <input
              type="checkbox"
              checked={sex === 'F'}
              onChange={() => setSex(sex === 'F' ? '' : 'F')}
              className="accent-black"
            />
            <span>Féminin</span>
          </label>
          <label className="inline-flex items-center gap-1 cursor-pointer font-bold">
            <input
              type="checkbox"
              checked={sex === 'M'}
              onChange={() => setSex(sex === 'M' ? '' : 'M')}
              className="accent-black"
            />
            <span>Masculin</span>
          </label>
        </div>

        <div className="flex items-baseline gap-1.5">
          <span className="whitespace-nowrap font-black">Date de naissance :</span>
          <span className="flex-1 border-b border-dotted border-black px-1 font-black min-h-[16px]">
            {birthDate}
          </span>
        </div>

        <div className="col-span-2 flex items-baseline gap-1.5">
          <span className="whitespace-nowrap font-black">Adresse :</span>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            aria-label="Adresse"
            className="flex-1 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
          />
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
          <span className="whitespace-nowrap font-black">N° CNIE :</span>
          <span className="flex-1 border-b border-dotted border-black px-1 font-black uppercase min-h-[16px]">
            {cin}
          </span>
        </div>
      </div>

      {/* Category Table (unchecked by default) */}
      <div className="text-center mb-1.5 text-[11px] font-bold">
        <span className="font-black underline">Catégorie de permis de conduire visée :</span>{' '}
        <span>(cocher la catégorie)</span>
      </div>

      <table className="w-full max-w-[490px] mx-auto border-collapse border border-black text-[11px] font-black mb-4">
        <thead>
          <tr>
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

      {/* Examen Medical */}
      <div className="font-black text-[12px] mb-1.5">EXAMEN MEDICAL</div>

      <div className="flex flex-wrap items-baseline gap-4 mb-1.5 text-[11px] font-bold">
        <div className="flex items-baseline gap-1">
          <span className="font-black">Date de l&apos;examen :</span>
          <input
            type="text"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            aria-label="Date de l'examen"
            className="w-40 border-b border-dotted border-black bg-transparent outline-none px-1 font-black text-black"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-6 mb-2.5 text-[11px] font-bold">
        <div className="flex items-baseline gap-1">
          <span className="font-black">Poids :</span>
          <input
            type="text"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            aria-label="Poids"
            className="w-20 border-b border-dotted border-black bg-transparent outline-none px-1 text-center font-black text-black"
          />
          <span className="font-black">Kg</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="font-black">Taille :</span>
          <input
            type="text"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            aria-label="Taille"
            className="w-20 border-b border-dotted border-black bg-transparent outline-none px-1 text-center font-black text-black"
          />
          <span className="font-black">cm</span>
        </div>
      </div>

      <div className="space-y-1 text-[11px] font-bold mb-2">
        <div className="font-black">1- Examen général :</div>
        <div className="pl-4">- Etat général</div>
        <div className="pl-4">- Aspect morphologique : marche, ballottement des membres supérieurs</div>
      </div>

      <div className="space-y-1 text-[11px] font-bold">
        <div className="font-black">2- Anamnèse :</div>
        <div className="pl-2">A la recherche de notion de :</div>
        <ul className="list-disc pl-8 space-y-0.5 text-[10.5px] font-bold">
          <li>Vertiges, épilepsie, céphalées, bourdonnements d&apos;oreille,</li>
          <li>Problème auditif,</li>
          <li>Troubles de la vision,</li>
          <li>Angor, dyspnée, notion de crise d&apos;asthme,</li>
          <li>Antécédents psychiatriques, insomnie, anorexie,</li>
          <li>Antécédents de traumatismes, traumatismes crâniens,</li>
          <li>Polyurie, polydipsie ... etc.</li>
        </ul>

        <div className="mt-3 space-y-4">
          {[0, 1, 2, 3].map((idx) => (
            <input
              key={idx}
              type="text"
              value={anamnesisLines[idx] ?? ''}
              onChange={(e) => handleLineChange(idx, e.target.value)}
              aria-label={`Ligne anamnèse ${idx + 1}`}
              className="w-full border-b border-dotted border-black bg-transparent outline-none px-1 h-5 text-[11px] font-black text-black"
            />
          ))}
        </div>
      </div>
    </div>
  );
}