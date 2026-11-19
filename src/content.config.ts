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
  }),
});

const artworks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/artworks' }),
  schema: z.object({
    title: z.string(),
    artist: reference('artists'),
    image: z.string(),
    thumb: z.string().optional(),
    alt: z.string().optional(),
    year: z.number().optional(),
    medium: z.string(),
    dimensions: z.string(),
    category: z.enum(categories),
    mood: z.enum(moods),
    subject: z.enum(subjects),
    colors: z.array(z.string()).default([]),
    width: z.number(),
    height: z.number(),
    credit: z.string(),
    source: z.string().optional(),
    featured: z.boolean().default(false),
    isNew: z.boolean().default(false),
  }),
});

const exhibitions = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/exhibitions' }),
  schema: z.object({
    title: z.string(),
    start: z.coerce.date(),
    end: z.coerce.date(),
    summary: z.string(),
    cover: z.string(),
    works: z.array(reference('artworks')).default([]),
  }),
});

const stories = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/stories' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    author: z.string(),
    cover: z.string(),
    excerpt: z.string(),
    body: z.string().optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    client: z.string(),
    year: z.number(),
    status: z.enum(['completed', 'current']).default('completed'),
    cover: z.string(),
    body: z.string(),
  }),
});

const discipline = z.object({
  name: z.string(),
  description: z.string(),
  preview: z.string().optional(),
});

const openingHour = z.object({
  day: z.string(),
  open: z.string(),
  close: z.string(),
});

const site = defineCollection({
  loader: file('./src/content/site.json'),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    about: z.string(),
    contactStart: z.string(),
    metaDescription: z.string(),
    address: z.string(),
    phone: z.string().default('TO CONFIRM'),
    hoursNote: z.string().default('TO CONFIRM'),
    hours: z.array(openingHour).default([]),
    announcement: z
      .object({
        text: z.string(),
        href: z.string(),
        label: z.string().default('Find out more'),
      })
      .optional(),
    email: z.string(),
    website: z.string(),
    instagram: z.string(),
    disciplines: z.array(discipline).default([]),
  }),
});

export const collections = { artists, artworks, exhibitions, stories, projects, site };
