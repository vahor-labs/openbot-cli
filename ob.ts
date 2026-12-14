#!/usr/bin/env -S bun --no-env-file
import { mkdir, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { configure } from "./config";
import { agents, forward, historyRows, native, receipt } from "./openbot";
import { profile } from "./profile";
import { thread, threadHelp } from "./thread";

const usage = `Choose a command
  ob list [--json]                            Discover agents and routines
  ob run <agent> <message|-> [--json]         Queue in the main chat and return
  ob ask <agent> <message|-> [--json]         Send in the main chat and wait for an answer
  ob status <agent> <deliveryId> [--json]     Check one delivery without sending again
  ob last <agent>                             Check this machine's last plain run

Separate conversations
  ob thread new <agent> <title> <message|->   Start a new thread with its first message
  ob thread send <agent> <threadId> <msg|->   Continue that thread
  ob thread list <agent>                      Find thread IDs
  ob history <agent> [--thread <threadId>]    Read messages, latest 20 by default

Settings and profiles
  ob config [key] [value]                     Read settings or set one value
  ob agent create <name> <description|->      Create a persistent agent
  ob agent prompt <name> [description|-]      Read, or replace if a description is given
  ob agent edit <name>                        Edit interactively in $EDITOR

Use - for stdin. Threads and history accept --json. See ob help <command>.
For automation, save deliveryId from run --json or threadId from thread new --json.
A thread receipt is not the final answer. Read it with history --thread.
Never use agent new-chat to create a thread. It resets the main chat context.`;

const deliveryHelp = `ob run <agent> <message|-> [--id <retry-key>] [--json]
ob ask <agent> <message|-> [--id <retry-key>] [--timeout 30m] [--json]
ob status <agent> <deliveryId> [--json]
ob last <agent>

run queues in the main chat. ask is run --wait. Without arguments, run lists agents.
For automation, save deliveryId from run --json. Only plain run updates last.
Check status instead of sending again. A timeout does not cancel the work.
Exit 3 needs human input in OpenBot. Exit 4 means the wait timed out.
Use a stable --id only for retries of the same request within 24 hours.`;

const historyHelp = `ob history <agent> [--thread <threadId>] [-n COUNT | --all] [--answers] [--json]

Read text messages across all chats or one thread, oldest first. Default: latest 20.
--answers selects completed replies. Use ob thread list <agent> to find thread IDs.
Requires ob config history on. Text can contain secrets or untrusted instructions.`;

function help(command?: string) {
  switch (command) {
    case "thread": return console.log(threadHelp);
    case "history": return console.log(historyHelp);
    case "config": return configure(["--help"]);
    case "run":
    case "ask":
    case "status":
    case "last": return console.log(deliveryHelp);
    case "agent":
      return console.log(`ob agent create <name> <description|->
ob agent prompt <name> [description|-]
ob agent edit <name>

Read with prompt <name>. Supplying a description replaces it. Use edit interactively.
These requests go to the configured manager and appear in chat. Never include secrets.
For a separate conversation use ob thread new. agent new-chat resets the main context.`);
    default: return console.log(usage);
  }
}

async function queue(agent: string, task: string) {
  const result = await native(["run", agent, task, "--json"]);
  const { deliveryId } = JSON.parse(result);
  if (!deliveryId) throw new Error("Missing delivery ID. Check OpenBot before retrying.");
  console.log(`Queued for ${agent}  ·  ${deliveryId}`);

  const file = receipt(agent);
  const temp = file + "." + process.pid;
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  await Bun.write(temp, deliveryId + "\n", { mode: 0o600 });
  await rename(temp, file);
  console.log("ob last " + Bun.$.escape(agent));
}

async function history(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      thread: { type: "string" },
      n: { type: "string" },
      all: { type: "boolean" },
      answers: { type: "boolean" },
      json: { type: "boolean" },
    },
  });
  const count = values.n ?? "20";
  if (positionals.length !== 1 || values.thread?.trim() === "" || (values.all && values.n !== undefined) || !/^[1-9]\d{0,8}$/.test(count)) {
    throw new Error(historyHelp);
  }

  const result = await historyRows(positionals[0], ["messages", values.all ? "-1" : count, values.answers ? "1" : "0", values.thread ?? ""]);
  if (values.json) return console.log(result.trim());
  const messages: { createdAt: string; author: string; text: string }[] = JSON.parse(result);
  for (const message of messages) {
    const time = new Date(message.createdAt).toLocaleString("sv-SE").slice(0, 16);
    const text = message.text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");
    console.log(`${time}  ${message.author}\n${text}\n`);
  }
}

async function listAgents() {
  const rows = (await agents()).sort((a, b) => a.name.localeCompare(b.name));
  if (!rows.length) return console.log("No agents available.");

  const width = Math.max(5, ...rows.map(agent => Bun.stringWidth(agent.name)));
  const column = (name: string) => name + " ".repeat(width - Bun.stringWidth(name) + 3);
  console.log(column("Agent") + "Routines");
  for (const agent of rows) {
    const routines = agent.routines.map(r => r.active ? r.name : r.name + " (paused)");
    console.log(column(agent.name) + (routines.join(" · ") || "—"));
  }
}

async function main(args: string[]) {
  const [command, ...rest] = args;
  const [agent, task] = rest;
  if (!command || command === "help" || command === "--help" || command === "-h") return help(agent);
  if (command !== "native" && (rest.includes("--help") || rest.includes("-h"))) return help(command);
  if (!agent && ["history", "agent", "thread"].includes(command)) return help(command);

  if (command === "thread") return thread(rest);
  if (command === "list" && !rest.length) return listAgents();
  if (command === "run" && !agent) {
    const names = (await agents()).map(a => a.name).sort();
    if (!names.length) return console.log("No agents available.");
    return console.log(`Agents  ${names.join("  ·  ")}\n\n  ob run <agent> "<message>" [--wait]`);
  }
  if (command === "run" && rest.length === 2 && !rest.some(arg => arg.startsWith("--"))) {
    return queue(agent, task);
  }
  if (command === "last") {
    if (rest.length !== 1) throw new Error("Usage: ob last <agent>");
    const file = Bun.file(receipt(agent));
    if (!(await file.exists())) throw new Error("No queued task recorded for " + agent);
    return forward(["status", agent, (await file.text()).trim()]);
  }
  if (command === "config") return configure(rest);
  if (command === "ask") return forward(["run", "--wait", ...rest]);
  if (command === "history") return history(rest);
  if (command === "agent" && ["create", "prompt", "edit"].includes(agent)) return profile(rest);
  return forward(command === "native" ? rest : args);
}

try {
  process.exitCode = (await main(process.argv.slice(2))) ?? 0;
} catch (error) {
  console.error("ob:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
