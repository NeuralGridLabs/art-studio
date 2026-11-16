import { defineCollection, reference } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const artists = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/artists' }),
  schema: z.object({
    name: z.string(),
    photo: z.string().optional(),
    location: z.string().optional(),
  }),
});

const artworks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/artworks' }),
  schema: z.object({
    title: z.string(),
    artist: reference('artists'),
    image: z.string(),
    alt: z.string().optional(),
    year: z.number().optional(),
    medium: z.string(),
    dimensions: z.string(),
    featured: z.boolean().default(false),
  }),
});

const site = defineCollection({
  loader: file('./src/content/site.json'),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    about: z.string(),
    email: z.string(),
    instagram: z.string(),
  }),
});

export const collections = { artists, artworks, site };
