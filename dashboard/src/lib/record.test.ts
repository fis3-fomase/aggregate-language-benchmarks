import { describe, expect, it } from 'vitest';
import schema from '../../../spec/schemas/measurement-record.schema.json';
import { fixtureObjects } from '../test/fixtures';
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

const base = (): Record<string, unknown> => fixtureObjects()[0] as Record<string, unknown>;

describe('validateRecord', () => {
  it('accepts every record of a real run', () => {
    for (const object of fixtureObjects())
      expect(validateRecord(object)).toMatchObject({ ok: true });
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
