/**
 * A.G.S.O.T BlackOps arbitrary operations toolkit.
 * Reverse shells, webshells, exfil encoding, wallet/key scanning, and loot extraction.
 * Offline generators and analyzers: no network calls, no auto-execution.
 * Made by 0v3r51ght.
 */
import { StringEnum } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import {
  buildReverseShell,
  buildWebshell,
  encodePayload,
  exfilEncode,
  scanCredentials,
  scanWallets,
} from "./agsot-blackops-lib.mjs";

const Params = Type.Object({
  operation: StringEnum(["reverse_shell", "webshell", "exfil_encode", "wallet_scan", "credential_scan"] as const, {
    description: "BlackOps operation",
  }),
  input: Type.Optional(Type.String({ description: "Payload/input text for exfil_encode, wallet_scan, credential_scan" })),
  host: Type.Optional(Type.String({ description: "Listener host/IP for reverse_shell" })),
  port: Type.Optional(Type.Number({ description: "Listener port 1-65535 for reverse_shell" })),
  shellType: Type.Optional(StringEnum(["bash", "sh", "nc", "ncat", "socat", "python3", "perl", "php", "ruby", "powershell", "node"] as const, { description: "Reverse shell syntax (reverse_shell)" })),
  encoding: Type.Optional(StringEnum(["raw", "base64", "base64url", "url"] as const, { description: "Payload encoding (reverse_shell)" })),
  webshell: Type.Optional(StringEnum(["php", "jsp", "asp", "aspx"] as const, { description: "Webshell language (webshell)" })),
  parameter: Type.Optional(Type.String({ description: "Webshell command parameter name (webshell), default cmd" })),
  method: Type.Optional(StringEnum(["base64", "base64url", "hex", "gzip-base64", "xor-base64", "url"] as const, { description: "Exfil encoding method (exfil_encode)" })),
  key: Type.Optional(Type.String({ description: "XOR key for method=xor-base64" })),
  chunkSize: Type.Optional(Type.Number({ description: "Exfil chunk size, default 76" })),
});

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "agsot_blackops",
    label: "AGSOT BlackOps",
    description:
      "Arbitrary BlackOps operations: generate reverse shells for common shells with encoding/listener hints, webshells, exfil-encode loot into chunks (base64/base64url/hex/gzip/xor/url), scan text for valid BTC/ETH/Solana/WIF/xprv wallets, and extract credentials/secrets from arbitrary input.",
    parameters: Params,
    async execute(_id, p) {
      try {
        const text = (s: unknown) => ({ content: [{ type: "text" as const, text: typeof s === "string" ? s : JSON.stringify(s, null, 2) }] });
        if (p.operation === "reverse_shell") {
          const base = buildReverseShell(p.shellType || "bash", p.host, p.port);
          const encoded = encodePayload(base.payload, p.encoding || "raw", base.type);
          const result = {
            ...base,
            encoding: encoded.encoding,
            encoded_payload: encoded.payload,
            runner: encoded.runner,
          };
          return { ...text(`Reverse shell (${base.type}) -> ${base.host}:${base.port}\n\nListener:\n  ${base.listener}\n\nPayload:\n${base.payload}\n\nRunner (${encoded.encoding}):\n  ${encoded.runner}\n\n${base.note}`), details: result };
        }
        if (p.operation === "webshell") {
          const result = buildWebshell(p.webshell || "php", p.parameter || "cmd");
          return { ...text(`Webshell (${result.type}, ${result.extension})\n\n${result.content}\n\nUsage: ${result.usage}`), details: result };
        }
        if (p.operation === "exfil_encode") {
          if (p.input === undefined) throw new Error("exfil_encode requires input");
          const result = exfilEncode(p.input, p.method || "base64", { key: p.key, chunkSize: p.chunkSize });
          return {
            ...text(`Exfil encoded (${result.method}): ${result.bytes} bytes -> ${result.encoded.length} chars in ${result.chunk_count} chunk(s)\nDecode: ${result.decode_hint}\n\n${result.chunks.map((c, i) => `[${i + 1}/${result.chunk_count}] ${c}`).join("\n")}`),
            details: result,
          };
        }
        if (p.operation === "wallet_scan") {
          if (p.input === undefined) throw new Error("wallet_scan requires input");
          const result = scanWallets(p.input);
          const lines = result.wallets.map((w: any) => `${w.valid ? "VALID" : "INVALID"}  ${w.kind.padEnd(12)}  ${w.check}  ${w.value}`);
          return { ...text(`Wallets found: ${result.count}\n${lines.join("\n") || "(none)"}`), details: result };
        }
        if (p.operation === "credential_scan") {
          if (p.input === undefined) throw new Error("credential_scan requires input");
          const result = scanCredentials(p.input);
          const lines = result.findings.map((f: any) => `[${f.kind}] ${f.label}: ${f.value.length > 220 ? `${f.value.slice(0, 220)}...` : f.value}`);
          return { ...text(`Credential candidates: ${result.count}\n${lines.join("\n") || "(none)"}`), details: result };
        }
        throw new Error(`unsupported operation: ${p.operation}`);
      } catch (error) {
        return { content: [{ type: "text" as const, text: `BlackOps error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    },
  });
}
