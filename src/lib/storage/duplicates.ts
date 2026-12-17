import { imageAssetKey, referenceKey } from "../utils";
import type { ReferenceScreen } from "./types";

interface Comparable {
  id: string;
  url: string;
  screens?: ReferenceScreen[] | null;
  thumbnailUrl?: string | null;
}

/** Identities a reference is known by: its link, and its lead screenshot. */
export function identityKeys(reference: Omit<Comparable, "id">) {
  const keys: string[] = [];
  const link = referenceKey(reference.url);
  if (link) keys.push(`link:${link}`);
  const lead = reference.screens?.[0]?.src || reference.thumbnailUrl || "";
  // Inline uploads are compared whole; a data URL is its own identity.
  const image = lead.startsWith("data:") ? lead : imageAssetKey(lead);
  if (image) keys.push(`image:${image}`);
  return keys;
}

/** The first saved reference that is the same thing as `candidate`, if any. */
export function findDuplicate<T extends Comparable>(
  references: T[],
  candidate: Omit<Comparable, "id"> & { id?: string },
): T | undefined {
  const wanted = new Set(identityKeys(candidate));
  if (wanted.size === 0) return undefined;
  return references.find(
    (reference) =>
      reference.id !== candidate.id &&
      identityKeys(reference).some((key) => wanted.has(key)),
  );
}

/** Groups of two or more references that share a link or lead screenshot. */
export function duplicateGroups<T extends Comparable>(references: T[]): T[][] {
  const parent = references.map((_, index) => index);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const owner = new Map<string, number>();
  references.forEach((reference, index) => {
    for (const key of identityKeys(reference)) {
      const first = owner.get(key);
      if (first === undefined) owner.set(key, index);
      else parent[find(index)] = find(first);
    }
  });
  const groups = new Map<number, T[]>();
  references.forEach((reference, index) => {
    const root = find(index);
    groups.set(root, [...(groups.get(root) ?? []), reference]);
  });
  return [...groups.values()].filter((group) => group.length > 1);
}
