const SKILL_FILENAME = "SKILL.md";
const AUTHOR_ID = "local";

export async function syncArtifactMemory(repository, inventory, projectId) {
  await syncKind(repository, "skills", inventory.skills, projectId, skillHashLocator);
  await syncKind(repository, "rules", inventory.rules, projectId, ruleHashLocator);
}

function skillHashLocator(locator) {
  return `${locator}/${SKILL_FILENAME}`;
}

function ruleHashLocator(locator) {
  return locator;
}

async function syncKind(repository, kind, items, projectId, hashLocatorOf) {
  const existed = await repository.hasEnvelope(kind);
  const loaded = await repository.loadEnvelope(kind);
  const records = { ...loaded.records };
  const inventoryLocators = new Set(items.map((item) => item.path));

  for (const item of items) {
    const locator = item.path;
    const liveHash = await repository.hashFile(hashLocatorOf(locator));
    const matched = Object.values(records).find(
      (record) => record.projectId === projectId && record.locator === locator,
    );
    if (matched) {
      continue;
    }
    const orphans = Object.values(records).filter(
      (record) =>
        record.projectId === projectId &&
        !inventoryLocators.has(record.locator) &&
        record.contentHash === liveHash,
    );
    if (orphans.length === 1) {
      const orphan = orphans[0];
      records[orphan.id] = {
        ...orphan,
        locator,
        authorId: AUTHOR_ID,
        updatedAt: nowIso(),
      };
      continue;
    }
    const id = crypto.randomUUID();
    const now = nowIso();
    const minted = {
      id,
      projectId,
      locator,
      contentHash: liveHash,
      authorId: AUTHOR_ID,
      createdAt: now,
      updatedAt: now,
      fields: {},
    };
    if (kind === "skills") {
      minted.scores = [];
      minted.tagIds = [];
      minted.categoryId = null;
    }
    records[id] = minted;
  }

  if (!existed || JSON.stringify(loaded.records) !== JSON.stringify(records)) {
    await repository.saveEnvelope(kind, { version: 1, records });
  }
}

function nowIso() {
  return new Date().toISOString();
}
