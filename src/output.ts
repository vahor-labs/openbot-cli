const argv = process.argv.slice(2);
const separator = argv.indexOf("--");
const options = argv.slice(0, separator < 0 ? argv.length : separator);
export const json = options.includes("--json");
export const args = [
  ...options.filter((arg) => arg !== "--json"),
  ...argv.slice(options.length),
];

export function success(data: object, text?: string) {
  if (json) console.log(JSON.stringify({ ...data, ok: true, exitCode: 0 }));
  else if (text !== undefined) console.log(text);
}

export class CliError extends Error {
  constructor(
    message: string,
    readonly exitCode = 2,
    readonly details: object = {},
  ) {
    super(message);
  }
}

export function fail(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  const argError =
    error instanceof TypeError &&
    "code" in error &&
    String(error.code).startsWith("ERR_PARSE_ARGS_");
  const exitCode =
    error instanceof CliError ? error.exitCode : argError ? 2 : 1;
  const details = error instanceof CliError ? error.details : {};
  if (json)
    console.log(
      JSON.stringify({ ...details, ok: false, exitCode, error: message }),
    );
  else console.error("ob:", message);
  process.exit(exitCode);
}
