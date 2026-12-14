import { Database } from "bun:sqlite";

// Only the columns used by the read-only history queries. Never connect tooling to live chats.
const db = new Database(":memory:");
db.exec(await Bun.file(import.meta.dir + "/schema.sql").text());
await Bun.write("node_modules/openbot-schema.sqlite", db.serialize());
db.close();
