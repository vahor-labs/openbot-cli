import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const directory = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "ob");
const file = join(directory, "config.json");
const keys = ["host", "manager", "runner", "cli", "history"] as const;
type Key = typeof keys[number];
type Config = Partial<Record<Key, string>>;

function keyOf(name: string): Key {
  const key = keys.find(key => name === key);
  if (!key) throw new Error("Config keys: " + keys.join(", "));
  return key;
}

function validate(key: Key, value: string) {
  if (!value?.trim()) throw new Error("Empty " + key);
  if (key === "host" && !/^[a-zA-Z0-9_][a-zA-Z0-9_.@:\[\]-]*$/.test(value)) {
    throw new Error("Use an SSH host or user@host. Put SSH options in ~/.ssh/config.");
  }
  if (key === "history" && !["on", "off"].includes(value)) {
    throw new Error("Use ob config history on|off");
  }
}

async function loadConfig(): Promise<Config> {
  const source = await readFile(file, "utf8").catch(error => {
    if (error.code === "ENOENT") return "{}";
    throw error;
  });
  const config: Config = JSON.parse(source);
  for (const [name, value] of Object.entries(config)) validate(keyOf(name), value);
  return config;
}

export const config = await loadConfig();

export async function configure(args: string[]) {
  if (!args.length) return console.log(JSON.stringify(config, null, 2));
  if (args[0] === "--help" || args.length > 2) {
    return console.log("ob config [host|manager|runner|cli|history] [value]\nob config --unset <key>");
  }

  if (args[0] === "--unset") {
    delete config[keyOf(args[1])];
  } else {
    const key = keyOf(args[0]);
    if (args.length === 1) return console.log(config[key] ?? "");
    validate(key, args[1]);
    config[key] = args[1];
  }

  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temp = file + "." + process.pid;
  await writeFile(temp, JSON.stringify(config, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  await rename(temp, file);
}
