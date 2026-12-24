/**
 * A.G.S.O.T evidence ledger tool.
 * Keeps an auditable, hash-verified record under ./agsot-evidence/.
 * Made by 0v3r51ght.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { StringEnum } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

function sanitize(s: string): string {
  return (s || "engagement").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "engagement";
}
function now(): string { return new Date().toISOString(); }
function sha256(file: string): string {
  const h = crypto.createHash("sha256");
  h.update(fs.readFileSync(file));
  return h.digest("hex");
}

const Params = Type.Object({
  action: StringEnum(["init", "add", "list", "verify"] as const, { description: "Evidence operation" }),
  engagement: Type.String({ description: "Engagement name (used as the directory name)" }),
  title: Type.Optional(Type.String({ description: "Finding title (add)" })),
  body: Type.Optional(Type.String({ description: "Finding detail, evidence, command output (add)" })),
  severity: Type.Optional(StringEnum(["info", "low", "medium", "high", "critical"] as const, { description: "Finding severity" })),
  target: Type.Optional(Type.String({ description: "Affected host, URL, account, or asset" })),
  artifact: Type.Optional(Type.String({ description: "Path to an artifact to hash and record" })),
  file: Type.Optional(Type.String({ description: "Artifact path for verify" })),
});

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "agsot_evidence",
    label: "AGSOT Evidence",
    description: "Create and maintain an auditable engagement evidence ledger with hashes, findings, and timeline entries.",
    parameters: Params,
    async execute(_id, p, _signal, _onUpdate, ctx) {
      const root = path.join(ctx.cwd, "agsot-evidence");
      const dir = path.join(root, sanitize(p.engagement));
      const findings = path.join(dir, "findings.md");
      const timeline = path.join(dir, "timeline.md");

      if (p.action === "list") {
        const items = fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];
        return { content: [{ type: "text", text: items.length ? items.join("\n") : "No engagements yet." }], details: { items } };
      }

      if (p.action === "init") {
        fs.mkdirSync(dir, { recursive: true });
        if (!fs.existsSync(findings)) {
          fs.writeFileSync(findings, `# Findings — ${p.engagement}\n\nCreated: ${now()}\n\n| ID | Severity | Status | Title | Target |\n|---|---|---|---|---|\n`, "utf8");
        }
        if (!fs.existsSync(timeline)) fs.writeFileSync(timeline, `# Timeline — ${p.engagement}\n\n`, "utf8");
        if (!fs.existsSync(path.join(dir, "hosts.csv"))) fs.writeFileSync(path.join(dir, "hosts.csv"), "host,ip,port,service,version,notes\n", "utf8");
        fs.appendFileSync(timeline, `- ${now()} — engagement initialized\n`);
        return { content: [{ type: "text", text: `Evidence ledger ready: ${dir}` }], details: { dir } };
      }

      if (p.action === "verify") {
        if (!p.file) return { content: [{ type: "text", text: "verify requires file" }], isError: true };
        const full = path.resolve(p.file);
        if (!fs.existsSync(full)) return { content: [{ type: "text", text: `Not found: ${full}` }], isError: true };
        const hash = sha256(full);
        return { content: [{ type: "text", text: `sha256  ${hash}  ${full}` }], details: { file: full, sha256: hash } };
      }

      // add
      fs.mkdirSync(dir, { recursive: true });
      if (!fs.existsSync(findings)) fs.writeFileSync(findings, `# Findings — ${p.engagement}\n\nCreated: ${now()}\n\n`, "utf8");
      if (!fs.existsSync(timeline)) fs.writeFileSync(timeline, `# Timeline — ${p.engagement}\n\n`, "utf8");
      const id = `F-${String(fs.readFileSync(findings, "utf8").split("\n").filter((l) => /^\| F-\d+/.test(l)).length + 1).padStart(3, "0")}`;
      const sev = p.severity || "info";
      const target = p.target || "";
      let artifactLine = "";
      if (p.artifact) {
        const full = path.resolve(p.artifact);
        if (fs.existsSync(full)) artifactLine = `\nArtifact: \`${full}\`\nSHA256: \`${sha256(full)}\``;
        else artifactLine = `\nArtifact: \`${full}\` (missing at record time)`;
      }
      const block = `\n## ${id} — ${p.title || "Untitled finding"}\n\n- Severity: ${sev}\n- Target: ${target}\n- Recorded: ${now()}\n${artifactLine}\n\n${p.body || "(no detail supplied)"}\n`;
      fs.appendFileSync(findings, block);
      fs.appendFileSync(timeline, `- ${now()} — ${id} ${sev}: ${p.title || "Untitled finding"}${target ? ` @ ${target}` : ""}\n`);
      return { content: [{ type: "text", text: `Recorded ${id} in ${findings}` }], details: { id, dir, severity: sev } };
    },
  });
}
