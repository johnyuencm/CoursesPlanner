/**
 * Pathways (personas) per program (#73). A pathway file is optional.
 * This file has no Node imports, so client code can use it.
 */
import mscsSeattle from "../config/pathways.json";
import { DEFAULT_CATALOG_KEY } from "./catalog-key";
import type { Pathway } from "./types";

/** Each pathway file, by catalog key. Add a program's file here. */
const PATHWAYS: Readonly<Record<string, Pathway[]>> = {
  [DEFAULT_CATALOG_KEY]: mscsSeattle,
};

/** One shared empty list, so a program with no file always gets the same array. */
const NONE: Pathway[] = [];

/** The pathways of one program. A program with no pathway file has none: it never gets the pathways of another program. */
export function programPathways(catalogKey: string): Pathway[] {
  return Object.hasOwn(PATHWAYS, catalogKey) ? PATHWAYS[catalogKey]! : NONE;
}
