import type { Candidate } from './exportHistory';
import { sha256Hex } from './fingerprint';
import type { VerificationRecord } from './historySchemas';
import { parseHistoryBundle } from './localJsonAdapter';

export type VerifyOutcome =
  | { status: 'verified'; record: VerificationRecord; recordText: string }
  | { status: 'unverified'; reasons: string[] };

export const verificationRecordText = (r: VerificationRecord): string => JSON.stringify(r, null, 2);

/**
 * Compare the saved file with the immutable candidate: bundle ID, content identity and the
 * SHA-256 of the exact bytes. A record is created only when every comparison matches.
 */
export async function verifyReimport(candidate: Candidate, savedBytes: Uint8Array | null): Promise<VerifyOutcome> {
  if (!savedBytes) return { status: 'unverified', reasons: ['No saved file was selected or the read was cancelled; the archive stays unverified.'] };
  const reasons: string[] = [];
  const parsed = await parseHistoryBundle(savedBytes);
  if (!parsed.ok) return { status: 'unverified', reasons: [parsed.error.message] };
  const { bundle, identityConsistent } = parsed.value;
  if (bundle.bundleId !== candidate.bundle.bundleId) reasons.push('The saved file has a different bundle ID than the candidate.');
  if (bundle.contentIdentity !== candidate.bundle.contentIdentity) reasons.push('The saved content identity differs from the candidate.');
  if (!identityConsistent) reasons.push('The saved file content does not match its own content identity.');
  const fingerprint = await sha256Hex(savedBytes);
  if (fingerprint !== candidate.fingerprint) reasons.push('The saved file bytes differ from the exported candidate bytes.');
  if (reasons.length) return { status: 'unverified', reasons };
  const record: VerificationRecord = { version: 1, bundleId: bundle.bundleId, algorithm: 'SHA-256', fingerprint };
  return { status: 'verified', record, recordText: verificationRecordText(record) };
}

export type HeadCheck = { ok: true } | { ok: false; code: 'unconfirmed' | 'stale_or_concurrent'; reason: string };

/**
 * Publishing a later bundle requires the custodian to confirm the current archive head
 * independently. A matching hash proves consistency with the bytes, not that it is the head.
 */
export function checkArchiveHead(priorBundleId: string | null, confirmedHeadId: string | null | undefined): HeadCheck {
  if (!priorBundleId) return { ok: true };
  if (!confirmedHeadId || !confirmedHeadId.trim()) {
    return { ok: false, code: 'unconfirmed', reason: 'Confirm the current archive head bundle ID independently before publishing a later bundle.' };
  }
  if (confirmedHeadId.trim() !== priorBundleId) {
    return {
      ok: false,
      code: 'stale_or_concurrent',
      reason: `The loaded archive (${priorBundleId}) is not the confirmed head (${confirmedHeadId.trim()}). Reconcile stale or concurrent copies before publishing.`,
    };
  }
  return { ok: true };
}
