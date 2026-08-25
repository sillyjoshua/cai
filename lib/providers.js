// Officially supported providers for cai.
// All of them speak the OpenAI-compatible /chat/completions API,
// so one client works for all of them.

export const PROVIDERS = {
  navyai: {
    label: "NavyAI",
    baseUrl: process.env.CAI_NAVYAI_BASE_URL || "https://api.navyai.com/v1",
    defaultModel: "navy-default",
    apiKeyEnv: "NAVYAI_API_KEY",
  },
  openrouter: {
    label: "OpenRouter",
    baseUrl: process.env.CAI_OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
    defaultModel: "openrouter/auto",
    apiKeyEnv: "OPENROUTER_API_KEY",
    extraHeaders: {
      "HTTP-Referer": "https://github.com/cai-cli",
      "X-Title": "cai CLI",
    },
  },
  "b.ai": {
    label: "b.ai",
    baseUrl: process.env.CAI_BAI_BASE_URL || "https://api.b.ai/v1",
    defaultModel: "b-default",
    apiKeyEnv: "BAI_API_KEY",
  },
};

// Any other provider can be added by the user via `cai config add <name> <baseUrl> [model]`.
