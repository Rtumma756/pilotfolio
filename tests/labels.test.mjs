// Stale-labels guard (Dec 25, 2026): past dates not presented as future.
import { readFileSync } from "node:fs";
import assert from "node:assert";
const lb = readFileSync(new URL("../components/Leaderboard.tsx", import.meta.url), "utf8");
assert.doesNotMatch(lb, /Lock-up unlocks to watch: Dec 15, 2026/);
assert.match(lb, /Dec 15, 2026 \(303M shares — that date has passed\)/);
const data = readFileSync(new URL("../lib/data.ts", import.meta.url), "utf8");
assert.match(data, /DATA_AS_OF = "Nov 25, 2026"/);
assert.match(data, /stale, not live/);
console.log("labels OK");
