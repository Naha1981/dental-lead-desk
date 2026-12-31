/**
 * Dental Desk model proxy.
 *
 * Why this exists: the page must never hold a model key, and a static page
 * cannot hide one. This Worker holds the key as a Cloudflare secret and is the
 * only thing the page talks to.
 *
 * Deploy (free plan, no card):
 *   1. Cloudflare dashboard, Workers & Pages, Create, Worker, name it dental-desk-chat.
 *   2. Edit code, paste this file, Deploy.
 *   3. Settings, Bindings, add a Workers AI binding named AI. This needs no key
 *      and is included in the free daily allocation.
 *   4. Optional: Settings, Variables, add a secret GROQ_API_KEY. If present it is
 *      tried first and Workers AI is the fallback, which is how the other apps
 *      chain free models.
 *   5. Copy the Worker URL into PROXY_URL in index.html.
 *
 * Request:  POST {question: string, digest: object}  ->  {answer: string|null, error?: string}
 * The page sends a small digest of its own figures, never the raw export.
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const SYSTEM = [
  "You answer a dental practice owner's questions using ONLY the JSON digest of their own enquiry export.",
  "Never invent a figure or a name. If the digest cannot answer the question, say so plainly in one sentence.",
  "Amounts are South African rand. Write plain sentences, under 60 words, no lists, no markdown.",
  "Never promise a patient a price: the figures are estimates from treatment tags, not quotes."
].join(" ");

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (request.method !== "POST") return json({ error: "POST only" }, 405);

    let body;
    try { body = await request.json(); } catch (e) { return json({ error: "bad json" }, 400); }

    const question = String(body.question || "").slice(0, 500).trim();
    if (!question) return json({ error: "no question" }, 400);

    const user = "DIGEST:\n" + JSON.stringify(body.digest || {}) + "\n\nQUESTION: " + question;

    let answer = null;
    let lastError = null;

    if (env.GROQ_API_KEY) {
      try { answer = await groq(env.GROQ_API_KEY, user); }
      catch (e) { lastError = "groq: " + e.message; }
    }
    if (!answer && env.AI) {
      try { answer = await workersAI(env.AI, user); }
      catch (e) { lastError = (lastError ? lastError + "; " : "") + "workers-ai: " + e.message; }
    }
    if (!answer) return json({ answer: null, error: lastError || "no model configured" }, 502);

    return json({ answer: String(answer).trim().slice(0, 800) });
  }
};

async function groq(key, user) {
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      max_tokens: 300,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: user }
      ]
    })
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = await r.json();
  const text = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  if (!text) throw new Error("empty reply");
  return text;
}

async function workersAI(ai, user) {
  const j = await ai.run("@cf/meta/llama-3.1-8b-instruct", {
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: user }
    ],
    max_tokens: 300,
    temperature: 0.2
  });
  const text = (j && (j.response || (j.result && j.result.response))) || null;
  if (!text) throw new Error("empty reply");
  return text;
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json" }, CORS)
  });
}
