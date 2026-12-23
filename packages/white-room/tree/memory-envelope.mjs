import { z } from "./vendor/zod.mjs";

const HEX_SHA256 = /^[0-9a-f]{64}$/;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

const memoryRecordSchema = z
  .object({
    id: z.string().uuid(),
    projectId: z.string().min(1),
    locator: z.string().min(1),
    contentHash: z.string().regex(HEX_SHA256),
    authorId: z.string().min(1),
    createdAt: z.string().regex(ISO_UTC),
    updatedAt: z.string().regex(ISO_UTC),
    fields: z.record(z.unknown()),
  })
  .strict();

const memoryEnvelopeSchema = z
  .object({
    version: z.literal(1),
    records: z.record(memoryRecordSchema),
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

export const EMPTY_MEMORY_ENVELOPE = Object.freeze({
  version: 1,
  records: Object.freeze({}),
});

export function parseMemoryEnvelope(value) {
  const parsed = memoryEnvelopeSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Invalid memory envelope: ${parsed.error.message}`);
  }
  return parsed.data;
}
