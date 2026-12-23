const SKILL_FILENAME = "SKILL.md";
const AUTHOR_ID = "local";

export function hashLocatorFor(kind, locator) {
  return kind === "skills" ? `${locator}/${SKILL_FILENAME}` : locator;
}

export async function listMemoryDtos(repository, kind, inventoryItems, projectId) {
  const envelope = await repository.loadEnvelope(kind);
  const locators = new Set(inventoryItems.map((item) => item.path));
  const liveHashes = new Map();
  for (const item of inventoryItems) {
    liveHashes.set(item.path, await repository.hashFile(hashLocatorFor(kind, item.path)));
  }
  return Object.values(envelope.records)
    .filter((record) => record.projectId === projectId)
    .map((record) => toMemoryDto(record, locators, liveHashes))
    .sort((left, right) => left.locator.localeCompare(right.locator));
}

export async function acknowledgeMemory(repository, kind, inventoryItems, projectId, id) {
  const envelope = await repository.loadEnvelope(kind);
  const record = envelope.records[id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  const locators = new Set(inventoryItems.map((item) => item.path));
  if (!locators.has(record.locator)) {
    return { kind: "orphan" };
  }
  const liveHash = await repository.hashFile(hashLocatorFor(kind, record.locator));
  const next = {
    ...record,
    contentHash: liveHash,
    updatedAt: new Date().toISOString(),
    authorId: AUTHOR_ID,
  };
  await repository.saveEnvelope(kind, {
    version: 1,
    records: { ...envelope.records, [id]: next },
  });
  return { kind: "ok", record: { ...next, stale: false, orphan: false } };
}

function toMemoryDto(record, locators, liveHashes) {
  const inInventory = locators.has(record.locator);
  return {
    id: record.id,
    projectId: record.projectId,
    locator: record.locator,
    contentHash: record.contentHash,
    authorId: record.authorId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    fields: record.fields,
    stale: inInventory && liveHashes.get(record.locator) !== record.contentHash,
    orphan: !inInventory,
  };
}
