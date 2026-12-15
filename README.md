# GDM Robotics website

Source of [gdmrobotics.com](https://gdmrobotics.com), built with [Vite](https://vite.dev).

```sh
npm install
npm run dev     # local preview
npm run build   # build into dist/
```

Pushing to `main` deploys the site.

English is served at `/`, Turkish at `/tr/`. All page text lives in `src/i18n/en.json` and
`src/i18n/tr.json` (same keys in both); the page itself is `src/partials/home.html`.
The comparison video has words burned in, so each language has its own files, named in its JSON
(`simulation.videoAv1`, `videoH264`, `poster`).

`/social/` is the page the printed QR code opens.
Profiles are one list, `site.social` in `vite.config.js`.
