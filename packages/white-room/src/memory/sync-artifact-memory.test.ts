import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createFsMetadataRepository } from "../../tree/fs-metadata-repository.mjs";
import { readInventory } from "../../tree/read-inventory.mjs";
import { syncArtifactMemory } from "../../tree/sync-artifact-memory.mjs";

const LANTERN_SKILL = `---
name: lantern
---

# Lantern
`;
const LANTERN_EDITED = `---
name: lantern
version: 2
---

# Lantern
`;
const SAFETY_RULE = `# Safety

Do not skip checks.
`;
const IDENTICAL_SKILL = "identical-bytes\n";
const LANTERN_HASH = "ab6442c309b8f8e1356bec5a42c122aac15b7a1c39785c71e999f72ec6dec4dc";
const LANTERN_EDITED_HASH = "679fc34c7419cf1e72ac21978496ca0b5600427d5e43c91af4b9692af17c9d6e";
const SAFETY_HASH = "892b01526e5e78a0d83c7483282ef16c76545ff6171d7d306d02648a8c4a3bdc";
const IDENTICAL_HASH = "b8d85798b36557ea914a5ce8262c1c9874f165e5795dadb92a9e41bf3060335c";
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TREE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../tree");

function writeFile(root: string, relativePath: string, contents: string): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, contents);
}

function writeOverlay(project: string): void {
  writeFile(
    project,
    ".crucible/config.json",
    `${JSON.stringify({
      version: 1,
      activeProjectId: "host",
      projects: [
        {
          id: "host",
          profile: "other",
          skillsRoot: "kit/skills",
          rulesRoot: "kit/rules",
          docsRoot: "notes",
        },
      ],
    })}\n`,
  );
}

test("first skill sync mints a UUID and stores the SKILL.md SHA-256 in skills.json", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const repository = createFsMetadataRepository(project);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const envelope = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    assert.equal(envelope.version, 1);
    const records = Object.values(envelope.records) as Array<Record<string, unknown>>;
    assert.equal(records.length, 1);
    const record = records[0];
    assert.equal(typeof record?.id, "string");
    assert.match(String(record?.id), UUID_RE);
    assert.equal(envelope.records[String(record?.id)], record);
    assert.equal(record?.projectId, "host");
    assert.equal(record?.locator, "kit/skills/ops/lantern");
    assert.equal(record?.contentHash, LANTERN_HASH);
    assert.equal(record?.authorId, "local");
    assert.equal(String(record?.createdAt).endsWith("Z"), true);
    assert.equal(record?.updatedAt, record?.createdAt);
    assert.deepEqual(record?.fields, {});
    assert.deepEqual(record?.scores, []);
    assert.deepEqual(record?.tagIds, []);
    assert.equal(record?.categoryId, null);
    assert.equal("dependsOnIds" in record, false);
    assert.equal("fromId" in record, false);
    assert.equal("toId" in record, false);
    assert.equal(
      existsSync(path.join(project, "kit/skills/ops/lantern/SKILL.md")),
      true,
    );
    assert.equal(
      readFileSync(path.join(project, "kit/skills/ops/lantern/SKILL.md"), "utf8"),
      LANTERN_SKILL,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("first rule sync mints a UUID and hashes the rule file into rules.json", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    const repository = createFsMetadataRepository(project);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const envelope = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/rules.json"), "utf8"),
    );
    assert.equal(envelope.version, 1);
    const records = Object.values(envelope.records) as Array<Record<string, unknown>>;
    assert.equal(records.length, 1);
    const record = records[0];
    assert.match(String(record?.id), UUID_RE);
    assert.equal(record?.locator, "kit/rules/team/safety.md");
    assert.equal(record?.contentHash, SAFETY_HASH);
    assert.equal(record?.authorId, "local");
    assert.deepEqual(record?.fields, {});
    assert.equal("scores" in (record ?? {}), false);
    assert.equal("tagIds" in (record ?? {}), false);
    assert.equal("categoryId" in (record ?? {}), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("locator match keeps id and frozen contentHash when bytes change", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const repository = createFsMetadataRepository(project);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const first = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const original = Object.values(first.records)[0] as Record<string, unknown>;
    first.records[String(original.id)].scores = [4, 5];
    first.records[String(original.id)].tagIds = ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"];
    first.records[String(original.id)].categoryId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    writeFile(project, ".crucible/memory/skills.json", `${JSON.stringify(first, null, 2)}\n`);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_EDITED);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const second = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const updated = Object.values(second.records)[0] as Record<string, unknown>;
    assert.equal(updated?.id, original?.id);
    assert.equal(updated?.contentHash, LANTERN_HASH);
    assert.equal(updated?.contentHash !== LANTERN_EDITED_HASH, true);
    assert.equal(updated?.locator, "kit/skills/ops/lantern");
    assert.equal(updated?.createdAt, original?.createdAt);
    assert.equal(updated?.updatedAt, original?.updatedAt);
    assert.deepEqual(updated?.scores, original?.scores);
    assert.deepEqual(updated?.tagIds, original?.tagIds);
    assert.equal(updated?.categoryId, original?.categoryId);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("unique orphan with the same hash rebinds id to the new locator", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const repository = createFsMetadataRepository(project);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const first = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const original = Object.values(first.records)[0] as Record<string, unknown>;
    first.records[String(original.id)].scores = [2];
    first.records[String(original.id)].tagIds = ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"];
    first.records[String(original.id)].categoryId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    writeFile(project, ".crucible/memory/skills.json", `${JSON.stringify(first, null, 2)}\n`);
    mkdirSync(path.join(project, "kit/skills/craft"), { recursive: true });
    renameSync(
      path.join(project, "kit/skills/ops/lantern"),
      path.join(project, "kit/skills/craft/lantern"),
    );
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const second = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const records = Object.values(second.records) as Array<Record<string, unknown>>;
    assert.equal(records.length, 1);
    assert.equal(records[0]?.id, original?.id);
    assert.equal(records[0]?.contentHash, LANTERN_HASH);
    assert.equal(records[0]?.locator, "kit/skills/craft/lantern");
    assert.equal(records[0]?.updatedAt !== original?.updatedAt, true);
    assert.deepEqual(records[0]?.scores, original?.scores);
    assert.deepEqual(records[0]?.tagIds, original?.tagIds);
    assert.equal(records[0]?.categoryId, original?.categoryId);
    assert.equal(existsSync(path.join(project, ".crucible/memory/dependencies.json")), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("two new files with identical bytes mint two UUIDs that share a hash", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", IDENTICAL_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", IDENTICAL_SKILL);
    const repository = createFsMetadataRepository(project);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const envelope = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const records = Object.values(envelope.records) as Array<Record<string, unknown>>;
    assert.equal(records.length, 2);
    assert.equal(records[0]?.id !== records[1]?.id, true);
    assert.equal(records[0]?.contentHash, IDENTICAL_HASH);
    assert.equal(records[1]?.contentHash, IDENTICAL_HASH);
    const locators = records.map((record) => record.locator).toSorted();
    assert.deepEqual(locators, ["kit/skills/ops/beacon", "kit/skills/ops/lantern"]);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("a disappeared locator stays in records as an orphan", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const repository = createFsMetadataRepository(project);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const first = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const original = Object.values(first.records)[0] as Record<string, unknown>;
    rmSync(path.join(project, "kit/skills/ops/lantern"), { recursive: true, force: true });
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const second = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const records = Object.values(second.records) as Array<Record<string, unknown>>;
    assert.equal(records.length, 1);
    assert.equal(records[0]?.id, original?.id);
    assert.equal(records[0]?.locator, "kit/skills/ops/lantern");
    assert.equal(records[0]?.contentHash, LANTERN_HASH);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

function skillRecordFields(locator: string, contentHash: string): Record<string, unknown> {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    projectId: "host",
    locator,
    contentHash,
    authorId: "local",
    createdAt: "2026-12-24T00:00:00.000Z",
    updatedAt: "2026-12-24T00:00:00.000Z",
    fields: {},
    scores: [],
    tagIds: [],
    categoryId: null,
  };
}

test("skill scores that are not integers 1-5 fail parse and leave bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const invalids = [[0], [6], [1.5], "1"];
    for (const scores of invalids) {
      const invalid = `${JSON.stringify({
        version: 1,
        records: {
          "11111111-1111-4111-8111-111111111111": {
            ...skillRecordFields("kit/skills/ops/lantern", LANTERN_HASH),
            scores,
          },
        },
      })}\n`;
      writeFile(project, ".crucible/memory/skills.json", invalid);
      const repository = createFsMetadataRepository(project);
      const inventory = await readInventory(project);
      await assert.rejects(() => syncArtifactMemory(repository, inventory, "host"), /envelope/i);
      assert.equal(readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"), invalid);
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("rules record with tagIds fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "11111111-1111-4111-8111-111111111111",
          projectId: "host",
          locator: "kit/rules/team/safety.md",
          contentHash: SAFETY_HASH,
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
          fields: {},
          tagIds: [],
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/rules.json", invalid);
    const repository = createFsMetadataRepository(project);
    const inventory = await readInventory(project);
    await assert.rejects(() => syncArtifactMemory(repository, inventory, "host"), /envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/rules.json"), "utf8"), invalid);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("invalid tags JSON throws and leaves the file bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    const garbage = "{not json";
    writeFile(project, ".crucible/memory/tags.json", garbage);
    const repository = createFsMetadataRepository(project);
    await assert.rejects(() => repository.loadEnvelope("tags"), /memory|json|envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/tags.json"), "utf8"), garbage);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("tag record key that does not match id fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "22222222-2222-4222-8222-222222222222",
          projectId: "host",
          label: "ops",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/tags.json", invalid);
    const repository = createFsMetadataRepository(project);
    await assert.rejects(() => repository.loadEnvelope("tags"), /envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/tags.json"), "utf8"), invalid);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("skill record with dependsOnIds fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          ...skillRecordFields("kit/skills/ops/lantern", LANTERN_HASH),
          dependsOnIds: ["22222222-2222-4222-8222-222222222222"],
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/skills.json", invalid);
    const repository = createFsMetadataRepository(project);
    const inventory = await readInventory(project);
    await assert.rejects(() => syncArtifactMemory(repository, inventory, "host"), /envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"), invalid);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("rules record with fromId or toId fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "11111111-1111-4111-8111-111111111111",
          projectId: "host",
          locator: "kit/rules/team/safety.md",
          contentHash: SAFETY_HASH,
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
          fields: {},
          fromId: "22222222-2222-4222-8222-222222222222",
          toId: "33333333-3333-4333-8333-333333333333",
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/rules.json", invalid);
    const repository = createFsMetadataRepository(project);
    const inventory = await readInventory(project);
    await assert.rejects(() => syncArtifactMemory(repository, inventory, "host"), /envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/rules.json"), "utf8"), invalid);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("rules record with categoryId fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "11111111-1111-4111-8111-111111111111",
          projectId: "host",
          locator: "kit/rules/team/safety.md",
          contentHash: SAFETY_HASH,
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
          fields: {},
          categoryId: null,
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/rules.json", invalid);
    const repository = createFsMetadataRepository(project);
    const inventory = await readInventory(project);
    await assert.rejects(() => syncArtifactMemory(repository, inventory, "host"), /envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/rules.json"), "utf8"), invalid);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("invalid categories JSON throws and leaves the file bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    const garbage = "{not json";
    writeFile(project, ".crucible/memory/categories.json", garbage);
    const repository = createFsMetadataRepository(project);
    await assert.rejects(() => repository.loadEnvelope("categories"), /memory|json|envelope/i);
    assert.equal(
      readFileSync(path.join(project, ".crucible/memory/categories.json"), "utf8"),
      garbage,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("category record key that does not match id fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "22222222-2222-4222-8222-222222222222",
          projectId: "host",
          label: "ops",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/categories.json", invalid);
    const repository = createFsMetadataRepository(project);
    await assert.rejects(() => repository.loadEnvelope("categories"), /envelope/i);
    assert.equal(
      readFileSync(path.join(project, ".crucible/memory/categories.json"), "utf8"),
      invalid,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("a valid dependencies envelope loads with fromId and toId UUIDs", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    const valid = {
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "11111111-1111-4111-8111-111111111111",
          projectId: "host",
          fromId: "22222222-2222-4222-8222-222222222222",
          toId: "33333333-3333-4333-8333-333333333333",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
        },
      },
    };
    writeFile(project, ".crucible/memory/dependencies.json", `${JSON.stringify(valid, null, 2)}\n`);
    const repository = createFsMetadataRepository(project);
    const envelope = await repository.loadEnvelope("dependencies");
    assert.equal(envelope.version, 1);
    const record = envelope.records["11111111-1111-4111-8111-111111111111"];
    assert.equal(record?.fromId, "22222222-2222-4222-8222-222222222222");
    assert.equal(record?.toId, "33333333-3333-4333-8333-333333333333");
    assert.equal(record?.projectId, "host");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("invalid dependencies JSON throws and leaves the file bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    const garbage = "{not json";
    writeFile(project, ".crucible/memory/dependencies.json", garbage);
    const repository = createFsMetadataRepository(project);
    await assert.rejects(() => repository.loadEnvelope("dependencies"), /memory|json|envelope/i);
    assert.equal(
      readFileSync(path.join(project, ".crucible/memory/dependencies.json"), "utf8"),
      garbage,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("dependency record key that does not match id fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "22222222-2222-4222-8222-222222222222",
          projectId: "host",
          fromId: "33333333-3333-4333-8333-333333333333",
          toId: "44444444-4444-4444-8444-444444444444",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/dependencies.json", invalid);
    const repository = createFsMetadataRepository(project);
    await assert.rejects(() => repository.loadEnvelope("dependencies"), /envelope/i);
    assert.equal(
      readFileSync(path.join(project, ".crucible/memory/dependencies.json"), "utf8"),
      invalid,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("dependency record with non-UUID fromId or toId fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "11111111-1111-4111-8111-111111111111",
          projectId: "host",
          fromId: "lantern",
          toId: "beacon",
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/dependencies.json", invalid);
    const repository = createFsMetadataRepository(project);
    await assert.rejects(() => repository.loadEnvelope("dependencies"), /envelope/i);
    assert.equal(
      readFileSync(path.join(project, ".crucible/memory/dependencies.json"), "utf8"),
      invalid,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("rules record with scores fails parse and leaves bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/rules/team/safety.md", SAFETY_RULE);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "11111111-1111-4111-8111-111111111111",
          projectId: "host",
          locator: "kit/rules/team/safety.md",
          contentHash: SAFETY_HASH,
          authorId: "local",
          createdAt: "2026-12-24T00:00:00.000Z",
          updatedAt: "2026-12-24T00:00:00.000Z",
          fields: {},
          scores: [],
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/rules.json", invalid);
    const repository = createFsMetadataRepository(project);
    const inventory = await readInventory(project);
    await assert.rejects(() => syncArtifactMemory(repository, inventory, "host"), /envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/rules.json"), "utf8"), invalid);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("invalid memory schema throws and leaves the file bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const invalid = `${JSON.stringify({ version: 2, records: {} })}\n`;
    writeFile(project, ".crucible/memory/skills.json", invalid);
    const repository = createFsMetadataRepository(project);
    const inventory = await readInventory(project);
    await assert.rejects(() => syncArtifactMemory(repository, inventory, "host"), /envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"), invalid);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("non-UTC timestamp in the envelope throws and leaves the file bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const invalid = `${JSON.stringify({
      version: 1,
      records: {
        "11111111-1111-4111-8111-111111111111": {
          id: "11111111-1111-4111-8111-111111111111",
          projectId: "host",
          locator: "kit/skills/ops/lantern",
          contentHash: LANTERN_HASH,
          authorId: "local",
          createdAt: "2026-12-23 19:45:00",
          updatedAt: "2026-12-23 19:45:00",
          fields: {},
          scores: [],
          tagIds: [],
          categoryId: null,
        },
      },
    })}\n`;
    writeFile(project, ".crucible/memory/skills.json", invalid);
    const repository = createFsMetadataRepository(project);
    const inventory = await readInventory(project);
    await assert.rejects(() => syncArtifactMemory(repository, inventory, "host"), /envelope/i);
    assert.equal(readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"), invalid);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("invalid memory JSON throws and leaves the file bytes unchanged", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const garbage = "{not json";
    writeFile(project, ".crucible/memory/skills.json", garbage);
    const repository = createFsMetadataRepository(project);
    const inventory = await readInventory(project);
    await assert.rejects(
      () => syncArtifactMemory(repository, inventory, "host"),
      /memory|json|envelope/i,
    );
    assert.equal(readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"), garbage);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("readInventory does not create .crucible/memory", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    await readInventory(project);
    assert.equal(existsSync(path.join(project, ".crucible/memory")), false);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("several orphans with the same hash mint a new UUID", async () => {
  const project = mkdtempSync(path.join(tmpdir(), "wr-memory-"));
  try {
    writeOverlay(project);
    writeFile(project, "kit/skills/ops/lantern/SKILL.md", IDENTICAL_SKILL);
    writeFile(project, "kit/skills/ops/beacon/SKILL.md", IDENTICAL_SKILL);
    const repository = createFsMetadataRepository(project);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const first = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const originalIds = Object.keys(first.records).toSorted();
    rmSync(path.join(project, "kit/skills/ops/lantern"), { recursive: true, force: true });
    rmSync(path.join(project, "kit/skills/ops/beacon"), { recursive: true, force: true });
    writeFile(project, "kit/skills/ops/signal/SKILL.md", IDENTICAL_SKILL);
    await syncArtifactMemory(repository, await readInventory(project), "host");
    const second = JSON.parse(
      readFileSync(path.join(project, ".crucible/memory/skills.json"), "utf8"),
    );
    const records = Object.values(second.records) as Array<Record<string, unknown>>;
    assert.equal(records.length, 3);
    const signal = records.find((record) => record.locator === "kit/skills/ops/signal");
    assert.equal(originalIds.includes(String(signal?.id)), false);
    assert.equal(signal?.contentHash, IDENTICAL_HASH);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("envelopes live on the host while content hashes use the source disk root", async () => {
  const host = mkdtempSync(path.join(tmpdir(), "wr-memory-host-"));
  const source = mkdtempSync(path.join(tmpdir(), "wr-memory-src-"));
  try {
    writeOverlay(source);
    writeFile(source, "kit/skills/ops/lantern/SKILL.md", LANTERN_SKILL);
    const repository = createFsMetadataRepository(host, { contentRoot: source });
    await syncArtifactMemory(repository, await readInventory(source), "linked-kit");
    const envelope = JSON.parse(
      readFileSync(path.join(host, ".crucible/memory/skills.json"), "utf8"),
    );
    const record = Object.values(envelope.records)[0] as Record<string, unknown>;
    assert.equal(record?.projectId, "linked-kit");
    assert.equal(record?.contentHash, LANTERN_HASH);
    assert.equal(existsSync(path.join(source, ".crucible/memory")), false);
  } finally {
    rmSync(host, { recursive: true, force: true });
    rmSync(source, { recursive: true, force: true });
  }
});

test("only the FS adapter imports node:fs among memory modules", () => {
  const adapter = readFileSync(path.join(TREE_DIR, "fs-metadata-repository.mjs"), "utf8");
  const sync = readFileSync(path.join(TREE_DIR, "sync-artifact-memory.mjs"), "utf8");
  const envelope = readFileSync(path.join(TREE_DIR, "memory-envelope.mjs"), "utf8");
  assert.match(adapter, /from "node:fs"/);
  assert.equal(sync.includes("node:fs"), false);
  assert.equal(envelope.includes("node:fs"), false);
});
