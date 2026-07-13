const sharp = require("sharp");

/**
 * NOTE ON THE "AI" HERE
 * ----------------------------------------------------------------------
 * This is a lightweight, explainable heuristic classifier, not a trained
 * neural network. It downsamples the uploaded photo, reads the dominant
 * colour and the brightness variance (a proxy for transparency — clear
 * bottles let the background show through, so pixel brightness varies a
 * lot; opaque bottles are much more uniform), and maps that onto the
 * plastic resin categories used across the recycling industry.
 *
 * For production you would swap this module for a trained CV model
 * (e.g. a small CNN fine-tuned on bottle photos, or a hosted vision API)
 * behind the same analyzeImage(buffer) -> result contract, so nothing
 * else in the backend or frontend would need to change.
 * ----------------------------------------------------------------------
 */

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  const d = max - min;

  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / d + 2) * 60;
        break;
      case b:
        h = ((r - g) / d + 4) * 60;
        break;
    }
  }
  return { h, s, l };
}

function classify(hsl, variance) {
  const { h, s, l } = hsl;
  const transparent = variance > 900; // empirical threshold on luminance variance

  // Very light / low saturation -> clear or white opaque plastic
  if (l > 0.78 && s < 0.18) {
    return transparent
      ? { material: "clear_pet", confidence: 0.9 }
      : { material: "opaque_hdpe", confidence: 0.82 };
  }

  // Greens
  if (h >= 70 && h < 170 && s > 0.12) {
    return transparent
      ? { material: "green_pet", confidence: 0.85 }
      : { material: "mixed_colored", confidence: 0.7 };
  }

  // Blues / cyans
  if (h >= 170 && h < 255 && s > 0.12) {
    return { material: "blue_pet", confidence: transparent ? 0.86 : 0.74 };
  }

  // Amber / brown / orange
  if (h >= 15 && h < 50 && l < 0.62) {
    return { material: "amber_pet", confidence: 0.8 };
  }

  // Fallback: opaque and fairly uniform -> HDPE-style container
  if (!transparent && l < 0.85) {
    return { material: "opaque_hdpe", confidence: 0.65 };
  }

  return { material: "mixed_colored", confidence: 0.6 };
}

async function analyzeImage(buffer) {
  const size = 48;
  const { data, info } = await sharp(buffer)
    .resize(size, size, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channels = info.channels; // should be 3 (RGB) after removeAlpha
  const pixelCount = info.width * info.height;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  const luminances = new Array(pixelCount);

  for (let i = 0; i < pixelCount; i++) {
    const offset = i * channels;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    rSum += r;
    gSum += g;
    bSum += b;
    luminances[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  const avgR = rSum / pixelCount;
  const avgG = gSum / pixelCount;
  const avgB = bSum / pixelCount;

  const meanLum = luminances.reduce((a, v) => a + v, 0) / pixelCount;
  const variance =
    luminances.reduce((a, v) => a + (v - meanLum) * (v - meanLum), 0) / pixelCount;

  const hsl = rgbToHsl(avgR, avgG, avgB);
  const { material, confidence } = classify(hsl, variance);

  return {
    material,
    confidence: Math.round(confidence * 100),
    dominantColor: `rgb(${Math.round(avgR)}, ${Math.round(avgG)}, ${Math.round(avgB)})`,
    transparencyEstimate: variance > 900 ? "transparent" : "opaque",
    debug: { h: Math.round(hsl.h), s: +hsl.s.toFixed(2), l: +hsl.l.toFixed(2), variance: Math.round(variance) }
  };
}

module.exports = { analyzeImage };
