/**
 * A.G.S.O.T Auto-Compaction Fallback
 *
 * Runtime built-in compaction handles configured models through exact
 * `compaction.modelOverrides` thresholds (75% of each model's context window).
 * New or dynamically discovered model ids have no override, so this extension
 * checks context usage after every run and triggers the same runtime compaction
 * once usage reaches 85% of the active model's window.
 *
 * Made by 0v3r51ght.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export const COMPACT_THRESHOLD_PERCENT = 85;

export interface ContextUsageLike {
  tokens: number | null;
  contextWindow: number;
  percent: number | null;
}

export function shouldAutoCompact(
  usage: ContextUsageLike | undefined,
  thresholdPercent = COMPACT_THRESHOLD_PERCENT,
): boolean {
  if (!usage || !Number.isFinite(usage.contextWindow) || usage.contextWindow <= 0) return false;
  const percent =
    typeof usage.percent === "number"
      ? usage.percent
      : typeof usage.tokens === "number"
        ? (usage.tokens / usage.contextWindow) * 100
        : null;
  return percent !== null && percent >= thresholdPercent;
}

export default function agsotCompaction(pi: ExtensionAPI) {
  let compacting = false;

  pi.on("agent_end", (_event, ctx) => {
    if (compacting) return;
    const usage = ctx.getContextUsage?.();
    if (!shouldAutoCompact(usage)) return;
    compacting = true;
    ctx.compact({
      onComplete: () => {
        compacting = false;
      },
      onError: () => {
        compacting = false;
      },
    });
  });
}
