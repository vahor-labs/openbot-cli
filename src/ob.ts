#!/usr/bin/env -S bun --no-env-file
import { agent } from "./commands/agent";
import { ask } from "./commands/ask";
import { configure } from "./commands/config";
import { help } from "./commands/help";
import { history } from "./commands/history";
import { last } from "./commands/last";
import { list } from "./commands/list";
import { native } from "./commands/native";
import { run } from "./commands/run";
import { status } from "./commands/status";
import { thread } from "./commands/thread";

async function main([command, ...args]: string[]) {
  if (!command || ["help", "--help", "-h"].includes(command))
    return help(args[0]);
  if (command !== "native" && (args.includes("--help") || args.includes("-h")))
    return help(command);
  if (!args.length && ["history", "agent", "thread"].includes(command))
    return help(command);

  switch (command) {
    case "agent":
      return agent(args);
    case "ask":
      return ask(args);
    case "config":
      return configure(args);
    case "history":
      return history(args);
    case "last":
      return last(args);
    case "list":
      return list(args);
    case "native":
      return native(args);
    case "run":
      return run(args);
    case "status":
      return status(args);
    case "thread":
      return thread(args);
    default:
      return native([command, ...args]);
  }
}

try {
  process.exitCode = (await main(process.argv.slice(2))) ?? 0;
} catch (error) {
  console.error("ob:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
