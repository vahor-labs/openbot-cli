import { success } from "../output";
import { configHelp } from "./config";
import { historyHelp } from "./history";
import { threadHelp } from "./thread";

const usage = `Choose a command
  ob list [--json]                            Discover agents and routines
  ob run <agent> <message|-> [--json]         Queue in the main chat and return
  ob ask <agent> <message|-> [--json]         Send in the main chat and wait for an answer
  ob status <agent> <deliveryId> [--json]     Check one delivery without sending again
  ob last <agent> [--json]                             Check this machine's last plain run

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

Use - for stdin. All commands accept --json. Check ok and exitCode. See ob help <command>.
For automation, save deliveryId from run --json or threadId from thread new --json.
A thread receipt is not the final answer. Read it with history --thread.
Never use agent new-chat to create a thread. It resets the main chat context.`;

const deliveryHelp = `ob run <agent> <message|-> [--id <retry-key>] [--json]
ob ask <agent> <message|-> [--id <retry-key>] [--timeout 30m] [--json]
ob status <agent> <deliveryId> [--json]
ob last <agent> [--json]

run queues in the main chat. ask is run --wait. Without arguments, run lists agents.
For automation, save deliveryId from run --json. Only plain run updates last.
Check status instead of sending again. A timeout does not cancel the work.
Exit 3 needs human input in OpenBot. Exit 4 means the wait timed out.
Use a stable --id only for retries of the same request within 24 hours.`;

export function help(command?: string) {
  const help = helpText(command);
  success({ help }, help);
}

function helpText(command?: string) {
  switch (command) {
    case "thread":
      return threadHelp;
    case "history":
      return historyHelp;
    case "config":
      return configHelp;
    case "run":
    case "ask":
    case "status":
    case "last":
      return deliveryHelp;
    case "agent":
      return `ob agent create <name> <description|->
ob agent prompt <name> [description|-]
ob agent edit <name>

Read with prompt <name>. Supplying a description replaces it. Use edit interactively.
These requests go to the configured manager and appear in chat. Never include secrets.
For a separate conversation use ob thread new. agent new-chat resets the main context.`;
    default:
      return usage;
  }
}
