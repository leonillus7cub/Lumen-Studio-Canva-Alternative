# Lumen Studio for Windows (desktop app)

A small Electron wrapper around the Lumen Studio web app. Designs save automatically to
`Documents\Lumen` as `.lumen.json` files (deleted designs go to the Recycle Bin).

- Run it without installing: `npm install` then `npm start`
- Use your local dev server instead of the live site: `set LUMEN_URL=http://localhost:3000 && npm start`
- Build the installer: `npm run dist` -> `dist/Lumen-Setup.exe`

The app opens the live site, so web updates appear in the desktop app without reinstalling.
The licensed fonts in `public/fonts/private` are never part of this app.
