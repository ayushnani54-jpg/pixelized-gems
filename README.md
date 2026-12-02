# Pixelized Gems

Clean, modular master hub for browser games and mini-websites, designed for easy editing in **Google Antigravity**, **GitHub-as-database** publishing, and zero-config deployment on **Vercel**.

## Folder Structure

```text
pixelized-gems/
├── index.html                    # Main page shell
├── vercel.json                   # Vercel static deployment config
├── data/
│   └── projects.json             # Master database of games & sites
├── css/
│   ├── variables.css             # Colors, fonts, spacing, radii
│   ├── base.css                  # Reset & container layout
│   ├── navbar.css                # Sticky top navbar
│   ├── cards.css                 # Responsive grid (2-col phone, 3-col tablet, 4-col desktop)
│   └── footer.css                # Footer styling
├── js/
│   ├── config.js                 # Site settings & paths
│   ├── render.js                 # Card renderer (thumbnail + title + View button)
│   └── app.js                    # Fetches data/projects.json and mounts cards
├── assets/
│   ├── logo/
│   │   └── pixelized-gems-logo.png
│   └── thumbnails/               # Upload your game/site thumbnail images here
└── games/
    └── sample-game/
        └── index.html            # Starter template for each uploaded game/site
```

## How to Add a New Game or Mini-Website

1. Drop your thumbnail image (recommended `16:9`, `.jpg`, `.png`, or `.webp`) into `assets/thumbnails/`.
2. Upload your game or mini-site folder into `games/<your-project-slug>/index.html` (or use any external URL).
3. Add one entry to `data/projects.json`:

```json
{
  "id": "my-new-game",
  "title": "My New Game",
  "thumbnail": "./assets/thumbnails/my-new-game.jpg",
  "url": "./games/my-new-game/index.html"
}
```

4. Push to GitHub — Vercel automatically redeploys the updated site.

## Deploying to Vercel

1. Push the `pixelized-gems/` folder to a GitHub repository.
2. Import the repository in Vercel (Framework Preset: **Other**, Build Command: none, Output Directory: `.`).
3. Click **Deploy**.
