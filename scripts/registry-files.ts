/**
 * Which registry item ships which file (`registry.json`), for the agent-docs
 * scripts: a doc must be listed in the item that ships its source.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./agents-map.ts";

export const REGISTRY_JSON = join(ROOT, "registry.json");

interface ManifestFile {
  path: string;
  type: string;
}

interface ManifestItem {
  name: string;
  files: ManifestFile[];
}

function isManifest(value: unknown): value is { items: ManifestItem[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "items" in value &&
    Array.isArray(value.items)
  );
}

/** Source path → the item shipping it, with every file path and the source's file type. */
export function readRegistryFiles(): Map<string, { item: string; type: string; files: string[] }> {
  const manifest: unknown = JSON.parse(readFileSync(REGISTRY_JSON, "utf8"));
  if (!isManifest(manifest)) throw new Error("registry.json has no items array");
  const owners = new Map<string, { item: string; type: string; files: string[] }>();
  for (const item of manifest.items) {
    const files = item.files.map((file) => file.path);
    for (const file of item.files) {
      owners.set(file.path, { item: item.name, type: file.type, files });
    }
  }
  return owners;
}
