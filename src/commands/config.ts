import { config, configKey, saveConfig } from "../config";
import { CliError, success } from "../output";

export const configHelp = `ob config [${configKey.options.join("|")}] [value]
ob config --unset <key>`;

export async function configure(args: string[]) {
  if (!args.length) return success({ config }, JSON.stringify(config, null, 2));
  if (args.length > 2 || args[1]?.startsWith("--"))
    throw new CliError(configHelp);

  const [name, value] = args;
  const unset = name === "--unset";
  const key = configKey.safeParse(unset ? value : name);
  if (!key.success) throw new CliError(configHelp);
  if (!unset && value === undefined) {
    const current = config[key.data];
    return success({ key: key.data, value: current ?? null }, current ?? "");
  }

  await saveConfig({ ...config, [key.data]: unset ? undefined : value });
  success({ key: key.data, value: unset ? null : value.trim() });
}
