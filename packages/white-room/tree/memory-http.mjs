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
  const op = parsed.op === undefined ? "acknowledge" : parsed.op;
  if (kind === "rules" && op !== "acknowledge") {
    return { kind: "invalid" };
  }
  if (op === "clearScores" || op === "clearCategory" || op === "clearTags") {
    if (parsed.id === undefined && keys.length === 1) {
      return { kind: "ok", op, all: true };
    }
    if (typeof parsed.id === "string" && parsed.id && keys.length === 2) {
      return { kind: "ok", op, id: parsed.id };
    }
    return { kind: "invalid" };
  }
  if (typeof parsed.id !== "string" || !parsed.id) {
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
  if (op === "addTag" || op === "removeTag") {
    if (keys.length !== 3 || typeof parsed.tagId !== "string" || !parsed.tagId) {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id, tagId: parsed.tagId };
  }
  if (op === "setCategory") {
    if (keys.length !== 3 || typeof parsed.categoryId !== "string" || !parsed.categoryId) {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id, categoryId: parsed.categoryId };
  }
  return { kind: "invalid" };
}

export function parseTagsPatchBody(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { kind: "invalid" };
  }
  const keys = Object.keys(parsed);
  const op = parsed.op;
  if (op === "createTag") {
    if (keys.length !== 2 || typeof parsed.label !== "string") {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, label: parsed.label };
  }
  if (op === "updateTag") {
    if (keys.length !== 3 || typeof parsed.id !== "string" || !parsed.id || typeof parsed.label !== "string") {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id, label: parsed.label };
  }
  if (op === "deleteTag") {
    if (keys.length !== 2 || typeof parsed.id !== "string" || !parsed.id) {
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
  const locators = new Set(inventoryItems.map((item) => item.path));
  if (command.op === "clearScores" && command.all) {
    const now = new Date().toISOString();
    const records = { ...envelope.records };
    let cleared = 0;
    for (const record of Object.values(records)) {
      if (record.projectId !== projectId || !locators.has(record.locator)) {
        continue;
      }
      records[record.id] = {
        ...record,
        scores: [],
        updatedAt: now,
        authorId: AUTHOR_ID,
      };
      cleared += 1;
    }
    await repository.saveEnvelope("skills", { version: 1, records });
    return { kind: "ok", record: { cleared } };
  }
  const record = envelope.records[command.id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  if (!locators.has(record.locator)) {
    return { kind: "orphan" };
  }
  const scores = [...record.scores];
  if (command.op === "appendScore") {
    scores.push(command.value);
  } else if (command.op === "clearScores") {
    scores.length = 0;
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
  if (Array.isArray(record.tagIds)) {
    dto.tagIds = record.tagIds;
  }
  if ("categoryId" in record) {
    dto.categoryId = record.categoryId;
  }
  return dto;
}

function normalizeLabel(label) {
  return label.trim();
}

function labelKey(label) {
  return normalizeLabel(label).toLowerCase();
}

function toTagDto(record) {
  return {
    id: record.id,
    projectId: record.projectId,
    label: record.label,
    authorId: record.authorId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function duplicateLabel(records, projectId, key, exceptId) {
  return Object.values(records).some(
    (record) =>
      record.projectId === projectId &&
      record.id !== exceptId &&
      labelKey(record.label) === key,
  );
}

export async function listTagDtos(repository, projectId) {
  const envelope = await repository.loadEnvelope("tags");
  return Object.values(envelope.records)
    .filter((record) => record.projectId === projectId)
    .map(toTagDto)
    .sort((left, right) => left.label.localeCompare(right.label));
}

export async function createTag(repository, projectId, label) {
  const trimmed = normalizeLabel(label);
  if (!trimmed) {
    return { kind: "empty" };
  }
  const envelope = await repository.loadEnvelope("tags");
  if (duplicateLabel(envelope.records, projectId, labelKey(trimmed))) {
    return { kind: "duplicate" };
  }
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const record = {
    id,
    projectId,
    label: trimmed,
    authorId: AUTHOR_ID,
    createdAt: now,
    updatedAt: now,
  };
  await repository.saveEnvelope("tags", {
    version: 1,
    records: { ...envelope.records, [id]: record },
  });
  return { kind: "ok", record: toTagDto(record) };
}

export async function updateTag(repository, projectId, id, label) {
  const trimmed = normalizeLabel(label);
  if (!trimmed) {
    return { kind: "empty" };
  }
  const envelope = await repository.loadEnvelope("tags");
  const record = envelope.records[id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  if (duplicateLabel(envelope.records, projectId, labelKey(trimmed), id)) {
    return { kind: "duplicate" };
  }
  if (record.label === trimmed) {
    return { kind: "ok", record: toTagDto(record) };
  }
  const next = {
    ...record,
    label: trimmed,
    authorId: AUTHOR_ID,
    updatedAt: new Date().toISOString(),
  };
  await repository.saveEnvelope("tags", {
    version: 1,
    records: { ...envelope.records, [id]: next },
  });
  return { kind: "ok", record: toTagDto(next) };
}

export async function deleteTag(repository, projectId, id) {
  const envelope = await repository.loadEnvelope("tags");
  const record = envelope.records[id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  const records = { ...envelope.records };
  delete records[id];
  const skills = await repository.loadEnvelope("skills");
  const nextSkills = { ...skills.records };
  let skillsChanged = false;
  for (const [skillId, skill] of Object.entries(nextSkills)) {
    if (skill.projectId !== projectId || !Array.isArray(skill.tagIds) || !skill.tagIds.includes(id)) {
      continue;
    }
    nextSkills[skillId] = {
      ...skill,
      tagIds: skill.tagIds.filter((tagId) => tagId !== id),
    };
    skillsChanged = true;
  }
  await repository.saveEnvelope("tags", { version: 1, records });
  if (skillsChanged) {
    await repository.saveEnvelope("skills", { version: 1, records: nextSkills });
  }
  return { kind: "ok", record: { id } };
}

export function parseCategoriesPatchBody(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { kind: "invalid" };
  }
  const keys = Object.keys(parsed);
  const op = parsed.op;
  if (op === "createCategory") {
    if (keys.length !== 2 || typeof parsed.label !== "string") {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, label: parsed.label };
  }
  if (op === "updateCategory") {
    if (keys.length !== 3 || typeof parsed.id !== "string" || !parsed.id || typeof parsed.label !== "string") {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id, label: parsed.label };
  }
  if (op === "deleteCategory") {
    if (keys.length !== 2 || typeof parsed.id !== "string" || !parsed.id) {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id };
  }
  return { kind: "invalid" };
}

function toCategoryDto(record) {
  return toTagDto(record);
}

export async function listCategoryDtos(repository, projectId) {
  const envelope = await repository.loadEnvelope("categories");
  return Object.values(envelope.records)
    .filter((record) => record.projectId === projectId)
    .map(toCategoryDto)
    .sort((left, right) => left.label.localeCompare(right.label));
}

export async function createCategory(repository, projectId, label) {
  const trimmed = normalizeLabel(label);
  if (!trimmed) {
    return { kind: "empty" };
  }
  const envelope = await repository.loadEnvelope("categories");
  if (duplicateLabel(envelope.records, projectId, labelKey(trimmed))) {
    return { kind: "duplicate" };
  }
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const record = {
    id,
    projectId,
    label: trimmed,
    authorId: AUTHOR_ID,
    createdAt: now,
    updatedAt: now,
  };
  await repository.saveEnvelope("categories", {
    version: 1,
    records: { ...envelope.records, [id]: record },
  });
  return { kind: "ok", record: toCategoryDto(record) };
}

export async function updateCategory(repository, projectId, id, label) {
  const trimmed = normalizeLabel(label);
  if (!trimmed) {
    return { kind: "empty" };
  }
  const envelope = await repository.loadEnvelope("categories");
  const record = envelope.records[id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  if (duplicateLabel(envelope.records, projectId, labelKey(trimmed), id)) {
    return { kind: "duplicate" };
  }
  if (record.label === trimmed) {
    return { kind: "ok", record: toCategoryDto(record) };
  }
  const next = {
    ...record,
    label: trimmed,
    authorId: AUTHOR_ID,
    updatedAt: new Date().toISOString(),
  };
  await repository.saveEnvelope("categories", {
    version: 1,
    records: { ...envelope.records, [id]: next },
  });
  return { kind: "ok", record: toCategoryDto(next) };
}

export async function deleteCategory(repository, projectId, id) {
  const envelope = await repository.loadEnvelope("categories");
  const record = envelope.records[id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  const records = { ...envelope.records };
  delete records[id];
  const skills = await repository.loadEnvelope("skills");
  const nextSkills = { ...skills.records };
  let skillsChanged = false;
  for (const [skillId, skill] of Object.entries(nextSkills)) {
    if (skill.projectId !== projectId || skill.categoryId !== id) {
      continue;
    }
    nextSkills[skillId] = {
      ...skill,
      categoryId: null,
    };
    skillsChanged = true;
  }
  await repository.saveEnvelope("categories", { version: 1, records });
  if (skillsChanged) {
    await repository.saveEnvelope("skills", { version: 1, records: nextSkills });
  }
  return { kind: "ok", record: { id } };
}

async function mutateLiveSkills(repository, inventoryItems, projectId, command, mutate) {
  const envelope = await repository.loadEnvelope("skills");
  const locators = new Set(inventoryItems.map((item) => item.path));
  const now = new Date().toISOString();
  if (command.all) {
    const records = { ...envelope.records };
    let cleared = 0;
    for (const record of Object.values(envelope.records)) {
      if (record.projectId !== projectId || !locators.has(record.locator)) {
        continue;
      }
      records[record.id] = {
        ...mutate(record),
        updatedAt: now,
        authorId: AUTHOR_ID,
      };
      cleared += 1;
    }
    await repository.saveEnvelope("skills", { version: 1, records });
    return { kind: "ok", record: { cleared } };
  }
  const record = envelope.records[command.id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  if (!locators.has(record.locator)) {
    return { kind: "orphan" };
  }
  const next = {
    ...mutate(record),
    updatedAt: now,
    authorId: AUTHOR_ID,
  };
  await repository.saveEnvelope("skills", {
    version: 1,
    records: { ...envelope.records, [command.id]: next },
  });
  const liveHash = await repository.hashFile(hashLocatorFor("skills", next.locator));
  return { kind: "ok", record: toMemoryDto(next, locators, new Map([[next.locator, liveHash]])) };
}

export async function applyClearTags(repository, inventoryItems, projectId, command) {
  return mutateLiveSkills(repository, inventoryItems, projectId, command, (record) => ({
    ...record,
    tagIds: [],
  }));
}

export async function applySkillCategoryOp(repository, inventoryItems, projectId, command) {
  if (command.op === "clearCategory" && command.all) {
    return mutateLiveSkills(repository, inventoryItems, projectId, command, (record) => ({
      ...record,
      categoryId: null,
    }));
  }
  const envelope = await repository.loadEnvelope("skills");
  const record = envelope.records[command.id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  const locators = new Set(inventoryItems.map((item) => item.path));
  if (!locators.has(record.locator)) {
    return { kind: "orphan" };
  }
  let nextCategoryId = record.categoryId ?? null;
  if (command.op === "setCategory") {
    const categories = await repository.loadEnvelope("categories");
    const category = categories.records[command.categoryId];
    if (!category || category.projectId !== projectId) {
      return { kind: "missing" };
    }
    nextCategoryId = command.categoryId;
  } else {
    nextCategoryId = null;
  }
  if (record.categoryId === nextCategoryId) {
    const liveHash = await repository.hashFile(hashLocatorFor("skills", record.locator));
    return {
      kind: "ok",
      record: toMemoryDto(record, locators, new Map([[record.locator, liveHash]])),
    };
  }
  const next = {
    ...record,
    categoryId: nextCategoryId,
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseDependenciesPatchBody(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { kind: "invalid" };
  }
  const keys = Object.keys(parsed);
  const op = parsed.op;
  if (op === "createDependency") {
    if (
      keys.length !== 3 ||
      typeof parsed.fromId !== "string" ||
      typeof parsed.toId !== "string" ||
      !UUID.test(parsed.fromId) ||
      !UUID.test(parsed.toId)
    ) {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, fromId: parsed.fromId, toId: parsed.toId };
  }
  if (op === "deleteDependency") {
    if (keys.length !== 2 || typeof parsed.id !== "string" || !parsed.id) {
      return { kind: "invalid" };
    }
    return { kind: "ok", op, id: parsed.id };
  }
  if (op === "clearDependencies") {
    if (keys.length === 1) {
      return { kind: "ok", op, all: true };
    }
    if (keys.length === 2 && typeof parsed.skillId === "string" && parsed.skillId) {
      return { kind: "ok", op, skillId: parsed.skillId };
    }
    return { kind: "invalid" };
  }
  return { kind: "invalid" };
}

function toDependencyDto(record) {
  return {
    id: record.id,
    projectId: record.projectId,
    fromId: record.fromId,
    toId: record.toId,
    authorId: record.authorId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export async function listDependencyDtos(repository, projectId) {
  const envelope = await repository.loadEnvelope("dependencies");
  return Object.values(envelope.records)
    .filter((record) => record.projectId === projectId)
    .map(toDependencyDto)
    .sort((left, right) => {
      const fromCmp = left.fromId.localeCompare(right.fromId);
      return fromCmp !== 0 ? fromCmp : left.toId.localeCompare(right.toId);
    });
}

export async function createDependency(repository, inventoryItems, projectId, fromId, toId) {
  if (fromId === toId) {
    return { kind: "invalid" };
  }
  const skills = await repository.loadEnvelope("skills");
  const from = skills.records[fromId];
  const to = skills.records[toId];
  if (!from || from.projectId !== projectId || !to || to.projectId !== projectId) {
    return { kind: "missing" };
  }
  const locators = new Set(inventoryItems.map((item) => item.path));
  if (!locators.has(from.locator) || !locators.has(to.locator)) {
    return { kind: "orphan" };
  }
  const envelope = await repository.loadEnvelope("dependencies");
  const existing = Object.values(envelope.records).find(
    (record) => record.projectId === projectId && record.fromId === fromId && record.toId === toId,
  );
  if (existing) {
    return { kind: "ok", record: toDependencyDto(existing) };
  }
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const record = {
    id,
    projectId,
    fromId,
    toId,
    authorId: AUTHOR_ID,
    createdAt: now,
    updatedAt: now,
  };
  await repository.saveEnvelope("dependencies", {
    version: 1,
    records: { ...envelope.records, [id]: record },
  });
  return { kind: "ok", record: toDependencyDto(record) };
}

export async function clearDependencies(repository, projectId, skillId) {
  const envelope = await repository.loadEnvelope("dependencies");
  const records = { ...envelope.records };
  let cleared = 0;
  for (const record of Object.values(envelope.records)) {
    if (record.projectId !== projectId) {
      continue;
    }
    if (skillId && record.fromId !== skillId && record.toId !== skillId) {
      continue;
    }
    delete records[record.id];
    cleared += 1;
  }
  await repository.saveEnvelope("dependencies", { version: 1, records });
  return { kind: "ok", record: { cleared } };
}

export async function deleteDependency(repository, projectId, id) {
  const envelope = await repository.loadEnvelope("dependencies");
  const record = envelope.records[id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  const records = { ...envelope.records };
  delete records[id];
  await repository.saveEnvelope("dependencies", { version: 1, records });
  return { kind: "ok", record: { id } };
}

export async function applySkillTagOp(repository, inventoryItems, projectId, command) {
  const envelope = await repository.loadEnvelope("skills");
  const record = envelope.records[command.id];
  if (!record || record.projectId !== projectId) {
    return { kind: "missing" };
  }
  const locators = new Set(inventoryItems.map((item) => item.path));
  if (!locators.has(record.locator)) {
    return { kind: "orphan" };
  }
  const tagIds = Array.isArray(record.tagIds) ? [...record.tagIds] : [];
  if (command.op === "addTag") {
    const tags = await repository.loadEnvelope("tags");
    const tag = tags.records[command.tagId];
    if (!tag || tag.projectId !== projectId) {
      return { kind: "missing" };
    }
    if (tagIds.includes(command.tagId)) {
      const liveHash = await repository.hashFile(hashLocatorFor("skills", record.locator));
      return {
        kind: "ok",
        record: toMemoryDto(record, locators, new Map([[record.locator, liveHash]])),
      };
    }
    tagIds.push(command.tagId);
  } else if (!tagIds.includes(command.tagId)) {
    const liveHash = await repository.hashFile(hashLocatorFor("skills", record.locator));
    return {
      kind: "ok",
      record: toMemoryDto(record, locators, new Map([[record.locator, liveHash]])),
    };
  } else {
    const index = tagIds.indexOf(command.tagId);
    tagIds.splice(index, 1);
  }
  const next = {
    ...record,
    tagIds,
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
