# Portfolio

Personal portfolio built with React and Vite.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

The site is a single-page React app. Routes use hash URLs (`/#/`, `/#/contact`, `/#/skills`, `/#/projects`) so it works on any static host, including GitHub Pages.

## Deploying to GitHub Pages

Push to `main`. The workflow in `.github/workflows/deploy.yml` builds the app and deploys `dist/`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.
