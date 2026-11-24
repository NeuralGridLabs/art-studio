import { getCollection } from 'astro:content';
import { artistRefId, thumbFor } from '../lib/content';

export const prerender = true;

export async function GET() {
  const [works, artists, projects] = await Promise.all([
    getCollection('artworks'),
    getCollection('artists'),
    getCollection('projects'),
  ]);
  const artistName = new Map(artists.map((artist) => [artist.id, artist.data.name]));

  const items = [
    ...works.map((work) => ({
      title: work.data.title,
      subtitle: [artistName.get(artistRefId(work.data.artist)), work.data.year].filter(Boolean).join(' · '),
      url: `/artworks/${work.id}`,
      type: 'Works',
      image: thumbFor(work),
    })),
    ...artists.map((artist) => ({
      title: artist.data.name,
      subtitle: [artist.data.nationality, artist.data.location].filter(Boolean).join(' · '),
      url: `/artists/${artist.id}`,
      type: 'Artists',
      image: undefined,
    })),
    ...projects.map((project) => ({
      title: project.data.title,
      subtitle: [project.data.client, project.data.year].filter(Boolean).join(' · '),
      url: `/projects/${project.id}`,
      type: 'Projects',
      image: project.data.thumb ?? project.data.image,
    })),
    { title: 'Home', subtitle: 'Featured works', url: '/', type: 'Pages', image: undefined },
    { title: 'Works', subtitle: 'Browse the collection', url: '/works', type: 'Pages', image: undefined },
    { title: 'Projects', subtitle: 'Studio commissions by client', url: '/projects', type: 'Pages', image: undefined },
    { title: 'Artists', subtitle: 'Browse artists', url: '/artists', type: 'Pages', image: undefined },
    { title: 'About', subtitle: 'About ArtFX', url: '/about', type: 'Pages', image: undefined },
    { title: 'Contact', subtitle: 'Get in touch', url: '/contact', type: 'Pages', image: undefined },
    { title: 'Saved', subtitle: 'Your saved works', url: '/saved', type: 'Pages', image: undefined },
  ];

  return new Response(JSON.stringify({ items }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
