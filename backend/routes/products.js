const express = require("express");
const fs = require("fs");
const path = require("path");
const { nanoid } = require("nanoid");

const router = express.Router();
const dbPath = path.join(__dirname, "..", "data", "products.json");

function readProducts() {
  if (!fs.existsSync(dbPath)) return [];
  return JSON.parse(fs.readFileSync(dbPath, "utf-8"));
}

function writeProducts(products) {
  fs.writeFileSync(dbPath, JSON.stringify(products, null, 2));
}

// GET /api/products  — list all, newest first, optional ?material= filter
router.get("/", (req, res) => {
  let products = readProducts().sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  if (req.query.material) {
    products = products.filter((p) => p.material === req.query.material);
  }
  res.json(products);
});

// POST /api/products — create a new listing
router.post("/", (req, res) => {
  const { title, material, price, seller, description, imageUrl } = req.body;

  if (!title || !price || !seller) {
    return res.status(400).json({ error: "title, price and seller are required" });
  }

  const product = {
    id: nanoid(10),
    title,
    material: material || "mixed_colored",
    price: Number(price),
    seller,
    description: description || "",
    imageUrl: imageUrl || "",
    createdAt: new Date().toISOString()
  };

  const products = readProducts();
  products.push(product);
  writeProducts(products);

  res.status(201).json(product);
});

// DELETE /api/products/:id — remove a listing
router.delete("/:id", (req, res) => {
  const products = readProducts();
  const next = products.filter((p) => p.id !== req.params.id);
  if (next.length === products.length) {
    return res.status(404).json({ error: "Listing not found" });
  }
  writeProducts(next);
  res.status(204).end();
});

module.exports = router;
