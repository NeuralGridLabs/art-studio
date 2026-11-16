# Slow Light Studio

An Astro 5 site for an art studio, with content collections and Sveltia CMS at `/admin`.

## Run locally

```sh
npm install
npm run dev
```

The dev server runs at `http://localhost:4321`.

## Build

```sh
npm run build
npm run preview
```

Production output is written to `dist/`.

## Admins: using `/admin`

- Use **Chrome** or **Edge** (required for local file system access).
- Start the dev server (`npm run dev`) and open `http://localhost:4321/admin`.
- Click **“Work with Local Repository”** and select this project folder to edit content locally. Changes are written directly to the content files in `src/content/` and media in `public/uploads/`.
- The CMS is configured for a GitHub backend (`NeuralGridLabs/art-studio`, `main`). When using the hosted/repo workflow, authenticate with GitHub as configured for Sveltia CMS.

Collections available in the CMS:
- **Artworks**: title, artist (relation), image, alt, year, medium, dimensions, featured, and description (body).
- **Artists**: name, photo, location, and bio (body).
- **Site settings**: title, tagline, about, email, instagram (edits `src/content/site.json`).

## Deploy

### Netlify
- **Build command:** `npm run build`
- **Publish directory:** `dist`

### Cloudflare Pages
- **Build command:** `npm run build`
- **Build output directory:** `dist`

Use Node 22+ in your deployment environment (see `engines` in `package.json`).
