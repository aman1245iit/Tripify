export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export type ReceiptType = {
  mime: "image/jpeg" | "image/png" | "image/webp" | "image/heic";
  ext: "jpg" | "png" | "webp" | "heic";
};

/**
 * The image type from the file's first bytes; the browser-declared type and file name are not
 * trusted (SECURITY §7). null for anything else.
 */
export function sniffImage(b: Uint8Array): ReceiptType | null {
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return { mime: "image/jpeg", ext: "jpg" };
  if (
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)
  )
    return { mime: "image/png", ext: "png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP")
    return { mime: "image/webp", ext: "webp" };
  if (
    ascii(4, 8) === "ftyp" &&
    ["heic", "heix", "heim", "heis", "mif1", "msf1"].includes(ascii(8, 12))
  )
    return { mime: "image/heic", ext: "heic" };
  return null;
}

/** Read an uploaded file from multipart form data, checking size and real type. */
export async function readReceipt(
  form: FormData,
): Promise<
  | { ok: true; bytes: Uint8Array; type: ReceiptType }
  | { ok: false; message: string }
> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, message: "Choose a photo of the receipt." };
  if (file.size > MAX_RECEIPT_BYTES)
    return { ok: false, message: "The photo must be 5 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type)
    return { ok: false, message: "Use a JPEG, PNG, WebP or HEIC photo." };
  return { ok: true, bytes, type };
}

/**
 * Refuse oversized bodies before parsing them (multipart adds a little overhead).
 * shortcut: a body sent without Content-Length is still read fully; cap it at the proxy/host when deploying.
 */
export const bodyTooLarge = (r: Request) =>
  Number(r.headers.get("content-length") ?? 0) > MAX_RECEIPT_BYTES + 64 * 1024;
