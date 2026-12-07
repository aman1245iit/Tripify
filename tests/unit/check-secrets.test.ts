import { describe, expect, it } from "vitest";
import {
  exposedPrivateNames,
  findSecrets,
} from "../../scripts/check-secrets.mjs";

// Fake keys are assembled at runtime so this file never contains one (the scanner checks it too).
const j = (...p: string[]) => p.join("");
const x = (n: number) => "x".repeat(n);

describe("findSecrets", () => {
  it("finds each kind of credential and reports only line + kind", () => {
    const text = [
      "ok line",
      `const k = "${j("AI", "za", "Sy", x(33))}";`,
      `token: ${j("p", "k.", "eyJ", x(20), ".", x(20))}`,
      j("sb_", "secret_", x(20)),
      j("eyJ", x(12), ".eyJ", x(12), ".", x(12)),
      j("s", "k-proj-", x(24)),
      j("-----", "BEGIN RSA PRIVATE KEY", "-----"),
      j("postgres://user:", "hunter2hunter2", "@db.example.com:5432/x"),
      `const apiKey = "${x(24)}";`,
    ].join("\n");
    const found = findSecrets(text);
    expect(found.map((f) => f.line)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(JSON.stringify(found)).not.toContain(x(20));
  });

  it("ignores ordinary code and env variable names", () => {
    const text = [
      "const key = process.env.GEMINI_API_KEY;",
      "NEXT_PUBLIC_MAPBOX_TOKEN=",
      'headers: { "x-goog-api-key": key }',
      "const password = form.get('password');",
      "risk = 'sk-learn'",
    ].join("\n");
    expect(findSecrets(text)).toEqual([]);
  });
});

describe("exposedPrivateNames", () => {
  it("flags private-looking NEXT_PUBLIC_ names only", () => {
    expect(
      exposedPrivateNames(
        "NEXT_PUBLIC_SUPABASE_URL\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY\nNEXT_PUBLIC_MAPBOX_TOKEN\nNEXT_PUBLIC_GEMINI_API_KEY\nNEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY\nGEMINI_API_KEY",
      ),
    ).toEqual([
      "NEXT_PUBLIC_GEMINI_API_KEY",
      "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY",
    ]);
  });
});
