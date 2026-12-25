export interface TrancheValues {
  t1: number;
  t2: number;
  t3: number;
  t4: number;
  t5: number;
  t6: number;
}

export function isHeavyLicense(licenseType?: string | null): boolean {
  const normalized = String(licenseType || '').trim().toUpperCase();
  return normalized !== '' && normalized !== 'B';
}

export function toSafeAmount(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export function extractTranches(source: Record<string, unknown> | null | undefined, heavy: boolean): TrancheValues {
  const row = source || {};
  const read = (idx: number): number => {
    const heavyKey = `t${idx}`;
    const lightKey = `tranche_${idx}`;
    if (heavy) {
      return toSafeAmount(row[heavyKey] ?? row[lightKey] ?? 0);
    }
    return toSafeAmount(row[lightKey] ?? row[heavyKey] ?? 0);
  };

  return {
    t1: read(1),
    t2: read(2),
    t3: read(3),
    t4: read(4),
    t5: read(5),
    t6: read(6),
  };
}

export function sumTranches(tranches: TrancheValues): number {
  return tranches.t1 + tranches.t2 + tranches.t3 + tranches.t4 + tranches.t5 + tranches.t6;
}

export function calcRemainingBalance(totalPrice: unknown, tranches: TrancheValues): number {
  const total = toSafeAmount(totalPrice);
  const paid = sumTranches(tranches);
  return Math.max(0, total - paid);
}
