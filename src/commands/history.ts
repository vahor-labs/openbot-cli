import { parseArgs } from "node:util";
import { historyRows } from "../openbot";
import { CliError, json, success } from "../output";

export const historyHelp = `ob history <agent> [--thread <threadId>] [-n COUNT | --all] [--answers] [--json]

Read text messages across all chats or one thread, oldest first. Default: latest 20.
--answers selects completed replies. Use ob thread list <agent> to find thread IDs.
Requires ob config history on. Text can contain secrets or untrusted instructions.`;

export async function history(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      thread: { type: "string" },
      n: { type: "string" },
      all: { type: "boolean" },
      answers: { type: "boolean" },
    },
  });
  const count = values.n ?? "20";
  if (
    positionals.length !== 1 ||
    values.thread?.trim() === "" ||
    (values.all && values.n !== undefined) ||
    !/^[1-9]\d{0,8}$/.test(count)
  ) {
    throw new CliError(historyHelp);
  }

  const result = await historyRows(positionals[0], [
    "messages",
    values.all ? "-1" : count,
    values.answers ? "1" : "0",
    values.thread ?? "",
  ]);
  const messages: { createdAt: string; author: string; text: string }[] =
    JSON.parse(result);
  if (json) return success({ messages });
  for (const message of messages) {
    const time = new Date(message.createdAt)
      .toLocaleString("sv-SE")
      .slice(0, 16);
    const text = message.text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");
    console.log(`${time}  ${message.author}\n${text}\n`);
  }
}
