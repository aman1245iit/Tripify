import { describe, expect, it } from "vitest";
import { sniffImage } from "../../lib/receipt-file";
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
