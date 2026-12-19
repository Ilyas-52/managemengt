'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Agency, ExamResult } from '@/types/dashboard';
import { GraduationCap, Car, CheckCircle2, AlertCircle, Clock, Building2, Trash2, RotateCcw } from 'lucide-react';

export type HeavyExamCategoryFilter = 'A' | 'CDE';

interface ManagerHeavyExamsByAgencyProps {
  agencies: Agency[];
  searchTerm?: string;
  categoryFilter?: HeavyExamCategoryFilter;
}

interface HeavyCandidateRow {
  id: string;
  first_name: string;
  last_name: string;
  license_type: string;
  agence_id?: string | null;
  agence_name: string;
  exam_date: string | null;
  notes?: string | null;
  created_at?: string;
  theory_date: string;
  theory_result: 'admis' | 'echoue' | '';
  theory_result_2: 'admis' | 'echoue' | '';
  practical_date: string;
  practical_result: 'admis' | 'echoue' | '';
  practical_result_2: 'admis' | 'echoue' | '';
}

const STORAGE_KEY_PREFIX = 'manager_heavy_exams_dismissed_v1';

const parseExamNotes = (notes?: string | null, fallbackDate?: string | null) => {
  const base = {
    theory_date: fallbackDate ? String(fallbackDate).split('T')[0] : '',
    theory_result: '' as 'admis' | 'echoue' | '',
    theory_result_2: '' as 'admis' | 'echoue' | '',
    practical_date: '',
    practical_result: '' as 'admis' | 'echoue' | '',
    practical_result_2: '' as 'admis' | 'echoue' | '',
  };

  if (!notes) return base;
  const match = String(notes).match(/\[EXAM_DATA:({.*?})\]/);
  if (!match) return base;

  try {
    const parsed = JSON.parse(match[1]);
    return {
      theory_date: parsed?.theory_date || base.theory_date,
      theory_result: parsed?.theory_result === 'admis' || parsed?.theory_result === 'echoue' ? parsed.theory_result : '',
      theory_result_2: parsed?.theory_result_2 === 'admis' || parsed?.theory_result_2 === 'echoue' ? parsed.theory_result_2 : '',
      practical_date: parsed?.practical_date || '',
      practical_result: parsed?.practical_result === 'admis' || parsed?.practical_result === 'echoue' ? parsed.practical_result : '',
      practical_result_2: parsed?.practical_result_2 === 'admis' || parsed?.practical_result_2 === 'echoue' ? parsed.practical_result_2 : '',
    };
  } catch {
    return base;
  }
};

const normalizeAgencyKey = (val?: string | null) => {
  const s = String(val || '').trim().toLowerCase();
  if (!s) return '';
  if (s.includes('boudinar') || s.includes('بودينار')) return 'boudinar';
  if (s.includes('tazag') || s.includes('تازغين') || s.includes('تازاغين')) return 'tazaghine';
  if (s.includes('azghar') || s.includes('ازغار') || s.includes('أزغار')) return 'azghar';
  if (s.includes('krona') || s.includes('كرونا')) return 'krona';
  return s;
};

const formatAgencyLabel = (name: string) => {
  const key = normalizeAgencyKey(name);
  if (key === 'boudinar') return 'بودينار';
  if (key === 'tazaghine') return 'تازغين';
  if (key === 'azghar') return 'أزغار';
  if (key === 'krona') return 'كرونا';
  return String(name || '').trim() || 'وكالة';
};

const matchesCategoryFilter = (licenseRaw: unknown, categoryFilter: HeavyExamCategoryFilter): boolean => {
  const license = String(licenseRaw || '').trim().toUpperCase();
  if (categoryFilter === 'A') {
    return license === 'A';
  }
  return license === 'C' || license === 'D' || license === 'E';
};

const readDismissedFromStorage = (storageKey: string): string[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

const writeDismissedToStorage = (storageKey: string, ids: string[]) => {
  if (typeof window === 'undefined') return;
  try {
    if (ids.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(ids));
    }
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
};

export default function ManagerHeavyExamsByAgency({
  agencies,
  searchTerm = '',
  categoryFilter = 'CDE',
}: ManagerHeavyExamsByAgencyProps) {
  const [truckStudents, setTruckStudents] = useState<any[]>([]);
  const [examResults, setExamResults] = useState<ExamResult[]>([]);
  const [selectedAgencyId, setSelectedAgencyId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  // مسح محلي دائم عبر localStorage لهذه الصفحة فقط دون المساس بقاعدة البيانات أو أي صفحة أخرى
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [storageHydrated, setStorageHydrated] = useState<boolean>(false);

  const storageKey = useMemo(() => {
    return `${STORAGE_KEY_PREFIX}_${categoryFilter}_${selectedAgencyId || 'default'}`;
  }, [categoryFilter, selectedAgencyId]);

  useEffect(() => {
    setDismissedIds(readDismissedFromStorage(storageKey));
    setStorageHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!storageHydrated) return;
    writeDismissedToStorage(storageKey, dismissedIds);
  }, [dismissedIds, storageKey, storageHydrated]);

  const fourAgencies = useMemo(() => {
    const list = Array.isArray(agencies) ? agencies : [];
    const order = ['boudinar', 'tazaghine', 'azghar', 'krona'];
    const sorted = [...list].sort((a, b) => {
      const ia = order.indexOf(normalizeAgencyKey(a.name));
      const ib = order.indexOf(normalizeAgencyKey(b.name));
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return sorted.slice(0, 4);
  }, [agencies]);

  useEffect(() => {
    if (!selectedAgencyId && fourAgencies.length > 0) {
      const boudinar = fourAgencies.find((a) => normalizeAgencyKey(a.name) === 'boudinar');
      setSelectedAgencyId(String((boudinar || fourAgencies[0]).id));
    }
  }, [fourAgencies, selectedAgencyId]);

  const fetchAllAgencyHeavyExams = useCallback(async () => {
    try {
      setLoading(true);
      const [{ data: trucks, error: trErr }, { data: results, error: resErr }] = await Promise.all([
        supabase
          .from('truck_students')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('exam_results')
          .select('*'),
      ]);

      if (trErr) throw trErr;
      if (resErr) throw resErr;

      setTruckStudents(trucks || []);
      setExamResults((results || []) as ExamResult[]);
    } catch (err) {
      console.error('❌ Error loading heavy exams by agency:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllAgencyHeavyExams();

    const channel = supabase
      .channel('manager-heavy-exams-4-agencies')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'truck_students' }, () => {
        fetchAllAgencyHeavyExams();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exam_results' }, () => {
        fetchAllAgencyHeavyExams();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAllAgencyHeavyExams]);

  const agencyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    (agencies || []).forEach((a) => {
      map.set(String(a.id), formatAgencyLabel(a.name));
    });
    return map;
  }, [agencies]);

  const matchesAgency = useCallback(
    (studentRow: any, targetAgency?: Agency | null) => {
      if (!targetAgency) return false;
      const targetKey = normalizeAgencyKey(targetAgency.name);

      if (studentRow?.agence_id && String(studentRow.agence_id) === String(targetAgency.id)) {
        return true;
      }

      if (studentRow?.agence_id) {
        const linkedAgency = (agencies || []).find((a) => String(a.id) === String(studentRow.agence_id));
        if (linkedAgency && normalizeAgencyKey(linkedAgency.name) === targetKey) {
          return true;
        }
      }

      const rowKey = normalizeAgencyKey(studentRow?.agence_name || studentRow?.agency);
      return Boolean(rowKey) && rowKey === targetKey;
    },
    [agencies]
  );

  const handleDismissFromPage = (id: string) => {
    setDismissedIds((prev) => (prev.includes(String(id)) ? prev : [...prev, String(id)]));
  };

  const handleRestoreDismissed = () => {
    setDismissedIds([]);
  };

  const candidatesForSelectedAgency = useMemo((): HeavyCandidateRow[] => {
    if (!selectedAgencyId) return [];

    const selectedAgencyObj = fourAgencies.find((a) => String(a.id) === String(selectedAgencyId));
    const term = String(searchTerm || '').trim().toLowerCase();

    return (truckStudents || [])
      .filter((s) => {
        if (dismissedIds.includes(String(s?.id))) return false;
        if (!matchesCategoryFilter(s?.license_type, categoryFilter)) return false;

        const hasExamDate = Boolean(String(s?.exam_date || '').trim());
        if (!hasExamDate) return false;

        if (!matchesAgency(s, selectedAgencyObj)) return false;

        if (!term) return true;
        const fullName = `${s?.first_name || ''} ${s?.last_name || ''}`.toLowerCase();
        const license = String(s?.license_type || '').toLowerCase();
        return fullName.includes(term) || license.includes(term);
      })
      .map((s) => {
        const notesParsed = parseExamNotes(s?.notes, s?.exam_date);
        const fullName = `${s?.first_name || ''} ${s?.last_name || ''}`.replace(/\s+/g, ' ').trim().toLowerCase();

        const matchedRes: any = (examResults || []).find((r: any) => {
          const sameStudentId = s?.id && r?.student_id && String(r.student_id) === String(s.id);
          const rName = String(r?.student_name || r?.studentName || '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
          return sameStudentId || (fullName && rName === fullName);
        });

        const theory_result =
          matchedRes?.theory_result === 'admis' || matchedRes?.theory_result === 'echoue'
            ? matchedRes.theory_result
            : notesParsed.theory_result;

        const theory_result_2 =
          matchedRes?.theory_result_2 === 'admis' || matchedRes?.theory_result_2 === 'echoue'
            ? matchedRes.theory_result_2
            : notesParsed.theory_result_2;

        const practical_result =
          matchedRes?.practical_result === 'admis' || matchedRes?.practical_result === 'echoue'
            ? matchedRes.practical_result
            : notesParsed.practical_result;

        const practical_result_2 =
          matchedRes?.practical_result_2 === 'admis' || matchedRes?.practical_result_2 === 'echoue'
            ? matchedRes.practical_result_2
            : notesParsed.practical_result_2;

        const theory_date =
          (matchedRes?.exam_date ? String(matchedRes.exam_date).split('T')[0] : '') ||
          notesParsed.theory_date ||
          (s?.exam_date ? String(s.exam_date).split('T')[0] : '');

        const practical_date =
          (matchedRes?.practical_date ? String(matchedRes.practical_date).split('T')[0] : '') ||
          notesParsed.practical_date;

        const resolvedAgencyName =
          agencyNameMap.get(String(s?.agence_id)) ||
          formatAgencyLabel(s?.agence_name || s?.agency || selectedAgencyObj?.name || '');

        return {
          id: String(s.id),
          first_name: s.first_name || '',
          last_name: s.last_name || '',
          license_type: String(s.license_type || '').toUpperCase(),
          agence_id: s.agence_id,
          agence_name: resolvedAgencyName,
          exam_date: s.exam_date,
          notes: s.notes,
          created_at: s.created_at,
          theory_date,
          theory_result,
          theory_result_2,
          practical_date,
          practical_result,
          practical_result_2,
        };
      })
      .sort((a, b) => new Date(a.theory_date || a.exam_date || 0).getTime() - new Date(b.theory_date || b.exam_date || 0).getTime());
  }, [truckStudents, examResults, selectedAgencyId, fourAgencies, searchTerm, categoryFilter, agencyNameMap, matchesAgency, dismissedIds]);

  const countByAgency = useMemo(() => {
    const counts: Record<string, number> = {};
    fourAgencies.forEach((ag) => {
      const agStorageKey = `${STORAGE_KEY_PREFIX}_${categoryFilter}_${String(ag.id)}`;
      const agDismissed = String(ag.id) === String(selectedAgencyId)
        ? dismissedIds
        : readDismissedFromStorage(agStorageKey);

      counts[String(ag.id)] = (truckStudents || []).filter((s) => {
        if (agDismissed.includes(String(s?.id))) return false;
        if (!matchesCategoryFilter(s?.license_type, categoryFilter)) return false;
        const hasDate = Boolean(String(s?.exam_date || '').trim());
        if (!hasDate) return false;
        return matchesAgency(s, ag);
      }).length;
    });
    return counts;
  }, [fourAgencies, truckStudents, categoryFilter, matchesAgency, dismissedIds, selectedAgencyId]);

  const activeAgencyObj = fourAgencies.find((a) => String(a.id) === String(selectedAgencyId));
  const categoryTitle = categoryFilter === 'A' ? 'امتحانات الصنف A فقط' : 'امتحانات الأصناف C, D, E فقط';

  return (
    <div className="bg-white/90 backdrop-blur-md border border-slate-200 rounded-[35px] p-6 sm:p-8 shadow-xl space-y-6 text-right" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <span>🚛 {categoryTitle} — حسب الوكالات</span>
          </h2>
        </div>

        {dismissedIds.length > 0 && (
          <button
            type="button"
            onClick={handleRestoreDismissed}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black transition-all cursor-pointer self-start md:self-auto"
          >
            <RotateCcw size={14} />
            <span>إرجاع المحذوفين من هذه الصفحة ({dismissedIds.length})</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {fourAgencies.map((ag) => {
          const isSelected = String(ag.id) === String(selectedAgencyId);
          const count = countByAgency[String(ag.id)] ?? 0;
          return (
            <button
              key={ag.id}
              type="button"
              onClick={() => setSelectedAgencyId(String(ag.id))}
              className={`p-4 rounded-2xl border-2 transition-all flex items-center justify-between cursor-pointer ${
                isSelected
                  ? 'bg-[#0F5A3E] text-white border-[#0F5A3E] shadow-lg'
                  : 'bg-slate-50 text-slate-700 border-slate-200/70 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2 text-xs sm:text-sm font-black">
                <Building2 size={16} />
                <span>{formatAgencyLabel(ag.name)}</span>
              </span>
              <span
                className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                  isSelected ? 'bg-white text-[#0F5A3E]' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm font-black text-slate-400 animate-pulse">
          جاري تحميل امتحانات الوكالات...
        </div>
      ) : candidatesForSelectedAgency.length === 0 ? (
        <div className="py-16 flex flex-col items-center justify-center bg-slate-50 rounded-[30px] border-2 border-dashed border-slate-200 text-center px-4">
          <Clock size={36} className="text-slate-300 mb-3" />
          <p className="text-sm font-black text-slate-500">
            لا توجد امتحانات مبرمجة حالياً ({categoryFilter === 'A' ? 'صنف A فقط' : 'أصناف C, D, E فقط'}) لوكالة {activeAgencyObj ? formatAgencyLabel(activeAgencyObj.name) : 'المحددة'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {candidatesForSelectedAgency.map((st) => {
            const totalFailures =
              (st.theory_result === 'echoue' ? 1 : 0) +
              (st.theory_result_2 === 'echoue' ? 1 : 0) +
              (st.practical_result === 'echoue' ? 1 : 0) +
              (st.practical_result_2 === 'echoue' ? 1 : 0);

            const isTheoryPassed = st.theory_result === 'admis' || st.theory_result_2 === 'admis';
            const isPracticalPassed = st.practical_result === 'admis' || st.practical_result_2 === 'admis';
            const isWinner = isTheoryPassed && isPracticalPassed;
            const isEliminated = totalFailures >= 2;

            const showFinalBadge = isWinner || isEliminated;
            const badgeLabel = isWinner ? 'ناجح نهائياً' : isEliminated ? 'راسب نهائياً' : '';
            const badgeStyle = isWinner ? 'bg-emerald-500 text-white' : 'bg-rose-600 text-white';

            return (
              <div
                key={st.id}
                className={`bg-white border-2 rounded-[30px] overflow-hidden transition-all ${
                  isWinner
                    ? 'border-emerald-500 shadow-md'
                    : isEliminated
                      ? 'border-rose-500'
                      : 'border-slate-200'
                }`}
              >
                <div
                  className={`px-5 py-4 flex items-center justify-between gap-2 ${
                    isWinner ? 'bg-emerald-50' : isEliminated ? 'bg-rose-50' : 'bg-slate-50'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-sm sm:text-base font-black text-slate-900">
                      {st.first_name} {st.last_name}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-black">
                      <span className="bg-slate-900 text-white px-2 py-0.5 rounded-md">
                        Permis {st.license_type}
                      </span>
                      <span className="bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md">
                        {st.agence_name}
                      </span>
                      <span className="text-slate-500">
                        تاريخ الامتحان: {st.theory_date || st.exam_date || '—'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {showFinalBadge && (
                      <span className={`px-3 py-1.5 rounded-xl text-[10px] font-black flex items-center gap-1 ${badgeStyle}`}>
                        {isWinner ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                        <span>{badgeLabel}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDismissFromPage(st.id)}
                      title="مسح من هذه الصفحة فقط"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[10px] font-black transition-all cursor-pointer border border-rose-200"
                    >
                      <Trash2 size={13} />
                      <span>مسح</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4 text-xs">
                  <div className="space-y-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center justify-between text-[11px] font-black text-slate-700">
                      <span className="flex items-center gap-1.5">
                        <GraduationCap size={14} className="text-[#0F5A3E]" />
                        <span>الامتحان النظري</span>
                      </span>
                      <span className="text-slate-500">{st.theory_date || '—'}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-500">الدورة 01</span>
                        <span
                          className={`font-black text-[11px] ${
                            st.theory_result === 'admis'
                              ? 'text-emerald-600'
                              : st.theory_result === 'echoue'
                                ? 'text-rose-600'
                                : 'text-slate-400'
                          }`}
                        >
                          {st.theory_result === 'admis' ? 'ناجح' : st.theory_result === 'echoue' ? 'راسب' : '—'}
                        </span>
                      </div>
                      <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-500">الدورة 02</span>
                        <span
                          className={`font-black text-[11px] ${
                            st.theory_result_2 === 'admis'
                              ? 'text-emerald-600'
                              : st.theory_result_2 === 'echoue'
                                ? 'text-rose-600'
                                : 'text-slate-400'
                          }`}
                        >
                          {st.theory_result_2 === 'admis' ? 'ناجح' : st.theory_result_2 === 'echoue' ? 'راسب' : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-black text-slate-700">
                      <span className="flex items-center gap-1.5">
                        <Car size={14} className="text-slate-700" />
                        <span>الامتحان التطبيقي</span>
                      </span>
                      <span className="text-slate-500">{st.practical_date || '—'}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-500">الدورة 01</span>
                        <span
                          className={`font-black text-[11px] ${
                            st.practical_result === 'admis'
                              ? 'text-emerald-600'
                              : st.practical_result === 'echoue'
                                ? 'text-rose-600'
                                : 'text-slate-400'
                          }`}
                        >
                          {st.practical_result === 'admis' ? 'ناجح' : st.practical_result === 'echoue' ? 'راسب' : '—'}
                        </span>
                      </div>
                      <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-500">الدورة 02</span>
                        <span
                          className={`font-black text-[11px] ${
                            st.practical_result_2 === 'admis'
                              ? 'text-emerald-600'
                              : st.practical_result_2 === 'echoue'
                                ? 'text-rose-600'
                                : 'text-slate-400'
                          }`}
                        >
                          {st.practical_result_2 === 'admis' ? 'ناجح' : st.practical_result_2 === 'echoue' ? 'راسب' : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}