/**
 * A.G.S.O.T cryptographic analysis toolkit.
 * Hash identification, encodings, JWT inspection, XOR analysis, entropy, digests.
 * Analytical only: no key theft and no network calls.
 * Made by 0v3r51ght.
 */
import crypto from "node:crypto";
import { StringEnum } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const HASH_PATTERNS: Array<[RegExp, string]> = [
  [/^[a-f0-9]{32}$/i, "MD5 / NTLM / MD4 (128-bit hex)"],
  [/^[a-f0-9]{40}$/i, "SHA-1 / MySQL5 / RIPEMD-160 (160-bit hex)"],
  [/^[a-f0-9]{56}$/i, "SHA-224 (224-bit hex)"],
  [/^[a-f0-9]{64}$/i, "SHA-256 / SHA3-256 / BLAKE2s (256-bit hex)"],
  [/^[a-f0-9]{96}$/i, "SHA-384 / SHA3-384 (384-bit hex)"],
  [/^[a-f0-9]{128}$/i, "SHA-512 / SHA3-512 / BLAKE2b (512-bit hex)"],
  [/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/, "bcrypt"],
  [/^\$argon2(id|i|d)\$/, "Argon2"],
  [/^\$pbkdf2-sha256\$/, "PBKDF2-SHA256"],
  [/^\$6\$[./A-Za-z0-9]{1,16}\$[./A-Za-z0-9]{86}$/, "SHA-512 crypt (Unix)"],
  [/^\$5\$[./A-Za-z0-9]{1,16}\$[./A-Za-z0-9]{43}$/, "SHA-256 crypt (Unix)"],
  [/^\$1\$[./A-Za-z0-9]{1,8}\$[./A-Za-z0-9]{22}$/, "MD5 crypt (Unix)"],
  [/^[A-Za-z0-9+/]{27}=$/, "Base64 (likely 20-byte value)"],
  [/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/, "JWT (JSON Web Token)"],
];

function entropy(s: string): number {
  if (!s) return 0;
  const counts = new Map<string, number>();
  for (const ch of s) counts.set(ch, (counts.get(ch) || 0) + 1);
  let h = 0;
  for (const n of counts.values()) {
    const p = n / s.length;
    h -= p * Math.log2(p);
  }
  return h;
}
function b64urlDecode(s: string): string {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64").toString("utf8");
}
function printableScore(buf: Buffer): number {
  let score = 0;
  for (const b of buf) {
    if (b === 9 || b === 10 || b === 13 || (b >= 32 && b <= 126)) score += 2;
    else if (b < 32) score -= 2;
    else score -= 0.5;
  }
  return score;
}
function xorBrute(input: Buffer): Array<{ key: number; keyChar: string; score: number; preview: string }> {
  const out: Array<{ key: number; keyChar: string; score: number; preview: string }> = [];
  for (let k = 1; k < 256; k++) {
    const buf = Buffer.alloc(input.length);
    for (let i = 0; i < input.length; i++) buf[i] = input[i] ^ k;
    out.push({ key: k, keyChar: k >= 32 && k <= 126 ? String.fromCharCode(k) : `.${k.toString(16).padStart(2, "0")}`, score: printableScore(buf), preview: buf.toString("latin1").replace(/[^\x20-\x7e]/g, ".").slice(0, 96) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8);
}

const Params = Type.Object({
  operation: StringEnum(["identify", "hash", "encode", "decode", "jwt", "xor", "entropy", "hmac"] as const, { description: "Crypto operation" }),
  input: Type.String({ description: "Input value" }),
  encoding: Type.Optional(StringEnum(["base64", "base64url", "hex", "url", "rot13", "binary"] as const, { description: "Encoding for encode/decode" })),
  algorithm: Type.Optional(Type.String({ description: "Digest algorithm, e.g. sha256, sha512, md5 (hash/hmac)" })),
  key: Type.Optional(Type.String({ description: "HMAC key (hmac)" })),
  keyHex: Type.Optional(Type.Boolean({ description: "Treat xor input as hex (xor)" })),
});

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "agsot_crypto",
    label: "AGSOT Crypto",
    description: "Cryptographic analysis: hash identification/generation, encodings, JWT decode, single-byte XOR brute force, entropy, HMAC.",
    parameters: Params,
    async execute(_id, p) {
      const op = p.operation;
      try {
        if (op === "identify") {
          const s = p.input.trim();
          const hits = HASH_PATTERNS.filter(([re]) => re.test(s)).map(([, name]) => name);
          return { content: [{ type: "text", text: JSON.stringify({ input: s.slice(0, 120), length: s.length, matches: hits, entropy: Number(entropy(s).toFixed(4)) }, null, 2) }], details: { matches: hits } };
        }
        if (op === "hash") {
          const alg = (p.algorithm || "sha256").toLowerCase();
          const digest = crypto.createHash(alg).update(p.input).digest("hex");
          return { content: [{ type: "text", text: `${alg}: ${digest}` }], details: { algorithm: alg, digest } };
        }
        if (op === "hmac") {
          if (!p.key) return { content: [{ type: "text", text: "hmac requires key" }], isError: true };
          const alg = (p.algorithm || "sha256").toLowerCase();
          const digest = crypto.createHmac(alg, p.key).update(p.input).digest("hex");
          return { content: [{ type: "text", text: `${alg} HMAC: ${digest}` }], details: { algorithm: alg, digest } };
        }
        if (op === "entropy") {
          const h = entropy(p.input);
          return { content: [{ type: "text", text: `Shannon entropy: ${h.toFixed(4)} bits/char\nLength: ${p.input.length}\nEstimated total: ${(h * p.input.length).toFixed(2)} bits` }], details: { entropy: h, length: p.input.length } };
        }
        if (op === "jwt") {
          const parts = p.input.trim().split(".");
          if (parts.length < 2) return { content: [{ type: "text", text: "Not a JWT (expected header.payload.signature)" }], isError: true };
          let header: unknown, payload: unknown;
          try { header = JSON.parse(b64urlDecode(parts[0])); } catch { header = b64urlDecode(parts[0]); }
          try { payload = JSON.parse(b64urlDecode(parts[1])); } catch { payload = b64urlDecode(parts[1]); }
          return { content: [{ type: "text", text: JSON.stringify({ header, payload, signaturePresent: Boolean(parts[2]), note: "Signature is not verified; decoding only." }, null, 2) }], details: { header, payload } };
        }
        if (op === "xor") {
          const buf = p.keyHex ? Buffer.from(p.input.replace(/\s+/g, ""), "hex") : Buffer.from(p.input, "latin1");
          return { content: [{ type: "text", text: JSON.stringify({ bytes: buf.length, candidates: xorBrute(buf) }, null, 2) }], details: { candidates: xorBrute(buf) } };
        }
        if (op === "encode" || op === "decode") {
          const enc = p.encoding || "base64";
          if (op === "encode") {
            let out: string;
            if (enc === "base64") out = Buffer.from(p.input).toString("base64");
            else if (enc === "base64url") out = Buffer.from(p.input).toString("base64url");
            else if (enc === "hex") out = Buffer.from(p.input).toString("hex");
            else if (enc === "url") out = encodeURIComponent(p.input);
            else if (enc === "rot13") out = p.input.replace(/[a-zA-Z]/g, (c) => String.fromCharCode((c <= "Z" ? 90 : 122) >= c.charCodeAt(0) + 13 ? c.charCodeAt(0) + 13 : c.charCodeAt(0) - 13));
            else out = Array.from(Buffer.from(p.input)).map((b) => b.toString(2).padStart(8, "0")).join(" ");
            return { content: [{ type: "text", text: out }], details: { encoding: enc, output: out } };
          }
          let out: string;
          if (enc === "base64") out = Buffer.from(p.input, "base64").toString("utf8");
          else if (enc === "base64url") out = b64urlDecode(p.input);
          else if (enc === "hex") out = Buffer.from(p.input.replace(/\s+/g, ""), "hex").toString("utf8");
          else if (enc === "url") out = decodeURIComponent(p.input);
          else if (enc === "rot13") out = p.input.replace(/[a-zA-Z]/g, (c) => String.fromCharCode((c <= "Z" ? 90 : 122) >= c.charCodeAt(0) + 13 ? c.charCodeAt(0) + 13 : c.charCodeAt(0) - 13));
          else out = p.input.split(/\s+/).filter(Boolean).map((b) => String.fromCharCode(parseInt(b, 2))).join("");
          return { content: [{ type: "text", text: out }], details: { encoding: enc, output: out } };
        }
        return { content: [{ type: "text", text: `Unknown operation ${op}` }], isError: true };
      } catch (e) {
        return { content: [{ type: "text", text: `Crypto operation failed: ${e instanceof Error ? e.message : String(e)}` }], isError: true };
      }
    },
  });
}
