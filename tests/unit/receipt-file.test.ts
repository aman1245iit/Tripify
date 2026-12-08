import { describe, expect, it } from "vitest";
import {
  bodyTooLarge,
  MAX_RECEIPT_BYTES,
  readReceipt,
  sniffImage,
} from "../../lib/receipt-file";
import { receiptScanSchema } from "../../lib/validation/receipt-scan";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(
    parts.flatMap((p) =>
      typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p,
    ),
  );

describe("sniffImage", () => {
  it("recognises real image headers", () => {
    expect(sniffImage(bytes([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe(
      "image/jpeg",
    );
    expect(
      sniffImage(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))?.ext,
    ).toBe("png");
    expect(sniffImage(bytes("RIFF", [1, 2, 3, 4], "WEBPVP8 "))?.mime).toBe(
      "image/webp",
    );
    expect(sniffImage(bytes([0, 0, 0, 24], "ftypheic"))?.ext).toBe("heic");
  });
  it("rejects everything else, whatever its name or declared type", () => {
    for (const b of [
      bytes("%PDF-1.7"),
      bytes("<svg xmlns"),
      bytes("GIF89a"),
      bytes("MZ"),
      bytes([]),
      bytes([0, 0, 0, 24], "ftypmp42"),
    ])
      expect(sniffImage(b)).toBeNull();
  });
});

describe("receiptScanSchema", () => {
  it("keeps valid fields and drops bad ones instead of failing", () => {
    expect(
      receiptScanSchema.parse({
        title: " Cafe ",
        amount: "1250.50",
        currency: "inr",
        date: "2026-01-02",
        category: "food",
      }),
    ).toEqual({
      title: "Cafe",
      amount: "1250.50",
      currency: "INR",
      date: "2026-01-02",
      category: "food",
    });
    expect(
      receiptScanSchema.parse({
        amount: "1,250",
        currency: "Rupees",
        date: "02/01/2026",
        category: "drinks",
        title: "x".repeat(200),
        extra: "=cmd",
      }),
    ).toEqual({});
  });
});

describe("readReceipt and bodyTooLarge (upload checks)", () => {
  const form = (file?: File | string) => {
    const f = new FormData();
    if (file !== undefined) f.append("file", file);
    return f;
  };
  const jpeg = (size = 10) => {
    const b = new Uint8Array(size);
    b.set([0xff, 0xd8, 0xff]);
    return b;
  };

  it("accepts a real JPEG and reports its sniffed type, not the declared one", async () => {
    const r = await readReceipt(
      form(new File([jpeg()], "x.png", { type: "image/png" })),
    );
    expect(r.ok && r.type.mime).toBe("image/jpeg");
  });

  it("refuses a missing, empty, text or oversized upload", async () => {
    expect((await readReceipt(form())).ok).toBe(false);
    expect((await readReceipt(form("not a file"))).ok).toBe(false);
    expect((await readReceipt(form(new File([], "empty.jpg")))).ok).toBe(false);
    const fake = await readReceipt(form(new File(["<svg/>"], "x.jpg")));
    expect(fake).toEqual({
      ok: false,
      message: "Use a JPEG, PNG, WebP or HEIC photo.",
    });
    const big = await readReceipt(
      form(new File([jpeg(MAX_RECEIPT_BYTES + 1)], "big.jpg")),
    );
    expect(big).toEqual({
      ok: false,
      message: "The photo must be 5 MB or smaller.",
    });
  });

  it("flags a body over the limit from its declared length", () => {
    const req = (n: number) =>
      new Request("http://x", {
        method: "POST",
        headers: { "content-length": String(n) },
      });
    expect(bodyTooLarge(req(MAX_RECEIPT_BYTES))).toBe(false);
    expect(bodyTooLarge(req(MAX_RECEIPT_BYTES + 100 * 1024))).toBe(true);
    expect(bodyTooLarge(new Request("http://x"))).toBe(false);
  });
});
