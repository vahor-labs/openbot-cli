import { forward } from "../openbot";

export function ask(args: string[]) {
  return forward(["run", "--wait", ...args]);
}
