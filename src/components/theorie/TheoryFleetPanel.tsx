'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';

const VEHICLES = ['Peugeot', 'Dacia', 'Clio', 'Opel', 'Mercedes 250'];
const todayIso = () => new Date().toISOString().slice(0, 10);
const nowTime = () => new Date().toTimeString().slice(0, 5);

export function TheoryFleetPanel() {
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [form, setForm] = useState({
    action_type: 'handover' as 'handover' | 'return',
    vehicle_name: 'Peugeot',
    counterparty_name: '',
    log_date: todayIso(),
    log_time: nowTime(),
    km_reading: '',
    fuel_expenses: '',
  });

  const uploadImages = async (actionType: 'handover' | 'return') => {
    const urls: string[] = [];
    for (const file of images) {
      const path = `fleet/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from('fleet-images').upload(path, file);
      if (!error) {
        const { data } = supabase.storage.from('fleet-images').getPublicUrl(path);
        if (data?.publicUrl) {
          urls.push(JSON.stringify({ type: actionType, url: data.publicUrl }));
        }
      }
    }
    return urls;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const urls = await uploadImages(form.action_type);

      if (form.action_type === 'handover') {
        const { error } = await supabase.from('fleet_operations').insert([
          {
            action_type: 'handover',
            vehicle_name: form.vehicle_name,
            counterparty_name: form.counterparty_name,
            log_date: form.log_date,
            log_time: form.log_time,
            km_reading: Number(form.km_reading) || 0,
            images_urls: urls,
            status: 'open',
          },
        ]);
        if (error) throw error;
      } else {
        const { data: rows, error: fetchError } = await supabase
          .from('fleet_operations')
          .select('*')
          .eq('vehicle_name', form.vehicle_name)
          .eq('status', 'open')
          .order('created_at', { ascending: false })
          .limit(1);

        if (fetchError) throw fetchError;
        const openRow = rows?.[0];
        if (!openRow) throw new Error('لا يوجد تسليم مفتوح لهذه السيارة');

        const kmReturn = Number(form.km_reading) || 0;
        const kmStart = Number(openRow.km_reading) || 0;

        const { error: updateError } = await supabase
          .from('fleet_operations')
          .update({
            log_date_return: form.log_date,
            log_time_return: form.log_time,
            km_reading_return: kmReturn,
            fuel_expenses: Number(form.fuel_expenses) || 0,
            images_urls: [...(openRow.images_urls || []), ...urls],
            distance_traveled: Math.max(0, kmReturn - kmStart),
            status: 'closed',
          })
          .eq('id', openRow.id);

        if (updateError) throw updateError;
      }

      alert('✅ تم تسجيل العملية بنجاح');
      setImages([]);
      setForm((f) => ({
        ...f,
        counterparty_name: '',
        km_reading: '',
        fuel_expenses: '',
        log_date: todayIso(),
        log_time: nowTime(),
      }));
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
      <h2 className="text-lg font-black text-slate-900">📋 تسليم أو إرجاع سيارة</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex bg-slate-100 p-1 rounded-xl">
          {(['handover', 'return'] as const).map((act) => (
            <button
              key={act}
              type="button"
              onClick={() => {
                setForm((f) => ({ ...f, action_type: act }));
                setImages([]);
              }}
              className={`flex-1 py-2 text-xs font-black rounded-lg ${
                form.action_type === act ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              {act === 'handover' ? '📥 تسليم' : '📤 إرجاع'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={form.vehicle_name}
            onChange={(e) => setForm((f) => ({ ...f, vehicle_name: e.target.value }))}
            className="bg-slate-50 border rounded-xl px-3 py-2 text-sm font-bold"
          >
            {VEHICLES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          <input
            required
            placeholder="الطرف المستلم"
            value={form.counterparty_name}
            onChange={(e) => setForm((f) => ({ ...f, counterparty_name: e.target.value }))}
            className="bg-slate-50 border rounded-xl px-3 py-2 text-sm font-bold"
          />

          <input
            type="date"
            required
            value={form.log_date}
            onChange={(e) => setForm((f) => ({ ...f, log_date: e.target.value }))}
            className="bg-slate-50 border rounded-xl px-3 py-2 text-sm font-bold"
          />

          <input
            type="time"
            required
            value={form.log_time}
            onChange={(e) => setForm((f) => ({ ...f, log_time: e.target.value }))}
            className="bg-slate-50 border rounded-xl px-3 py-2 text-sm font-bold"
          />

          <input
            type="number"
            required
            placeholder="KM"
            value={form.km_reading}
            onChange={(e) => setForm((f) => ({ ...f, km_reading: e.target.value }))}
            className="sm:col-span-2 bg-slate-50 border rounded-xl px-3 py-2 text-sm font-bold"
          />

          {form.action_type === 'return' && (
            <input
              type="number"
              required
              placeholder="مصاريف الوقود (DH)"
              value={form.fuel_expenses}
              onChange={(e) => setForm((f) => ({ ...f, fuel_expenses: e.target.value }))}
              className="sm:col-span-2 bg-slate-50 border rounded-xl px-3 py-2 text-sm font-bold"
            />
          )}

          <input
            type="file"
            multiple
            accept="image/*"
            onChange={(e) =>
              e.target.files && setImages((prev) => [...prev, ...Array.from(e.target.files!)])
            }
            className="sm:col-span-2 bg-slate-50 border rounded-xl px-3 py-2 text-xs font-bold"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-slate-900 text-white rounded-xl py-3 text-sm font-black"
        >
          {loading ? 'جاري الحفظ...' : '✅ تأكيد العملية'}
        </button>
      </form>
    </div>
  );
}