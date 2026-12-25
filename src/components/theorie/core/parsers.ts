import { cleanDateIso } from './dates';
import type { HeavyExamData, TrainingContractData } from './types';

const CONTRACT_TAG_RE = /\[CONTRACT_DATA:\s*(\{[\s\S]*?\})\s*\]/i;
const CONTRACT_TAG_GLOBAL_RE = /\[CONTRACT_DATA:\s*\{[\s\S]*?\}\s*\]/gi;

const EXAM_TAG_RE = /\[EXAM_DATA:\s*(\{[\s\S]*?\})\s*\]/i;
const EXAM_TAG_GLOBAL_RE = /\[EXAM_DATA:\s*\{[\s\S]*?\}\s*\]/gi;

export function stripEmbeddedTags(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(CONTRACT_TAG_GLOBAL_RE, '')
    .replace(EXAM_TAG_GLOBAL_RE, '')
    .trim();
}

export function parseTrainingContractData(source: unknown): TrainingContractData {
  const fallback: TrainingContractData = { contractSigned: false, trainingCompleted: false };
  if (!source) return fallback;

  const rawText =
    typeof source === 'string'
      ? source
      : String((source as Record<string, unknown>)?.pratique_note || (source as Record<string, unknown>)?.notes || '');

  const match = CONTRACT_TAG_RE.exec(rawText);
  if (!match?.[1]) return fallback;

  try {
    const parsed = JSON.parse(match[1]) as Record<string, unknown>;
    return {
      contractSigned: Boolean(parsed.contractSigned ?? parsed.contract_signed ?? false),
      trainingCompleted: Boolean(parsed.trainingCompleted ?? parsed.training_completed ?? false),
    };
  } catch {
    return fallback;
  }
}

export function serializeTrainingContractData(rawNotes: string | null | undefined, data: TrainingContractData): string {
  const cleanText = stripEmbeddedTags(rawNotes);
  const payload = JSON.stringify({
    contractSigned: Boolean(data.contractSigned),
    trainingCompleted: Boolean(data.trainingCompleted),
  });
  const tag = `[CONTRACT_DATA:${payload}]`;
  return cleanText ? `${cleanText}\n${tag}` : tag;
}

export function serializeHeavyExamData(rawNotes: string | null | undefined, data: HeavyExamData): string {
  const cleanText = stripEmbeddedTags(rawNotes);
  const tag = `[EXAM_DATA:${JSON.stringify(data)}]`;
  return cleanText ? `${cleanText}\n${tag}` : tag;
}

export function extractPassedInfoFromExamResult(
  result: Record<string, unknown> | null | undefined,
  student?: Record<string, unknown> | null
): { sessionPassed: string; sessionPassedDate: string } {
  const row = result || {};
  const theoryOk = row.theory_result === 'admis' || row.theory_result_2 === 'admis';
  const practicalOk = row.practical_result === 'admis' || row.practical_result_2 === 'admis';

  if (theoryOk && practicalOk) {
    const dateVal =
      cleanDateIso(row.success_date as string | undefined) ||
      cleanDateIso(row.practical_date as string | undefined) ||
      cleanDateIso(row.theory_date as string | undefined) ||
      cleanDateIso(student?.exam_date as string | undefined);
    return { sessionPassed: 'ناجح', sessionPassedDate: dateVal };
  }

  const card = student?.candidate_card as Record<string, unknown> | undefined;
  return {
    sessionPassed: String(card?.sessionPassed || ''),
    sessionPassedDate: cleanDateIso(card?.sessionPassedDate as string | undefined),
  };
}
