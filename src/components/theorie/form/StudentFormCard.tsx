import React from 'react';
import type { CandidateCardData, TheoryFormData } from '../core/types';
import { buildCandidateCardPayload } from '../core/sync';

interface StudentFormCardProps {
  formData: TheoryFormData;
  agenceName: string;
  onChange: (patch: Partial<TheoryFormData>) => void;
  onPreviewCard?: (card: CandidateCardData) => void;
}

export const StudentFormCard: React.FC<StudentFormCardProps> = ({
  formData,
  agenceName,
  onChange,
  onPreviewCard,
}) => {
  const handleSyncPreview = () => {
    const payload = buildCandidateCardPayload(formData, agenceName);
    onChange({
      dossierNumber: payload.dossierNumber,
      webReference: payload.webReference,
      nationalRegisterNumber: payload.nationalRegisterNumber,
      declarationNumber: payload.declarationNumber,
      contractRef: payload.contractRef,
      trainingCertificateNumber: payload.trainingCertificateNumber,
    });
    onPreviewCard?.(payload);
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">معلومات الملف والبطاقة</h3>
          <p className="text-xs text-slate-500">مزامنة المراجع والوثائق مع `candidate_card`</p>
        </div>
        <button
          type="button"
          onClick={handleSyncPreview}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          توحيد المراجع
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">الاسم الشخصي</label>
          <input
            type="text"
            value={formData.firstName}
            onChange={(e) => onChange({ firstName: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">الاسم العائلي</label>
          <input
            type="text"
            value={formData.lastName}
            onChange={(e) => onChange({ lastName: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">رقم البطاقة (CIN)</label>
          <input
            type="text"
            value={formData.cin || ''}
            onChange={(e) => onChange({ cin: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">الهاتف</label>
          <input
            type="text"
            value={formData.phone || ''}
            onChange={(e) => onChange({ phone: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">رقم الملف / المرجع</label>
          <input
            type="text"
            value={formData.dossierNumber || ''}
            onChange={(e) => onChange({ dossierNumber: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">رقم التصريح / العقد</label>
          <input
            type="text"
            value={formData.declarationNumber || ''}
            onChange={(e) => onChange({ declarationNumber: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>
    </div>
  );
};
