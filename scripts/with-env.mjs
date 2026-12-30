import { config } from "dotenv";
import { spawn } from "node:child_process";
import { resolve, delimiter } from "node:path";
config({ path: [".env.local", ".env"], quiet: true });
const [command, ...args] = process.argv.slice(2);
if (!command) throw new Error("Commande manquante.");
const child = spawn(command, args, {
  stdio: "inherit",
  env: {
    ...process.env,
    PATH: resolve("node_modules/.bin") + delimiter + process.env.PATH,
  },
});
child.on("error", () => {
  console.error("Commande impossible à démarrer.");
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
