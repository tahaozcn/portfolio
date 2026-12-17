# tahaozcan.vercel.app

Personal portfolio of **Taha Özcan**, software engineer working on systems, networking, cloud and automation.

**Live:** https://tahaozcan.vercel.app

![Preview](public/og.png)

## What it is

A one-page site with a live 3D scene: a low-poly version of me at a desk. Hover a project and the avatar turns to the monitor, which types out that project. Click the avatar to say hi.

The whole scene is built in code. There are no 3D model files: geometry, the hair shell, textures (monitor terminal, phone lock screen, shirt print) are all generated at runtime.

## Stack

- **React 19** + **Vite**
- **three.js** via **@react-three/fiber** and **@react-three/drei**
- **@react-three/postprocessing** for bloom and vignette
- **Lenis** for smooth scrolling
- Hosted on **Vercel**, with a GitHub Actions build check

## Details

- Two-bone IK for the arms (typing hand, mouse hand, wave)
- Scene stops rendering when it is off screen or the tab is hidden
- Resolution and effects drop automatically on slow devices
- Falls back to a static card when WebGL is not available
- Respects `prefers-reduced-motion`; keyboard navigable

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173. `npm run build` writes the production build to `dist/`.

## Deploy

Every push to `main` deploys to production on Vercel. Pull requests get a preview URL.

## Content

Text and projects live in [`src/content.js`](src/content.js).
