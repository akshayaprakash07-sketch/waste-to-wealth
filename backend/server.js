const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const analyzeRoute = require("./routes/analyze");
const productsRoute = require("./routes/products");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use("/uploads", express.static(uploadsDir));

// Serve the frontend as static files too, so `npm start` alone runs the whole app
const frontendDir = path.join(__dirname, "..", "frontend");
app.use(express.static(frontendDir));

app.use("/api/analyze", analyzeRoute);
app.use("/api/products", productsRoute);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.listen(PORT, () => {
  console.log(`Waste to Wealth API running at http://localhost:${PORT}`);
});
