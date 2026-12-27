#!/usr/bin/env node
/**
 * A.G.S.O.T session history repair.
 *
 * Older sessions can contain tool calls with empty ids/names and orphan tool
 * results, which providers reject on replay. This removes only those broken
 * entries, keeps the rest of the conversation tree intact, and writes a
 * `.pre-repair.bak` copy before touching a file.
 *
 * Usage: node repair-sessions.mjs [--check|--fix] [file-or-dir ...]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function invalidString(value) {
  return typeof value !== "string" || value.trim().length === 0;
}

export function repairSessionText(text) {
  const dropped = new Map();
  const droppedToolCallIds = new Set();
  const output = [];
  let repaired = 0;

  const resolveParent = (id) => {
    let current = id;
    while (current && dropped.has(current)) current = dropped.get(current);
    return current;
  };

  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      output.push(line);
      continue;
    }

    let drop = false;
    const msg = entry?.type === "message" ? entry.message : undefined;

    if (msg?.role === "assistant" && Array.isArray(msg.content)) {
      const filtered = msg.content.filter((block) => {
        if (block?.type !== "toolCall") return true;
        if (invalidString(block.id) || invalidString(block.name)) {
          if (!invalidString(block.id)) droppedToolCallIds.add(block.id);
          return false;
        }
        return true;
      });
      if (filtered.length !== msg.content.length) {
        repaired++;
        msg.content = filtered;
        if (filtered.length === 0) drop = true;
      }
    }

    if (msg?.role === "toolResult") {
      const broken =
        invalidString(msg.toolCallId) ||
        invalidString(msg.toolName) ||
        (typeof msg.toolCallId === "string" && droppedToolCallIds.has(msg.toolCallId));
      if (broken) {
        repaired++;
        drop = true;
      }
    }

    if (drop) {
      if (entry.id) dropped.set(entry.id, resolveParent(entry.parentId));
      continue;
    }
    if (entry.parentId && dropped.has(entry.parentId)) {
      entry.parentId = resolveParent(entry.parentId);
    }
    output.push(JSON.stringify(entry));
  }

  return { text: output.length ? `${output.join("\n")}\n` : "", repaired };
}

function collectFiles(targets, found = []) {
  for (const target of targets) {
    let stat;
    try {
      stat = fs.statSync(target);
    } catch {
      continue;
    }
    if (stat.isFile()) {
      if (target.endsWith(".jsonl")) found.push(target);
      continue;
    }
    if (!stat.isDirectory()) continue;
    for (const child of fs.readdirSync(target)) collectFiles([path.join(target, child)], found);
  }
  return found;
}

function main() {
  const args = process.argv.slice(2);
  let checkOnly = false;
  const targets = [];
  for (const arg of args) {
    if (arg === "--check") checkOnly = true;
    else if (arg === "--fix") checkOnly = false;
    else if (arg === "-h" || arg === "--help") {
      console.log("Usage: repair-sessions.mjs [--check|--fix] [file-or-dir ...]");
      return;
    } else targets.push(arg);
  }
  if (targets.length === 0) {
    const home = process.env.AGSOT_HOME || path.join(process.env.HOME || "", ".agsot");
    targets.push(path.join(home, "agent", "sessions"));
  }

  const files = collectFiles(targets);
  let dirtyFiles = 0;
  let totalRepairs = 0;

  for (const file of files) {
    const original = fs.readFileSync(file, "utf8");
    const { text, repaired } = repairSessionText(original);
    if (repaired === 0) continue;
    dirtyFiles++;
    totalRepairs += repaired;
    if (checkOnly) {
      console.log(`needs repair: ${file} (${repaired} broken entries)`);
      continue;
    }
    const backup = `${file}.pre-repair.bak`;
    if (!fs.existsSync(backup)) fs.copyFileSync(file, backup);
    const temp = `${file}.repair-tmp-${process.pid}`;
    fs.writeFileSync(temp, text, { mode: fs.statSync(file).mode });
    fs.renameSync(temp, file);
    console.log(`repaired: ${file} (${repaired} broken entries; backup ${path.basename(backup)})`);
  }

  if (totalRepairs === 0) {
    console.log(`Sessions clean (${files.length} file${files.length === 1 ? "" : "s"}).`);
    return 0;
  }
  if (checkOnly) return 1;
  console.log(`Repaired ${dirtyFiles} session file${dirtyFiles === 1 ? "" : "s"} (${totalRepairs} broken entries).`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
