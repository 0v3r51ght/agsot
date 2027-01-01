/**
 * A.G.S.O.T Runtime Platoon Gate
 *
 * Enforces platoon routing only on operational user turns:
 *   1. agsot_platoons must be called in the current operational turn.
 *   2. subagent (the isolated-session runner) is blocked until the registry
 *      has been read.
 *   3. bash, powershell, edit, write, codemode, BlackOps, and MCP tools are
 *      blocked until all six platoon agents have been dispatched successfully.
 *
 * Ordinary conversation, explanations, and non-security work are ungated so
 * platoons are optional when not needed. Child platoon processes inherit
 * AGSOT_PLATOON_INTERNAL=1 from the subagent tool and bypass this gate.
 *
 * Made by 0v3r51ght.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export type TriageCompleteResult = {
  content?: Array<{ type?: string; text?: string }>;
};

export type TriageContext = {
  model?: unknown;
  modelRegistry?: {
    complete?: (
      model: unknown,
      context: { systemPrompt?: string; messages: Array<{ role: "user"; content: string; timestamp: number }> },
      options?: { maxTokens?: number; signal?: AbortSignal },
    ) => Promise<TriageCompleteResult>;
  };
  signal?: AbortSignal;
};

const INTERNAL_ENV = "AGSOT_PLATOON_INTERNAL";
const PLATOON_AGENTS = new Set([
  "tactical-planner",
  "scout",
  "specops",
  "blackops",
  "oversight",
  "citadel",
]);
const GATED_TOOLS = new Set([
  "bash",
  "powershell",
  "edit",
  "write",
  "codemode",
  "agsot_blackops",
]);

const CONCRETE_TARGET_RE =
  /(?:https?:\/\/|www\.)|\b(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?\b|\blocalhost(?::\d+)?\b|\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|co|ai|app|dev|xyz|info|biz|me|tv|gg|uk|us|de|fr|ru|ch|se|no|nl|eu|ca|au|jp|cn|in|br|it|es|pl|be|at|dk|fi|cz|tr|za|site|online|tech|store|shop|club|finance|exchange|bank|cloud|edu|gov|mil)\b/i;

const TARGET_RE =
  /(?:https?:\/\/|www\.)|\b(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?\b|\blocalhost(?::\d+)?\b|\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|co|ai|app|dev|xyz|info|biz|me|tv|gg|uk|us|de|fr|ru|ch|se|no|nl|eu|ca|au|jp|cn|in|br|it|es|pl|be|at|dk|fi|cz|tr|za|site|online|tech|store|shop|club|finance|exchange|bank|cloud|edu|gov|mil)\b|\b(?:targets?|hosts?|servers?|sites?|websites?|web\s*apps?|webapps?|domains?|subdomains?|ports?|services?|networks?|subnets?|endpoints?|apis?|machines?|boxes?|databases?|dbs?|credentials?|passwords?|hashes?|wallets?|exchanges?|protocols?|accounts?|clusters?|containers?|buckets?|active\s+directory|kerberos|ldap|smb|dns|certificates?|smart\s+contracts?|crypto|coins?|currenc(?:y|ies)|funds?|secrets?|api\s+keys?|private\s+keys?|ssh\s+keys?|repos?|repositories?)\b/i;

const STRONG_OPERATION_RE =
  /\b(?:hack\w*|attack\w*|exploit\w*|compromis\w*|breach\w*|infiltrat\w*|intru\w*|penetrat\w*|takeover|take\s+over|hijack\w*|get\s+(?:root|shell|access|admin|rce|user)|vulnerab\w*|vunerab\w*|vulns?|cve-\d{4}-\d+|zero[- ]day|0day|payloads?|reverse\s+shell|bind\s+shell|web\s*shells?|sql\s*injection|sqli|xss|cross[- ]site\s+scripting|ssrf|csrf|xxe|\brce\b|remote\s+code\s+execution|\blfi\b|\brfi\b|\bidor\b|\bssti\b|open\s+redirect|auth(?:entication)?\s+bypass|privilege\s+escalation|privesc|lateral\s+movement|command\s+and\s+control|\bc2\b|exfiltrat\w*|pass[- ]the[- ]hash|kerberoast\w*|golden\s+ticket|silver\s+ticket|\bntlm\b|domain\s+takeover|subdomain\s+takeover|cache\s+poisoning|request\s+smuggling|deseriali[sz]ation|buffer\s+overflow|heap\s+overflow|binary\s+exploitation|reverse\s+engineering|malware|ransomware|rootkit|keylogger|anti[- ]forensics|red\s+team|blue\s+team|purple\s+team|penetration\s+test\w*|pentest\w*|pen[- ]test\w*|security\s+(?:assessment|audit|test\w*|review)|attack\s+surface|threat\s+(?:model\w*|hunt\w*)|incident\s+response|\bdfir\b|forensic\w*|indicators?\s+of\s+compromise|\biocs?\b|\bosint\b|open[- ]source\s+intelligence|social\s+engineering|phishing|brute[- ]?force\w*|password\s+crack\w*|credential\s+stuffing|fuzz(?:ing|er)?|honeypot|bug\s+bounty|\bctf\b|capture\s+the\s+flag|crypto\s+heist|heist|steal\w*|stol(?:e|en)|drain\w*|rug\s+pull|reentrancy|flash\s*loan|credential\s+(?:access|dump\w*|harvest\w*)|recon(?:naissance)?|traced?|untrace\w*|undetected|stealth\w*|covert\w*|evade\w*|evasive|shut\s*down|go\s+dark|anonymi[sz]\w*|aggressive|opsec|exposed\s+secrets?)\b|\b(?:nmap|masscan|rustscan|sqlmap|hydra|medusa|ncrack|metasploit|msfconsole|searchsploit|nikto|gobuster|ffuf|feroxbuster|dirb|dirsearch|hashcat|mimikatz|impacket|bloodhound|cobalt\s+strike|wireshark|tcpdump|aircrack(?:-ng)?|wifite|bettercap|responder|crackmapexec|netexec|enum4linux|evil-winrm|subfinder|amass|assetfinder|httpx|naabu|nuclei|dnsx|shodan|censys|whois|whatweb|wafw00f|burp(?:\s+suite)?|owasp\s+zap|zaproxy)\b/i;

const SECURITY_ACTION_RE =
  /\b(?:scan\w*|recon(?:naissance)?|enumerat\w*|probe\w*|fingerprint\w*|discover\w*|hunt\w*|map\w*|dump\w*|extract\w*|steal\w*|stol(?:e|en)|drain\w*|harvest\w*|bypass\w*|escalat\w*|pivot\w*|persist\w*|poison\w*|phish\w*|intercept\w*|sniff\w*|spoof\w*|crack\w*|brute[- ]?force\w*|fuzz\w*|triage|harden\w*|defend\w*|contain\w*|recover\w*|remediat\w*|clean\s*up|get\s+access|gain\s+access|get\s+into|take\s+control)\b/i;

const ACTION_RE =
  /\b(?:scan\w*|recon(?:naissance)?|enumerat\w*|probe\w*|fingerprint\w*|discover\w*|identif\w*|find\w*|look\w*\s+for|search\w*\s+for|hunt\w*|investigat\w*|explor\w*|research\w*|analyz\w*|analys\w*|inspect\w*|assess\w*|audit\w*|review\w*|check\w*|test\w*|verif\w*|validat\w*|evaluat\w*|map\w*|dump\w*|extract\w*|steal\w*|stol(?:e|en)|drain\w*|harvest\w*|access\w*|get\s+access|gain\s+access|get\s+into|target\w*|start\w*|try\w*|see\w*|get\w*|grab\w*|obtain\w*|bypass\w*|escalat\w*|pivot\w*|persist\w*|monitor\w*|harden\w*|defend\w*|protect\w*|contain\w*|eradicate|remediat\w*|respond\w*|triage|recover\w*|clean\s*up|exploit\w*|attack\w*|hack\w*|compromis\w*|breach\w*|infiltrat\w*|intru\w*|take\s+over|takeover|hijack\w*|crack\w*|fuzz\w*|brute[- ]?force\w*)\b/i;

const DEV_TASK_RE =
  /\b(?:readme|markdown|unit\s+tests?|integration\s+tests?|test\s+suite|typescript|javascript|python|react|node\.?js|npm|pip|cargo|compile|refactor|stack\s+trace|exception|error|bug|commit|component|function|class|schema|json|response|css|html|frontend|backend)\b/i;

const DEFINITIONAL_QUESTION_RE =
  /^\s*(?:what(?:'s|\s+(?:is|are|does|do))|why\s+(?:is|are|does|do)|how\s+(?:does|do|is|are|to)|explain\b|describe\b|define\b|tell\s+me\s+about\b|compare\b|difference\s+between\b|can\s+you\s+(?:explain|describe|tell\s+me\s+about))\b/i;

const CONTINUATION_CUE_RE = /\b(?:continue|contnue|resume|pick\s+up|carry\s+on|keep\s+going|go\s+on|proceed)\b/i;
const OPERATION_NOUN_RE =
  /\b(?:work|operation|engagement|mission|assessment|pentest|pen[- ]?test|recon|attack|session|task|job|hunt|target|last\s+session|where\s+we\s+left\s+off)\b/i;

const CLEAR_NON_OPERATION_RE =
  /^\s*(?:hi|hello|hey|thanks|thank\s+you|ok(?:ay)?|cool|nice|great|got\s+it|understood|yes|no|sure|fine)\b[.!?\s]*$/i;
const NEW_NON_OPERATION_TASK_RE =
  /^\s*(?:write|create|build|implement|refactor|fix|debug|add|update|remove|rename|document|draft|compose|translate|summari[sz]e|explain|describe|make(?!\s+sure))\b/i;

function isGatedTool(name: string): boolean {
  return GATED_TOOLS.has(name) || name.startsWith("mcp__") || name.startsWith("hexstrike");
}

function dispatchedAgents(input: unknown): string[] {
  if (!input || typeof input !== "object") return [];
  const params = input as Record<string, unknown>;
  const names: string[] = [];
  if (typeof params.agent === "string") names.push(params.agent);
  for (const key of ["tasks", "chain"]) {
    const list = params[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item && typeof item === "object" && typeof (item as { agent?: unknown }).agent === "string") {
        names.push((item as { agent: string }).agent);
      }
    }
  }
  return names;
}

/**
 * Deterministic fallback classifier. The runtime normally asks the active
 * model for semantic triage and uses this classifier when the model call is
 * unavailable, times out, returns an unreadable answer, or when
 * AGSOT_PLATOON_TRIAGE=rules is set.
 */
export function isOperationalPrompt(prompt: string, previousOperational = false): boolean {
  const text = String(prompt ?? "").replace(/\s+/g, " ").trim();
  if (!text) return false;

  if (CONTINUATION_CUE_RE.test(text) && OPERATION_NOUN_RE.test(text)) return true;

  if (previousOperational) {
    if (CLEAR_NON_OPERATION_RE.test(text)) return false;
    if (
      DEFINITIONAL_QUESTION_RE.test(text) &&
      !CONCRETE_TARGET_RE.test(text) &&
      !STRONG_OPERATION_RE.test(text)
    ) {
      return false;
    }
    if (
      NEW_NON_OPERATION_TASK_RE.test(text) &&
      !STRONG_OPERATION_RE.test(text) &&
      !CONCRETE_TARGET_RE.test(text) &&
      !SECURITY_ACTION_RE.test(text)
    ) {
      return false;
    }
    return true;
  }

  if (DEFINITIONAL_QUESTION_RE.test(text) && !CONCRETE_TARGET_RE.test(text)) return false;

  if (DEV_TASK_RE.test(text) && !STRONG_OPERATION_RE.test(text)) {
    return false;
  }

  if (CONCRETE_TARGET_RE.test(text)) return true;

  if (STRONG_OPERATION_RE.test(text)) return true;
  return ACTION_RE.test(text) && TARGET_RE.test(text);
}

export function shouldUseModelTriage(envValue: string | undefined = process.env.AGSOT_PLATOON_TRIAGE): boolean {
  const mode = String(envValue ?? "").trim().toLowerCase();
  return mode !== "rules" && mode !== "off" && mode !== "0" && mode !== "false";
}

export function parseTriageAnswer(answer: string): boolean | undefined {
  const text = String(answer ?? "").trim();
  if (!text) return undefined;
  const lower = text.toLowerCase();
  const jsonLike = lower.match(/["']?operational["']?\s*:\s*(true|false)/);
  if (jsonLike) return jsonLike[1] === "true";
  if (/^(?:yes|true|y)\b/.test(lower)) return true;
  if (/^(?:no|false|n)\b/.test(lower)) return false;
  if (/^(?:operational|operation)\b/.test(lower)) return true;
  if (/^(?:non[- ]?operational|not operational|conversation|chat)\b/.test(lower)) return false;
  const lastWord = lower.match(/\b(yes|no|true|false)\b(?=[.!?\s]*$)/);
  if (lastWord) return lastWord[1] === "yes" || lastWord[1] === "true";
  return undefined;
}

const TRIAGE_SYSTEM_PROMPT = [
  "You triage user turns for AGSOT, an authorized offensive-security harness with six platoons.",
  "Decide whether the user's message prompts an operation: a task to perform or continue against a target, system, network, web application, cloud, Active Directory, crypto/Web3 target, or a security/defensive/incident-response engagement.",
  "Messages that just ask for an explanation, definition, status update, ordinary conversation, or non-security software development are NOT operations.",
  "If the user says to continue/resume an operation, or the previous turn was operational and this is a follow-up question or next step, treat it as operational.",
  "When unclear but action- or target-oriented, prefer YES.",
  "Reply with exactly one word: YES or NO.",
].join(" ");

export async function classifyOperationalWithModel(
  prompt: string,
  previousOperational: boolean,
  ctx: TriageContext | undefined,
  timeoutMs = 4000,
): Promise<boolean | undefined> {
  if (!prompt.trim()) return undefined;
  if (!ctx?.model || typeof ctx.modelRegistry?.complete !== "function") return undefined;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onParentAbort = () => controller.abort();
  if (ctx.signal) {
    if (ctx.signal.aborted) controller.abort();
    else ctx.signal.addEventListener("abort", onParentAbort, { once: true });
  }

  try {
    const result = await ctx.modelRegistry.complete(
      ctx.model,
      {
        systemPrompt: TRIAGE_SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: `Previous turn was operational: ${previousOperational ? "yes" : "no"}.\nMessage: ${prompt}`,
            timestamp: Date.now(),
          },
        ],
      },
      { maxTokens: 8, signal: controller.signal },
    );
    const text = (result?.content ?? [])
      .filter((part) => part?.type === "text" || typeof part?.text === "string")
      .map((part) => part.text ?? "")
      .join(" ");
    return parseTriageAnswer(text);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
    ctx.signal?.removeEventListener("abort", onParentAbort);
  }
}

const OPERATION_REMINDER = [
  "## Runtime platoon gate (enforced)",
  "",
  "PLATOON GATE ACTIVE: This user turn prompts an operation. Call `agsot_platoons` first, then dispatch ALL SIX platoons with the `subagent` tool (the isolated-session runner): `tactical-planner`, `scout`, `specops`, `blackops`, `oversight`, and `citadel`. Use parallel or chain mode so every platoon works the operation; give each a concrete slice and require a full evidence-backed report. The runtime blocks `subagent` until `agsot_platoons` is called, and blocks `bash`, `powershell`, `edit`, `write`, `codemode`, `agsot_blackops`, and MCP tools until all six platoons have succeeded. Let the platoons use their skills, extension tools, MCP servers, and plugins; do not bypass routing with direct shell. Platoons are the units; `subagent` is only the runner tool.",
].join("\n");

const NON_OPERATION_REMINDER = [
  "## Runtime platoon gate (inactive)",
  "",
  "PLATOON GATE INACTIVE: No operation detected in this user turn. Platoons are optional here; do not invoke `agsot_platoons` or dispatch a platoon unless you genuinely need one.",
].join("\n");

export default function agsotPlatoonGuard(pi: ExtensionAPI) {
  if (process.env[INTERNAL_ENV]) return;

  let gateActive = false;
  let previousOperational = false;
  let platoonsConsulted = false;
  const platoonDispatched = new Set<string>();

  pi.on("before_agent_start", async (event, ctx) => {
    platoonsConsulted = false;
    platoonDispatched.clear();
    gateActive = false;
    if (event.messageType !== "user") return;

    let decision = isOperationalPrompt(event.prompt, previousOperational);
    if (shouldUseModelTriage() && event.prompt.trim()) {
      const triage = await classifyOperationalWithModel(
        event.prompt,
        previousOperational,
        ctx as unknown as TriageContext,
      );
      if (triage !== undefined) decision = triage;
    }
    gateActive = decision;
    previousOperational = gateActive;
    const marker = gateActive ? "PLATOON GATE ACTIVE" : "PLATOON GATE INACTIVE";
    if (event.systemPrompt.includes(marker)) return;
    return {
      systemPrompt: `${event.systemPrompt}\n\n${gateActive ? OPERATION_REMINDER : NON_OPERATION_REMINDER}`,
    };
  });

  pi.on("tool_call", (event) => {
    if (!gateActive) return;
    if (event.toolName === "agsot_platoons") return;

    if (event.toolName === "subagent") {
      if (!platoonsConsulted) {
        return {
          block: true,
          reason:
            "Blocked by AGSOT platoon gate: call agsot_platoons first, then dispatch ALL SIX platoons (tactical-planner, scout, specops, blackops, oversight, citadel) with the subagent tool (the platoon runner).",
        };
      }
      return;
    }

    if (!isGatedTool(event.toolName)) return;

    if (!platoonsConsulted) {
      return {
        block: true,
        reason: `Blocked by AGSOT platoon gate: call agsot_platoons first, then dispatch all six platoons with the subagent tool before using ${event.toolName}.`,
      };
    }

    const missing = [...PLATOON_AGENTS].filter((agent) => !platoonDispatched.has(agent));
    if (missing.length > 0) {
      return {
        block: true,
        reason: `Blocked by AGSOT platoon gate: all six platoons must be dispatched successfully before using ${event.toolName}. Still missing: ${missing.join(", ")}.`,
      };
    }
  });

  pi.on("tool_result", (event) => {
    if (event.toolName === "agsot_platoons") {
      if (!event.isError) platoonsConsulted = true;
      return;
    }

    if (event.toolName !== "subagent") return;
    const details = event.details as
      | { isError?: boolean; results?: Array<{ agent?: string; status?: string }> }
      | undefined;
    if (Array.isArray(details?.results) && details.results.length > 0) {
      for (const result of details.results) {
        if (result.agent && result.status === "completed" && PLATOON_AGENTS.has(result.agent)) {
          platoonDispatched.add(result.agent);
        }
      }
      return;
    }
    if (event.isError || details?.isError) return;

    const agents = dispatchedAgents(event.input);
    if (agents.length > 0 && agents.every((agent) => PLATOON_AGENTS.has(agent))) {
      for (const agent of agents) platoonDispatched.add(agent);
    }
  });
}
