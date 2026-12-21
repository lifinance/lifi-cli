import type { Command } from "commander";
import { handleError } from "../core/errors.js";
import { isJsonMode, jsonOutput } from "../core/formatter.js";
import { api } from "../core/http-client.js";
import { withSpinner } from "../core/interactive.js";

export function registerHealthCommand(program: Command): void {
  program
    .command("health")
    .description("Check LI.FI API connectivity, latency, and available chains")
    .action(async (_options, command) => {
      const opts = command.optsWithGlobals();
      try {
        const start = Date.now();
        const { data } = await withSpinner("Checking API health...", () =>
          api.get<{ chains: unknown[] } | unknown[]>("/chains"),
        );
        const latency = Date.now() - start;

        const chains = Array.isArray(data) ? data : data.chains;
        const result = {
          status: "ok",
          latencyMs: latency,
          chainsAvailable: Array.isArray(chains) ? chains.length : 0,
        };

        if (isJsonMode(opts)) {
          console.log(jsonOutput(result));
        } else {
          console.log(`LI.FI API: ok (${latency}ms, ${result.chainsAvailable} chains available)`);
        }
      } catch (error) {
        handleError(error);
      }
    });
}
