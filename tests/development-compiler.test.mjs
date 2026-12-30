import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));

test("native TypeScript launcher enforces the real Pi Working-message API", async () => {
  // Keep module resolution local, with a space in the path to exercise the native launcher.
  const dir = await mkdtemp(path.join(root, ".compiler contract-"));
  const fixture = path.join(dir, "working-message.mts");
  try {
    const compile = () => spawnSync(process.execPath, [
      path.join(root, "node_modules/typescript/bin/tsc"), "--noEmit", "--ignoreConfig", "--skipLibCheck",
      "--target", "es2022", "--module", "nodenext", fixture,
    ], { cwd: root, encoding: "utf8", timeout: 30000 });
    const source = (value) => `import type { ExtensionContext } from "@earendil-works/pi-coding-agent";\ndeclare const ctx: ExtensionContext;\nctx.ui.setWorkingMessage(${value});\n`;
    await writeFile(fixture, source('"Working… · 2s total"'));
    const valid = compile();
    assert.ifError(valid.error);
    assert.equal(valid.status, 0, valid.stdout + valid.stderr);
    await writeFile(fixture, source("123"));
    const invalid = compile();
    assert.ifError(invalid.error);
    assert.notEqual(invalid.status, 0, "an invalid Working-message value must be rejected");
    assert.match(invalid.stdout + invalid.stderr, /TS2345/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
