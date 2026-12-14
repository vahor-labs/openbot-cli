import { Database } from "bun:sqlite";
import messages from "./queries/messages.sql";
import threads from "./queries/threads.sql";

const [agent, mode, limit, answers, thread] = process.argv.slice(2);
const config = process.env.XDG_CONFIG_HOME || process.env.HOME + "/.config";
const data =
  process.platform === "darwin"
    ? process.env.HOME + "/Library/Application Support"
    : config;
const db = new Database(data + "/OpenBot/openbot.db", { readonly: true });

const rows =
  mode === "threads"
    ? threads
        .runSync(db, { agent })
        .map((row) => ({ ...row, archived: Boolean(row.archived) }))
    : messages
        .runSync(db, {
          agent,
          thread,
          answers: Number(answers),
          count: Number(limit),
        })
        .reverse();
db.close();
console.log(JSON.stringify(rows));
