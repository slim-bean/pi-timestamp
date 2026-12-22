import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const host = createRequire(import.meta.resolve('@earendil-works/pi-coding-agent'));
const { minimatch } = host('minimatch');

test('JSON proto options cannot poison a later independent default match', () => {
  const pattern = 'private-cache-isolation-20261206.txt';
  const file = pattern.toUpperCase();
  const options = JSON.parse('{"__proto__":{"nocase":true}}');
  assert.equal(minimatch(file, pattern, options), false);
  assert.equal(minimatch(file, pattern), false);
  assert.equal(minimatch(file, pattern, { nocase: true }), true);
  assert.equal(minimatch(file, pattern), false);
  assert.equal(Object.hasOwn(Object.prototype, 'nocase'), false);
});

test('inherited legitimate options are snapshotted without cross-caller leakage', () => {
  const pattern = 'inherited-options-isolation-20261206.txt';
  const file = pattern.toUpperCase();
  const prototype = { nocase: true };
  const options = Object.create(prototype);
  assert.equal(minimatch(file, pattern, options), true);
  prototype.nocase = false;
  assert.equal(minimatch(file, pattern, options), false);
  assert.equal(minimatch(file, pattern), false);
  assert.equal(minimatch(file, pattern, { nocase: true }), true);
});

test('brace alternatives cannot complete each other\'s unmatched character class', () => {
  // Host extension/skill discovery must not combine literal brackets from
  // separate brace alternatives into a synthetic character class.
  const pattern = 'src/{a*[,b*]}/file.ts';
  const alternatives = ['src/a*[/file.ts', 'src/b*]/file.ts'];
  const fixtures = [
    ['src/a[/file.ts', true], ['src/aXYZ[/file.ts', true],
    ['src/b]/file.ts', true], ['src/bXYZ]/file.ts', true],
    ['src/ab/file.ts', false], ['src/a/file.ts', false],
    ['src/other/file.ts', false], ['src/a[/file.js', false],
  ];
  for (const [file, expected] of fixtures) {
    assert.equal(alternatives.some((part) => minimatch(file, part)), expected, file);
    assert.equal(minimatch(file, pattern), expected, file);
  }
});
