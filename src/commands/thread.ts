import { parseArgs } from "node:util";
import { config } from "../config";
import { agentRequest, historyRows } from "../openbot";

export const threadHelp = `ob thread new <agent> <title> <message|-> [--json]
    Start a separate conversation with a self-contained first message.
ob thread send <agent> <threadId> <message|-> [--json]
    Continue an agent-created thread. An archived thread will reopen.
ob thread list <agent> [--json]
    Find agent-created threads and their IDs. Requires history enabled.
ob history <agent> --thread <threadId> [--answers] [--json]
    Read the conversation. Requires history enabled.

new and send ask the agent to route the message. They wait for its receipt,
not the thread's answer. The main chat sees the request and keeps its context.
Use the returned threadId, never a deliveryId or title. Check before retrying.`;

interface Thread {
  threadId: string;
  title: string;
  archived: boolean;
}

async function threads(agent: string): Promise<Thread[]> {
  return JSON.parse(await historyRows(agent, ["threads"]));
}

export async function thread(args: string[]) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { json: { type: "boolean" } },
  });
  const [action, agent, target, message] = positionals;
  if (!agent?.trim()) throw new Error(threadHelp);

  if (action === "list" && positionals.length === 2) {
    const rows = await threads(agent);
    if (values.json) return console.log(JSON.stringify(rows));
    if (!rows.length) return console.log("No agent-created threads.");
    for (const row of rows) {
      console.log(
        `${row.threadId}  ${row.title}${row.archived ? " (archived)" : ""}`,
      );
    }
    return;
  }

  if (
    !["new", "send"].includes(action) ||
    positionals.length !== 4 ||
    !target.trim()
  ) {
    throw new Error(threadHelp);
  }
  if (action === "new" && target.length > 120)
    throw new Error("Title exceeds 120 characters.");
  const text = (message === "-" ? await Bun.stdin.text() : message).trim();
  if (!text) throw new Error("A non-empty message is required.");

  if (action === "send" && config.history === "on") {
    const rows = await threads(agent);
    if (!rows.some((row) => row.threadId === target)) {
      throw new Error(
        "Unknown thread for this agent. Use ob thread list <agent> --json.",
      );
    }
  }

  // TODO: Use Local scripts for direct thread creation and replies once https://github.com/nightly-labs/openbot/issues/25828 lands.
  const tool = action === "new" ? "start_task" : "message_task";
  const input =
    action === "new"
      ? { title: target, brief: text }
      : { taskId: target, text };
  const { taskId, title } = await agentRequest(
    agent,
    `Only openbot.${tool} once. Forward verbatim, don't execute or wait.`,
    input,
    "taskId,title",
  );
  if (
    typeof taskId !== "string" ||
    !taskId.trim() ||
    typeof title !== "string" ||
    (action === "send" && taskId !== target)
  ) {
    throw new Error("Unconfirmed thread. Check OpenBot before retrying.");
  }
  if (values.json)
    return console.log(JSON.stringify({ threadId: taskId, title }));
  console.log(
    `${action === "new" ? "Started" : "Sent"}  ·  ${title}\nThread  ${taskId}`,
  );
}
