export function toLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function cleanDateIso(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (isoMatch) return isoMatch[1];

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  return toLocalIsoDate(parsed);
}

export function isSameYearMonth(rawDate: string | null | undefined, referenceDate: Date): boolean {
  const clean = cleanDateIso(rawDate);
  if (!clean) return false;
  const [yearStr, monthStr] = clean.split('-');
  return (
    Number(yearStr) === referenceDate.getFullYear() &&
    Number(monthStr) === referenceDate.getMonth() + 1
  );
}
