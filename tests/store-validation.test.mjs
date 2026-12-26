// Entry-level stored-state validation guard (2026-12-26), source-pinned.
import assert from "node:assert";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../lib/store.tsx", import.meta.url), "utf8");
assert.match(src, /fin\(v\.shares\) && fin\(v\.avgCost\)/);
assert.match(src, /fin\(g\.qty\) && fin\(g\.trigger\)/);
assert.match(src, /t\.side === "BUY" \|\| t\.side === "SELL"/);
console.log("store-validation OK");
