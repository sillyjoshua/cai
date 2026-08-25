// OpenAI-compatible chat client. Works with NavyAI, OpenRouter, b.ai, or any
// other provider that exposes /chat/completions.

export async function* chat(provider, messages) {
  if (!provider.apiKey) {
    throw new Error(
      `No API key for ${provider.name}. Set it via env var or:\n` +
        `  npm run cli -- config set-key\n(see README.md)`
    );
  }

  const url = `${provider.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${provider.apiKey}`,
      ...provider.extraHeaders,
    },
    body: JSON.stringify({
      model: provider.model,
      messages,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new Error(`${provider.name} returned HTTP ${res.status}: ${text.slice(0, 500)}`);
  }

  yield* streamSse(res.body);
}

async function* streamSse(body) {
  const decoder = new TextDecoder();
  let buffer = "";

  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content ?? "";
        if (delta) yield delta;
      } catch {
        // ignore malformed keep-alive lines
      }
    }
  }
}
