import { expect, test } from "bun:test";
import { resolve } from "node:path";

test("the components compile without diagnostics (check:jsx)", () => {
  const result = Bun.spawnSync({
    cmd: ["bun", "run", "scripts/check-jsx.ts"],
    cwd: resolve(import.meta.dir, ".."),
    stdout: "pipe",
    stderr: "pipe",
  });
  const output = `${result.stdout.toString()}${result.stderr.toString()}`;
  expect(output).toContain("JSX OK");
  expect(result.exitCode).toBe(0);
}, 60_000);
