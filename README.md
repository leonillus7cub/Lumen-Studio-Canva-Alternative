<div align="center">

# 🎨 Lumen Studio

### Design anything. Free forever. Right in your browser. ✨

Templates · Text · Shapes · Layers · Animations · MP4/PNG/PDF export · On-device AI

<br/>

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-7c5cff?style=for-the-badge&logo=pwa&logoColor=white)
![Price](https://img.shields.io/badge/price-free-22c55e?style=for-the-badge)

<br/>

<img src="docs/home.png" alt="Lumen Studio home page" width="900"/>

</div>

---

## 👀 Preview

<div align="center">
  <img src="docs/editor.png" alt="Lumen Studio editor with a Weekend Sale template" width="900"/>
  <p><i>The editor: tool sidebar, canvas, and properties panel.</i></p>
</div>

## ✨ Highlights

| | |
|---|---|
| 📐 **Size presets** | Instagram, Story, Slides, YouTube, Facebook, Poster, Business card, Logo, or custom |
| 🧩 **22+ templates** | Start from a ready design and make it yours |
| 🔤 **Text and fonts** | 12 Google Fonts plus your own custom fonts |
| 🖼️ **Images** | Drag & drop, paste with `Ctrl+V`, crop, filters, corner radius |
| 🗂️ **Layers** | Reorder, hide, lock, align, snap to guides, multi-select |
| 📊 **Tables** | Editable cells, rows, columns, stripes, colors |
| 🎬 **Animation** | Entrance effects, page transitions, present mode |
| 📤 **Export** | PNG, JPG, PDF at 1x/2x/3x, or **MP4 video** |
| 🌙 **Dark mode** | System, light, or dark, remembered per device |
| 📱 **Installable** | Works as a PWA and as a Windows desktop app |

## 🤖 AI tools (free, no account needed)

- 🔍 **AI upscaler 2x/4x**: ESRGAN on TensorFlow.js, runs on your device. Private and free.
- 🪄 **Background remover**: the silueta model runs in your browser with ONNX Runtime Web.
- 🧽 **Magic eraser**: remove a plain color background with tolerance control.
- 🖌️ **AI image generator**: Hugging Face FLUX/SD3, with a free Pollinations fallback.
- ✍️ **AI copywriter**: any OpenAI-compatible LLM (Groq free tier by default).

## 🚀 Quick start

```bash
git clone https://github.com/leonillus7cub/Lumen-.git
cd Lumen-
npm install
npm run dev
# open http://localhost:3000
```

It works with zero configuration. Designs and uploads are saved in your browser (IndexedDB).

## ⌨️ Handy shortcuts

| Key | Action | Key | Action |
|---|---|---|---|
| `T` | Text | `R` | Rectangle |
| `O` | Circle | `L` | Line |
| `Ctrl+Z` | Undo | `Ctrl+Shift+Z` | Redo |
| `Ctrl+Wheel` | Zoom | `Shift+Click` | Multi-select |

---

## 🪄 Background remover

Select an image and click **BG Remover** in the top toolbar (or use AI Tools > Background Remover).
- **Remove background with AI:** the silueta model (rembg, MIT) runs in the browser with ONNX Runtime Web. The first run downloads about 60 MB, then it is cached.
- **Remove a color:** a magic-eraser for plain backgrounds, with tolerance and an "only from the edges" option.
- **Restore original** brings the untouched image back.

## 💾 Saving to Documents\Lumen

- **Desktop app:** every design is saved automatically as a `.lumen.json` file in `Documents\Lumen`. Deleted designs go to the Recycle Bin.
- **Chrome or Edge:** on the home page click **Choose folder** and pick `Documents`; Lumen makes a `Lumen` folder inside it. After a browser restart, click **Reconnect folder** once.
- Designs made earlier in the browser are copied into the folder the first time it is connected.
- Firefox and Safari can't write to folders, so designs stay in browser storage there.
- You can drop a friend's `.lumen.json` into the folder and it shows up under Your designs.

## 🖥️ Desktop app (Windows)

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

## ⚙️ Configure (optional)

Copy `.env.example` to `.env.local` and fill in what you want:

| Variable | What it enables |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sign in + cloud save of designs and uploads |
| `AI_API_KEY` (+ `AI_BASE_URL`, `AI_MODEL`) | AI copywriter (Groq free key: https://console.groq.com/keys) |
| `POLLINATIONS_TOKEN` | Higher rate limits for the image generator |

### 🔐 Supabase setup

1. Create a free project at https://supabase.com.
2. SQL Editor → paste and run `supabase/schema.sql` (creates `designs`, `uploads`, and the `uploads` storage bucket with row-level security).
3. Settings → API → copy the Project URL and anon key into `.env.local`, restart `npm run dev`.
4. Click **Sign in to sync** → Sign up. (Turn off "Confirm email" in Auth settings if you want instant sign-up.)

When signed in, designs and uploads go to Supabase; when signed out, they stay in the browser.

### 🤝 Sharing

- **Share → Copy link** (needs Supabase + sign-in): "Only you" or "Anyone with the link", with **Can view** or **Can edit**.
  Links look like `/share/<token>`. Viewers see a read-only page with **Make a copy**; editors get the full editor and their
  changes save to the shared design. Re-run `supabase/schema.sql` if you set Supabase up before sharing existed.
- Note: people editing through a link without signing in can't upload new images (storage needs an account).
- **Make a copy** works everywhere (editor Share menu, home page card, shared view).
- **Without Supabase:** Share → **Design file** downloads a `.lumen.json` file; the other person uses **Import file** on the home page.
  Images you uploaded are embedded in the file.

## ☁️ Image storage on Cloudflare R2 (optional)

Set `R2_ENDPOINT`, `R2_BUCKET`, `R2_PUBLIC_URL`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in `.env.local`
(see `.env.example`). Uploads, AI upscales and AI images are then sent through `/api/storage` (server side, the secret
never reaches the browser) into the bucket and shown from its public URL. Without them, images stay in Supabase Storage or this browser.

The bucket needs a CORS rule so the canvas can load and export the images:

```json
[{ "AllowedOrigins": ["http://localhost:3000"], "AllowedMethods": ["GET", "HEAD", "PUT"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3600 }]
```

## 🔤 Your own fonts

Font files live in `public/fonts/custom` and are registered in `src/app/custom-fonts.css`; their names are listed in
`LOCAL_FONT_GROUP` in `src/lib/fonts.ts`. Roboto is open source (OFL). Gotham Rounded and Cambria are commercial fonts:
keep them for personal use and do not redistribute them with the app.

---

## 🧱 Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Konva / react-konva · Zustand · jsPDF · Supabase JS · UpscalerJS / TensorFlow.js · ONNX Runtime Web · Electron

## 💖 Support

If Lumen Studio helps you, please give it a ⭐ and share it with a friend. Donations are welcome too (see the **Donate** button in the app).

<div align="center"><sub>Made with 💜 by the Lumen Studio team</sub></div>
