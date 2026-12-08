import type { CollectionEntry } from 'astro:content';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const SERIES_WITHOUT_PAGES = new Set([
  'always-somewhere',
  'otherwise',
  'a-world-between-dreams-and-reality',
  'as-a-way-of-remembering-you',
  'in-flowers-always',
]);

export function hasSeriesPage(id: string | undefined): boolean {
  return Boolean(id) && !SERIES_WITHOUT_PAGES.has(id);
}

export function thumbForImage(image: string): string {
  return image.replace(/\.webp$/i, '-thumb.webp');
}

export function thumbFor(artwork: CollectionEntry<'artworks'>): string {
  return artwork.data.thumb ?? thumbForImage(artwork.data.image);
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatMonthYear(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export type ExhibitionStatus = 'current' | 'past' | 'upcoming';

export function exhibitionStatus(
  start: Date,
  end: Date,
  now: Date = new Date(),
): ExhibitionStatus {
  if (now < start) return 'upcoming';
  if (now > end) return 'past';
  return 'current';
}

export function sortByDateDesc<T extends { data: { date: Date } }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function sortByStartDesc<T extends { data: { start: Date } }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.data.start.getTime() - a.data.start.getTime());
}

export function entryRefId(ref: unknown): string {
  if (typeof ref === 'string') return ref;
  if (ref && typeof ref === 'object' && 'id' in ref) {
    const id = (ref as { id?: unknown }).id;
    return typeof id === 'string' ? id : '';
  }
  return '';
}

export function artistRefId(ref: unknown): string {
  return entryRefId(ref);
}

export function seriesRefId(ref: unknown): string {
  return entryRefId(ref);
}

export function firstSentences(value: string | undefined, count: number): string {
  const text = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.split(/(?<=[.!?])\s+/).slice(0, count).join(' ').trim();
}

export function sortSeriesWorks(works: CollectionEntry<'artworks'>[]): CollectionEntry<'artworks'>[] {
  return [...works].sort((a, b) => {
    const orderA = a.data.seriesOrder ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.data.seriesOrder ?? Number.MAX_SAFE_INTEGER;
    return orderA - orderB || a.id.localeCompare(b.id);
  });
}

export function seriesCover(
  series: CollectionEntry<'series'>,
  works: CollectionEntry<'artworks'>[],
): string {
  if (series.data.cover) return series.data.cover;
  const first = sortSeriesWorks(works)[0];
  return first ? thumbFor(first) : '';
}

export function artistLetter(name: string): string {
  const letter = name.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(letter) ? letter : '#';
}

export function artworkAspectStyle(width: number, height: number): string {
  return `aspect-ratio:${width} / ${height}`;
}

export function uniqueColors(artworks: CollectionEntry<'artworks'>[]): string[] {
  const counts = new Map<string, number>();
  for (const art of artworks) {
    for (const color of art.data.colors) {
      const key = color.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([color]) => color);
}

export function parseDimensions(value: string): { width: number; height: number } | null {
  const match = value.match(/([\d.]+)\s*(?:x|×|\u00d7)\s*([\d.]+)/i);
  if (!match) return null;
  const width = Number.parseFloat(match[1]);
  const height = Number.parseFloat(match[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }
  return { width, height };
}

export function sourceLabel(url?: string): string {
  if (!url) return 'Source';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Source';
  }
}

export function categoryTiles<T extends { data: { category?: string; medium?: string; image: string; alt?: string } }>(works: T[]) {
  const groups = new Map<string, { label: string; count: number; image: string }>();
  for (const work of works) {
    const raws = (work.data.category?.trim() || work.data.medium?.trim() || '').split('|').map((s) => s.trim()).filter(Boolean);
    for (const raw of raws) {
      const key = raw.toLocaleLowerCase();
      const existing = groups.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        groups.set(key, { label: raw, count: 1, image: thumbFor(work as any) });
      }
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
