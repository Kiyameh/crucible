import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { serveDashboard } from "./serve-dashboard.ts";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function writeFixture(target: string): void {
  mkdirSync(path.join(target, ".cursor", "skills", "config", "setup-harness"), { recursive: true });
  writeFileSync(
    path.join(target, ".cursor", "skills", "config", "setup-harness", "SKILL.md"),
    `---\nname: setup-harness\ndescription: Install the harness into a project.\nmetadata:\n  dependencies: ""\n---\n\n# setup-harness\n`,
  );
  writeFileSync(
    path.join(target, "crucible-lock.json"),
    `${JSON.stringify(
      {
        catalogVersion: "1",
        installed: [
          {
            name: "setup-harness",
            origin: "own",
            pin: null,
            dest: ".cursor/skills/config/setup-harness",
          },
        ],
        failed: [],
      },
      null,
      2,
    )}\n`,
  );
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("no port"));
        return;
      }
      const port = address.port;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(port);
      });
    });
  });
}

test("serve without lockfile fails", async () => {
  const target = mkdtempSync(path.join(tmpdir(), "crucible-dash-serve-"));
  try {
    await assert.rejects(
      () => serveDashboard({ target, packageRoot, port: 3847, force: false }),
      /crucible-lock.json/,
    );
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});

test("serve returns graph JSON and the map page", async () => {
  const target = mkdtempSync(path.join(tmpdir(), "crucible-dash-serve-"));
  const port = await freePort();
  writeFixture(target);
  const server = await serveDashboard({ target, packageRoot, port, force: false });
  try {
    const graphResponse = await fetch(`${server.url}/api/graph`);
    assert.equal(graphResponse.status, 200);
    const graph = (await graphResponse.json()) as { nodes: Array<{ name: string }> };
    assert.equal(graph.nodes[0]?.name, "setup-harness");

    const page = await fetch(`${server.url}/`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /Mapa del arnés/);

    const missing = await fetch(`${server.url}/nope.js`);
    assert.equal(missing.status, 404);
  } finally {
    await server.close();
    rmSync(target, { recursive: true, force: true });
  }
});

test("force serves without a lockfile", async () => {
  const target = mkdtempSync(path.join(tmpdir(), "crucible-dash-serve-"));
  const port = await freePort();
  const server = await serveDashboard({ target, packageRoot, port, force: true });
  try {
    const graphResponse = await fetch(`${server.url}/api/graph`);
    assert.equal(graphResponse.status, 200);
  } finally {
    await server.close();
    rmSync(target, { recursive: true, force: true });
  }
});

test("occupied port fails", async () => {
  const target = mkdtempSync(path.join(tmpdir(), "crucible-dash-serve-"));
  writeFixture(target);
  const port = await freePort();
  const first = await serveDashboard({ target, packageRoot, port, force: false });
  try {
    await assert.rejects(
      () => serveDashboard({ target, packageRoot, port, force: false }),
      /already in use/,
    );
  } finally {
    await first.close();
    rmSync(target, { recursive: true, force: true });
  }
});
