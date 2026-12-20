export type ImageMeta = {
  width: number;
  height: number;
  blurDataUrl: string | null;
  dominantColor: string | null;
  takenAt: string | null;
  cameraMake: string | null;
  cameraModel: string | null;
  lens: string | null;
  focalLength: number | null;
  aperture: number | null;
  exposureTime: number | null;
  iso: number | null;
  latitude: number | null;
  longitude: number | null;
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);

/** Runs in the browser: reads EXIF, oriented dimensions, a tiny blur placeholder and the average color. */
export async function processImage(file: File): Promise<ImageMeta> {
  const { default: exifr } = await import("exifr");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const exif: Record<string, any> = await exifr
    .parse(file, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false })
    .catch(() => ({}))
    .then((r) => r ?? {});

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { width, height } = bitmap;

  let blurDataUrl: string | null = null;
  let dominantColor: string | null = null;
  try {
    const scale = 16 / Math.max(width, height);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0, w, h);
    blurDataUrl = canvas.toDataURL("image/jpeg", 0.6);
    const px = ctx.getImageData(0, 0, w, h).data;
    let r = 0,
      g = 0,
      b = 0;
    const n = px.length / 4;
    for (let i = 0; i < px.length; i += 4) {
      r += px[i];
      g += px[i + 1];
      b += px[i + 2];
    }
    const hex = (v: number) =>
      Math.round(v / n)
        .toString(16)
        .padStart(2, "0");
    dominantColor = `#${hex(r)}${hex(g)}${hex(b)}`;
  } finally {
    bitmap.close();
  }

  const taken = exif.DateTimeOriginal ?? exif.CreateDate ?? exif.DateTime;
  const takenAt =
    taken instanceof Date && !Number.isNaN(taken.getTime())
      ? taken.toISOString()
      : file.lastModified
        ? new Date(file.lastModified).toISOString()
        : null;

  return {
    width,
    height,
    blurDataUrl,
    dominantColor,
    takenAt,
    cameraMake: str(exif.Make),
    cameraModel: str(exif.Model),
    lens: str(exif.LensModel ?? exif.Lens),
    focalLength: num(exif.FocalLength),
    aperture: num(exif.FNumber),
    exposureTime: num(exif.ExposureTime),
    iso: num(exif.ISO),
    latitude: num(exif.latitude),
    longitude: num(exif.longitude),
  };
}
