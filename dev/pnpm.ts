// Takes the pnpm of the pipeline: its program for Linux, at the version that package.json names, held to the digest that
// pnpm-lock.yaml keeps of it. pnpm writes that digest itself where the version changes, so nothing here is kept by hand.
// It runs before any package is installed: `node dev/pnpm.ts <file>` writes the package, which the pipeline then opens.

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { objectIn, textOf } from "../base/files.ts";
import { PLUGIN_ROOT } from "../base/paths.ts";

const PROGRAM = "exe.linux-x64";

/** How long the registry may take to give the package, in milliseconds. */
const TAKEN_MS = 120_000;

/** Where the package is, and the digest that its bytes have to have. */
interface Wanted {
  address: string;
  digest: string;
}

/** The package that `packageManager` of package.json and the lockfile name together, or the error that says what is missing. */
export function wantedPnpm(packageManager: unknown, lockfile: string): Wanted {
  const version = typeof packageManager === "string" ? /^pnpm@(\d+\.\d+\.\d+)$/.exec(packageManager)?.[1] : undefined;
  if (version === undefined) throw new Error("`packageManager` in package.json names no exact version of pnpm");
  const [, after = ""] = lockfile.split(`\n  '@pnpm/${PROGRAM}@${version}':\n    resolution: {integrity: `);
  const digest = /^sha512-[A-Za-z0-9+/]{86}==(?=\})/.exec(after)?.[0];
  if (digest === undefined) {
    throw new Error(`pnpm-lock.yaml holds no digest of @pnpm/${PROGRAM}@${version}: \`pnpm install\` writes it`);
  }
  return { address: `https://registry.npmjs.org/@pnpm/${PROGRAM}/-/${PROGRAM}-${version}.tgz`, digest };
}

/** What an address answers with. */
type Taker = (address: string) => Promise<Response>;

const fromRegistry: Taker = (address) => fetch(address, { signal: AbortSignal.timeout(TAKEN_MS) });

/** Writes the package in `file`, only where its bytes have the digest. */
export async function takePnpm(file: string, { address, digest }: Wanted, take = fromRegistry): Promise<void> {
  const answer = await take(address);
  if (!answer.ok) throw new Error(`${address} answered ${answer.status}`);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  const found = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
  if (found !== digest) throw new Error(`${address} has the digest ${found}, and pnpm-lock.yaml holds ${digest}`);
  writeFileSync(file, bytes);
}

if (import.meta.main) {
  const [file] = process.argv.slice(2);
  if (file === undefined) throw new Error("dev/pnpm.ts takes the file to write");
  const { packageManager } = objectIn(textOf(join(PLUGIN_ROOT, "package.json")), "package.json");
  await takePnpm(file, wantedPnpm(packageManager, textOf(join(PLUGIN_ROOT, "pnpm-lock.yaml"))));
}
