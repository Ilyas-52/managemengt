'use client';

import dynamic from 'next/dynamic';
import { Printer } from 'lucide-react';

const PdfButton = dynamic(() => import('@/components/theorie/prints/trancheButton'), { ssr: false });
const MedicalTimbreButton = dynamic(
  () => import('@/components/theorie/prints/MedicalTimbreButton'),
  { ssr: false }
);
const ExamScheduleButton = dynamic(
  () => import('@/components/theorie/prints/ExamScheduleButton'),
  { ssr: false }
);

interface TheoryReportsPanelProps {
  students: any[];
  agenceName: string;
  selectedDate: Date;
  onOpenResultsModal: () => void;
}

export function TheoryReportsPanel({
  students,
  agenceName,
  selectedDate,
  onOpenResultsModal,
}: TheoryReportsPanelProps) {
  return (
    <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div>
        <h2 className="text-lg font-black text-slate-900">التقارير</h2>
        <p className="text-xs font-bold text-slate-400">
          الدفعات الأسبوعية، الطابع والفحص الطبي، مواعيد الشهر، واستخراج النتائج.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <PdfButton students={students} agenceName={agenceName} selectedDate={selectedDate} />
        <MedicalTimbreButton students={students} agenceName={agenceName} selectedDate={selectedDate} />
        <ExamScheduleButton students={students} agenceName={agenceName} selectedDate={selectedDate} />
        <button
          type="button"
          onClick={onOpenResultsModal}
          className="w-full bg-slate-900 text-white h-[45px] px-4 rounded-xl text-[10px] font-black flex items-center justify-center gap-2 hover:bg-slate-800"
        >
          <Printer size={14} /> استخراج النتائج (PDF)
        </button>
      </div>
    </div>
  );
}