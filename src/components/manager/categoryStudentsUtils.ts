'use client';

export type TruckCategoryGroup = 'A' | 'CDE';

export interface HeavyExamData {
    theory_date: string;
    theory_result: 'admis' | 'echoue' | '';
    theory_result_2: 'admis' | 'echoue' | '';
    practical_date: string;
    practical_result: 'admis' | 'echoue' | '';
    practical_result_2: 'admis' | 'echoue' | '';
}

export function normalizeLicenseType(student: any): string {
    const raw = student?.license_type ?? student?.licenseType ?? '';
    return String(raw).trim().toUpperCase();
}

export function matchesCategoryGroup(student: any, group: TruckCategoryGroup): boolean {
    const license = normalizeLicenseType(student);
    if (group === 'A') {
        return license === 'A';
    }
    return license === 'C' || license === 'D' || license === 'E';
}

export function matchesSelectedAgency(student: any, agencyId?: string | number | null): boolean {
    if (!agencyId) return false;
    return String(student?.agence_id ?? '') === String(agencyId);
}

export function parseHeavyExamData(student: any): HeavyExamData {
    const defaultData: HeavyExamData = {
        theory_date: student?.exam_date || '',
        theory_result: '',
        theory_result_2: '',
        practical_date: '',
        practical_result: '',
        practical_result_2: '',
    };

    if (!student?.notes) return defaultData;
    const match = String(student.notes).match(/\[EXAM_DATA:({.*?})\]/);
    if (!match) return defaultData;

    try {
        const parsed = JSON.parse(match[1]);
        return {
            theory_date: parsed.theory_date || student.exam_date || '',
            theory_result: parsed.theory_result || '',
            theory_result_2: parsed.theory_result_2 || '',
            practical_date: parsed.practical_date || '',
            practical_result: parsed.practical_result || '',
            practical_result_2: parsed.practical_result_2 || '',
        };
    } catch {
        return defaultData;
    }
}

export function calculatePaidAmount(student: any): number {
    return [1, 2, 3, 4, 5, 6].reduce(
        (sum, n) => sum + (Number(student?.[`t${n}`]) || 0),
        0
    );
}

export function calculateFinancialStats(list: any[]) {
    return list.reduce(
        (acc, s) => {
            const total = Number(s?.total_price) || 0;
            const paid = calculatePaidAmount(s);
            acc.exp += total;
            acc.coll += paid;
            acc.rem += total - paid;
            return acc;
        },
        { exp: 0, coll: 0, rem: 0 }
    );
}