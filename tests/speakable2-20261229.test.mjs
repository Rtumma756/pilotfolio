// Speakable residual (2026-12-29, round 9): the 30b50de fix covered
// unspaced hyphen ranges ("10-12") but a spaced hyphen range
// ("10 - 12", "$1,153 - $1,228") still left a stray hyphen to be read
// out. Chained shapes ("10-12-14", "1-2-3") read as a range plus a
// minus, and phone numbers ("416-555-0134") read as ranges and lost
// the leading zero. Pure functions; written bubble unchanged.
// Run: npm run test:speakable2
import { test } from "node:test";
import assert from "node:assert/strict";
import { toSpeakableChunks } from "../lib/speakable.ts";

const spoken = (s) => toSpeakableChunks(s).join(" ");

test("spaced hyphen range is spoken as a range, no stray hyphen", () => {
  const out = spoken("Range 10 - 12% expected.");
  assert.match(out, /ten to twelve percent/);
  assert.doesNotMatch(out, /-|minus/);
  assert.match(spoken("Steps 10 - 12, 13 - 15 and 20 - 22."), /ten to twelve/);
  assert.match(spoken("Steps 10 - 12, 13 - 15 and 20 - 22."), /thirteen to fifteen/);
  assert.match(spoken("Steps 10 - 12, 13 - 15 and 20 - 22."), /twenty to twenty two/);
});

test("spaced currency range speaks both legs in dollars once", () => {
  const out = spoken("Zone $1,153 - $1,228 today.");
  assert.match(
    out,
    /one thousand one hundred and fifty three to one thousand two hundred and twenty eight dollars/,
  );
  assert.doesNotMatch(out, /-|minus/);
  assert.match(spoken("Zone $1,153 - 1,228 today."), /fifty three to one thousand two hundred and twenty eight dollars/);
  assert.match(spoken("Target $210 - $220."), /two hundred and ten to two hundred and twenty dollars/);
});

test("asymmetric spacing: hyphen attached to first leg is a range, attached to second is a sign", () => {
  assert.match(spoken("Range 10- 12."), /ten to twelve/);
  assert.doesNotMatch(spoken("Range 10- 12."), /-|minus/);
  // "10 -12" is a following negative, not a range: "-$242.88 (-0.24%)"
  // must keep the minus on the parenthetical, not become a range.
  assert.match(spoken("Change 10 -12 today."), /ten minus twelve/);
  assert.doesNotMatch(spoken("Change 10 -12 today."), /-/);
});

test("negative legs of a spaced range keep their sign", () => {
  const out = spoken("Range -10 - -5% today.");
  assert.match(out, /minus ten to minus five percent/);
  assert.doesNotMatch(out, /-/);
  assert.match(spoken("Band -$10 - -$5."), /minus ten dollars to minus five dollars/);
  assert.match(spoken("Band $-10 - $-5."), /minus ten dollars to minus five dollars/);
});

test("percent range with % on both legs reads as a range", () => {
  assert.match(spoken("Return 10% - 12% expected."), /ten percent to twelve percent/);
  assert.doesNotMatch(spoken("Return 10% - 12% expected."), /-|minus/);
});

test("chained hyphen groups pause between groups, never range-plus-minus", () => {
  for (const s of ["Steps 10-12-14 done.", "Steps 10 - 12 - 14 done."]) {
    const out = spoken(s);
    assert.match(out, /ten, twelve, fourteen/);
    assert.doesNotMatch(out, /-|minus| to /);
  }
  assert.match(spoken("Version 1-2-3 shipped."), /one, two, three/);
  assert.match(spoken("ID 123-45-6789 on file."), /one hundred and twenty three, forty five, six thousand seven hundred and eighty nine/);
  assert.doesNotMatch(spoken("As of 2026 - 12 - 24."), /-| to /);
  assert.match(spoken("Return 10% - 12% - 14% path."), /ten percent, twelve percent, fourteen percent/);
});

test("phone numbers read digit by digit, keeping the leading zero", () => {
  const out = spoken("Call 416-555-0134 now.");
  assert.match(out, /four one six, five five five, zero one three four/);
  assert.doesNotMatch(out, /-|minus| to /);
  assert.match(spoken("Call 416 - 555 - 0134 now."), /four one six, five five five, zero one three four/);
  assert.match(spoken("Call (416) 555-0134 now."), /four one six, five five five, zero one three four/);
  assert.match(spoken("Call +1 416-555-0134 now."), /one, four one six, five five five, zero one three four/);
  assert.match(spoken("Call 1-800-555-0134 now."), /one, eight zero zero, five five five, zero one three four/);
});

test("spaced dash between words pauses instead of leaving a stray hyphen", () => {
  const out = spoken("A - B test, state-of-the-art name.");
  assert.match(out, /A, B test/);
  assert.match(out, /state-of-the-art/);
  assert.doesNotMatch(spoken("Summary follows.\n---\nDetails here."), /-/);
});

test("prior speakable behaviour is unchanged", () => {
  assert.match(spoken("Demand zone $172-179, stop $165."), /one hundred and seventy two to one hundred and seventy nine dollars/);
  assert.match(spoken("Loss was -$242.88 (-0.24%)."), /minus two hundred and forty two point eight eight dollars/);
  assert.doesNotMatch(spoken("Loss was -$242.88 (-0.24%)."), /-/);
  assert.match(spoken("Price fell -3% to $97.17."), /minus three percent/);
  assert.match(spoken("R:R is 2.5:1."), /risk to reward is two point five to one/);
  assert.match(spoken("Score 68/100."), /sixty eight out of one hundred/);
  assert.match(spoken("Use a GTT order."), /\bGTT\b/);
  assert.doesNotMatch(spoken("As of 2026-12-24."), / to /);
  assert.doesNotMatch(spoken("Opens 9:15."), / to /);
});
