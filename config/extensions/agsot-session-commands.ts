/**
 * A.G.S.O.T session commands: /remove, /purge, /update.
 * /clear and /Stop are patched into the runtime dispatcher because they need
 * direct access to the TUI chat container and agent abort primitives.
 * Made by 0v3r51ght.
 */
import fs from "node:fs";
import path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { SessionManager } from "@earendil-works/pi-coding-agent";

function stamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function short(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, Math.max(0, n - 1)) + "…";
}
function firstUserText(file: string): string | undefined {
  try {
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line.trim()) continue;
      const entry = JSON.parse(line);
      if (entry?.type !== "message" || entry.message?.role !== "user") continue;
      const content = entry.message.content;
      if (typeof content === "string") return content;
      if (Array.isArray(content)) {
        const text = content.filter((part: any) => part?.type === "text" && typeof part.text === "string").map((part: any) => part.text).join(" ");
        if (text.trim()) return text;
      }
    }
  } catch {
    /* unreadable session */
  }
  return undefined;
}

function titleFrom(text: string | undefined, when: Date): string {
  const cleaned = (text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`]/g, " ")
    .replace(/\b(?:please|can you|could you|i want you to|i need you to)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? short(cleaned, 64) : `Untitled operation · ${stamp(when).slice(0, 10)}`;
}

function titleFor(s: { name?: string; path: string; modified: Date }): string {
  return s.name?.trim() || titleFrom(firstUserText(s.path), s.modified);
}

function label(s: { name?: string; path: string; modified: Date; cwd?: string }): string {
  return `${stamp(s.modified)}  ${short(titleFor(s), 64)}`;
}

function healSessionNames(sessions: Array<{ name?: string; path: string; modified: Date }>): void {
  for (const s of sessions) {
    if (s.name?.trim()) continue;
    const title = titleFor(s);
    try {
      const manager = SessionManager.open(s.path);
      manager.appendSessionInfo(title);
      s.name = title;
    } catch {
      /* leave unreadable sessions alone */
    }
  }
}
function safeUnlink(file: string): boolean {
  try { fs.unlinkSync(file); return true; } catch { return false; }
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", async (_event, ctx) => {
    try {
      healSessionNames(await SessionManager.listAll(ctx.sessionManager.getCustomSessionDir()));
    } catch {
      /* naming is best-effort and must never block startup */
    }
  });

  pi.on("before_agent_start", async (event: any, ctx) => {
    if (event?.messageType !== "user" || !event.prompt) return;
    const current = ctx.sessionManager.getSessionName();
    if (current && !current.startsWith("Untitled operation")) return;
    ctx.sessionManager.appendSessionInfo(titleFrom(event.prompt, new Date()));
  });

  pi.registerCommand("remove", {
    description: "Delete a previous session (select it and press Enter)",
    handler: async (_args, ctx) => {
      await ctx.waitForIdle();
      const sessions = await SessionManager.listAll(ctx.sessionManager.getCustomSessionDir());
      healSessionNames(sessions);
      if (sessions.length === 0) {
        ctx.ui.notify("No sessions to remove.", "info");
        return;
      }
      const current = ctx.sessionManager.getSessionFile();
      const choices = sessions.map((s) => label(s));
      const choice = await ctx.ui.select("Select session to delete:", choices);
      if (!choice) return;
      const idx = choices.indexOf(choice);
      const target = sessions[idx];
      if (!target) return;
      if (current && target.path === current) {
        ctx.ui.notify("That is the active session. Use /new or /purge first.", "warning");
        return;
      }
      const ok = await ctx.ui.confirm("Delete session?", `${titleFor(target)}\n${target.path}`);
      if (!ok) return;
      const removed = safeUnlink(target.path);
      ctx.ui.notify(removed ? "Session deleted." : "Session file was already gone.", removed ? "info" : "warning");
    },
  });

  pi.registerCommand("purge", {
    description: "Delete all sessions and start fresh",
    handler: async (_args, ctx) => {
      await ctx.waitForIdle();
      const sessions = await SessionManager.listAll(ctx.sessionManager.getCustomSessionDir());
      const current = ctx.sessionManager.getSessionFile();
      const ok = await ctx.ui.confirm(
        "Purge all sessions?",
        `This permanently deletes ${sessions.length} session file(s), including the active one, and starts a new session.`,
      );
      if (!ok) return;
      for (const s of sessions) {
        if (current && s.path === current) continue;
        safeUnlink(s.path);
      }
      const old = current;
      const result = await ctx.newSession({
        withSession: async (next) => {
          if (old) safeUnlink(old);
          next.ui.notify("All sessions purged. Fresh Assault Garden ready.", "info");
        },
      });
      if (result.cancelled) ctx.ui.notify("Purge cancelled.", "warning");
    },
  });

  pi.registerCommand("update", {
    description: "Update AGSOT from the repository",
    handler: async (_args, ctx) => {
      await ctx.waitForIdle();
      const ok = await ctx.ui.confirm("Update AGSOT?", "Fetch the latest version and reinstall the runtime. Existing config is preserved.");
      if (!ok) return;
      const script = path.join(process.env.AGSOT_HOME || path.join(process.env.HOME || "", ".agsot"), "bin", "agsot-update");
      if (!fs.existsSync(script)) {
        ctx.ui.notify(`Updater not found: ${script}`, "error");
        return;
      }
      ctx.ui.setStatus("agsot-update", ctx.ui.theme.fg("accent", "updating…"));
      const res = await pi.exec("bash", [script], { timeout: 600_000 });
      ctx.ui.setStatus("agsot-update", undefined);
      if (res.code !== 0) {
        ctx.ui.notify(`Update failed (exit ${res.code}).\n${(res.stderr || res.stdout || "").slice(-2000)}`, "error");
        return;
      }
      ctx.ui.notify("AGSOT updated. Restart the process to apply runtime changes: agsot restart", "info");
    },
  });
}
