import { execFileSync } from "node:child_process";

const steps = [
  ["lib/build-pdf.js"],
  ["lib/build-site.js", "--no-serve"],
];

for (const args of steps) {
  execFileSync(process.execPath, args, { stdio: "inherit" });
}
