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

The home page first assembles a portrait from curved pixel trails that stream in from the nav buttons and the vinyl player parts. Each landed tile reveals the sharp, full-resolution photo, and the tiles fill in as a diagonal wave until the crisp image is complete with no extra reveal animation. Replace `public/assets/images/profile.jpg` with your own image to change it. The image is sampled automatically and rebuilt from the page elements on each visit. After the portrait is complete, the line-art typewriter in `public/assets/typewriter/typewriter.svg` is revealed by a sweeping light beam, then types the intro name underneath the portrait with its real keys pressing in sync with each character. Once the name lands, the single-line tagline “CTO and software engineer.” types out on line 2, and the typewriter then morphs into the gramophone.

## Skills mixtapes and records

The Skills page groups its 17 animated cassettes into four mixtapes: **Interfaces** (HTML, CSS3, JS, React), **Backend** (PostgreSQL, Redis, Django, Flask), **Cloud and delivery** (AWS, Azure, Docker, NGINX, Git, Linux) and **Hardware** (C, C++, Arduino). Each cassette with public projects links to `/#/projects?skill=<name>`, and each mixtape header links to `/#/projects?tape=<id>`. Skills without a supporting public repository are dimmed, marked “No public record yet” and left unlinked.

The Projects page reads curated records from `src/data/records.json` with the mixtape configuration and lookup helpers in `src/lib/records.js`. Every project hangs on a wall as a pressed vinyl record with its title on the nameplate. Pressing a record (or its nameplate) breaks it into pixels that fly to the turntable, reassemble on the platter and start playback while a holographic liner-notes panel opens with the record's stats, links and Problem / What I decided / Result notes. The page supports `?skill=` and `?tape=` filters, skill chips that link back to filtered views, record anchors such as `/#/projects#portfolio` that scroll to and highlight the matching record, and a list view. A `liveUrl` is only attached when the deployed site has been verified as live.

## Deploying to GitHub Pages

Push to `main`. The workflow in `.github/workflows/deploy.yml` builds the app and deploys `dist/`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.
