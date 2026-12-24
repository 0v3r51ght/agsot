/**
 * A.G.S.O.T branding: header, window title, and a plain-language footer.
 * Made by 0v3r51ght.
 *
 * Platoons are model-driven orchestration, not UI state. No platoon/status
 * badge is shown here.
 */
import type { ExtensionAPI, Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

function header(theme: Theme): string[] {
  const a = (s: string) => theme.fg("accent", s);
  const g = (s: string) => theme.fg("success", s);
  const d = (s: string) => theme.fg("dim", s);
  const version = process.env.AGSOT_VERSION ?? "1.0.0";
  return [
    a("  █████╗  ██████╗ ███████╗ ██████╗ ████████╗"),
    a(" ██╔══██╗██╔════╝ ██╔════╝██╔═══██╗╚══██╔══╝"),
    a(" ███████║██║  ███╗███████╗██║   ██║   ██║"),
    a(" ██╔══██║██║   ██║╚════██║██║   ██║   ██║"),
    a(" ██║  ██║╚██████╔╝███████║╚██████╔╝   ██║"),
    g(" ╚═╝  ╚═╝ ╚═════╝ ╚══════╝ ╚═════╝    ╚═╝"),
    d("  A.G.S.O.T — Assault Garden Special Operations Toolkit") + g(`  v${version}`),
    d("  made by 0v3r51ght  //  Citadel Research"),
    d("  offensive security harness  ·  35 skills  ·  6 platoons  ·  10 MCP servers"),
    d("  type a target, or / for commands"),
  ];
}

function shortNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  if (value < 1000) return `${Math.round(value)}`;
  if (value < 1_000_000) return `${(value / 1000).toFixed(value < 10_000 ? 1 : 0)}k`;
  return `${(value / 1_000_000).toFixed(1)}M`;
}

function cleanPath(cwd: string): string {
  const home = process.env.HOME;
  if (!home) return cwd;
  if (cwd === home) return "~";
  if (cwd.startsWith(`${home}/`)) return `~/${cwd.slice(home.length + 1)}`;
  return cwd;
}

function sessionUsage(entries: readonly any[]): { input: number; output: number; cached: number; cost: number } {
  const totals = { input: 0, output: 0, cached: 0, cost: 0 };
  const add = (usage: any) => {
    if (!usage) return;
    totals.input += usage.input ?? 0;
    totals.output += usage.output ?? 0;
    totals.cached += usage.cacheRead ?? 0;
    totals.cost += usage.cost?.total ?? 0;
  };
  for (const entry of entries) {
    if (entry?.type === "message" && entry.message) {
      if (entry.message.role === "assistant") add(entry.message.usage);
      else if (entry.message.role === "toolResult") add(entry.message.usage);
    } else if ((entry?.type === "usage" || entry?.type === "branch_summary" || entry?.type === "compaction") && entry.usage) {
      add(entry.usage);
    }
  }
  return totals;
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", async (_event, ctx) => {
    if (ctx.mode !== "tui") return;
    ctx.ui.setHeader((_tui, theme) => ({
      render(_width: number): string[] { return header(theme); },
      invalidate() {},
    }));
    ctx.ui.setTitle("A.G.S.O.T // Assault Garden");

    ctx.ui.setFooter((tui, theme, footerData) => {
      const unsubscribe = footerData.onBranchChange(() => tui.requestRender());
      return {
        dispose: unsubscribe,
        invalidate() {},
        render(width: number): string[] {
          const cwd = cleanPath(ctx.sessionManager.getCwd());
          const branch = footerData.getGitBranch();
          const operation = ctx.sessionManager.getSessionName()?.trim();
          const base = branch ? `${cwd} (${branch})` : cwd;
          const path = operation ? `${operation}  ·  ${base}` : base;
          const modelName = ctx.model?.name || ctx.model?.id || "no model";
          const thinking = ctx.model?.reasoning ? ` · thinking ${ctx.thinkingLevel || "off"}` : "";
          const modelLabel = `${modelName}${thinking}`;

          const usage = sessionUsage(ctx.sessionManager.getEntries());
          const context = ctx.getContextUsage();
          const window = context?.contextWindow ?? ctx.model?.contextWindow ?? 0;
          const percent = context?.percent;
          const contextText = percent == null
            ? `Context: measuring (${shortNumber(window)} window)`
            : `Context: ${percent.toFixed(1)}% of ${shortNumber(window)}`;
          const contextColored = percent != null && percent > 90
            ? theme.fg("error", contextText)
            : percent != null && percent > 70
              ? theme.fg("warning", contextText)
              : theme.fg("dim", contextText);

          const money = usage.cost > 0 ? `$${usage.cost.toFixed(usage.cost < 0.01 ? 4 : 3)}` : "$0.000";
          const cached = usage.cached > 0 ? ` · ${shortNumber(usage.cached)} cached` : "";
          const stats = `${contextColored}${theme.fg("dim", `  ·  Spent: ${money}  ·  Tokens: ${shortNumber(usage.input)} in / ${shortNumber(usage.output)} out${cached}`)}`;

          const pathText = theme.fg("dim", truncateToWidth(path, Math.max(1, width - visibleWidth(modelLabel) - 2), "…"));
          const gap = " ".repeat(Math.max(2, width - visibleWidth(pathText) - visibleWidth(modelLabel)));
          const top = truncateToWidth(pathText + gap + theme.fg("accent", modelLabel), width, "…");
          return [top, truncateToWidth(stats, width, "…")];
        },
      };
    });
  });
}
