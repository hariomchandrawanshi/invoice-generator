const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB raw file
const MAX_DATA_URL_LENGTH = 512 * 1024; // 512 KB base64 encoded PNG limit
const MAX_DIMENSION = 480; // px, keeps localStorage light and PDF sharp

const SAFE_RASTER_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * Verify a logo string is a safe, bounded raster image data URL (no external URLs,
 * no javascript:, and no raw SVG payloads that could carry active content).
 */
export function isSafeLogoDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length === 0 || value.length > MAX_DATA_URL_LENGTH) return false;
  return SAFE_RASTER_DATA_URL_RE.test(value);
}

/**
 * Validate file type and size, decode as an image, and resize into a crisp PNG
 * data URL suitable for localStorage and jsPDF embedding.
 */
export function processLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      reject(new Error('Please upload a PNG, JPG, WebP, or SVG image.'));
      return;
    }
    if (file.size === 0) {
      reject(new Error('The selected logo file is empty.'));
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      reject(new Error('Logo file must be 2 MB or smaller.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Unable to load image data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('The selected file could not be decoded as an image.'));
      img.onload = () => {
        try {
          const naturalW = img.naturalWidth || img.width;
          const naturalH = img.naturalHeight || img.height;
          if (!naturalW || !naturalH) {
            reject(new Error('The selected image has invalid dimensions.'));
            return;
          }
          const scale = Math.min(1, MAX_DIMENSION / Math.max(naturalW, naturalH));
          const targetW = Math.max(1, Math.round(naturalW * scale));
          const targetH = Math.max(1, Math.round(naturalH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Your browser could not process this logo safely. Try a smaller PNG or JPG.'));
            return;
          }
          ctx.clearRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          // Rasterize to safe PNG preserving transparency
          const pngDataUrl = canvas.toDataURL('image/png', 0.92);
          if (!isSafeLogoDataUrl(pngDataUrl)) {
            reject(new Error('Processed logo exceeds the maximum safe storage size (512 KB).'));
            return;
          }
          resolve(pngDataUrl);
        } catch {
          reject(new Error('Could not convert the uploaded logo into a safe PNG image.'));
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/** Measure natural aspect ratio of a data URL image for accurate PDF placement. */
export function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width || 1,
        height: img.naturalHeight || img.height || 1,
      });
    };
    img.onerror = () => reject(new Error('Could not read logo dimensions.'));
    img.src = dataUrl;
  });
}
