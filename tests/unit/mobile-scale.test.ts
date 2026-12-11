import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { controlHeight, textSize, touchTarget } from '../../src/constants/mobile-scale';

const SOURCE_ROOT = join(import.meta.dir, '..', '..', 'src');

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry) && entry !== 'mobile-scale.ts' ? [path] : [];
  });
}

function linesMatching(pattern: RegExp): string[] {
  return sourceFiles(SOURCE_ROOT).flatMap((file) => readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => pattern.test(line))
    .map((line) => `${file.slice(SOURCE_ROOT.length + 1)}: ${line.trim().slice(0, 90)}`));
}

describe('mobile scale', () => {
  test('no text is smaller than the readable floor of 12', () => {
    for (const { fontSize } of Object.values(textSize)) {
      expect(fontSize).toBeGreaterThanOrEqual(12);
    }
  });

  test('every size leaves room between wrapped lines', () => {
    for (const { fontSize, lineHeight } of Object.values(textSize)) {
      expect(lineHeight).toBeGreaterThanOrEqual(fontSize * 1.15);
    }
  });

  test('reading text stays at least 15, the iOS subheadline size', () => {
    expect(textSize.md.fontSize).toBeGreaterThanOrEqual(15);
  });

  test('text fields stay at 16 so mobile Safari does not zoom on focus', () => {
    expect(textSize.input.fontSize).toBeGreaterThanOrEqual(16);
  });

  test('every control height reaches the minimum touch target', () => {
    for (const height of Object.values(controlHeight)) {
      expect(height).toBeGreaterThanOrEqual(44);
    }
    expect(touchTarget).toBe(controlHeight.md);
  });

  test('screens take font sizes from the scale instead of writing them by hand', () => {
    expect(linesMatching(/\bfontSize:\s*\d/)).toEqual([]);
  });

  test('screens do not repeat the tiny uppercase labels of the web', () => {
    expect(linesMatching(/textTransform:\s*['"]uppercase['"]/)).toEqual([]);
  });

  test('font weight is chosen with the family, not with fontWeight', () => {
    expect(linesMatching(/\bfontWeight:/)).toEqual([]);
  });
});
