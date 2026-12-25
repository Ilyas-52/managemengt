import React, { useState } from 'react';
import { X, Upload, Car, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { safeFileName } from '../core/security';

export interface FleetVehicleItem {
  id: string;
  name?: string;
  plate?: string;
  status?: string;
}

interface FleetModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicles: FleetVehicleItem[];
  agenceId?: string;
  onSuccess?: () => void;
}

export const FleetModal: React.FC<FleetModalProps> = ({
  isOpen,
  onClose,
  vehicles,
  agenceId,
  onSuccess,
}) => {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(vehicles[0]?.id || '');
  const [actionType, setActionType] = useState<'checkout' | 'return'>('checkout');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    setFiles(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicleId) {
      setErrorMsg('اختر السيارة أولاً.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);

    try {
      const uploadedPaths: string[] = [];

      for (const file of files) {
        const cleanName = safeFileName(file.name);
        const path = `fleet/${agenceId || 'default'}/${selectedVehicleId}/${Date.now()}_${cleanName}`;
        const { error: uploadError } = await supabase.storage
          .from('fleet-photos')
          .upload(path, file, { upsert: false });

        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
      }

      const nextStatus = actionType === 'checkout' ? 'in_use' : 'available';
      const { error: updateError } = await supabase
        .from('fleet_vehicles')
        .update({
          status: nextStatus,
          last_notes: notes.trim() || null,
          last_photos: uploadedPaths.length > 0 ? uploadedPaths : undefined,
        })
        .eq('id', selectedVehicleId);

      if (updateError) throw updateError;

      setNotes('');
      setFiles([]);
      onSuccess?.();
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'وقع خطأ أثناء الحفظ.';
      setErrorMsg(message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <Car className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-900">تسليم / إرجاع سيارة</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">العملية</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActionType('checkout')}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  actionType === 'checkout'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                تسليم (خروج)
              </button>
              <button
                type="button"
                onClick={() => setActionType('return')}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  actionType === 'return'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                إرجاع (دخول)
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">السيارة</label>
            <select
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name || 'سيارة'} {v.plate ? `(${v.plate})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">صور الحالة</label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600 hover:bg-slate-50">
              <Upload className="h-4 w-4" />
              <span>{files.length > 0 ? `${files.length} ملف مختار` : 'اختر صور السيارة'}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">ملاحظات</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="حالة الهيكل، الوقود، أو أي ملاحظة..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {errorMsg && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorMsg}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {uploading ? 'جاري الرفع...' : 'تأكيد'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
