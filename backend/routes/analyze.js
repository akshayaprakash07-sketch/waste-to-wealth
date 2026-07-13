const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { nanoid } = require("nanoid");
const { analyzeImage } = require("../utils/imageAnalysis");

const router = express.Router();

const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".jpg";
    cb(null, `${nanoid(10)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image files are accepted"));
    }
    cb(null, true);
  }
});

const materials = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "data", "materials.json"), "utf-8")
);

router.post("/", upload.single("photo"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No photo uploaded. Send it as multipart field 'photo'." });
  }

  try {
    const buffer = fs.readFileSync(req.file.path);
    const result = await analyzeImage(buffer);
    const materialInfo = materials[result.material] || materials.mixed_colored;

    res.json({
      imageUrl: `/uploads/${req.file.filename}`,
      material: result.material,
      materialLabel: materialInfo.label,
      commonSource: materialInfo.commonSource,
      resinCode: materialInfo.resinCode,
      confidence: result.confidence,
      dominantColor: result.dominantColor,
      transparencyEstimate: result.transparencyEstimate,
      recyclingIdeas: materialInfo.ideas
    });
  } catch (err) {
    console.error("Analyze error:", err);
    res.status(500).json({ error: "Could not analyze the image. Try a clearer, well-lit photo." });
  }
});

module.exports = router;
