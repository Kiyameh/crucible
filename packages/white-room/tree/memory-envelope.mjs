import { z } from "./vendor/zod.mjs";

const HEX_SHA256 = /^[0-9a-f]{64}$/;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

const SCORE = z.number().int().min(1).max(5);

const identityFields = {
  id: z.string().uuid(),
  projectId: z.string().min(1),
  locator: z.string().min(1),
  contentHash: z.string().regex(HEX_SHA256),
  authorId: z.string().min(1),
  createdAt: z.string().regex(ISO_UTC),
  updatedAt: z.string().regex(ISO_UTC),
  fields: z.record(z.unknown()),
};

const skillMemoryRecordSchema = z
  .object({
    ...identityFields,
    scores: z.array(SCORE),
    tagIds: z.array(z.string()),
    categoryId: z.string().uuid().nullable(),
  })
  .strict();

const ruleMemoryRecordSchema = z.object(identityFields).strict();

const tagMemoryRecordSchema = z
  .object({
    id: z.string().uuid(),
    projectId: z.string().min(1),
    label: z.string().min(1),
    authorId: z.string().min(1),
    createdAt: z.string().regex(ISO_UTC),
    updatedAt: z.string().regex(ISO_UTC),
  })
  .strict();

const dependencyMemoryRecordSchema = z
  .object({
    id: z.string().uuid(),
    projectId: z.string().min(1),
    fromId: z.string().uuid(),
    toId: z.string().uuid(),
    authorId: z.string().min(1),
    createdAt: z.string().regex(ISO_UTC),
    updatedAt: z.string().regex(ISO_UTC),
  })
  .strict();

function recordSchemaFor(kind) {
  if (kind === "skills") {
    return skillMemoryRecordSchema;
  }
  if (kind === "tags" || kind === "categories") {
    return tagMemoryRecordSchema;
  }
  if (kind === "dependencies") {
    return dependencyMemoryRecordSchema;
  }
  return ruleMemoryRecordSchema;
}

function envelopeSchemaFor(kind) {
  const recordSchema = recordSchemaFor(kind);
  return z
    .object({
      version: z.literal(1),
      records: z.record(recordSchema),
    })
    .strict()
    .superRefine((envelope, context) => {
      for (const [key, record] of Object.entries(envelope.records)) {
        if (record.id !== key) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Memory record key ${key} does not match id ${record.id}`,
          });
        }
      }
    });
}

export const EMPTY_MEMORY_ENVELOPE = Object.freeze({
  version: 1,
  records: Object.freeze({}),
});

export function parseMemoryEnvelope(value, kind) {
  const parsed = envelopeSchemaFor(kind).safeParse(value);
  if (!parsed.success) {
    throw new Error(`Invalid memory envelope: ${parsed.error.message}`);
  }
  return parsed.data;
}
