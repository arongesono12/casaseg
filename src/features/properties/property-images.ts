/** Keep property photos consistent across cards, detail and the full-screen gallery. */
export function normalizeImageUrl(value: string) {
  if (value.startsWith('//')) return `https:${value}`;
  return value.replace(/^http:/, 'https:');
}

export function uniquePropertyImages(images: string[]) {
  return Array.from(new Set(images.filter((uri) => uri.trim()).map(normalizeImageUrl)));
}
