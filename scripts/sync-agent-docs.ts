/**
 * Keeps the agent docs wired in (scripts/agents-map.ts):
 *   - every covered source starts with its pointer line (inserted, or
 *     replaced when it names another doc);
 *   - every existing doc is listed in the `registry.json` item that ships
 *     its source, after that item's last file, with the same file type, so
 *     `sinwan-ui add` installs it beside the component.
 * `registry.json` is edited as text, so its formatting is kept.
 *
 *   bun run sync:agents
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AGENTS, ROOT, coveredEntries, pointerLine } from "./agents-map.ts";
import { REGISTRY_JSON, readRegistryFiles } from "./registry-files.ts";

const POINTER = /^\/\*\* Agent docs: .*\*\/$/;
let pointers = 0;
let listed = 0;

for (const entry of coveredEntries()) {
  const file = join(ROOT, entry.source);
  const source = readFileSync(file, "utf8");
  const [first = "", ...rest] = source.split("\n");
  const wanted = pointerLine(entry);
  if (first === wanted) continue;
  const next = POINTER.test(first) ? [wanted, ...rest].join("\n") : `${wanted}\n${source}`;
  writeFileSync(file, next);
  pointers++;
}

let registry = readFileSync(REGISTRY_JSON, "utf8");
const owners = readRegistryFiles();
const added = new Set<string>();
for (const entry of coveredEntries()) {
  const doc = `src/${entry.doc}`;
  const owner = owners.get(entry.source);
  if (!owner || owner.files.includes(doc) || added.has(doc) || !existsSync(join(AGENTS, entry.doc))) continue;
  const last = owner.files[owner.files.length - 1] ?? entry.source;
  const anchor = `"path": "${last}",\n          "type": "${owners.get(last)?.type ?? owner.type}"\n        }`;
  const at = registry.indexOf(anchor);
  if (at === -1) throw new Error(`registry.json: cannot find the last file of "${owner.item}" (${last})`);
  const end = at + anchor.length;
  const insert = `,\n        {\n          "path": "${doc}",\n          "type": "${owner.type}"\n        }`;
  registry = `${registry.slice(0, end)}${insert}${registry.slice(end)}`;
  // The doc is now the item's last file.
  owner.files.push(doc);
  owners.set(doc, { item: owner.item, type: owner.type, files: owner.files });
  added.add(doc);
  listed++;
}
if (listed > 0) writeFileSync(REGISTRY_JSON, registry);

console.log(`Agent docs synced: ${pointers} pointer line(s) written, ${listed} doc(s) added to registry.json.`);
