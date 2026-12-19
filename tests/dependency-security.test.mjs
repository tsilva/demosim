import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("the patched Nano ID generator safely handles the zero-size denial-of-service case", () => {
  const result = spawnSync(
    process.execPath,
    [
      "-e",
      "const { customAlphabet } = require('nanoid'); process.stdout.write(JSON.stringify(customAlphabet('abc', 0)()));",
    ],
    {
      cwd: repositoryRoot,
      encoding: "utf8",
      timeout: 1_000,
    },
  );

  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '""');
});

test("Nano ID still generates legitimate identifiers", () => {
  const result = spawnSync(
    process.execPath,
    [
      "-e",
      "const { customAlphabet } = require('nanoid'); process.stdout.write(customAlphabet('abc', 12)());",
    ],
    { cwd: repositoryRoot, encoding: "utf8", timeout: 1_000 },
  );

  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^[abc]{12}$/);
});

test("the lock is registry-only and keeps Nano ID on the patched floor", async () => {
  const lock = load(await readFile(resolve(repositoryRoot, "pnpm-lock.yaml"), "utf8"));
  const registryPackage = /^(@[^/@]+\/)?[^/@]+@\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/;
  const nanoidVersions = [];

  for (const [name, { resolution }] of Object.entries(lock.packages)) {
    const { integrity, tarball, ...otherFields } = resolution;
    assert.match(name, registryPackage);
    assert.ok(integrity, `${name} is missing an integrity hash`);
    assert.deepEqual(otherFields, {}, `${name} uses a non-registry resolution`);
    if (tarball !== undefined) {
      assert.match(tarball, /^https:\/\/registry\.npmjs\.org\//);
    }
    if (name.startsWith("nanoid@")) {
      nanoidVersions.push(name.slice("nanoid@".length));
    }
  }

  assert.ok(nanoidVersions.length, "expected Nano ID in the lockfile");
  for (const version of nanoidVersions) {
    const [major, minor, patch] = version.split(/[.+-]/).map(Number);
    assert.ok(
      major > 3 || (major === 3 && (minor > 3 || (minor === 3 && patch >= 18))),
      `expected Nano ID >=3.3.18, received ${version}`,
    );
  }
});
