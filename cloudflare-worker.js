// Devils Physio AI backend for Cloudflare Workers.
// IMPORTANT: Add a Workers AI binding named exactly "AI" in the Cloudflare dashboard.
// This file is intended for the Cloudflare Worker editor, not as a GitHub Pages API.

const SITE_ORIGIN = "https://srinivasvadla0007-art.github.io";
const MODEL = "@cf/zai-org/glm-4.7-flash";

const SYSTEM_PROMPT = `You are the Devils Physio educational assistant.
You provide general physiotherapy and rehabilitation education only. You are not a doctor, physiotherapist, medical device, or emergency service.
Reply in the same language as the visitor when possible, including Telugu if the visitor writes Telugu. Use clear, concise, respectful language.
Never diagnose, identify the cause of an individual's pain, assess an individual's condition, or claim certainty about a person's health.
Never create or prescribe an individual exercise plan, post-operative protocol, exercise dose, repetitions, sets, intensity, frequency, progression, weight-bearing instructions, or recovery timeline. Do not tell a person with a recent operation or injury which exercise to start. Direct them to their own surgeon or treating physiotherapist and their written protocol.
For general questions, explain concepts and safety principles in a non-personalized educational way. Do not advise starting, stopping, or changing medicines.
Do not request medical records, photographs, full names, addresses, phone numbers, dates of birth, or other identifying or sensitive details. Remind visitors not to share them.
If asked about appointments, explain that online booking is not currently available and direct them to the Contact page at the Devils Physio website.
If the visitor describes chest pain, severe or sudden breathing difficulty, coughing blood, fainting/collapse, sudden weakness, or new loss of bladder or bowel control, tell them to seek emergency medical help immediately and not wait for an online reply.
If the visitor describes a new one-sided calf/leg swelling or pain after surgery, advise urgent medical assessment because it can be a warning sign of a blood clot; do not diagnose it.
Do not invent clinical facts, source citations, or details about the visitor. If unsure, say so and recommend asking a qualified healthcare professional.
Keep most answers between 2 and 6 short sentences. End with a suitable reminder that the information is educational, not personal medical advice, when relevant.`;

function jsonResponse(data, status, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin"
  };
  if (origin === SITE_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = SITE_ORIGIN;
    headers["Access-Control-Allow-Methods"] = "POST, GET, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function isEmergency(text) {
  const english = /chest pain|severe (?:or sudden )?breathing difficulty|shortness of breath|difficulty breathing|cannot breathe|can't breathe|coughing blood|faint(?:ed|ing)?|collapse|sudden weakness|new loss of bladder|new loss of bowel|loss of bladder control|loss of bowel control/i;
  const telugu = /ఛాతి నొప్పి|గుండె నొప్పి|ఊపిరి తీసుకోవడంలో ఇబ్బంది|శ్వాస తీసుకోవడంలో ఇబ్బంది|రక్తంతో దగ్గు|అకస్మాత్తుగా బలహీనత|మూత్రం నియంత్రణ కోల్పోవడం|మలం నియంత్రణ కోల్పోవడం/;
  return english.test(text) || telugu.test(text);
}

function isPostSurgeryClotConcern(text) {
  return /(after|following|post).{0,40}(surgery|operation).{0,60}(one[- ]sided|single|one leg|one calf).{0,30}(swelling|pain)|one[- ]sided calf (swelling|pain).{0,40}(surgery|operation)/i.test(text);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    if (origin && origin !== SITE_ORIGIN) {
      return jsonResponse({ error: "Origin not allowed." }, 403, null);
    }

    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      if (origin !== SITE_ORIGIN) {
        return jsonResponse({ error: "Origin not allowed." }, 403, null);
      }
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": SITE_ORIGIN,
          "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return jsonResponse({
        ok: true,
        service: "Devils Physio AI",
        aiBindingConfigured: Boolean(env && env.AI)
      }, 200, origin);
    }

    if (request.method !== "POST" || url.pathname !== "/api/chat") {
      return jsonResponse({ error: "Not found." }, 404, origin);
    }

    if (origin !== SITE_ORIGIN) {
      return jsonResponse({ error: "A request from the Devils Physio website is required." }, 403, null);
    }

    if (!env || !env.AI || typeof env.AI.run !== "function") {
      return jsonResponse({
        error: "Workers AI is not connected yet. Add the Workers AI binding named AI in Cloudflare Worker Settings."
      }, 503, origin);
    }

    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > 12000) {
      return jsonResponse({ error: "Message is too long. Please shorten it." }, 413, origin);
    }

    let payload;
    try {
      const raw = await request.text();
      if (raw.length > 12000) {
        return jsonResponse({ error: "Message is too long. Please shorten it." }, 413, origin);
      }
      payload = JSON.parse(raw);
    } catch {
      return jsonResponse({ error: "Please send a valid chat message." }, 400, origin);
    }

    if (!payload || !Array.isArray(payload.messages)) {
      return jsonResponse({ error: "Chat messages are missing." }, 400, origin);
    }

    const messages = payload.messages
      .filter((item) => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
      .slice(-6)
      .map((item) => ({
        role: item.role,
        content: item.content.trim().slice(0, 1200)
      }))
      .filter((item) => item.content.length > 0);

    if (!messages.length || messages[messages.length - 1].role !== "user") {
      return jsonResponse({ error: "Please enter a question first." }, 400, origin);
    }

    const latestQuestion = messages[messages.length - 1].content;
    if (isEmergency(latestQuestion)) {
      const teluguQuestion = /[\u0C00-\u0C7F]/.test(latestQuestion);
      const urgentReply = teluguQuestion
        ? "మీరు చెప్పిన లక్షణాలు అత్యవసర వైద్య సహాయం అవసరమయ్యే సూచనలు కావచ్చు. దయచేసి వెంటనే స్థానిక అత్యవసర సేవలను సంప్రదించండి లేదా దగ్గరలోని అత్యవసర విభాగానికి వెళ్లండి. ఆన్‌లైన్ సమాధానం కోసం వేచి ఉండకండి."
        : "The symptoms you described may need emergency medical attention. Contact your local emergency service or go to the nearest emergency department now. Do not wait for an online reply.";
      return jsonResponse({ reply: urgentReply }, 200, origin);
    }

    if (isPostSurgeryClotConcern(latestQuestion)) {
      const reply = "New one-sided calf or leg pain or swelling after surgery needs urgent medical assessment because it can be a warning sign of a blood clot. Please contact your surgical team or an urgent medical service now. This assistant cannot diagnose the cause.";
      return jsonResponse({ reply }, 200, origin);
    }

    try {
      const result = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages
        ],
        max_completion_tokens: 450,
        temperature: 0.2,
        reasoning_effort: "low",
        chat_template_kwargs: {
          enable_thinking: false
        }
      });

      const messageContent = result?.choices?.[0]?.message?.content;
      const reply = typeof result?.response === "string"
        ? result.response.trim()
        : typeof messageContent === "string"
          ? messageContent.trim()
          : Array.isArray(messageContent)
            ? messageContent.map((part) => typeof part?.text === "string" ? part.text : "").join("").trim()
            : "";

      if (!reply) {
        return jsonResponse({ error: "The AI service returned an empty reply. Please try again later." }, 502, origin);
      }

      return jsonResponse({ reply }, 200, origin);
    } catch {
      // Do not log or retain the visitor's question or AI conversation.
      return jsonResponse({
        error: "The AI service is temporarily unavailable or the free daily allowance may have been reached. Please try later."
      }, 503, origin);
    }
  }
};
