import { defineCollection, reference } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

export const categories = [
  'Painting',
  'Photography',
  'Sculpture',
  'Prints',
  'Works on Paper',
  'Drawing',
  'Textile',
  'Ceramics',
] as const;

export const moods = ['Calm', 'Bold', 'Romantic', 'Transcendent'] as const;
export const subjects = ['Landscape', 'Cityscape', 'Seascape', 'Interior', 'Portrait', 'Abstract'] as const;

const artists = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/artists' }),
  schema: z.object({
    name: z.string(),
    photo: z.string().optional(),
    location: z.string().optional(),
    born: z.string().optional(),
    nationality: z.string().optional(),
    statement: z.string().optional(),
    statementTitle: z.string().optional(),
    notes: z.string().optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    client: z.string(),
    year: z.string(),
    discipline: z.string(),
    image: z.string(),
    thumb: z.string().optional(),
    alt: z.string().optional(),
    summary: z.string(),
    featured: z.boolean().default(false),
  }),
});

const series = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/series' }),
  schema: z.object({
    title: z.string(),
    artist: reference('artists'),
    year: z.number().optional(),
    cover: z.string().optional(),
  }),
});

const artworks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/artworks' }),
  schema: z.object({
    title: z.string(),
    artist: reference('artists'),
    series: reference('series').optional(),
    seriesOrder: z.number().optional(),
    description: z.string().optional(),
    notes: z.string().optional(),
    image: z.string(),
    thumb: z.string().optional(),
    alt: z.string().optional(),
    images: z
      .array(z.object({ image: z.string(), alt: z.string().default('') }))
      .default([]),
    video: z.string().optional(),
    year: z.number().optional(),
    medium: z.string().default(''),
    dimensions: z.string().default(''),
    category: z.string().default(''),
    mood: z.string().default(''),
    subject: z.string().default(''),
    colors: z.array(z.string()).default([]),
    width: z.number(),
    height: z.number(),
    credit: z.string().default(''),
    source: z.string().optional(),
    featured: z.boolean().default(false),
    isNew: z.boolean().default(false),
    heroFocus: z.string().default('50% 50%'),
    focus: z.string().default('50% 50%'),
  }),
});

const site = defineCollection({
  loader: file('./src/content/site.json'),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    about: z.string(),
    metaDescription: z.string(),
    email: z.string(),
    website: z.string(),
    instagram: z.string(),
    introEyebrow: z.string().optional(),
    introTitle: z.string().optional(),
    introText: z.string().optional(),
    introImages: z
      .array(z.object({ image: z.string(), alt: z.string().default('') }))
      .default([]),
  }),
});

export const collections = { artists, artworks, series, projects, site };
