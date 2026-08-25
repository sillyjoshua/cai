// Minimal JSON config store at ~/.config/cai/config.json
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { PROVIDERS } from "./providers.js";

const CONFIG_DIR = join(homedir(), ".config", "cai");
const CONFIG_FILE = join(CONFIG_DIR, "config.json");

export function loadConfig() {
  try {
    return JSON.parse(readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
}

export function saveConfig(cfg) {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2) + "\n");
}

export function resolveProvider(name) {
  const cfg = loadConfig();
  const key = (name || cfg.defaultProvider || "navyai").toLowerCase();

  if (PROVIDERS[key]) {
    const p = PROVIDERS[key];
    return {
      name: p.label,
      baseUrl: p.baseUrl,
      model: cfg.models?.[key] || p.defaultModel,
      apiKey: process.env[p.apiKeyEnv] || cfg.apiKeys?.[key] || "",
      extraHeaders: p.extraHeaders || {},
    };
  }

  const custom = cfg.customProviders?.[key];
  if (!custom) {
    const known = [...Object.keys(PROVIDERS), ...Object.keys(cfg.customProviders || {})].join(", ");
    throw new Error(`Unknown provider "${name}". Known providers: ${known}`);
  }
  return {
    name,
    baseUrl: custom.baseUrl,
    model: custom.model,
    apiKey: process.env[custom.apiKeyEnv] || cfg.apiKeys?.[key] || "",
    extraHeaders: {},
  };
}
