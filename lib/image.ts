export interface OptimizedFileResult {
  dataUrl: string;
  originalBytes: number;
  finalBytes: number;
  wasOptimized: boolean;
}

export interface OptimizeFileOptions {
  /** Target max output size in bytes for raster images (default: 380 KB). */
  maxBytes?: number;
  /** Maximum accepted raw input file size before rejecting (default: 15 MB). */
  maxInputBytes?: number;
  /** Allow PDF files in addition to images (default: false). */
  allowPdf?: boolean;
}

const DEFAULT_MAX_INPUT_BYTES = 15 * 1024 * 1024;

function estimateDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return dataUrl.length;
  const b64 = dataUrl.slice(comma + 1);
  return Math.round((b64.length * 3) / 4);
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file."));
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.width <= 0 || img.height <= 0) {
        reject(new Error("Invalid or empty image."));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Invalid or corrupted image file."));
    };
    img.src = url;
  });
}

/**
 * Validates an uploaded image (or optional PDF) and automatically resizes &
 * compresses oversized raster images on an offscreen canvas so they stay compact.
 */
export async function optimizeFileToDataUrl(
  file: File,
  maxBytesOrOptions: number | OptimizeFileOptions = 380 * 1024
): Promise<OptimizedFileResult> {
  const opts: OptimizeFileOptions =
    typeof maxBytesOrOptions === "number"
      ? { maxBytes: maxBytesOrOptions }
      : maxBytesOrOptions;

  const maxBytes = opts.maxBytes ?? 380 * 1024;
  const maxInputBytes = opts.maxInputBytes ?? DEFAULT_MAX_INPUT_BYTES;
  const allowPdf = opts.allowPdf ?? false;
  const originalBytes = file.size;

  if (originalBytes === 0) {
    throw new Error("The selected file is empty.");
  }
  if (originalBytes > maxInputBytes) {
    throw new Error(`File is too large (max ${formatBytes(maxInputBytes)}).`);
  }

  const isPdf = file.type === "application/pdf";
  const isImage = file.type.startsWith("image/");

  if (isPdf) {
    if (!allowPdf) {
      throw new Error("Please select an image file (PNG, JPG, WebP, or SVG).");
    }
    if (originalBytes > 1024 * 1024) {
      throw new Error("PDF files must be smaller than 1 MB.");
    }
    const dataUrl = await readAsDataURL(file);
    return {
      dataUrl,
      originalBytes,
      finalBytes: estimateDataUrlBytes(dataUrl),
      wasOptimized: false,
    };
  }

  if (!isImage) {
    throw new Error(
      allowPdf
        ? "Please select a valid image or PDF file."
        : "Please select a valid image file (PNG, JPG, WebP, or SVG)."
    );
  }

  if (file.type === "image/svg+xml") {
    if (originalBytes > 512 * 1024) {
      throw new Error("SVG images must be smaller than 512 KB.");
    }
    const dataUrl = await readAsDataURL(file);
    return {
      dataUrl,
      originalBytes,
      finalBytes: estimateDataUrlBytes(dataUrl),
      wasOptimized: false,
    };
  }

  // Always decode raster images to validate they aren't corrupted/spoofed.
  const img = await loadImage(file);

  // Small images that already fit comfortably can be used as-is.
  if (originalBytes <= maxBytes && file.type !== "image/bmp") {
    const dataUrl = await readAsDataURL(file);
    return {
      dataUrl,
      originalBytes,
      finalBytes: estimateDataUrlBytes(dataUrl),
      wasOptimized: false,
    };
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    const dataUrl = await readAsDataURL(file);
    return {
      dataUrl,
      originalBytes,
      finalBytes: estimateDataUrlBytes(dataUrl),
      wasOptimized: false,
    };
  }

  const preserveAlpha = file.type === "image/png" || file.type === "image/webp";
  let maxDim = 1280;
  let bestUrl = "";
  let bestBytes = Infinity;

  for (let step = 0; step < 3; step++) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    const formats: Array<"image/webp" | "image/jpeg"> = preserveAlpha
      ? ["image/webp", "image/jpeg"]
      : ["image/jpeg"];

    for (const mime of formats) {
      if (mime === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);

      for (const quality of [0.85, 0.72, 0.58, 0.45]) {
        const candidate = canvas.toDataURL(mime, quality);
        const bytes = estimateDataUrlBytes(candidate);
        if (bytes < bestBytes) {
          bestUrl = candidate;
          bestBytes = bytes;
        }
        if (bytes <= maxBytes) {
          return {
            dataUrl: candidate,
            originalBytes,
            finalBytes: bytes,
            wasOptimized: true,
          };
        }
      }
    }
    maxDim = Math.round(maxDim * 0.7);
  }

  return {
    dataUrl: bestUrl,
    originalBytes,
    finalBytes: bestBytes,
    wasOptimized: true,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
