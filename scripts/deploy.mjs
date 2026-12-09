import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const childEnvironment = {
  ...process.env,
  npm_config_cache: process.env.npm_config_cache || path.join(os.tmpdir(), "arcp-deploy-npm-cache"),
};

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, env: childEnvironment, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

function runNpm(args) {
  if (process.platform === "win32") {
    run(process.env.ComSpec || "C:\\Windows\\System32\\cmd.exe", ["/d", "/s", "/c", `npm.cmd ${args.join(" ")}`]);
    return;
  }
  run("npm", args);
}

run(process.execPath, [path.join(root, "scripts", "deployment-preflight.mjs")]);
runNpm(["ci", "--no-audit", "--no-fund"]);
runNpm(["run", "db:migrate"]);
runNpm(["run", "db:seed"]);
runNpm(["run", "build"]);

console.log("ARCP is built and ready to start (systemctl restart arcp, or npm run start).");
