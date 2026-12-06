import type { InvokeParams, InvokeResult, Message } from "./llm.js";

function messageText(message: Message): string {
  const parts = Array.isArray(message.content) ? message.content : [message.content];
  return parts.map(part => typeof part === "string" ? part : part.type === "text" ? part.text : "").join("\n");
}

export async function invokeGemini(params: InvokeParams, apiKey: string, model: string): Promise<InvokeResult> {
  const systemText = params.messages.filter(message => message.role === "system").map(messageText).join("\n\n");
  const contents = params.messages
    .filter(message => message.role !== "system")
    .map(message => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: messageText(message) }],
    }))
    .filter(message => message.parts[0].text.trim().length > 0);

  if (!contents.length) throw new Error("Gemini request has no user content");

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: params.max_tokens ?? params.maxTokens ?? 2600,
    temperature: 0.2,
  };
  const format = params.response_format ?? params.responseFormat;
  if (format?.type === "json_object" || format?.type === "json_schema") {
    generationConfig.responseMimeType = "application/json";
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
      contents,
      generationConfig,
    }),
    signal: params.timeoutMs && params.timeoutMs > 0 ? AbortSignal.timeout(params.timeoutMs) : AbortSignal.timeout(45000),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: { message?: string; status?: string } };
    const status = response.status;
    const category = status === 401 || status === 403 ? "AUTH"
      : status === 429 ? "RATE_LIMIT"
      : status === 503 ? "OVERLOADED"
      : status >= 500 ? "UPSTREAM"
      : "REQUEST";
    // Keep provider details useful for server logs without ever exposing the API key.
    throw new Error(`GEMINI_${category}_${status}: ${String(payload.error?.message ?? "Gemini request failed").slice(0, 240)}`);
  }

  const payload = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
    modelVersion?: string;
  };
  const content = payload.candidates?.[0]?.content?.parts?.map(part => part.text ?? "").join("") ?? "";
  if (!content.trim()) throw new Error("GEMINI_EMPTY_RESPONSE");

  const usage = payload.usageMetadata;
  return {
    id: `gemini-${Date.now()}`,
    created: Math.floor(Date.now() / 1000),
    model: payload.modelVersion ?? model,
    choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: payload.candidates?.[0]?.finishReason ?? null }],
    ...(usage ? { usage: {
      prompt_tokens: usage.promptTokenCount ?? 0,
      completion_tokens: usage.candidatesTokenCount ?? 0,
      total_tokens: usage.totalTokenCount ?? 0,
    } } : {}),
  };
}
