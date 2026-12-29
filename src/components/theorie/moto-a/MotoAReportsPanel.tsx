'use client';

import { useMemo } from 'react';
import MotoAWeeklyTranchesReport from './MotoAWeeklyTranchesReport';
import MotoAWeeklyMedicalTimbreReport from './MotoAWeeklyMedicalTimbreReport';
import MotoAMonthlyExamSchedule from './MotoAMonthlyExamSchedule';
import MotoAExamResultsButton from './MotoAExamResultsExport';

interface MotoAReportsPanelProps {
  students: any[];
  examResults?: any[];
  agenceId?: string;
  agenceName?: string;
  selectedDate: Date;
}

function normalizeAgencyText(val?: string | null) {
  return String(val || '').trim().toLowerCase();
}

export default function MotoAReportsPanel({
  students,
  examResults = [],
  agenceId = '',
  agenceName = '',
  selectedDate,
}: MotoAReportsPanelProps) {
  const isTazaghine = useMemo(() => {
    const normalized = normalizeAgencyText(agenceName);
    return normalized === 'tazaghine' || String(agenceName || '').includes('تازغين');
  }, [agenceName]);

  const ownAgencyMotoAStudents = useMemo(() => {
    const normalizedAgency = normalizeAgencyText(agenceName);
    const targetAgencyId = String(agenceId || '').trim();

    const motoOnly = (students || []).filter((s) => {
      const sType = String(s?.license_type || s?.licenseType || '').trim().toUpperCase();
      return sType === 'A';
    });

    const hasAgencyMetadata = motoOnly.some(
      (s) => s?.agence_id || s?.agenceId || s?.agence_name || s?.agency
    );

    if (!hasAgencyMetadata || (!targetAgencyId && !normalizedAgency)) {
      return motoOnly;
    }

    return motoOnly.filter((s) => {
      const rowAgencyId = String(s?.agence_id || s?.agenceId || '').trim();
      if (targetAgencyId && rowAgencyId) {
        return rowAgencyId === targetAgencyId;
      }

      const rowAgencyName = normalizeAgencyText(s?.agence_name || s?.agency);
      if (!rowAgencyName) return false;
      return (
        rowAgencyName === normalizedAgency ||
        (isTazaghine && (rowAgencyName.includes('tazaghine') || rowAgencyName.includes('تازغين')))
      );
    });
  }, [students, agenceId, agenceName, isTazaghine]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="text-sm font-bold text-slate-800">تقرير الدراجات (Permis A)</h2>
        <span className="text-xs text-slate-500">{agenceName || 'الوكالة'}</span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <MotoAWeeklyTranchesReport
          students={ownAgencyMotoAStudents}
          agenceName={agenceName}
          selectedDate={selectedDate}
        />

        <MotoAWeeklyMedicalTimbreReport
          students={ownAgencyMotoAStudents}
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