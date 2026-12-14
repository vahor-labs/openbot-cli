import { agents, forward } from "../openbot";
import { json } from "../output";

export async function list(args: string[]) {
  if (json || args.length) return forward(["list", ...args]);
  const rows = (await agents()).sort((a, b) => a.name.localeCompare(b.name));
  if (!rows.length) return console.log("No agents available.");

  const width = Math.max(
    5,
    ...rows.map((agent) => Bun.stringWidth(agent.name)),
  );
  const column = (name: string) =>
    name + " ".repeat(width - Bun.stringWidth(name) + 3);
  console.log(column("Agent") + "Routines");
  for (const agent of rows) {
    const routines = agent.routines.map((r) =>
      r.active ? r.name : r.name + " (paused)",
    );
    console.log(column(agent.name) + (routines.join(" · ") || "—"));
  }
}
