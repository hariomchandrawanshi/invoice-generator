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
 * Inspect binary header bytes to verify an uploaded file genuinely matches
 * its declared image format (blocks renamed executables or spoofed MIME types).
 */
export function verifyImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 4) return false;
  if (mimeType === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50 // P
    );
  }
  return false;
}

/**
 * Reject SVG files containing active scripts, foreignObject embeds, inline event
 * handlers, javascript: URIs, or external href references before rasterization.
 */
export function isSafeSvgContent(svgText: string): boolean {
  const trimmed = svgText.trim();
  if (!/<svg[\s>]/i.test(trimmed)) return false;
  if (/<\s*(script|foreignobject|iframe|object|embed|link|meta)\b/i.test(trimmed)) {
    return false;
  }
  if (/\son[a-z]+\s*=/i.test(trimmed)) return false;
  if (/javascript\s*:/i.test(trimmed)) return false;
  if (/(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/|data:text\/html)/i.test(trimmed)) {
    return false;
  }
  return true;
}

/**
 * Validate file type, magic bytes/content, dimensions, and size, then rasterize
 * into a bounded PNG data URL suitable for localStorage and jsPDF embedding.
 */
export async function processLogoFile(file: File): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, WebP, or SVG image.');
  }
  if (file.size === 0) {
    throw new Error('The selected logo file is empty.');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('Logo file must be 2 MB or smaller.');
  }

  // Verify real file content before passing to Image decoder
  if (file.type === 'image/svg+xml') {
    const svgText = await file.text();
    if (!isSafeSvgContent(svgText)) {
      throw new Error('This SVG logo contains unsupported or unsafe markup. Please upload a PNG or JPG.');
    }
  } else {
    const headerBuffer = await file.slice(0, 16).arrayBuffer();
    if (!verifyImageSignature(new Uint8Array(headerBuffer), file.type)) {
      throw new Error('File content does not match the selected image type.');
    }
  }

  return new Promise((resolve, reject) => {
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
