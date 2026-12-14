# BSIT Friends — Interactive Digital Photo Album

A cozy-desk digital scrapbook and Polaroid web app built for BSIT classmates, powered by **Next.js**, **Prisma (Neon PostgreSQL)**, and **Cloudinary**.

## Features
- **Private Class Passkey Gate**: Keeps the entire album private to your class (`CLASS_PASSCODE` or one-click invite link `/?invite=YOUR_PASSCODE`).
- **Two Physical 3D Hardcover Photo Albums**: Choose between **Solo Album** and **Groufie Album** resting on a photorealistic wooden study desk (with sunlit Day & fairy-lights Evening lighting toggle + randomized cross-fading covers).
- **1-Person-Per-Page Solo Spotlight + Fanned Photo Stacks**: Human-verified solo portraits (`/admin` review queue) automatically group multiple uploads per classmate into an interactive fanned stack; clicking opens their full solo gallery.
- **Instant Polaroid Groufies**: Auto-published handwritten Polaroids in both the 3D Page-Flipping Book and Cozy Desk Spread views.
- **Multi-Photo Upload + Auto-Compression**: Upload up to 10 photos at once; large phone photos automatically optimize in the browser so uploads stay fast and well below Vercel's payload limit.
- **Hybrid Circle of Friends Sorting**: Filter by curated `#Circle` pills or community `#hashtags` with live autocomplete.

## Deploy to Vercel + Neon (Free)

1. **Push this project to a GitHub repository** (`.env` and `prisma/dev.db` are already gitignored).
2. **Import into [Vercel](https://vercel.com/new)** and select your GitHub repo.
3. **Add Neon PostgreSQL Storage**:
   - In your Vercel project → **Storage** tab → **Create Database** → choose **Neon (Serverless Postgres)**.
   - Connect it to your project — Vercel automatically sets `DATABASE_URL`.
4. **Add Environment Variables** in Vercel (**Settings → Environment Variables**):
   - `CLASS_PASSCODE` — shared class passkey (e.g. `BSIT2026`)
   - `ADMIN_PASSCODE` — your private admin password for `/admin`
   - `SESSION_SECRET` — any long random string (32+ chars)
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - `CLOUDINARY_FOLDER` — `bsit-friends`
5. **Redeploy!** `vercel.json` automatically runs `prisma generate && prisma db push && next build`, and the app auto-seeds your curated `#Circle` tags on first visit!
