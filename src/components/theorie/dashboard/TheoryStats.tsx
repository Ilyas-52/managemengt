import React, { useMemo } from 'react';
import { Users, Wallet, CheckCircle2, Clock } from 'lucide-react';
import type { StudentRecord } from '../core/types';
import { isSameYearMonth } from '../core/dates';
import { calcRemainingBalance, extractTranches, isHeavyLicense, sumTranches } from '../core/payments';

interface TheoryStatsProps {
  students: StudentRecord[];
  selectedMonth?: Date;
}

export const TheoryStats: React.FC<TheoryStatsProps> = ({
  students,
  selectedMonth = new Date(),
}) => {
  const stats = useMemo(() => {
    let totalCollected = 0;
    let totalRemaining = 0;
    let monthlyRegistrations = 0;
    let clearedCount = 0;

    for (const student of students) {
      const heavy = isHeavyLicense(student.license_type);
      const tranches = extractTranches(student as unknown as Record<string, unknown>, heavy);
      const paid = sumTranches(tranches);
      const remaining = calcRemainingBalance(student.total_price, tranches);

      totalCollected += paid;
      totalRemaining += remaining;

      if (remaining === 0 && Number(student.total_price) > 0) {
        clearedCount += 1;
      }

      if (isSameYearMonth(student.registration_date, selectedMonth)) {
        monthlyRegistrations += 1;
      }
    }

    return {
      totalStudents: students.length,
      monthlyRegistrations,
      totalCollected,
      totalRemaining,
      clearedCount,
    };
  }, [students, selectedMonth]);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-xs font-medium">مجموع الملفات</span>
          <Users className="h-4 w-4" />
        </div>
        <p className="mt-2 text-2xl font-semibold text-slate-900">{stats.totalStudents}</p>
        <p className="mt-1 text-xs text-slate-500">تسجيلات الشهر: {stats.monthlyRegistrations}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-xs font-medium">المستخلص</span>
          <Wallet className="h-4 w-4" />
        </div>
        <p className="mt-2 text-2xl font-semibold text-emerald-700">
          {stats.totalCollected.toLocaleString()} DH
        </p>
        <p className="mt-1 text-xs text-slate-500">مجموع الأشطر المؤداة</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-xs font-medium">الباقي بذمة المترشحين</span>
          <Clock className="h-4 w-4" />
        </div>
        <p className="mt-2 text-2xl font-semibold text-amber-700">
          {stats.totalRemaining.toLocaleString()} DH
        </p>
        <p className="mt-1 text-xs text-slate-500">حسب الصنف والأداء</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-slate-500">
          <span className="text-xs font-medium">ملفات خالصة</span>
          <CheckCircle2 className="h-4 w-4" />
        </div>
        <p className="mt-2 text-2xl font-semibold text-slate-900">{stats.clearedCount}</p>
        <p className="mt-1 text-xs text-slate-500">رصيد متبقي = 0 DH</p>
      </div>
    </div>
  );
};
