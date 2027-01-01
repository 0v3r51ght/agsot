/**
 * Role-scoped MCP profiles for platoon children.
 *
 * Every pi session starts each enabled MCP server at session_start. Giving all
 * 10 default servers to every platoon child caused a process storm (Playwright,
 * uvx, HexStrike and Node servers x six children). Each platoon gets the MCP
 * servers useful for its job; custom (non-default) servers remain available to
 * every platoon. The main session keeps the full configuration.
 */

export const PLATOON_MCP_PROFILES: Record<string, string[]> = {
  "tactical-planner": ["memory", "sequential-thinking"],
  scout: ["fetch", "duckduckgo-search", "time"],
  specops: ["fetch", "context7", "playwright", "time"],
  blackops: ["hexstrike", "sqlite", "filesystem"],
  oversight: ["filesystem", "sqlite"],
  citadel: ["filesystem"],
};

const DEFAULT_MCP_SERVERS = new Set([
  "memory",
  "sequential-thinking",
  "filesystem",
  "sqlite",
  "playwright",
  "context7",
  "fetch",
  "time",
  "duckduckgo-search",
  "hexstrike",
]);

export function mcpProfileForAgent(agentName: string): string[] | undefined {
  return PLATOON_MCP_PROFILES[agentName];
}

/**
 * Build a filtered copy of the main mcp.json for a platoon child.
 * Returns undefined when the base config has no servers to filter.
 */
export function buildChildMcpConfig(baseConfig: unknown, agentName: string): Record<string, unknown> | undefined {
  if (!baseConfig || typeof baseConfig !== "object") return undefined;
  const base = baseConfig as Record<string, unknown>;
  const servers = base.mcpServers;
  if (!servers || typeof servers !== "object" || Array.isArray(servers)) return undefined;

  const profile = mcpProfileForAgent(agentName);
  const filtered: Record<string, unknown> = {};
  for (const [name, config] of Object.entries(servers as Record<string, unknown>)) {
    if (profile === undefined || profile.includes(name) || !DEFAULT_MCP_SERVERS.has(name)) {
      filtered[name] = config;
    }
  }

  const result: Record<string, unknown> = { mcpServers: filtered };
  if (typeof base.autoEnableCodemode === "boolean") {
    result.autoEnableCodemode = base.autoEnableCodemode;
  }
  return result;
}
