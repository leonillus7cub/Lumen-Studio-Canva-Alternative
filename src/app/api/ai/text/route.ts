import { NextResponse } from "next/server";

/**
 * AI copywriting via any OpenAI-compatible free provider
 * (default: Groq free tier — https://console.groq.com/keys).
 * Configure AI_API_KEY (+ optional AI_BASE_URL / AI_MODEL) in .env.local.
 */
export async function POST(req: Request) {
  const { prompt } = (await req.json().catch(() => ({}))) as { prompt?: string };
  if (!prompt?.trim()) return NextResponse.json({ error: "Prompt is required" }, { status: 400 });

  const key = process.env.AI_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "AI text is not set up yet. Add a free AI_API_KEY (e.g. from console.groq.com/keys) to .env.local and restart." },
      { status: 503 }
    );
  }
  const base = (process.env.AI_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "llama-3.3-70b-versatile";

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.8,
      max_tokens: 300,
      messages: [
        {
          role: "system",
          content:
            "You write short, punchy copy for social media graphics, posters and slides. Return 3 options, one per line, no numbering, no quotes, each under 12 words.",
        },
        { role: "user", content: prompt.slice(0, 1000) },
      ],
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ error: `AI provider error (${res.status}): ${text.slice(0, 300)}` }, { status: 502 });
  }
  const json = await res.json();
  const content: string = json.choices?.[0]?.message?.content ?? "";
  const options = content
    .split("\n")
    .map((l) => l.replace(/^[-*\d.)\s"]+|"$/g, "").trim())
    .filter(Boolean)
    .slice(0, 5);
  return NextResponse.json({ options });
}
