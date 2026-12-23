import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import {
  defaultConfig,
  ensureHostAndUser,
  parseWhiteRoomConfig,
  userOverlay,
  userRootForProfile,
} from "./config.ts";

const FAKE_HOME = "/tmp/crucible-fake-home";

test("userRootForProfile joins fake homedir with the host profile agent dir", () => {
  assert.equal(userRootForProfile(FAKE_HOME, "cursor"), path.join(FAKE_HOME, ".cursor"));
  assert.equal(userRootForProfile(FAKE_HOME, "claude"), path.join(FAKE_HOME, ".claude"));
  assert.equal(userRootForProfile(FAKE_HOME, "other"), path.join(FAKE_HOME, ".agents"));
  assert.equal(
    userRootForProfile("C:\\Users\\ada", "cursor"),
    path.join("C:\\Users\\ada", ".cursor"),
  );
});

test("parseWhiteRoomConfig migrates local without kind to host and synthesizes user on ensure", () => {
  const parsed = parseWhiteRoomConfig(
    {
      version: 1,
      activeProjectId: "local",
      projects: [
        {
          id: "local",
          profile: "cursor",
          skillsRoot: ".cursor/skills",
          rulesRoot: ".cursor/rules",
          docsRoot: "docs",
          skillsLayout: "nested",
        },
      ],
    },
    "fixture",
  );
  assert.equal(parsed.activeProjectId, "host");
  assert.equal(parsed.projects.length, 1);
  assert.equal(parsed.projects[0]?.id, "host");
  assert.equal(parsed.projects[0]?.kind, "host");
  const ensured = ensureHostAndUser(parsed, { homedir: FAKE_HOME, hostLabel: "app" });
  assert.equal(ensured.projects.length, 2);
  assert.equal(ensured.projects[0]?.kind, "host");
  assert.equal(ensured.projects[0]?.label, "app");
  assert.equal(ensured.projects[1]?.id, "user");
  assert.equal(ensured.projects[1]?.kind, "user");
  assert.equal(ensured.projects[1]?.label, "User");
  assert.equal(ensured.projects[1]?.root, path.join(FAKE_HOME, ".cursor"));
  assert.deepEqual(
    {
      skillsRoot: ensured.projects[1]?.skillsRoot,
      rulesRoot: ensured.projects[1]?.rulesRoot,
      docsRoot: ensured.projects[1]?.docsRoot,
    },
    { skillsRoot: "skills", rulesRoot: "rules", docsRoot: "docs" },
  );
});

test("defaultConfig includes host then user with injected homedir", () => {
  const config = defaultConfig("claude", { homedir: FAKE_HOME, hostLabel: "demo" });
  assert.equal(config.activeProjectId, "host");
  assert.equal(config.projects[0]?.id, "host");
  assert.equal(config.projects[0]?.kind, "host");
  assert.equal(config.projects[0]?.profile, "claude");
  assert.equal(config.projects[0]?.skillsRoot, ".claude/skills");
  assert.equal(config.projects[1]?.id, "user");
  assert.equal(config.projects[1]?.root, path.join(FAKE_HOME, ".claude"));
  assert.equal(config.projects[1]?.skillsRoot, "skills");
});

test("userOverlay uses personal relative roots", () => {
  assert.equal(userOverlay("cursor").skillsRoot, "skills");
  assert.equal(userOverlay("claude").indexFile, "CLAUDE.md");
  assert.equal(userOverlay("other").indexFile, "AGENTS.md");
  assert.equal("skillsLayout" in userOverlay("cursor"), false);
});

test("parseWhiteRoomConfig accepts missing skillsLayout and ignores a nested value", () => {
  const withoutLayout = parseWhiteRoomConfig(
    {
      version: 1,
      activeProjectId: "host",
      projects: [
        {
          id: "host",
          profile: "cursor",
          skillsRoot: ".cursor/skills",
          rulesRoot: ".cursor/rules",
          docsRoot: "docs",
        },
      ],
    },
    "fixture",
  );
  assert.equal("skillsLayout" in (withoutLayout.projects[0] ?? {}), false);
  const withLayout = parseWhiteRoomConfig(
    {
      version: 1,
      activeProjectId: "host",
      projects: [
        {
          id: "host",
          profile: "claude",
          skillsRoot: ".claude/skills",
          rulesRoot: ".claude/rules",
          docsRoot: "docs",
          skillsLayout: "nested",
        },
      ],
    },
    "fixture",
  );
  assert.equal(withLayout.projects[0]?.profile, "claude");
  assert.equal("skillsLayout" in (withLayout.projects[0] ?? {}), false);
});

test("defaultConfig writes omit skillsLayout", () => {
  const config = defaultConfig("cursor", { homedir: FAKE_HOME });
  assert.equal("skillsLayout" in (config.projects[0] ?? {}), false);
  assert.equal("skillsLayout" in (config.projects[1] ?? {}), false);
});

test("ensureHostAndUser keeps linked entries and sorts host, user, then linked by label", () => {
  const ensured = ensureHostAndUser(
    {
      version: 1,
      activeProjectId: "zeta",
      projects: [
        {
          id: "zeta",
          kind: "linked",
          label: "Zeta",
          profile: "cursor",
          skillsRoot: ".cursor/skills",
          rulesRoot: ".cursor/rules",
          docsRoot: "docs",
          skillsLayout: "nested",
          root: "/tmp/zeta",
        },
        {
          id: "alpha",
          kind: "linked",
          label: "Alpha",
          profile: "claude",
          skillsRoot: ".claude/skills",
          rulesRoot: ".claude/rules",
          docsRoot: "docs",
          skillsLayout: "flat",
          indexFile: "CLAUDE.md",
          root: "/tmp/alpha",
        },
      ],
    },
    { homedir: FAKE_HOME, hostLabel: "host-app" },
  );
  assert.deepEqual(
    ensured.projects.map((project) => project.id),
    ["host", "user", "alpha", "zeta"],
  );
  assert.equal(ensured.activeProjectId, "zeta");
});

test("ensureHostAndUser falls back to host when activeProjectId is missing", () => {
  const ensured = ensureHostAndUser(defaultConfig("cursor", { homedir: FAKE_HOME }), {
    homedir: FAKE_HOME,
  });
  const missing = ensureHostAndUser(
    { ...ensured, activeProjectId: "gone" },
    { homedir: FAKE_HOME },
  );
  assert.equal(missing.activeProjectId, "host");
});
