import { homedir } from "node:os";
import { join } from "node:path";
import { config } from "./config";
import { CliError, json, success } from "./output";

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

export async function forward(args: string[]) {
  if (json) {
    const output = await native(["--json", ...args]);
    const data = JSON.parse(output);
    if (args.includes("--help") && data.error)
      return success({ help: data.error });
    return success(data);
  }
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
    stderr: "pipe",
  });
  const [output, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (code !== 0) {
    let details;
    try {
      details = output && args.includes("--json") ? JSON.parse(output) : {};
    } catch {
      throw new CliError("Invalid error response from OpenBot.", code);
    }
    const reason =
      details.error ||
      details.state ||
      details.status ||
      stderr.trim() ||
      "OpenBot failed";
    throw new CliError(reason, code, details);
  }
  if (stderr && !json) process.stderr.write(stderr);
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

  const output = await native(["run", agent, "-", "--wait", "--json"], input);
  let result;
  try {
    const delivery = JSON.parse(output);
    result = JSON.parse(delivery.answer);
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
    throw new CliError("Unknown or ambiguous agent. Check ob list.", 5);

  const bundle = Bun.file(join(import.meta.dir, "../dist/history"));
  if (!(await bundle.exists()))
    throw new Error(
      "Missing history bundle. Run bun run build in the ob checkout.",
    );
  const script = await bundle.text();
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
