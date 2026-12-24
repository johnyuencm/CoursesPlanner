// Pathways per program (#73): pathway files are optional and keyed by catalog key.
// A program with no pathway file has no pathways, so it never shows the pathways of another program.
import { strict as assert } from "node:assert";
import test from "node:test";

import { CATALOGS, DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { programPathways } from "../lib/pathways";

test("MSCS Seattle keeps its pathways under its catalog key, and every other key has none (#73)", () => {
  assert.deepEqual(programPathways(DEFAULT_CATALOG_KEY).map((pathway) => pathway.id),
    ["robotics-software-engineer", "machine-learning", "systems", "general-software-engineer", "data-engineering"]);
  const others = Object.keys(CATALOGS).filter((key) => key !== DEFAULT_CATALOG_KEY);
  assert.equal(others.length, 4, "the four Map-tier programs of #74");
  // An old catalog id, a key that no catalog has, and names that every object has are not catalog keys.
  for (const key of [...others, "neu-mscs-seattle", "northeastern/no-such-program", "", "__proto__", "constructor", "toString"]) {
    assert.deepEqual(programPathways(key), [], key);
  }
});
