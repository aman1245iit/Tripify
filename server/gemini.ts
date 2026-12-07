import "server-only";

// Gemini adapter (docs/DECISIONS.md "AI and OCR provider"): Interactions API, key server-side only,
// requests not stored by Google (store: false). Callers send no names or emails.
const URL_ = "https://generativelanguage.googleapis.com/v1beta/interactions";
// Second model is tried once when the first is overloaded (503 "high demand").
const MODELS = process.env.GEMINI_MODEL
  ? [process.env.GEMINI_MODEL]
  : ["gemini-3.5-flash-lite", "gemini-3.6-flash"];

export const aiEnabled = () => !!process.env.GEMINI_API_KEY;

export class AiError extends Error {
  constructor(
    readonly kind: "unavailable" | "busy" | "blocked",
    message: string,
  ) {
    super(message);
  }
}

type Part =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mime_type: string };

/** One structured request; returns the parsed JSON (validate it before use: it's untrusted). */
export async function generateJson(opts: {
  system: string;
  input: Part[];
  schema: object;
}): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError("unavailable", "AI features aren't set up.");
  let res!: Response;
  for (const model of MODELS) {
    try {
      res = await fetch(URL_, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({
          model,
          store: false,
          system_instruction: opts.system,
          input: opts.input,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: opts.schema,
          },
        }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new AiError("unavailable", "The AI service didn't respond.");
    }
    if (res.status !== 503) break;
  }
  if (res.status === 429 || res.status === 503)
    throw new AiError("busy", "The AI service is busy. Try again in a minute.");
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // Log status and the provider's error code only, never the key or the request.
    const code = /"code"\s*:\s*"?([\w.]+)/.exec(body)?.[1] ?? "unknown";
    console.error(`Gemini error ${res.status} ${code}`);
    throw new AiError("unavailable", "The AI service returned an error.");
  }
  const json = (await res.json()) as {
    status?: string;
    steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
  };
  const text = json.steps
    ?.filter((s) => s.type === "model_output")
    .flatMap((s) => s.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text ?? "")
    .join("");
  if (json.status !== "completed" || !text)
    throw new AiError("blocked", "The AI couldn't answer that.");
  try {
    return JSON.parse(text);
  } catch {
    throw new AiError("blocked", "The AI's answer wasn't readable.");
  }
}
