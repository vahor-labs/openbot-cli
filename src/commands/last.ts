import { forward, receipt } from "../openbot";

export async function last(args: string[]) {
  const [agent] = args;
  if (args.length !== 1) throw new Error("Usage: ob last <agent>");
  const file = Bun.file(receipt(agent));
  if (!(await file.exists()))
    throw new Error("No queued task recorded for " + agent);
  return forward(["status", agent, (await file.text()).trim()]);
}
