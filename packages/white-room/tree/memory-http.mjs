const SKILL_FILENAME = "SKILL.md";
const AUTHOR_ID = "local";
const MIN_SCORE = 1;
const MAX_SCORE = 5;

export function hashLocatorFor(kind, locator) {
  return kind === "skills" ? `${locator}/${SKILL_FILENAME}` : locator;
}

export function parseMemoryPatchBody(kind, parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { kind: "invalid" };
  }
  const keys = Object.keys(parsed);
  if (typeof parsed.id !== "string" || !parsed.id) {
    return { kind: "invalid" };
  }
  const op = parsed.op === undefined ? "acknowledge" : parsed.op;
  if (kind === "rules" && op !== "acknowledge") {
    return { kind: "invalid" };
  }
  if (op === "acknowledge") {
    if (!keys.every((key) => key === "id" || key === "op")) {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id };
  }
  if (op === "appendScore") {
    if (keys.length !== 3 || !("value" in parsed)) {
      return { kind: "invalid" };
    }
    const value = parsed.value;
    if (!Number.isInteger(value) || value < MIN_SCORE || value > MAX_SCORE) {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id, value };
  }
  if (op === "removeLastScore") {
    if (keys.length !== 2) {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id };
  }
  return { kind: "invalid" };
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
  return { kind: "ok", record: toMemoryDto(next, locators, new Map([[next.locator, liveHash]])) };
}

export async function applySkillScoreOp(repository, inventoryItems, projectId, command) {
  const envelope = await repository.loadEnvelope("skills");
  const record = envelope.records[command.id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  const locators = new Set(inventoryItems.map((item) => item.path));
  if (!locators.has(record.locator)) {
    return { kind: "orphan" };
  }
  const scores = [...record.scores];
  if (command.op === "appendScore") {
    scores.push(command.value);
  } else if (scores.length === 0) {
    return { kind: "empty" };
  } else {
    scores.pop();
  }
  const next = {
    ...record,
    scores,
    updatedAt: new Date().toISOString(),
    authorId: AUTHOR_ID,
  };
  await repository.saveEnvelope("skills", {
    version: 1,
    records: { ...envelope.records, [command.id]: next },
  });
  const liveHash = await repository.hashFile(hashLocatorFor("skills", next.locator));
  return { kind: "ok", record: toMemoryDto(next, locators, new Map([[next.locator, liveHash]])) };
}

function toMemoryDto(record, locators, liveHashes) {
  const inInventory = locators.has(record.locator);
  const dto = {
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
  if (Array.isArray(record.scores)) {
    dto.scores = record.scores;
  }
  return dto;
}
