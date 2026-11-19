# ArtStudio by GraFX

Art and visual communication studio website: illustration, animation, film, publications and exhibitions from Lalitpur, Nepal. Built with Astro content collections and a git-based CMS at `/admin`.

## Framework & stack

| Layer | What we use |
| --- | --- |
| Framework | **[Astro](https://docs.astro.build)** (static output, `output: 'static'`) |
| Language | TypeScript + `.astro` components |
| Content | Astro Content Collections with `glob()` / `file()` loaders and **Zod** schemas (`src/content.config.ts`) |
| Styling | Plain CSS design tokens in `src/styles/global.css` (no Tailwind or CSS framework) |
| CMS | **Sveltia CMS**, configured in `public/admin/config.yml`, loaded from `src/pages/admin/index.astro` |
| Runtime JS | Vanilla TypeScript in `src/scripts/site.ts` (no React/Vue/Svelte on the client) |
| Hosting | Static files in `dist/` (Netlify or Cloudflare Pages) |

Requirements: **Node.js 22+** and npm (see `engines` in `package.json`). No global CLI tools are needed.

## Features

- Editorial home: oversized serif wordmark, salon-style hung wall of artworks that drifts with the mouse, slow discipline marquee, studio story with pull quotes, numbered disciplines with cursor-follow previews
- "Walk through the room": pinned horizontal-scroll project walk-through with scroll-driven reveals and vertical fallback
- Projects index grouped by year plus project detail pages; covers are labelled placeholders
- Works page with Grid / typographic Index view toggle, sticky filters and shareable URLs
- Artwork pages with a custom "View" cursor, zoomable lightbox and curtain-wipe view transitions
- Saved items, Command/Ctrl-K search, light and dark themes, paper-grain texture
- WCAG AA contrast, visible keyboard focus, prefers-reduced-motion support, smooth on phone

## Quick start for new teammates

From the project root, in a terminal:

```sh
node --version          # should be v22 or newer
npm install             # install dependencies (once, and after package.json changes)
npm run dev             # start the dev server
```

Then open **http://localhost:4321** in your browser. Press `Ctrl+C` in the terminal to stop the server.

The repo's `AGENTS.md` uses Astro's background server commands instead:

```sh
npx astro dev --background   # start and leave running
npx astro dev status         # check it
npx astro dev logs           # view output
npx astro dev stop           # stop it
```

To check a production build before pushing:

```sh
npm run build               # outputs static site to dist/
npm run preview             # serves dist/ locally (usually http://localhost:4321)
```

Open **http://localhost:4321/admin** for the CMS. Use Chrome or Edge and choose "Work with Local Repository", then select this project folder. See [CMS](#cms) below.

### Command reference

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies from `package-lock.json` |
| `npm run dev` | Start the dev server with live reload at `http://localhost:4321` |
| `npm run build` | Type-check content and generate `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npx astro dev --background` | Start the dev server detached (per `AGENTS.md`) |
| `npx astro dev stop` | Stop the detached dev server |
| `py scripts/fetch_art.py` | Refresh placeholder images (needs `requests` and `Pillow`) |
| `py scripts/build_content.py` | Regenerate demo content and `site.json` |

## Project structure

```
src/
  components/        header, footer, cards, rails, lightbox, search
  content/           artists, artworks, projects, exhibitions, stories and site settings
  layouts/Base.astro document shell, theme bootstrap and client router
  lib/content.ts     small formatting and collection helpers
  pages/             routes, including projects/[id], artworks/[id] and search-index.json
  scripts/site.ts    all client-side behaviour
  styles/global.css  design tokens and component styles
public/
  admin/             Sveltia CMS
  uploads/           artwork images and thumbnails
scripts/
  fetch_art.py       downloads and processes placeholder open-access images
  build_content.py   regenerates demo content and site.json
```

## Content model

- **Projects**: title, client, year, status (completed/current), cover image, body — from GraFX source content
- **Artworks**: title, artist (relation), image, thumbnail, alt text, year, medium, dimensions, category, mood, subject, colour swatches, pixel width/height, credit, source URL, featured and new flags, plus a description body
- **Artists**: name, optional photo, location, year born, nationality, plus a biography body
- **Exhibitions**: title, start and end dates, summary, cover image and related works
- **Stories**: title, date, author, cover image, excerpt and body
- **Site settings**: title, tagline, about, contact text, meta description, address, email, website, Instagram and the five disciplines (editable by admins) in `src/content/site.json`

Route helpers in `src/lib/content.ts` format dates and resolve thumbnails.

## CMS

- Use **Chrome** or **Edge** for local file system access.
- Start the dev server and open `http://localhost:4321/admin`.
- Choose **Work with Local Repository** and select this project folder to edit content locally. Changes are written straight to `src/content/` and `public/uploads/`.
- The CMS is configured for the GitHub backend (`NeuralGridLabs/art-studio`, `main`). Authenticate with GitHub for the hosted workflow.
- Collections available: projects, artworks, artists, exhibitions, stories and site settings.

## Placeholder collection

All project covers and the hero hung wall use public-domain placeholder images (The Met Open Access and the Art Institute of Chicago, CC0), credited per artwork and labelled “Placeholder image”. No real photographs or commissioned work imagery is used. To regenerate:

```sh
py scripts/fetch_art.py
py scripts/build_content.py
```

`fetch_art.py` needs `requests` and `Pillow`. It respects rate limits and writes WebP files plus thumbnails into `public/uploads/`. `build_content.py` rewrites the demo Markdown files and `site.json`.

## Deploy

### Netlify

- **Build command:** `npm run build`
- **Publish directory:** `dist`

### Cloudflare Pages

- **Build command:** `npm run build`
- **Build output directory:** `dist`

Use Node 22+ in the deployment environment (see `engines` in `package.json`).
