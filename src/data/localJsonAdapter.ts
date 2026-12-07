import { HistoryBundleSchema, PolicyDocumentSchema, SourceDocumentSchema, type HistoryBundle, type SourceDocument } from './historySchemas';
import type { Policy } from './governanceSchemas';
import { contentIdentityOf } from './fingerprint';
import { SCHEMA_VERSION } from './sourceSchemas';

export type ImportErrorCode =
  | 'read_failed'
  | 'malformed_json'
  | 'missing_envelope'
  | 'unsupported_version'
  | 'invalid_structure'
  | 'unsupported_workbook'
  | 'unreadable_workbook';

export interface ImportError {
  code: ImportErrorCode;
  message: string;
  guidance: string;
}

export type ImportResult<T> = { ok: true; value: T } | { ok: false; error: ImportError };

export const fail = (code: ImportErrorCode, message: string, guidance: string): { ok: false; error: ImportError } => ({
  ok: false,
  error: { code, message, guidance },
});

/** Reads only the file the user explicitly selected; nothing adjacent is ever fetched. */
export async function readSelectedFile(file: Blob): Promise<ImportResult<Uint8Array>> {
  try {
    return { ok: true, value: new Uint8Array(await file.arrayBuffer()) };
  } catch (e) {
    return fail('read_failed', `The selected file could not be read: ${(e as Error).message}`, 'Select the file again. If it keeps failing, restore it from the custodian backup.');
  }
}

function parseEnvelope(bytes: Uint8Array, kind: 'bundle' | 'source' | 'policy'): ImportResult<Record<string, unknown>> {
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return fail('malformed_json', 'The file is not valid JSON.', 'Choose a JSON file exported by this dashboard. The custodian must retain unparseable originals separately; they are not represented as history.');
  }
  if (json === null || typeof json !== 'object' || Array.isArray(json)) {
    return fail('missing_envelope', 'The file does not contain a JSON object envelope.', 'Choose a history bundle or normalized source-load file.');
  }
  const o = json as Record<string, unknown>;
  const idKey = kind === 'bundle' ? 'bundleId' : kind === 'source' ? 'sourceLoad' : 'policy';
  if (o.schemaVersion === undefined || typeof o[idKey] === 'undefined' || (kind === 'bundle' && typeof o.bundleId !== 'string')) {
    return fail('missing_envelope', `The envelope is missing its schema version or ${kind === 'bundle' ? 'bundle ID' : kind === 'source' ? 'source identity' : 'policy'}.`, 'Re-export the file from the dashboard; indispensable identity data cannot be inferred.');
  }
  if (o.schemaVersion !== SCHEMA_VERSION) {
    return fail('unsupported_version', `Schema version ${String(o.schemaVersion)} is not supported (expected ${SCHEMA_VERSION}).`, 'Use a file written by a compatible version of the dashboard.');
  }
  return { ok: true, value: o };
}

export interface ParsedBundle {
  bundle: HistoryBundle;
  /** False when the stored contentIdentity does not match the file's own content. */
  identityConsistent: boolean;
}

export async function parseHistoryBundle(bytes: Uint8Array): Promise<ImportResult<ParsedBundle>> {
  const env = parseEnvelope(bytes, 'bundle');
  if (!env.ok) return env;
  const parsed = HistoryBundleSchema.safeParse(env.value);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail('invalid_structure', `The history bundle structure is invalid at "${first?.path.join('.') ?? ''}": ${first?.message ?? 'unknown problem'}.`, 'Restore a valid archive; the current published view was not changed.');
  }
  const { contentIdentity, ...rest } = env.value;
  const recomputed = await contentIdentityOf(rest);
  return { ok: true, value: { bundle: parsed.data, identityConsistent: recomputed === contentIdentity } };
}

export function parseSourceDocument(bytes: Uint8Array): ImportResult<SourceDocument> {
  const env = parseEnvelope(bytes, 'source');
  if (!env.ok) return env;
  const parsed = SourceDocumentSchema.safeParse(env.value);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail('invalid_structure', `The source file is invalid at "${first?.path.join('.') ?? ''}": ${first?.message ?? 'unknown problem'}.`, 'Correct the source file and select it again.');
  }
  return { ok: true, value: parsed.data };
}

export function parsePolicyDocument(bytes: Uint8Array): ImportResult<Policy> {
  const env = parseEnvelope(bytes, 'policy');
  if (!env.ok) return env;
  const parsed = PolicyDocumentSchema.safeParse(env.value);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail('invalid_structure', `The approved configuration is invalid at "${first?.path.join('.') ?? ''}": ${first?.message ?? 'unknown problem'}.`, 'Correct the configuration file and select it again.');
  }
  return { ok: true, value: parsed.data.policy };
}

// Pure boundary: a future hosted adapter would implement the same port.
export interface HistoryPort {
  parseBundle(bytes: Uint8Array): Promise<ImportResult<ParsedBundle>>;
  parseSource(bytes: Uint8Array): ImportResult<SourceDocument>;
}

export const localJsonAdapter: HistoryPort = { parseBundle: parseHistoryBundle, parseSource: parseSourceDocument };
