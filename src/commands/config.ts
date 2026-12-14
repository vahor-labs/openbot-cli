import { config, configKey, saveConfig } from "../config";

export const configHelp = `ob config [${configKey.options.join("|")}] [value]
ob config --unset <key>`;

export async function configure(args: string[]) {
  if (!args.length) return console.log(JSON.stringify(config, null, 2));
  if (args.length > 2) throw new Error(configHelp);

  const [name, value] = args;
  const unset = name === "--unset";
  const key = configKey.safeParse(unset ? value : name);
  if (!key.success) throw new Error(configHelp);
  if (!unset && value === undefined) return console.log(config[key.data] ?? "");

  await saveConfig({ ...config, [key.data]: unset ? undefined : value });
}
