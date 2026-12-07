import { sha256Hex } from './fingerprint';
import type { HistoryBundle } from './historySchemas';
import { VerificationRecordSchema, type VerificationRecord } from './historySchemas';
import { parseHistoryBundle, type ImportError } from './localJsonAdapter';

export type VerificationStatus =
  | { status: 'verified'; record: VerificationRecord }
  | { status: 'unverified'; reason: string };

export interface RestoredArchive {
  bundle: HistoryBundle;
  fingerprint: string;
  verification: VerificationStatus;
  identityConsistent: boolean;
}

export type RestoreResult = { ok: true; archive: RestoredArchive } | { ok: false; error: ImportError };

export function parseVerificationRecord(text: string | null | undefined): { ok: true; record: VerificationRecord } | { ok: false; reason: string } {
  if (!text || !text.trim()) return { ok: false, reason: 'No verification record was supplied.' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'The verification record is not valid JSON.' };
  }
  const parsed = VerificationRecordSchema.safeParse(json);
  if (!parsed.success) return { ok: false, reason: 'The verification record format, version or algorithm is not supported.' };
  return { ok: true, record: parsed.data };
}

/**
 * Compare the exact selected bytes with the separately retained record. Only a full match
 * restores verified status; hashes stored inside the archive are never trusted.
 */
export async function restoreArchive(bytes: Uint8Array, verificationText: string | null | undefined): Promise<RestoreResult> {
  const parsed = await parseHistoryBundle(bytes);
  if (!parsed.ok) return parsed;
  const fingerprint = await sha256Hex(bytes);
  const rec = parseVerificationRecord(verificationText);
  let verification: VerificationStatus;
  if (!rec.ok) verification = { status: 'unverified', reason: rec.reason };
  else if (rec.record.bundleId !== parsed.value.bundle.bundleId) verification = { status: 'unverified', reason: 'The verification record is for a different bundle ID.' };
  else if (rec.record.fingerprint !== fingerprint) verification = { status: 'unverified', reason: 'The file bytes do not match the verification record fingerprint.' };
  else verification = { status: 'verified', record: rec.record };
  return { ok: true, archive: { bundle: parsed.value.bundle, fingerprint, verification, identityConsistent: parsed.value.identityConsistent } };
}
