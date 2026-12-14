import { forward } from "../openbot";

export function status(args: string[]) {
  return forward(["status", ...args]);
}
