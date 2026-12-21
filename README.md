# tahaozcan.vercel.app

Personal portfolio of **Taha Özcan**, software engineer working on systems, networking, cloud and automation.

**Live:** https://tahaozcan.vercel.app

![Preview](public/og.jpg)

## What it is

A one-page site set on the Bosphorus. Scrolling moves one continuous camera from the sea floor to above the clouds, and the sections follow the climb:

| Where | Section |
| --- | --- |
| Before dawn, on the water | Intro |
| A fiber cable on the sea floor | About |
| Four ferries and four rowboats | Projects |
| Traffic on the bridge deck | At work |
| Up the tower, through the fog | Experience |
| The top of the tower at sunrise | Contact |

The gauge on the right shows the real camera altitude and doubles as the section menu. Click the avatar at the top to say hi.

The whole scene is built in code. There are no 3D model or image files: the bridge, city, ferries, water, sky and avatar are all generated at runtime.

## Stack

- **React 19** + **Vite** for the page
- **three.js**, used directly, for the scene
- Hosted on **Vercel**, with a GitHub Actions build check

## Details

- Planar water reflections, with a waterline transition when the camera goes under
- Raymarched volumetric fog, rendered at half resolution and upsampled by depth
- One shared atmosphere for every material, so sea, city and sky change together from night to sunrise
- A variable font whose width follows the altitude
- Resolution drops automatically on slow devices
- The text stays readable as a plain page when WebGL is not available
- Respects `prefers-reduced-motion`

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173. `npm run build` writes the production build to `dist/`.

For debugging, `?s=<0..10>` jumps to a point on the camera path and `?t=<seconds>` freezes time.

## Deploy

Every push to `main` deploys to production on Vercel. Pull requests get a preview URL.

## Content

Text and projects live in [`src/content.js`](src/content.js). The scene lives in [`src/gl/`](src/gl).
