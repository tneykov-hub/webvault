import assert from "node:assert/strict";
import test from "node:test";
import { directionalScore, directionForKey, isWebOsTv } from "../lib/tv-navigation.ts";

test("detects LG TV without enabling the TV layout on phones or Windows", () => {
  assert.ok(isWebOsTv("Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 LG Browser/10.00"));
  assert.ok(isWebOsTv("Mozilla/5.0 (WebOS; Linux/SmartTV) AppleWebKit/537.36 Chrome/132.0"));
  assert.equal(isWebOsTv("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), false);
  assert.equal(isWebOsTv("Mozilla/5.0 (Android 15; LG)"), false);
  assert.equal(isWebOsTv("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0)"), false);
});

test("supports both modern directional keys and legacy LG key codes", () => {
  assert.equal(directionForKey("ArrowRight", 0), "right");
  assert.equal(directionForKey("Down", 0), "down");
  assert.equal(directionForKey("Unidentified", 38), "up");
  assert.equal(directionForKey("", 37), "left");
  assert.equal(directionForKey("Enter", 13), undefined);
  assert.equal(directionForKey("Unidentified", 461), undefined);
});

test("navigation prefers the same row and refuses backwards targets", () => {
  const box = (left, top, width = 60) => ({ left, top, right: left + width, bottom: top + 50 });
  const a = box(100, 100);
  assert.ok(directionalScore(a, box(200, 105), "right") < directionalScore(a, box(170, 240), "right"));
  assert.equal(directionalScore(a, box(10, 100), "right"), Infinity);
  assert.equal(directionalScore(a, box(100, 100), "down"), Infinity);
  assert.ok(directionalScore(a, box(100, 20), "up") < Infinity);
});
