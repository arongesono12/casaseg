import { describe, expect, test } from 'bun:test';
import { cardColumns, SIDE_RAIL_WIDTH, tabsLayout, windowSize } from '../../src/lib/window-size';

describe('window size', () => {
  test('uses the available width, not the device', () => {
    expect(windowSize(375, 812)).toBe('compact');
    expect(windowSize(599, 900)).toBe('compact');
    expect(windowSize(600, 900)).toBe('medium');
    expect(windowSize(839, 900)).toBe('medium');
    expect(windowSize(866, 1385)).toBe('expanded');
    expect(windowSize(1385, 866)).toBe('expanded');
  });
  test('a rotated phone keeps the phone layout', () => {
    const layout = tabsLayout(844, 390, 1);
    expect([layout.hasSideRail, layout.twoPanes, layout.contentWidth]).toEqual([false, false, 844]);
  });
  test('phone layout is untouched', () => {
    const layout = tabsLayout(390, 844, 1);
    expect([layout.hasSideRail, layout.twoPanes, layout.contentWidth, layout.phoneGrid]).toEqual([false, false, 390, true]);
  });
  test('portrait tablets keep bottom navigation and use their full content width', () => {
    for (const [width, height] of [[600, 900], [840, 1200], [866, 1385]] as const) {
      const layout = tabsLayout(width, height, 1);
      expect([layout.hasSideRail, layout.contentWidth, layout.phoneGrid]).toEqual([false, width, false]);
      expect(layout.twoPanes).toBe(width >= 840);
    }
  });
  test('the side rail is subtracted in landscape and the chat keeps more room than the list', () => {
    for (const [width, height] of [[1385, 866], [1920, 1080]] as const) {
      const layout = tabsLayout(width, height, 1);
      expect(layout.hasSideRail).toBe(true);
      expect(layout.contentWidth).toBe(width - SIDE_RAIL_WIDTH);
      expect(layout.twoPanes).toBe(true);
      expect(layout.contentWidth - layout.conversationListWidth).toBeGreaterThan(layout.conversationListWidth);
    }
  });
  test('card lists use one column on phones and up to three on wide windows', () => {
    expect([cardColumns(390, 844, 1), cardColumns(844, 390, 1), cardColumns(700, 900, 1)]).toEqual([1, 1, 1]);
    expect([cardColumns(866, 1385, 1), cardColumns(1385, 866, 1), cardColumns(1385, 866, 1.5)]).toEqual([2, 3, 1]);
  });
  test('large text falls back to a single column', () => {
    expect(tabsLayout(1385, 866, 1.5).twoPanes).toBe(false);
  });
});
