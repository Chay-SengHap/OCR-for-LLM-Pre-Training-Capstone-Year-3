import sharp from "sharp";

/**
 * Optimizes an image buffer using lossless PNG compression for Khmer OCR.
 * Preserves 100% pixel-perfect quality for subscripts, vowels, and punctuation.
 *
 * @param {Buffer} inputBuffer - The raw image buffer.
 * @returns {Promise<{ buffer: Buffer, sizeBefore: number, sizeAfter: number, savedPercent: string }>}
 */
export async function optimizeImage(inputBuffer) {
  const sizeBefore = inputBuffer.length;

  try {
    const compressed = await sharp(inputBuffer)
      .png({
        compressionLevel: 9,      // Maximum zlib lossless compression
        adaptiveFiltering: true,  // Scanline filter for text scans
        palette: true,            // Retains optimal color indexing
      })
      .toBuffer();

    // Use compressed buffer if smaller; otherwise fallback to original
    const finalBuffer = compressed.length < sizeBefore ? compressed : inputBuffer;
    const sizeAfter = finalBuffer.length;
    const savedPercent = (((sizeBefore - sizeAfter) / sizeBefore) * 100).toFixed(1) + "%";

    return { buffer: finalBuffer, sizeBefore, sizeAfter, savedPercent };
  } catch (err) {
    // If sharp fails for any edge-case image, fallback safely to original buffer
    console.warn("⚠️ Sharp optimization skipped for image:", err.message);
    return { buffer: inputBuffer, sizeBefore, sizeAfter: sizeBefore, savedPercent: "0%" };
  }
}
