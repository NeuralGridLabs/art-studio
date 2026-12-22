# arbor

arbor is an online gallery of artworks, artists and client projects. Built with Astro content collections and a git-based CMS at `/admin`.

## Stack

- Astro (static output), TypeScript and `.astro` components
-6iii Plain CSS design tokens in `src/styles/global.css`
- Vanilla TypeScript for all client-side behaviour in `src/scripts/site.ts`
- Content collections for artworks, artists, projects and site settings
- Sveltia CMS configured in `public/admin/config.yml`

Requires Node.js 22+ and npm (see `engines` in `package.json`).

## Commands

```sh
npm install
npx astro dev --background   # start detached dev server
npx astro dev status
npx astro dev logs
npx astro dev stop
npm run build                # type-check content and build to dist/
npm run preview
node scripts/visual-check.mjs  # Playwright screenshots + layout checks
```

## Structure

```
src/
  components/  header, footer, hero slideshow, artwork/artist cards, search, lightbox
  content/     artists, artworks, projects, site.json
  layouts/     Base.astro
  lib/         content helpers
  pages/       home, works, projects, project detail, artists, artist detail, artwork detail, about, contact, saved, 404, admin
  scripts/     site.ts
  styles/      global.css
public/
  admin/       CMS config
  uploads/     artwork images and thumbnails
screenshots/  before/ and after/ captures at 375, 768 and 1440
```

## Routes

Home, Works, Projects, project detail, Artists, artist detail, artwork detail, About, Contact, Saved and Search (keyboard shortcut and mobile tab).

## Content model

- **Artworks**: title, artist, image, thumbnail, alt, year, medium, dimensions, category, mood, subject, colours, pixel dimensions, credit, source, `featured`, `isNew`, `heroFocus` and a short description.
- **Artists**: name, optional photo, location, nationality, born and a short biography.
- **Projects**: title, client, date/year, discipline, placeholder image, thumbnail, alt, short summary, `featured` and a full description.
- **Site settings**: title, tagline, about, meta description, email and social links.

`heroFocus` controls the focal point of an artwork in the home slideshow; `featured` adds it to the Featured works grid. The theme toggle persists globally across every page through `localStorage`.
