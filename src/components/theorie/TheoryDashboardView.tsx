'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  Award,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Search,
  Stethoscope,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { parseHeavyExamData } from './core/parsers';
import { calcRemainingBalance, extractTranches, isHeavyLicense } from './core/payments';
import type { StudentRecord } from './core/types';
import type { ExamResult } from '@/types/dashboard';

interface TheoryDashboardViewProps {
  students: StudentRecord[];
  examResults?: ExamResult[];
  pageSize?: number;
  onNewStudent: () => void;
  onEditStudent: (student: StudentRecord) => void;
  onArchiveStudent: (student: StudentRecord) => void | Promise<void>;
  onPrintStudentCard: (student: StudentRecord) => void;
  onPrintStudentCert: (student: StudentRecord) => void;
  onPrintStudentPdf?: (student: StudentRecord) => void;
  onPrintStudentHonor?: (student: StudentRecord) => void;
  onPrintStudentDeclaration?: (student: StudentRecord) => void;
  onPrintStudentMedical?: (student: StudentRecord) => void;
  onPrintStudentDossier?: (student: StudentRecord) => void;
  onPrintStudentExamRequest?: (student: StudentRecord) => void;
}

interface OpenMenuState {
  student: StudentRecord;
  left: number;
  top: number;
  bottom: number;
  openUp: boolean;
}

const LICENSE_FILTERS = ['ALL', 'B', 'C', 'D', 'E', 'A'] as const;
const HEAVY_EXAM_CODES = new Set(['A', 'C', 'D', 'E']);

function evaluateExamFields(
  fields: {
    theory_result?: string | null;
    theory_result_2?: string | null;
    practical_result?: string | null;
    practical_result_2?: string | null;
  },
  licenseCode = 'B'
) {
  const t1 = String(fields.theory_result || '').trim().toLowerCase();
  const t2 = String(fields.theory_result_2 || '').trim().toLowerCase();
  const p1 = String(fields.practical_result || '').trim().toLowerCase();
  const p2 = String(fields.practical_result_2 || '').trim().toLowerCase();

  const hasAnyValue = Boolean(t1 || t2 || p1 || p2);
  if (!hasAnyValue) return null;

  const theoryOk = t1 === 'admis' || t2 === 'admis';
  const practicalOk = p1 === 'admis' || p2 === 'admis';
  if (theoryOk && practicalOk) {
    return { status: 'passed' as const, label: 'ناجح' };
  }

  const theoryEliminated = t1 === 'echoue' && t2 === 'echoue';
  const usedLifeInTheory = t1 === 'echoue' && t2 === 'admis';
  const practicalEliminated =
    (theoryOk && p1 === 'echoue' && p2 === 'echoue') ||
    (usedLifeInTheory && p1 === 'echoue');

  if (theoryEliminated || practicalEliminated) {
    return { status: 'failed' as const, label: 'راسب' };
  }

  if (HEAVY_EXAM_CODES.has(licenseCode)) {
    const hasFail = t1 === 'echoue' || t2 === 'echoue' || p1 === 'echoue' || p2 === 'echoue';
    if (hasFail) {
      return { status: 'failed' as const, label: 'راسب' };
    }
  }

  return { status: 'pending' as const, label: 'قيد الانتظار' };
}

function getStudentResultLabel(student: StudentRecord, examResults: ExamResult[]) {
  const licenseCode = String(student.license_type || 'B').trim().toUpperCase();

  if (HEAVY_EXAM_CODES.has(licenseCode)) {
    const parsed = parseHeavyExamData(student as unknown as Record<string, unknown>);
    const fromNotes = evaluateExamFields(parsed, licenseCode);
    if (fromNotes && fromNotes.status !== 'pending') {
      return fromNotes;
    }
  }

  const fullName = `${student.first_name || ''} ${student.last_name || ''}`.trim().toLowerCase();
  const row = examResults.find((r: any) => {
    if (r?.student_id && String(r.student_id) === String(student.id)) return true;
    return String(r?.student_name || '').trim().toLowerCase() === fullName;
  }) as Record<string, unknown> | undefined;

  if (!row) {
    if (HEAVY_EXAM_CODES.has(licenseCode)) {
      const parsed = parseHeavyExamData(student as unknown as Record<string, unknown>);
      const fromNotes = evaluateExamFields(parsed, licenseCode);
      if (fromNotes) return fromNotes;
    }
    return { status: 'pending' as const, label: 'قيد الانتظار' };
  }

  const fromRow = evaluateExamFields(
    {
      theory_result: row.theory_result as string | null,
      theory_result_2: row.theory_result_2 as string | null,
      practical_result: row.practical_result as string | null,
      practical_result_2: row.practical_result_2 as string | null,
    },
    licenseCode
  );

  return fromRow || { status: 'pending' as const, label: 'قيد الانتظار' };
}

function getMonthKey(value: unknown): string {
  const str = String(value || '').trim();
  if (!str) return '';
  const match = /^(\d{4}-\d{2})/.exec(str);
  return match ? match[1] : '';
}

export function TheoryDashboardView({
  students,
  examResults = [],
  pageSize = 12,
  onNewStudent,
  onEditStudent,
  onArchiveStudent,
  onPrintStudentCard,
  onPrintStudentCert,
  onPrintStudentHonor,
  onPrintStudentDeclaration,
  onPrintStudentMedical,
  onPrintStudentDossier,
  onPrintStudentExamRequest,
}: TheoryDashboardViewProps) {
  const [search, setSearch] = useState('');
  const [licenseFilter, setLicenseFilter] = useState<(typeof LICENSE_FILTERS)[number]>('ALL');
  const [monthFilter, setMonthFilter] = useState('');
  const [page, setPage] = useState(1);
  const [openMenu, setOpenMenu] = useState<OpenMenuState | null>(null);
  const [pendingArchiveStudent, setPendingArchiveStudent] = useState<StudentRecord | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [mounted, setMounted] = useState(false);

  const menuPortalRef = useRef<HTMLDivElement | null>(null);

  const handleHonorClick = onPrintStudentHonor || onPrintStudentDeclaration;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!openMenu) return;

    if (Boolean((openMenu.student as unknown as Record<string, unknown>)?.isReadOnlyForeign)) {
      setOpenMenu(null);
      return;
    }

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (menuPortalRef.current?.contains(target)) return;
      if (target.closest('[data-report-trigger="true"]')) return;
      setOpenMenu(null);
    };

    const onDismiss = () => setOpenMenu(null);

    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('resize', onDismiss);

    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('resize', onDismiss);
    };
  }, [openMenu]);

  const toggleReportMenu = (student: StudentRecord, e: React.MouseEvent<HTMLButtonElement>) => {
    if (Boolean((student as unknown as Record<string, unknown>)?.isReadOnlyForeign)) {
      setOpenMenu(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 224;
    const estimatedMenuHeight = 268;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedMenuHeight && rect.top > 140;

    const left = Math.min(
      Math.max(12, rect.left),
      Math.max(12, window.innerWidth - menuWidth - 12)
    );

    setOpenMenu((prev) => {
      if (prev && String(prev.student.id) === String(student.id)) return null;
      return {
        student,
        left,
        top: rect.bottom + 6,
        bottom: window.innerHeight - rect.top + 6,
        openUp,
      };
    });
  };

  const confirmArchive = async () => {
    if (!pendingArchiveStudent || archiving) return;
    const target = pendingArchiveStudent;
    setArchiving(true);
    try {
      await onArchiveStudent(target);
    } finally {
      setArchiving(false);
      setPendingArchiveStudent(null);
    }
  };

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();

    return students
      .filter((s) => s.status !== 'archived')
      .filter((s) => {
        if (licenseFilter !== 'ALL') {
          const code = String(s.license_type || 'B').trim().toUpperCase();
          if (code !== licenseFilter) return false;
        }
        return true;
      })
      .filter((s) => {
        if (!monthFilter) return true;
        const row = s as unknown as Record<string, unknown>;
        const regMonth = getMonthKey(row.registration_date);
        const examMonth = getMonthKey(row.exam_date);
        return regMonth === monthFilter || examMonth === monthFilter;
      })
      .filter((s) => {
        if (!q) return true;
        const fullName = `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase();
        const cin = String(s.candidate_card?.cin || '').toLowerCase();
        const phone = String(s.phone || s.candidate_card?.phone || '').toLowerCase();
        return fullName.includes(q) || cin.includes(q) || phone.includes(q);
      });
  }, [students, search, licenseFilter, monthFilter]);

  const stats = useMemo(() => {
    let withExam = 0;
    let passed = 0;
    let failed = 0;

    for (const st of filteredStudents) {
      const row = st as unknown as Record<string, unknown>;
      if (row.exam_date && String(row.exam_date).trim() !== '') {
        withExam += 1;
      }

      const res = getStudentResultLabel(st, examResults);
      if (res.status === 'passed') passed += 1;
      else if (res.status === 'failed') failed += 1;
    }

    return {
      total: filteredStudents.length,
      withExam,
      passed,
      failed,
    };
  }, [filteredStudents, examResults]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, safePage, pageSize]);

  const pages = useMemo(() => {
    const list: number[] = [];
    for (let i = 1; i <= totalPages; i += 1) list.push(i);
    return list;
  }, [totalPages]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-black">عدد المترشحين</span>
            <Users className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">{stats.total}</p>
          <p className="mt-1 text-xs font-bold text-slate-400">
            {monthFilter ? `شهر ${monthFilter}` : 'جميع الملفات النشطة'}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-white p-4">
          <div className="flex items-center justify-between text-blue-700">
            <span className="text-xs font-black">اللي عندهم امتحان</span>
            <CalendarCheck className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-blue-700">{stats.withExam}</p>
          <p className="mt-1 text-xs font-bold text-slate-400">بتاريخ امتحان محدد</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-4">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-black">عدد الناجحين</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-700">{stats.passed}</p>
          <p className="mt-1 text-xs font-bold text-slate-400">تطبيقي</p>
        </div>

        <div className="rounded-2xl border border-red-200 bg-white p-4">
          <div className="flex items-center justify-between text-red-600">
            <span className="text-xs font-black">عدد الراسبين</span>
            <XCircle className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-red-600">{stats.failed}</p>
          <p className="mt-1 text-xs font-bold text-slate-400">مسجل لديهم رسوب</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="بحث عن مترشح (الاسم، CIN، الهاتف)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-xs font-bold text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => {
                  setMonthFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="تصفية حسب الشهر"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-black text-slate-700"
              />
              {monthFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setMonthFilter('');
                    setPage(1);
                  }}
                  title="إلغاء فلتر الشهر"
                  aria-label="إلغاء فلتر الشهر"
                  className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onNewStudent}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5A3E] px-4 py-2 text-xs font-black text-white hover:bg-emerald-800"
            >
              <Plus size={15} /> مترشح جديد
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {LICENSE_FILTERS.map((code) => {
              const active = licenseFilter === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setLicenseFilter(code);
                    setPage(1);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-black border transition ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {code === 'ALL' ? 'الكل' : `Permis ${code}`}
                </button>
              );
            })}
          </div>

          <span className="text-xs font-black text-slate-500">
            النتائج: {filteredStudents.length}
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[960px] text-right text-xs">
          <thead className="bg-slate-50 text-slate-600 font-black border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 whitespace-nowrap">الاسم الكامل</th>
              <th className="px-4 py-3 whitespace-nowrap">الصنف</th>
              <th className="px-4 py-3 whitespace-nowrap">تاريخ التسجيل</th>
              <th className="px-4 py-3 whitespace-nowrap">تاريخ الامتحان</th>
              <th className="px-4 py-3 whitespace-nowrap">الثمن</th>
              <th className="px-4 py-3 whitespace-nowrap">الباقي</th>
              <th className="px-4 py-3 whitespace-nowrap">النتيجة</th>
              <th className="px-4 py-3 text-center whitespace-nowrap">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center font-bold text-slate-400">
                  لا توجد ملفات مطابقة.
                </td>
              </tr>
            ) : (
              pageRows.map((st) => {
                const row = st as unknown as Record<string, unknown>;
                const isForeign = Boolean(row.isReadOnlyForeign);
                const agencyLabel = String(row.agence_name || row.agency || 'وكالة أخرى');
                const heavy = isHeavyLicense(st.license_type);
                const tranches = extractTranches(row, heavy);
                const remaining = calcRemainingBalance(st.total_price, tranches);
                const result = getStudentResultLabel(st, examResults);
                const regDate = String(row.registration_date || '').split('T')[0] || '—';
                const examDate = String(row.exam_date || '').split('T')[0] || '—';
                const isMenuOpen = !isForeign && String(openMenu?.student.id) === String(st.id);

                return (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap min-w-[160px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>
                          {st.first_name} {st.last_name}
                        </span>
                        {isForeign && (
                          <span className="inline-flex rounded-md border border-amber-200 bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                            وكالة: {agencyLabel}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-black text-slate-700 whitespace-nowrap">
                      {st.license_type || 'B'}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-600 whitespace-nowrap">{regDate}</td>
                    <td className="px-4 py-3 font-bold text-slate-600 whitespace-nowrap">{examDate}</td>
                    <td className="px-4 py-3 font-bold text-slate-700 whitespace-nowrap">
                      {Number(st.total_price || 0).toLocaleString()} DH
                    </td>
                    <td className="px-4 py-3 font-black text-amber-700 whitespace-nowrap">
                      {remaining.toLocaleString()} DH
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                          result.status === 'passed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : result.status === 'failed'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {result.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          disabled={isForeign}
                          onClick={() => onEditStudent(st)}
                          title={isForeign ? `للعرض فقط — تابع لوكالة ${agencyLabel}` : 'تعديل الملف'}
                          aria-label={isForeign ? `للعرض فقط — تابع لوكالة ${agencyLabel}` : 'تعديل الملف'}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 font-black disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        >
                          <Pencil size={13} />
                          <span>تعديل</span>
                        </button>

                        <button
                          type="button"
                          disabled={isForeign || archiving}
                          onClick={() => {
                            setOpenMenu(null);
                            setPendingArchiveStudent(st);
                          }}
                          title={isForeign ? `للعرض فقط — تابع لوكالة ${agencyLabel}` : 'أرشيف'}
                          aria-label={isForeign ? `للعرض فقط — تابع لوكالة ${agencyLabel}` : 'أرشيف'}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-amber-700 hover:bg-amber-100 font-black disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-amber-50/70"
                        >
                          <Archive size={13} />
                          <span>أرشيف</span>
                        </button>

                        <button
                          type="button"
                          data-report-trigger="true"
                          disabled={isForeign}
                          onClick={(e) => {
                            if (isForeign) return;
                            toggleReportMenu(st, e);
                          }}
                          title={isForeign ? `للعرض فقط — تابع لوكالة ${agencyLabel}` : 'تقارير الملف'}
                          aria-expanded={isMenuOpen}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-800 hover:bg-slate-50 font-black disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
                        >
                          <FileSpreadsheet size={13} className="text-emerald-700" />
                          <span>تقارير</span>
                          <ChevronDown size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {mounted &&
        pendingArchiveStudent &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 text-right">
              <div className="flex items-center gap-2 text-amber-700">
                <Archive size={20} />
                <h3 className="text-base font-black">تأكيد أرشفة الملف</h3>
              </div>
              <p className="text-xs font-bold leading-relaxed text-slate-600">
                واش متأكد بغيتي تأرشيفي الملف ديال{' '}
                <span className="text-slate-900 font-black">
                  {pendingArchiveStudent.first_name} {pendingArchiveStudent.last_name}
                </span>
                ؟ غادي يتنقل لتاب الأرشيف ويمكنك ترجعو فأي وقت.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={archiving}
                  onClick={() => setPendingArchiveStudent(null)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={archiving}
                  onClick={confirmArchive}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-black text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {archiving ? 'جاري الأرشفة...' : 'نعم، أرشيفي'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {mounted &&
        openMenu &&
        createPortal(
          <div
            ref={menuPortalRef}
            dir="rtl"
            style={{
              position: 'fixed',
              left: openMenu.left,
              top: openMenu.openUp ? 'auto' : openMenu.top,
              bottom: openMenu.openUp ? openMenu.bottom : 'auto',
              zIndex: 9999,
            }}
            className="w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl text-right"
          >
            <button
              type="button"
              onClick={() => {
                const st = openMenu.student;
                setOpenMenu(null);
                onPrintStudentCert(st);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-black text-emerald-700 hover:bg-emerald-50"
            >
              <Award size={14} />
              <span>شهادة نهاية التكوين</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const st = openMenu.student;
                setOpenMenu(null);
                onPrintStudentCard(st);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-black text-blue-700 hover:bg-blue-50"
            >
              <CreditCard size={14} />
              <span>بطاقة المترشح</span>
            </button>

            {handleHonorClick && (
              <button
                type="button"
                onClick={() => {
                  const st = openMenu.student;
                  setOpenMenu(null);
                  handleHonorClick(st);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-black text-indigo-700 hover:bg-indigo-50"
              >
                <FileText size={14} />
                <span>تصريح بالشرف</span>
              </button>
            )}

            {onPrintStudentMedical && (
              <button
                type="button"
                onClick={() => {
                  const st = openMenu.student;
                  setOpenMenu(null);
                  onPrintStudentMedical(st);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-black text-rose-700 hover:bg-rose-50"
              >
                <Stethoscope size={14} />
                <span>شهادة طبية (Volet N°1)</span>
              </button>
            )}

            {onPrintStudentDossier && (
              <button
                type="button"
                onClick={() => {
                  const st = openMenu.student;
                  setOpenMenu(null);
                  onPrintStudentDossier(st);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-black text-slate-800 hover:bg-slate-100"
              >
                <FileText size={14} />
                <span>ملف طبي (4 صفحات)</span>
              </button>
            )}

            {onPrintStudentExamRequest && (
              <button
                type="button"
                onClick={() => {
                  const st = openMenu.student;
                  setOpenMenu(null);
                  onPrintStudentExamRequest(st);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-black text-amber-800 hover:bg-amber-50"
              >
                <FileText size={14} />
                <span>التمبر </span>
              </button>
            )}
          </div>,
          document.body
        )}

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-700 disabled:opacity-40"
          >
            السابق
          </button>

          {pages.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setPage(num)}
              className={`h-8 min-w-8 rounded-xl px-2.5 text-xs font-black border ${
                num === safePage
                  ? 'border-[#0F5A3E] bg-[#0F5A3E] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-700 disabled:opacity-40"
          >
            التالي
          </button>
        </div>
      )}
    </div>
  );
}