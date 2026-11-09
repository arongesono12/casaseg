const DEFAULT_MIN_CARD_WIDTH = 190;
const MAX_FONT_SCALE = 1.6;

/** Keep cards wide enough for readable text and a full-size favorite control. */
export function responsiveGridColumns(
  viewportWidth: number,
  maxContentWidth: number,
  horizontalPadding: number,
  gap: number,
  fontScale: number,
  maxColumns: number,
  baseMinCardWidth: number = DEFAULT_MIN_CARD_WIDTH,
): number {
  const available = Math.max(0, Math.min(viewportWidth, maxContentWidth) - horizontalPadding * 2);
  const minCardWidth = baseMinCardWidth * Math.max(1, Math.min(fontScale, MAX_FONT_SCALE));
  return Math.max(1, Math.min(maxColumns, Math.floor((available + gap) / (minCardWidth + gap))));
}
