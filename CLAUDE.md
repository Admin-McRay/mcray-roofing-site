# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Static HTML site (no framework, no build step): `index.html`, `about.html`, `contact.html`, plus `services/`, `locations/`, and `blog/` subdirectories each with their own `index.html` and per-page HTML files. Single shared `css/styles.css` and `js/script.js`. SEO/schema.org JSON-LD is embedded per-page (see `<script type="application/ld+json">` in `index.html`). `sitemap.xml` and `robots.txt` are maintained by hand alongside the page structure.

**Important:** all asset/stylesheet links use root-absolute paths (e.g. `/css/styles.css`, `/assets/brand/logo-horizontal.png`). Opening an HTML file directly via `file://` breaks styling/images because those paths resolve against the filesystem root, not the project folder. Serve it locally instead:

```
python3 -m http.server 8080
```

then open `http://localhost:8080/index.html`.

## Structure

- `assets/` — images and brand assets (logos, etc.)
- `services/` — one subfolder/page per service line
- `locations/` — one subfolder/page per service area (local SEO)
- `blog/` — blog index + individual posts
