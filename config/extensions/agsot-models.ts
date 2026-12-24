/**
 * A.G.S.O.T dynamic model discovery.
 *
 * Custom providers declared in models.json (Agnes, Refuseless, and any future
 * OpenAI-compatible provider) are registered with a live /v1/models catalog.
 * The static models stay available as a fallback when the network or key is
 * unavailable, so /model always shows something useful.
 *
 * Made by 0v3r51ght.
 */
import fs from "node:fs";
import path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { getAgentDir } from "@earendil-works/pi-coding-agent";

type StaticModel = {
  id: string;
  name?: string;
  reasoning?: boolean;
  thinkingLevelMap?: Record<string, string | null>;
  input?: ("text" | "image")[];
  contextWindow?: number;
  maxTokens?: number;
  cost?: { input: number; output: number; cacheRead: number; cacheWrite: number };
};

function pretty(id: string): string {
  return id
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bGpt\b/g, "GPT")
    .replace(/\bGlm\b/g, "GLM")
    .replace(/\bV(\d)/g, "V$1");
}

function keyFor(provider: string, context: any): string | undefined {
  const credential = context?.credential;
  if (credential?.type === "api_key" && credential.key) return credential.key;
  if (credential?.type === "oauth" && credential.access) return credential.access;
  return process.env[`${provider.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY`];
}

function isChatModel(id: string): boolean {
  return !/(image|video|embed|embedding|tts|speech|whisper|audio|rerank)/i.test(id);
}

function toConfig(model: StaticModel): any {
  return {
    id: model.id,
    name: model.name || pretty(model.id),
    reasoning: model.reasoning ?? false,
    ...(model.thinkingLevelMap ? { thinkingLevelMap: model.thinkingLevelMap } : {}),
    input: model.input ?? ["text"],
    contextWindow: model.contextWindow ?? 128000,
    maxTokens: model.maxTokens ?? 16384,
    cost: model.cost ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  };
}


function thinkingMap(id: string, efforts: string[]): Record<string, string | null> {
  if (efforts.length > 0) {
    return {
      off: efforts.includes("off") ? "off" : efforts.includes("none") ? "none" : null,
      minimal: efforts.includes("minimal") ? "minimal" : null,
      low: efforts.includes("low") ? "low" : null,
      medium: efforts.includes("medium") ? "medium" : null,
      high: efforts.includes("high") ? "high" : null,
      xhigh: efforts.includes("xhigh") ? "xhigh" : null,
      max: efforts.includes("max") ? "max" : null,
    };
  }
  if (/^agnes-3[.\-]/i.test(id)) {
    return { off: "none", minimal: "minimal", low: "low", medium: "medium", high: "high", xhigh: "xhigh", max: "max" };
  }
  if (/^agnes-2[.\-]/i.test(id)) {
    return { off: "none", minimal: null, low: "low", medium: "medium", high: "high", xhigh: null, max: "max" };
  }
  return { off: "none", minimal: null, low: "low", medium: "medium", high: "high", xhigh: null, max: "max" };
}

function supportsReasoning(id: string, efforts: string[], old?: StaticModel): boolean {
  if (efforts.length > 0) return true;
  if (old?.reasoning === true) return true;
  return /^agnes-[23][.\-]/i.test(id) || /(deepseek|glm|kimi|qwen|reason)/i.test(id);
}

function withDiscovered(staticModels: StaticModel[], data: any[]): StaticModel[] {
  const byId = new Map(staticModels.map((m) => [m.id, m]));
  for (const raw of data) {
    const id = typeof raw?.id === "string" ? raw.id : "";
    if (!id || !isChatModel(id)) continue;
    const old = byId.get(id);
    const vision = raw?.vision === true || (raw?.input_modalities ?? []).includes("image");
    const efforts: string[] = Array.isArray(raw?.reasoning_efforts) ? raw.reasoning_efforts : [];
    const reasoning = supportsReasoning(id, efforts, old);
    const map = old?.thinkingLevelMap ?? thinkingMap(id, efforts);
    byId.set(id, {
      ...(old ?? {}),
      id,
      name: old?.name || raw?.name || pretty(id),
      reasoning,
      ...(reasoning ? { thinkingLevelMap: map } : {}),
      input: vision ? ["text", "image"] : (old?.input ?? ["text"]),
      contextWindow: Number(raw?.context_length) || old?.contextWindow || 524288,
      maxTokens: Number(raw?.max_output_tokens) || old?.maxTokens || 65536,
      cost: old?.cost ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    });
  }
  return [...byId.values()];
}

export default function (pi: ExtensionAPI) {
  const file = path.join(getAgentDir(), "models.json");
  if (!fs.existsSync(file)) return;

  let root: any;
  try {
    root = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return;
  }

  for (const [id, provider] of Object.entries<any>(root?.providers ?? {})) {
    if (!provider?.baseUrl || !provider?.api || provider.api !== "openai-completions") continue;
    const staticModels: StaticModel[] = Array.isArray(provider.models) ? provider.models : [];
    const baseUrl = String(provider.baseUrl).replace(/\/+$/, "");

    pi.registerProvider(id, {
      name: provider.name || pretty(id),
      baseUrl,
      api: provider.api,
      ...(provider.apiKey ? { apiKey: provider.apiKey } : {}),
      ...(provider.compat ? { compat: provider.compat } : {}),
      models: staticModels.map(toConfig),
      async refreshModels(context: any) {
        if (!context?.allowNetwork) return staticModels.map(toConfig);
        const key = keyFor(id, context);
        const headers: Record<string, string> = { Accept: "application/json" };
        if (key) headers.Authorization = `Bearer ${key}`;
        try {
          const response = await fetch(`${baseUrl}/models`, { headers, signal: context.signal });
          if (!response.ok) return staticModels.map(toConfig);
          const body: any = await response.json();
          const data = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          return withDiscovered(staticModels, data).map(toConfig);
        } catch {
          return staticModels.map(toConfig);
        }
      },
    });
  }
}
