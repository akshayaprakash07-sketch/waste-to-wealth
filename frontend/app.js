const API = ""; // same-origin; change to e.g. "http://localhost:4000" if serving frontend separately

const MATERIAL_META = {
  clear_pet: { label: "Clear PET", color: "#7fb2cc", code: 1 },
  green_pet: { label: "Green PET", color: "#4f8f63", code: 1 },
  opaque_hdpe: { label: "Opaque HDPE", color: "#b69a5f", code: 2 },
  amber_pet: { label: "Amber PET", color: "#a9631b", code: 1 },
  blue_pet: { label: "Blue PET", color: "#2d6b8c", code: 1 },
  mixed_colored: { label: "Mixed colour", color: "#8a7f68", code: 7 }
};

// ---------- Elements ----------
const fileInput = document.getElementById("fileInput");
const scanner = document.getElementById("scanner");
const scannerEmpty = document.getElementById("scannerEmpty");
const scannerPreview = document.getElementById("scannerPreview");
const browseBtn = document.getElementById("browseBtn");
const previewImg = document.getElementById("previewImg");
const scanLine = document.getElementById("scanLine");
const stamp = document.getElementById("stamp");
const stampTriangle = document.getElementById("stampTriangle");
const stampMaterial = document.getElementById("stampMaterial");
const stampConfidence = document.getElementById("stampConfidence");
const resetBtn = document.getElementById("resetBtn");

const resultsSection = document.getElementById("results");
const resultsSource = document.getElementById("resultsSource");
const resultsTitle = document.getElementById("resultsTitle");
const ideaGrid = document.getElementById("ideaGrid");

const statusBar = document.getElementById("statusBar");
const statusText = document.getElementById("statusText");

const productGrid = document.getElementById("productGrid");
const productEmpty = document.getElementById("productEmpty");

const modalBackdrop = document.getElementById("modalBackdrop");
const modalClose = document.getElementById("modalClose");
const cancelListingBtn = document.getElementById("cancelListingBtn");
const openListingBtn = document.getElementById("openListingBtn");
const listingForm = document.getElementById("listingForm");
const materialSelect = document.getElementById("materialSelect");
const reuseImageNote = document.getElementById("reuseImageNote");

let lastAnalysis = null; // { imageUrl, material, ... }

// ---------- Helpers ----------
function showStatus(msg, isError) {
  statusBar.hidden = false;
  statusText.textContent = msg;
  statusText.style.color = isError ? "#a33" : "";
}
function hideStatus() {
  statusBar.hidden = true;
}

function populateMaterialSelect() {
  materialSelect.innerHTML = "";
  Object.entries(MATERIAL_META).forEach(([key, meta]) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = meta.label;
    materialSelect.appendChild(opt);
  });
}
populateMaterialSelect();

// ---------- Upload / scan flow ----------
function openFileDialog() { fileInput.click(); }
browseBtn.addEventListener("click", openFileDialog);
scannerEmpty.addEventListener("click", openFileDialog);

["dragover", "dragenter"].forEach((evt) =>
  scanner.addEventListener(evt, (e) => {
    e.preventDefault();
    scanner.classList.add("dragover");
  })
);
["dragleave", "drop"].forEach((evt) =>
  scanner.addEventListener(evt, (e) => {
    e.preventDefault();
    scanner.classList.remove("dragover");
  })
);
scanner.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files?.[0];
  if (file) handleFile(file);
});

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) handleFile(file);
});

resetBtn.addEventListener("click", () => {
  scannerEmpty.hidden = false;
  scannerPreview.hidden = true;
  resetBtn.hidden = true;
  resultsSection.hidden = true;
  stamp.hidden = true;
  fileInput.value = "";
  hideStatus();
});

async function handleFile(file) {
  if (!file.type.startsWith("image/")) {
    showStatus("Please upload an image file (JPG or PNG).", true);
    return;
  }

  scannerEmpty.hidden = true;
  scannerPreview.hidden = false;
  resetBtn.hidden = false;
  stamp.hidden = true;
  scanLine.classList.remove("done");
  resultsSection.hidden = true;

  const localUrl = URL.createObjectURL(file);
  previewImg.src = localUrl;

  showStatus("Reading resin type and colour…");

  const formData = new FormData();
  formData.append("photo", file);

  const start = Date.now();
  try {
    const res = await fetch(`${API}/api/analyze`, { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Analysis failed");

    // keep the scan animation visible briefly so it reads as "working"
    const elapsed = Date.now() - start;
    const minDelay = Math.max(0, 900 - elapsed);
    setTimeout(() => renderAnalysis(data), minDelay);
  } catch (err) {
    console.error(err);
    scanLine.classList.add("done");
    showStatus(err.message || "Could not reach the analysis server. Is the backend running?", true);
  }
}

function renderAnalysis(data) {
  lastAnalysis = data;
  scanLine.classList.add("done");

  const meta = MATERIAL_META[data.material] || MATERIAL_META.mixed_colored;
  stampTriangle.textContent = data.resinCode ?? meta.code;
  stampTriangle.style.background = meta.color;
  stampMaterial.textContent = data.materialLabel;
  stampConfidence.textContent = `${data.confidence}% confidence · ${data.transparencyEstimate}`;
  stamp.hidden = false;

  resultsSource.textContent = `Detected: ${data.materialLabel} — typically ${data.commonSource.toLowerCase()}`;
  resultsTitle.textContent = "Recycling ideas for this bottle";
  ideaGrid.innerHTML = "";

  data.recyclingIdeas.forEach((idea) => {
    const card = document.createElement("div");
    card.className = "idea-card";
    card.innerHTML = `
      <h3>${idea.title}</h3>
      <div class="idea-meta">
        <span>${idea.difficulty}</span>
        <span>${idea.timeMinutes} min</span>
      </div>
      <p class="idea-materials">Needs: ${idea.materialsNeeded.join(", ")}</p>
      <p class="idea-value">Resale est. ₹${idea.estResaleValue[0]}–₹${idea.estResaleValue[1]} · saves ~${idea.co2SavedGrams}g CO₂</p>
      <button class="btn btn-ghost list-idea-btn" type="button">List this on the marketplace</button>
    `;
    card.querySelector(".list-idea-btn").addEventListener("click", () => {
      openListingModal({ title: idea.title, material: data.material, imageUrl: data.imageUrl });
    });
    ideaGrid.appendChild(card);
  });

  resultsSection.hidden = false;
  hideStatus();
  resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Marketplace ----------
async function loadProducts() {
  try {
    const res = await fetch(`${API}/api/products`);
    const products = await res.json();
    renderProducts(products);
  } catch (err) {
    console.error(err);
    productEmpty.textContent = "Could not load listings. Is the backend running?";
  }
}

function renderProducts(products) {
  productGrid.innerHTML = "";
  if (!products.length) {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = "No listings yet — be the first to sell a creation.";
    productGrid.appendChild(p);
    return;
  }

  products.forEach((product) => {
    const meta = MATERIAL_META[product.material] || MATERIAL_META.mixed_colored;
    const card = document.createElement("div");
    card.className = "product-card";
    card.innerHTML = `
      <div class="product-thumb">
        ${product.imageUrl ? `<img src="${API}${product.imageUrl}" alt="${product.title}" />` : "No photo"}
      </div>
      <div class="product-body">
        <span class="material-chip" style="background:${meta.color}">${meta.label}</span>
        <span class="product-title">${product.title}</span>
        <span class="product-price">₹${product.price}</span>
        <span class="product-seller">by ${product.seller}</span>
      </div>
    `;
    productGrid.appendChild(card);
  });
}

// ---------- Listing modal ----------
function openListingModal(prefill = {}) {
  listingForm.reset();
  if (prefill.title) listingForm.title.value = prefill.title;
  if (prefill.material) materialSelect.value = prefill.material;

  if (prefill.imageUrl) {
    listingForm.dataset.imageUrl = prefill.imageUrl;
    reuseImageNote.textContent = "Your scanned photo will be attached to this listing.";
  } else {
    delete listingForm.dataset.imageUrl;
    reuseImageNote.textContent = "Scan a photo first if you'd like it attached to the listing.";
  }

  modalBackdrop.hidden = false;
}
function closeListingModal() { modalBackdrop.hidden = true; }

openListingBtn.addEventListener("click", () =>
  openListingModal(lastAnalysis ? { imageUrl: lastAnalysis.imageUrl, material: lastAnalysis.material } : {})
);
modalClose.addEventListener("click", closeListingModal);
cancelListingBtn.addEventListener("click", closeListingModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeListingModal();
});

listingForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(listingForm);
  const payload = {
    title: fd.get("title"),
    material: fd.get("material"),
    price: fd.get("price"),
    seller: fd.get("seller"),
    description: fd.get("description"),
    imageUrl: listingForm.dataset.imageUrl || ""
  };

  try {
    const res = await fetch(`${API}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Could not publish listing");
    }
    closeListingModal();
    loadProducts();
    document.getElementById("marketplace").scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    alert(err.message);
  }
});

// ---------- Init ----------
loadProducts();
