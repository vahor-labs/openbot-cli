import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { CliError, fail } from "./output";

const directory = join(
  process.env.XDG_CONFIG_HOME || join(homedir(), ".config"),
  "ob",
);
const file = join(directory, "config.json");

const nonempty = z.string().trim().min(1);
const schema = z
  .strictObject({
    host: z
      .string()
      .regex(
        /^[a-zA-Z0-9_][a-zA-Z0-9_.@:\[\]-]*$/,
        "Expected an SSH host or user@host",
      ),
    manager: nonempty,
    runner: nonempty,
    cli: nonempty,
    history: z.enum(["on", "off"]),
  })
  .partial();

export const configKey = schema.keyof();
type Config = z.infer<typeof schema>;

function parseConfig(value: unknown): Config {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new CliError(
      `Invalid config in ${file}\n${z.prettifyError(result.error)}`,
    );
  return result.data;
}

async function loadConfig() {
  const source = await readFile(file, "utf8").catch((error) => {
    if (error.code === "ENOENT") return "{}";
    throw error;
  });
  return parseConfig(JSON.parse(source));
}

export const config = await loadConfig().catch((error) => {
  fail(
    error instanceof SyntaxError
      ? new CliError(`Invalid JSON in ${file}`)
      : error,
  );
});

export async function saveConfig(input: Config) {
  const next = parseConfig(input);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temp = file + "." + process.pid;
  await writeFile(temp, JSON.stringify(next, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  await rename(temp, file);
}
