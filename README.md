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

## Home portrait

The home page first assembles a portrait from curved pixel trails that stream in from the nav buttons and the vinyl player parts. Each landed tile reveals the sharp, full-resolution photo, and the tiles fill in as a diagonal wave until the crisp image is complete with no extra reveal animation. Replace `public/assets/images/profile.jpg` with your own image to change it. The image is sampled automatically and rebuilt from the page elements on each visit. After the portrait is complete, the line-art typewriter in `public/assets/typewriter/typewriter.svg` is revealed by a sweeping light beam, then types the intro name underneath the portrait with its real keys pressing in sync with each character.

## Deploying to GitHub Pages

Push to `main`. The workflow in `.github/workflows/deploy.yml` builds the app and deploys `dist/`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.
