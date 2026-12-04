# Lumen Studio

A free, open design editor in the style of the popular online design tools: templates, text, shapes,
your own photos, layers, PNG/JPG/PDF export, and **AI image upscaling that runs in your browser**.

## Run it

```bash
npm install
npm run dev
# open http://localhost:3000
```

Works with zero configuration: designs and uploads are saved in your browser (IndexedDB).

## Features

- Home dashboard: size presets (Instagram, Story, Slides, YouTube, Poster, Business card, Logo, custom), templates, your designs
- Editor: left tool sidebar, top bar, central canvas, right properties panel
  - Templates, shapes (square, rounded, circle, triangle, star, line, arrow), text with 12 Google Fonts
  - Upload images (drag & drop), image adjustments (brightness, contrast, blur, B&W, corner radius)
  - Move, resize, rotate, snap to page center/edges, multi-select (Shift+click), align, layers (reorder, hide, lock)
  - Undo/redo, duplicate, keyboard nudging, double-click to edit text, Ctrl+wheel zoom, autosave
  - Download PNG, JPG, or PDF at 1×, 2×, 3×
  - Tables (Elements → Tables): pick a size, edit cells, add or remove rows and columns, column widths, header row, stripes, colors, font
  - Animations: select anything → **Animate** for an entrance effect (fade, rise, slide from any side, zoom, pop, spin, wipe)
    with duration and delay. Click an empty spot on a page → **Transition** for how the page comes in (fade, slide, push, zoom, wipe)
    and how long it shows. Present mode plays them.
  - Download → **MP4** records every visible page as a video with animations and transitions (MP4 in Chrome/Edge/Safari,
    WebM where the browser can't make MP4). Recording runs in real time, so keep the tab open.
  - Paste images with Ctrl+V: screenshots, copied images, image files, or an image link (fetched through `/api/image-proxy`)
  - Dark mode: the sun/moon button in the top bar cycles System → Light → Dark (remembered on this device)
  - Import design / Export file: share a `.lumen.json` design with a friend (images are embedded or kept as R2 links)
- AI tools
  - **AI upscaler 2×/4×**: [UpscalerJS](https://upscalerjs.com) + ESRGAN-slim on TensorFlow.js. Runs on your device, free, private,
    no API key. Model files are bundled in `public/models`. Falls back to high-quality resampling if WebGL isn't available
    or the image is bigger than ~1 megapixel.
  - **AI image generator**: `/api/ai/image` uses Hugging Face (FLUX.1-schnell, then Stable Diffusion 3) when `HF_TOKEN` is set,
    and the free [Pollinations](https://pollinations.ai) service otherwise or when the Hugging Face monthly credit runs out.
  - **AI copywriter**: any OpenAI-compatible free LLM (default Groq, from
    [awesome-freellm-apis](https://github.com/open-free-llm-api/awesome-freellm-apis)). Needs a free `AI_API_KEY`.

## Background remover

Select an image and click **BG Remover** in the top toolbar (or use AI Tools > Background Remover).
- **Remove background with AI:** the silueta model (rembg, MIT) runs in the browser with ONNX Runtime Web. The first run downloads about 60 MB, then it is cached.
- **Remove a color:** a magic-eraser for plain backgrounds, with tolerance and an "only from the edges" option.
- **Restore original** brings the untouched image back.

## Saving to Documents\Lumen

- **Desktop app:** every design is saved automatically as a `.lumen.json` file in `Documents\Lumen`. Deleted designs go to the Recycle Bin.
- **Chrome or Edge:** on the home page click **Choose folder** and pick `Documents`; Lumen makes a `Lumen` folder inside it. After a browser restart, click **Reconnect folder** once.
- Designs made earlier in the browser are copied into the folder the first time it is connected.
- Firefox and Safari can't write to folders, so designs stay in browser storage there.
- You can drop a friend's `.lumen.json` into the folder and it shows up under Your designs.

## Desktop app (Windows)

The `desktop/` folder is a small Electron app that opens Lumen Studio in its own window and saves to `Documents\Lumen`.

```
cd desktop
npm install
npm run dist      # makes desktop/dist/Lumen-Setup.exe
npm start         # or run it without installing
```

Set `LUMEN_URL=http://localhost:3000` before `npm start` to open your local copy instead of the live site.
The web app can also be installed straight from Chrome or Edge (**Get the app** > Install from this browser).
Put the built `Lumen-Setup.exe` in `public/download/` (or set `NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL`) so the **Download for Windows** link works.

## Configure (optional)

Copy `.env.example` to `.env.local` and fill in what you want:

| Variable | What it enables |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sign in + cloud save of designs and uploads |
| `AI_API_KEY` (+ `AI_BASE_URL`, `AI_MODEL`) | AI copywriter (Groq free key: https://console.groq.com/keys) |
| `POLLINATIONS_TOKEN` | Higher rate limits for the image generator |

### Supabase setup

1. Create a free project at https://supabase.com.
2. SQL Editor → paste and run `supabase/schema.sql` (creates `designs`, `uploads`, and the `uploads` storage bucket with row-level security).
3. Settings → API → copy the Project URL and anon key into `.env.local`, restart `npm run dev`.
4. Click **Sign in to sync** → Sign up. (Turn off "Confirm email" in Auth settings if you want instant sign-up.)

When signed in, designs and uploads go to Supabase; when signed out, they stay in the browser.

### Sharing

- **Share → Copy link** (needs Supabase + sign-in): "Only you" or "Anyone with the link", with **Can view** or **Can edit**.
  Links look like `/share/<token>`. Viewers see a read-only page with **Make a copy**; editors get the full editor and their
  changes save to the shared design. Re-run `supabase/schema.sql` if you set Supabase up before sharing existed.
- Note: people editing through a link without signing in can't upload new images (storage needs an account).
- **Make a copy** works everywhere (editor Share menu, home page card, shared view).
- **Without Supabase:** Share → **Design file** downloads a `.lumen.json` file; the other person uses **Import file** on the home page.
  Images you uploaded are embedded in the file.

## Image storage on Cloudflare R2 (optional)

Set `R2_ENDPOINT`, `R2_BUCKET`, `R2_PUBLIC_URL`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in `.env.local`
(see `.env.example`). Uploads, AI upscales and AI images are then sent through `/api/storage` (server side, the secret
never reaches the browser) into the bucket and shown from its public URL. Without them, images stay in Supabase Storage or this browser.

The bucket needs a CORS rule so the canvas can load and export the images:

```json
[{ "AllowedOrigins": ["http://localhost:3000"], "AllowedMethods": ["GET", "HEAD", "PUT"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3600 }]
```

## Your own fonts

Font files live in `public/fonts/custom` and are registered in `src/app/custom-fonts.css`; their names are listed in
`LOCAL_FONT_GROUP` in `src/lib/fonts.ts`. Roboto is open source (OFL). Gotham Rounded and Cambria are commercial fonts:
keep them for personal use and do not redistribute them with the app.

## Tech

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Konva / react-konva · Zustand · jsPDF · Supabase JS · UpscalerJS / TensorFlow.js
