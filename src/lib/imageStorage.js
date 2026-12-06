import sharp from 'sharp';
import models from '../models/index.js';

const { StoredImage } = models;

/**
 * Compresses an uploaded image file to WebP using sharp and stores it in PostgreSQL.
 * Returns the stored record metadata and public serving URL (/api/images/:id).
 */
export async function saveUploadedImage(file, { prefix = 'img', maxWidth = 1200, quality = 82 } = {}) {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const compressedBuffer = await sharp(buffer)
    .resize({ width: maxWidth, height: maxWidth, fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();

  const safePrefix = String(prefix).replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `${safePrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;

  const stored = await StoredImage.create({
    filename,
    mimeType: 'image/webp',
    data: compressedBuffer,
  });

  return {
    id: stored.id,
    filename: stored.filename,
    url: `/api/images/${stored.id}`,
  };
}
