import { homedir } from "node:os";
import { join } from "node:path";
import { config } from "./config";

const defaultCLI =
  !config.host && process.platform === "darwin"
    ? "/Applications/OpenBot.app/Contents/Resources/cli/openbot-cli.mjs"
    : "/opt/OpenBot/app/resources/cli/openbot-cli.mjs";
const cli = config.cli || defaultCLI;

function command(args: string[]) {
  if (!config.host) return [process.execPath, ...args];
  if (config.runner) return [config.runner, config.host, ...args];

  // SSH joins the command into a string before passing it to the remote shell.
  const quoted = args.map((arg) => "'" + arg.replaceAll("'", "'\\''") + "'");
  return [
    "ssh",
    "-T",
    "-o",
    "StrictHostKeyChecking=yes",
    config.host,
    "bun " + quoted.join(" "),
  ];
}

export function forward(args: string[]) {
  return Bun.spawn(command([cli, ...args]), {
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  }).exited;
}

async function capture(args: string[], input?: string) {
  const child = Bun.spawn(command(args), {
    stdin: input === undefined ? "inherit" : Buffer.from(input),
    stdout: "pipe",
    stderr: "inherit",
  });
  const output = await new Response(child.stdout).text();
  const code = await child.exited;
  if (code !== 0) {
    if (output) process.stderr.write(output);
    process.exit(code);
  }
  return output;
}

export function native(args: string[], input?: string) {
  return capture([cli, ...args], input);
}

export async function agentRequest(
  agent: string,
  instruction: string,
  data: object,
  fields: string,
) {
  const id = crypto.randomUUID().slice(0, 8);
  const input = `${instruction} JSON only: requestId="${id}" and ${fields} or error.
${JSON.stringify(data)}`;

  const output = await native(["run", agent, "-", "--wait"], input);
  let result;
  try {
    result = JSON.parse(output);
  } catch {
    throw new Error(
      "The agent did not return JSON. Check the conversation in OpenBot before retrying.",
    );
  }
  if (result?.requestId !== id)
    throw new Error("Mismatched agent reply. Check OpenBot.");
  if (result.error) throw new Error(result.error);
  return result;
}

interface Agent {
  id: string;
  name: string;
  routines: { name: string; active: boolean }[];
}

export async function agents(): Promise<Agent[]> {
  const result = await native(["list", "--json"]);
  return JSON.parse(result).agents;
}

export async function historyRows(ref: string, args: string[]) {
  if (config.history !== "on") {
    throw new Error("SQLite history is opt-in. Use ob config history on.");
  }

  const matches = (await agents()).filter(
    (a) => a.id === ref || a.name.toLowerCase() === ref.toLowerCase(),
  );
  if (matches.length !== 1)
    throw new Error("Unknown or ambiguous agent. Check ob list.");

  const { default: reylo } = await import("reylo/esbuild");
  const build = await Bun.build({
    entrypoints: [join(import.meta.dir, "history.ts")],
    target: "bun",
    plugins: [reylo()],
    minify: true,
  });
  const script = await build.outputs[0].text();
  return capture(["-", matches[0].id, ...args], script);
}

export function receipt(agent: string) {
  const state =
    process.env.XDG_STATE_HOME || join(homedir(), ".local", "state");
  return join(
    state,
    "openbot",
    "last-" + encodeURIComponent(agent.toLowerCase()),
  );
}
