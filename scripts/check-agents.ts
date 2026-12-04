/**
 * Checks the registry's agent docs (docs beside their sources in `src/`,
 * see scripts/agents-map.ts). Fails when:
 *   - a source file has no doc, or a doc has no source file;
 *   - a doc misses its title, its `> Source:` line or a template heading;
 *     a grouped doc's Source line must name its folder and each of its files;
 *   - a doc does not mention a name its source file exports (drift guard);
 *   - a source file does not start with the pointer line to its doc;
 *   - the registry item that ships a source file does not ship its doc too
 *     (`registry.json`), so `sinwan-ui add` would install code without docs;
 *   - `agents/llms.txt` links a missing doc, or does not link a covered doc.
 *
 *   bun run check:agents      (bun run sync:agents fixes pointers and registry entries)
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import {
  AGENTS,
  COVERED,
  ROOT,
  ROOT_INDEX,
  TEMPLATE_HEADINGS,
  coveredDocs,
  coveredEntries,
  exportedNames,
  isGrouped,
  pointerLine,
} from "./agents-map.ts";
import { readRegistryFiles } from "./registry-files.ts";

const problems: string[] = [];
const entries = coveredEntries();
const expectedDocs = new Set(entries.map((entry) => entry.doc));
const itemFiles = readRegistryFiles();

function mentions(text: string, name: string): boolean {
  const escaped = name.replace(/[$.]/g, "\\$&");
  return new RegExp(`(^|[^\\w$])${escaped}([^\\w$]|$)`).test(text);
}

const structureChecked = new Set<string>();

for (const entry of entries) {
  const docPath = `src/${entry.doc}`;
  const source = readFileSync(join(ROOT, entry.source), "utf8");

  if (source.split("\n", 1)[0] !== pointerLine(entry)) {
    problems.push(`${entry.source}: first line must be ${pointerLine(entry)} (bun run sync:agents)`);
  }

  const shippedWith = itemFiles.get(entry.source);
  if (shippedWith && !shippedWith.files.includes(docPath)) {
    problems.push(`registry.json: item "${shippedWith.item}" ships ${entry.source} but not ${docPath} (bun run sync:agents)`);
  }

  const docFile = join(AGENTS, entry.doc);
  if (!existsSync(docFile)) {
    if (!structureChecked.has(entry.doc)) {
      problems.push(`missing doc: ${docPath} (for ${entry.source})`);
    }
    structureChecked.add(entry.doc);
    continue;
  }
  const doc = readFileSync(docFile, "utf8");
  const lines = doc.split("\n");

  // Title and headings: once per doc (a grouped doc has several entries).
  if (!structureChecked.has(entry.doc)) {
    structureChecked.add(entry.doc);
    if (!lines[0]?.startsWith("# ")) problems.push(`${docPath}: first line must be the "# " title`);
    let from = 0;
    for (const heading of TEMPLATE_HEADINGS) {
      const at = lines.findIndex((line, index) => index >= from && line.trim() === heading);
      if (at === -1) problems.push(`${docPath}: missing or out-of-order heading "${heading}"`);
      else from = at + 1;
    }
  }

  const inSrc = entry.source.replace(/^src\//, "");
  if (isGrouped(inSrc)) {
    const folder = entry.source.slice(0, entry.source.lastIndexOf("/") + 1);
    const file = entry.source.slice(folder.length);
    const sourceLine = lines.find((line) => line.startsWith(`> Source: ${folder} `));
    if (!sourceLine) {
      problems.push(`${docPath}: missing "> Source: ${folder} (files…) · …" line`);
    } else if (!mentions(sourceLine, file)) {
      problems.push(`${docPath}: the Source line does not list ${file}`);
    }
  } else if (!doc.includes(`> Source: ${entry.source} `)) {
    problems.push(`${docPath}: missing "> Source: ${entry.source} · …" line`);
  }

  for (const name of exportedNames(source)) {
    if (!mentions(doc, name)) problems.push(`${docPath}: export "${name}" of ${entry.source} is not documented`);
  }
}

for (const doc of coveredDocs()) {
  if (!expectedDocs.has(doc)) problems.push(`orphan doc: src/${doc} has no source file`);
}

if (!existsSync(ROOT_INDEX)) {
  problems.push("missing root index: agents/llms.txt");
} else {
  const index = readFileSync(ROOT_INDEX, "utf8");
  const links = new Set<string>();
  for (const match of index.matchAll(/\]\(([^)\s]+\.txt)\)/g)) {
    const target = resolve(dirname(ROOT_INDEX), match[1] ?? "");
    if (!existsSync(target)) problems.push(`agents/llms.txt links a missing file: ${match[1]}`);
    links.add(relative(AGENTS, target).split("\\").join("/"));
  }
  for (const doc of expectedDocs) {
    if (!links.has(doc)) problems.push(`agents/llms.txt does not link src/${doc}`);
  }
}

if (problems.length > 0) {
  console.error(`Agent docs are out of date (${problems.length}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(
  `Agent docs OK: ${expectedDocs.size} docs for ${entries.length} files in ${COVERED.join(", ")}.`,
);
