import { getCollection } from 'astro:content';
import { artistRefId, thumbFor } from '../lib/content';

export const prerender = true;

export async function GET() {
  const [works, artists, projects, stories, exhibitions] = await Promise.all([
    getCollection('artworks'),
    getCollection('artists'),
    getCollection('projects'),
    getCollection('stories'),
    getCollection('exhibitions'),
  ]);

  const artistName = new Map(artists.map((artist) => [artist.id, artist.data.name]));

  const items = [
    ...works.map((work) => ({
      title: work.data.title,
      subtitle: [artistName.get(artistRefId(work.data.artist)), work.data.year].filter(Boolean).join(' · '),
      url: `/artworks/${work.id}`,
      type: 'Work',
      image: thumbFor(work),
    })),
    ...artists.map((artist) => ({
      title: artist.data.name,
      subtitle: [artist.data.nationality, artist.data.location].filter(Boolean).join(' · '),
      url: `/artists/${artist.id}`,
      type: 'Artist',
      image: undefined,
    })),
    ...projects.map((project) => ({
      title: project.data.title,
      subtitle: [project.data.client, project.data.year].filter(Boolean).join(' · '),
      url: `/projects/${project.id}`,
      type: 'Project',
      image: project.data.cover,
    })),
    ...stories.map((story) => ({
      title: story.data.title,
      subtitle: story.data.excerpt,
      url: `/stories/${story.id}`,
      type: 'Story',
      image: story.data.cover,
    })),
    ...exhibitions.map((exhibition) => ({
      title: exhibition.data.title,
      subtitle: exhibition.data.summary,
      url: `/exhibitions/${exhibition.id}`,
      type: 'Exhibition',
      image: exhibition.data.cover,
    })),
    {
      title: 'About the studio',
      subtitle: 'The studio, disciplines and visit details',
      url: '/about',
      type: 'Page',
      image: undefined,
    },
    {
      title: 'Works',
      subtitle: 'Browse the full collection',
      url: '/works',
      type: 'Page',
      image: undefined,
    },
    {
      title: 'Artists',
      subtitle: 'Browse artists in the collection',
      url: '/artists',
      type: 'Page',
      image: undefined,
    },
    {
      title: 'Projects',
      subtitle: 'Browse commissioned and public projects',
      url: '/projects',
      type: 'Page',
      image: undefined,
    },
    {
      title: 'Visit',
      subtitle: 'Address, hours and contact',
      url: '/contact',
      type: 'Page',
      image: undefined,
    },
    {
      title: 'Saved works and artists',
      subtitle: 'Your saved list on this device',
      url: '/saved',
      type: 'Page',
      image: undefined,
    },
  ];

  return new Response(JSON.stringify({ items }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
