import { spawn } from "node:child_process";
import { delimiter, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Les previews Vercel partagent DATABASE_URL / DIRECT_URL avec la production.
// migrate deploy ne doit donc tourner que pour un déploiement de production.
export function shouldDeployMigrations(vercelEnv = process.env.VERCEL_ENV) {
  return vercelEnv === "production";
}

function run(args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      env: {
        ...process.env,
        PATH: resolve("node_modules/.bin") + delimiter + process.env.PATH,
      },
    });
    child.on("error", () => {
      reject(new Error("Impossible de démarrer : node " + args.join(" ")));
    });
    child.on("exit", (code) => {
      if (code === 0) resolvePromise();
      else
        reject(
          new Error(
            "node " + args.join(" ") + " s’est terminé avec le code " + (code ?? 1) + ".",
          ),
        );
    });
  });
}

async function main() {
  const migrate = shouldDeployMigrations();
  console.log(
    migrate
      ? "Build Vercel (production) : prisma generate, migrate deploy, next build."
      : "Build Vercel (VERCEL_ENV=" +
          (process.env.VERCEL_ENV || "absent") +
          ") : prisma generate et next build, sans migrate deploy.",
  );
  await run(["scripts/with-env.mjs", "prisma", "generate"]);
  if (migrate) await run(["scripts/with-env.mjs", "prisma", "migrate", "deploy"]);
  await run(["scripts/with-env.mjs", "next", "build"]);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
