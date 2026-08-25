// cai CLI entry logic
import { createInterface } from "node:readline";
import { resolveProvider, loadConfig, saveConfig } from "./config.js";
import { chat } from "./api.js";
import { PROVIDERS } from "./providers.js";

const CYAN = "\x1b[36m";
const DIM = "\x1b[2m";
const RESET = "\x1b[0m";

const HELP = `
cai — chat with any AI from your terminal

Officially supported providers:
  navyai      NavyAI          (env: NAVYAI_API_KEY)
  openrouter  OpenRouter      (env: OPENROUTER_API_KEY)
  b.ai        b.ai            (env: BAI_API_KEY)

Usage:
  npm run cli                       # interactive chat (default provider)
  npm run cli -- -p <provider>      # pick a provider for this session
  npm run cli -- "your question"    # one-shot prompt
  npm run cli -- -p openrouter "hi" # one-shot with a specific provider

Commands (inside a chat session):
  /exit        quit
  /provider    show current provider & model
  /reset       clear conversation history

Config commands:
  npm run cli -- config set-default <provider>
  npm run cli -- config set-model <provider> <model>
  npm run cli -- config set-key <provider>     # stores key in ~/.config/cai/config.json
  npm run cli -- config add <name> <baseUrl> [model]   # register ANY OpenAI-compatible provider
  npm run cli -- config list
`;

function parseArgs(argv) {
  const args = { provider: null, prompt: null, command: null, rest: [] };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "-p" || argv[i] === "--provider") {
      args.provider = argv[++i];
    } else if (argv[i] === "-h" || argv[i] === "--help" || argv[i] === "help") {
      args.command = "help";
    } else {
      rest.push(argv[i]);
    }
  }
  if (!args.command && rest.length) {
    if (rest[0] === "config") {
      args.command = "config";
      args.rest = rest.slice(1);
    } else {
      args.prompt = rest.join(" ");
    }
  }
  return args;
}

async function oneShot(provider, prompt) {
  let full = "";
  for await (const delta of chat(provider, [{ role: "user", content: prompt }])) {
    process.stdout.write(delta);
    full += delta;
  }
  process.stdout.write("\n");
  return full;
}

async function repl(provider) {
  console.log(`${CYAN}cai${RESET} ${DIM}· ${provider.name} · model: ${provider.model}${RESET}`);
  console.log(`${DIM}type your message, /exit to quit${RESET}\n`);

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const history = [];

  while (true) {
    const line = await new Promise((r) => rl.question(`${CYAN}you>${RESET} `, r));
    const input = line.trim();
    if (!input) continue;

    if (input === "/exit" || input === "/quit") break;
    if (input === "/reset") { history.length = 0; console.log("conversation cleared."); continue; }
    if (input === "/provider") {
      console.log(`${provider.name} · ${provider.model}`);
      continue;
    }

    history.push({ role: "user", content: input });
    try {
      process.stdout.write(`${CYAN}cai>${RESET} `);
      let reply = "";
      for await (const delta of chat(provider, history)) {
        process.stdout.write(delta);
        reply += delta;
      }
      process.stdout.write("\n\n");
      history.push({ role: "assistant", content: reply });
    } catch (err) {
      process.stdout.write("\n");
      history.pop();
      console.error(`\x1b[31m[error]\x1b[0m ${err.message ?? err}\n`);
    }
  }

  rl.close();
}

async function configCmd(rest) {
  const cfg = loadConfig();
  const [sub, ...args] = rest;
  switch (sub) {
    case "set-default": {
      cfg.defaultProvider = args[0];
      saveConfig(cfg);
      console.log(`default provider set to ${args[0]}`);
      break;
    }
    case "set-model": {
      cfg.models = { ...cfg.models, [args[0]]: args[1] };
      saveConfig(cfg);
      console.log(`${args[0]} model set to ${args[1]}`);
      break;
    }
    case "set-key": {
      const { readFileSync } = await import("node:readline/promises")
        .then((m) => m).catch(() => ({}));
      // simple stdin prompt without extra deps
      process.stdout.write(`API key for ${args[0]}: `);
      const key = await new Promise((r) => {
        let buf = "";
        process.stdin.setRawMode?.(true);
        const onData = (c) => {
          if (c === "\r" || c === "\n") {
            process.stdin.setRawMode?.(false);
            process.stdin.removeListener("data", onData);
            process.stdout.write("\n");
            r(buf);
          } else if (c === "\u0003") process.exit(1);
          else { buf += c; }
        };
        if (process.stdin.isTTY && process.stdin.setRawMode) {
          process.stdin.resume();
          process.stdin.on("data", onData);
        } else {
          import("node:readline").then(({ createInterface }) => {
            const rl = createInterface({ input: process.stdin });
            rl.question("", (v) => { rl.close(); r(v); });
          });
        }
      });
      cfg.apiKeys = { ...cfg.apiKeys, [args[0]]: key.trim() };
      saveConfig(cfg);
      console.log(`key saved to ~/.config/cai/config.json`);
      break;
    }
    case "add": {
      const [name, baseUrl, model] = args;
      if (!name || !baseUrl) throw new Error("usage: cai config add <name> <baseUrl> [model]");
      cfg.customProviders = {
        ...cfg.customProviders,
        [name]: { baseUrl, model: model || "", apiKeyEnv: `CAI_${name.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY` },
      };
      saveConfig(cfg);
      console.log(`custom provider "${name}" added (${baseUrl}) — use with: npm run cli -- -p ${name} "..."`);
      break;
    }
    case "list": {
      console.log("official:", Object.keys(PROVIDERS).join(", "));
      const custom = Object.keys(cfg.customProviders || {});
      console.log("custom: ", custom.length ? custom.join(", ") : "(none)");
      console.log("default:", cfg.defaultProvider || "navyai");
      break;
    }
    default:
      console.log("usage: cai config <set-default|set-model|set-key|add|list>");
  }
}

export async function runCli(argv) {
  const args = parseArgs(argv);

  if (args.command === "help") return console.log(HELP);

  if (args.command === "config") {
    if (!args.rest.length) return console.log("usage: cai config <set-default|set-model|set-key|add|list>");
    return configCmd(args.rest);
  }

  const provider = resolveProvider(args.provider);
  if (args.prompt) return oneShot(provider, args.prompt);
  return repl(provider);
}
