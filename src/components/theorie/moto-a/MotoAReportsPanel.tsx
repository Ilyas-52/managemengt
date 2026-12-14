'use client';

import { useMemo } from 'react';
import MotoAWeeklyTranchesReport from './MotoAWeeklyTranchesReport';
import MotoAWeeklyMedicalTimbreReport from './MotoAWeeklyMedicalTimbreReport';
import MotoAMonthlyExamSchedule from './MotoAMonthlyExamSchedule';
import MotoAExamResultsButton from './MotoAExamResultsExport';

interface MotoAReportsPanelProps {
  students: any[];
  examResults?: any[];
  agenceName?: string;
  selectedDate: Date;
}

export default function MotoAReportsPanel({
  students,
  examResults = [],
  agenceName = '',
  selectedDate,
}: MotoAReportsPanelProps) {
  const isTazaghine = useMemo(() => {
    const normalized = String(agenceName || '').trim().toLowerCase();
    return normalized === 'tazaghine' || String(agenceName || '').includes('تازغين');
  }, [agenceName]);

  const motoAStudents = useMemo(() => {
    return (students || []).filter((s) => {
      const sType = String(s?.license_type || s?.licenseType || '').trim().toUpperCase();
      return sType === 'A';
    });
  }, [students]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="text-sm font-bold text-slate-800">تقرير الدراجات (Permis A)</h2>
        <span className="text-xs text-slate-500">{agenceName || 'الوكالة'}</span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <MotoAWeeklyTranchesReport
          students={motoAStudents}
          agenceName={agenceName}
          selectedDate={selectedDate}
        />

        <MotoAWeeklyMedicalTimbreReport
          students={motoAStudents}
          agenceName={agenceName}
          selectedDate={selectedDate}
        />

        {isTazaghine && (
          <>
            <MotoAMonthlyExamSchedule
              students={students}
              agenceName={agenceName}
              selectedDate={selectedDate}
            />

            <MotoAExamResultsButton
              students={students}
              examResults={examResults}
              agenceName={agenceName}
              selectedDate={selectedDate}
              isTazaghineManager={isTazaghine}
            />
          </>
        )}
      </div>
    </div>
  );
}