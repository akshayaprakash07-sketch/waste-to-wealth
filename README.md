# Waste to Wealth

Upload a photo of a plastic bottle → get its material identified → get matched, resale-priced
recycling ideas → list the finished piece on a marketplace.

## Run it

```bash
cd backend
npm install
npm start
```

Then open **https://7drjgpw7-4000.inc1.devtunnels.ms/** — the backend also serves the frontend, so this one command
runs the whole app. (Default port is 4000; override with `PORT=5000 npm start`.)
old local host="http://localhost:4000"
## How it's built

```
waste-to-wealth/
├── backend/
│   ├── server.js            Express app: static hosting + API routes
│   ├── routes/
│   │   ├── analyze.js       POST /api/analyze — accepts a photo, returns material + ideas
│   │   └── products.js      GET/POST/DELETE /api/products — marketplace listings
│   ├── utils/
│   │   └── imageAnalysis.js The "AI" — see note below
│   ├── data/
│   │   ├── materials.json   Recycling ideas per material category (editable content)
│   │   └── products.json    Marketplace listings (flat-file datastore)
│   └── uploads/              Uploaded photos, served at /uploads/<file>
└── frontend/
    ├── index.html
    ├── style.css
    └── app.js                Vanilla JS — upload/scan flow, results, marketplace, listing modal
```

### About the "AI" identification

`utils/imageAnalysis.js` is a transparent heuristic classifier, not a trained model: it downsamples
the photo, reads the dominant colour (hue/saturation/lightness) and the brightness variance across
pixels (a proxy for transparency — light passing through a clear bottle varies more than light off
an opaque one), and maps that onto plastic categories (clear PET, green PET, opaque HDPE, amber PET,
blue PET, mixed). It returns a material label, an official resin code, and a confidence score.

This keeps the whole app runnable offline with zero API keys or training data. To upgrade it to a
real computer-vision model later, swap the body of `analyzeImage(buffer)` for a call to a trained
classifier or a hosted vision API — the function signature and the rest of the app stay the same.

### Data storage

Products and materials are stored as JSON files under `backend/data/` for simplicity — no database
setup required. Swap `routes/products.js` for a real DB (Postgres, MongoDB, etc.) when you need
concurrent writes, search, or persistence beyond a single file.

### Extending it

- Add more entries to `materials.json` to expand recycling ideas or add new material categories.
- Add auth (e.g. sessions or JWT) to `routes/products.js` if you want listings tied to real accounts.
- Add image compression/thumbnailing in `analyze.js` if users upload very large photos.
