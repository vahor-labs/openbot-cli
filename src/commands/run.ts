import { mkdir, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { agents, forward, native, receipt } from "../openbot";
import { json } from "../output";

async function queue(agent: string, task: string) {
  const result = await native(["run", agent, task, "--json"]);
  const { deliveryId } = JSON.parse(result);
  if (!deliveryId)
    throw new Error("Missing delivery ID. Check OpenBot before retrying.");
  console.log(`Queued for ${agent}  ·  ${deliveryId}`);

  const file = receipt(agent);
  const temp = file + "." + process.pid;
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  await Bun.write(temp, deliveryId + "\n", { mode: 0o600 });
  await rename(temp, file);
  console.log("ob last " + Bun.$.escape(agent));
}

export async function run(args: string[]) {
  const [agent, task] = args;
  if (json) return forward(agent ? ["run", ...args] : ["list"]);
  if (!agent) {
    const names = (await agents()).map((a) => a.name).sort();
    if (!names.length) return console.log("No agents available.");
    return console.log(
      `Agents  ${names.join("  ·  ")}\n\n  ob run <agent> "<message>" [--wait]`,
    );
  }
  if (args.length === 2 && !args.some((arg) => arg.startsWith("--"))) {
    return queue(agent, task);
  }
  return forward(["run", ...args]);
}
