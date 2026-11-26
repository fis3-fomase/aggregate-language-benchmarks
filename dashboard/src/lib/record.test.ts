import { describe, expect, it } from 'vitest';
import schema from '../../../spec/schemas/measurement-record.schema.json';
import { fixtureObjects, profileObjects } from '../test/fixtures';
import { validateRecord } from './record';

type JsonSchema = {
  required?: string[];
  properties?: Record<string, JsonSchema>;
  oneOf?: JsonSchema[];
  $ref?: string;
};

const definitions = (schema as { $defs: Record<string, JsonSchema> }).$defs;

function resolve(node: JsonSchema): JsonSchema {
  if (node.$ref) return definitions[node.$ref.replace('#/$defs/', '')] ?? node;
  const objectVariant = node.oneOf?.find((variant) => variant.required || variant.$ref);
  return objectVariant ? resolve(objectVariant) : node;
}

/** Every required key path in the JSON schema, e.g. ["timing", "wall_ns_per_node_round", "q1"]. */
function requiredPaths(node: JsonSchema, prefix: string[] = []): string[][] {
  const resolved = resolve(node);
  return (resolved.required ?? []).flatMap((key) => {
    const path = [...prefix, key];
    const child = resolved.properties?.[key];
    return [path, ...(child ? requiredPaths(child, path) : [])];
  });
}

function withoutPath(record: Record<string, unknown>, path: string[]): Record<string, unknown> {
  const copy = structuredClone(record);
  let cursor: Record<string, unknown> = copy;
  for (const key of path.slice(0, -1)) cursor = cursor[key] as Record<string, unknown>;
  Reflect.deleteProperty(cursor, path.at(-1) as string);
  return copy;
}

/** The schema version the JSON schema describes: its required keys are checked on such a record. */
const specVersion = (schema as { properties: { schema_version: { const?: number } } }).properties
  .schema_version.const;
const schemaV2 = (): Record<string, unknown> => fixtureObjects()[0] as Record<string, unknown>;
const schemaV3 = (): Record<string, unknown> => profileObjects()[0] as Record<string, unknown>;
/** A schema-3 record with every section and a profile, so every required path exists. */
const completeV3 = (): Record<string, unknown> =>
  profileObjects().find((o) => o.communication && o.memory && o.timing) as Record<string, unknown>;
const base = (): Record<string, unknown> => (specVersion === 2 ? schemaV2() : completeV3());
const withTarget = (record: Record<string, unknown>, patch: Record<string, unknown>) => ({
  ...record,
  target: { ...(record.target as object), ...patch },
});

describe('validateRecord', () => {
  it('accepts every record of a real run', () => {
    for (const object of fixtureObjects())
      expect(validateRecord(object)).toMatchObject({ ok: true });
  });

  it('accepts every record of a run with performance profiles', () => {
    for (const object of profileObjects())
      expect(validateRecord(object)).toMatchObject({ ok: true });
  });

  it('reads a schema-2 target as having no profile', () => {
    const result = validateRecord(schemaV2());
    expect(result.ok && result.record.target.profile).toBeNull();
  });

  it('keeps the profile of a schema-3 target', () => {
    const result = validateRecord(schemaV3());
    expect(result.ok && result.record.target.profile).toEqual({
      id: 'simulation',
      display_name: 'Simulation',
      description: 'PerformanceProfile.ForSimulation: full token paths, readable in traces',
      default: true,
      modes: ['timing', 'memory'],
    });
  });

  it('accepts a schema-3 target of a language without profiles', () => {
    expect(validateRecord(withTarget(schemaV3(), { profile: null }))).toMatchObject({ ok: true });
  });

  it('requires the profile key from schema 3 on', () => {
    const result = validateRecord(withoutPath(schemaV3(), ['target', 'profile']));
    expect(!result.ok && result.error).toContain('target.profile');
  });

  it('rejects malformed profiles', () => {
    const profile = (schemaV3().target as { profile: object }).profile;
    const invalidId = validateRecord(
      withTarget(schemaV3(), { profile: { ...profile, id: 'Low' } }),
    );
    expect(!invalidId.ok && invalidId.error).toContain('target.profile.id');
    const unknownMode = withTarget(schemaV3(), { profile: { ...profile, modes: ['verify'] } });
    expect(validateRecord(unknownMode).ok).toBe(false);
  });

  it('accepts sections and fields that are null because they are not measurable', () => {
    const record = base();
    record.timing = null;
    record.communication = null;
    record.memory = {
      peak_rss_mib: 3.2,
      retained_bytes_per_node: null,
      alloc_bytes_per_node_round: null,
    };
    expect(validateRecord(record)).toMatchObject({ ok: true });
  });

  it('rejects records of another schema version, naming the field', () => {
    const record = { ...base(), schema_version: 1 };
    const result = validateRecord(record);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain('schema_version');
  });

  it('rejects a target id that is not <language>/<backend>', () => {
    const record = base();
    record.target = { ...(record.target as object), id: 'Phyelds CPython' };
    const result = validateRecord(record);
    expect(!result.ok && result.error).toContain('target.id');
  });

  it('rejects an unknown runtime category', () => {
    const record = base();
    record.target = { ...(record.target as object), runtime: 'quantum' };
    expect(validateRecord(record).ok).toBe(false);
  });

  it('rejects non-objects', () => {
    expect(validateRecord(42).ok).toBe(false);
    expect(validateRecord(null).ok).toBe(false);
  });

  it.each(requiredPaths(schema as JsonSchema).map((path) => [path.join('.'), path] as const))(
    'requires %s, like the JSON schema',
    (_, path) => {
      const result = validateRecord(withoutPath(base(), path));
      expect(result.ok).toBe(false);
      expect(!result.ok && result.error).toContain(path.join('.'));
    },
  );
});
