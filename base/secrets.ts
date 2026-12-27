// Whether a text that others than the person may read holds a secret, as gitleaks finds it. Nothing that gitleaks prints is
// said or kept: it may quote what it found.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onThePathAlone } from "./git.ts";

/** The program, and the words that come before its own. */
export type Gitleaks = readonly string[];

const GITLEAKS: Gitleaks = ["gitleaks"];

/** gitleaks reaches no network, and reads a text of an entry's size at once. */
const READ_MS = 30_000;

/**
 * By itself gitleaks ends with 1 both where it finds a secret and where it fails: with a status of its own for the
 * first, a failure is taken for neither answer.
 */
const FOUND = 3;

/** Without `--ignore-gitleaks-allow`, gitleaks passes over a line that holds `gitleaks:allow`. */
const WORDS = ["stdin", "--no-banner", "--redact", "--ignore-gitleaks-allow", "--exit-code", String(FOUND)];

const OWN_VARIABLES = "GITLEAKS_";

/**
 * `GITLEAKS_CONFIG` names a configuration and `GITLEAKS_CONFIG_TOML` holds one: whoever set them would decide what
 * gitleaks takes for a secret.
 */
function withoutItsOwn(): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith(OWN_VARIABLES)),
  );
}

const NOT_READ = "the text was not read for secrets, since";

/**
 * Throws where gitleaks did not read the text to its end: such a text is not taken for one that holds no secret.
 * gitleaks takes a `.gitleaks.toml` and a `.gitleaksignore` from the folder that it runs in, so it runs in an empty
 * one.
 */
export function holdsSecret(text: string, command: Gitleaks = GITLEAKS, limitMs = READ_MS): boolean {
  const [program = "gitleaks", ...before] = command;
  onThePathAlone();
  const folder = mkdtempSync(join(tmpdir(), "honsha-hub-gitleaks-"));
  let ran;
  try {
    ran = spawnSync(program, [...before, ...WORDS], {
      cwd: folder,
      env: withoutItsOwn(),
      input: text,
      encoding: "utf8",
      timeout: limitMs,
      windowsHide: true,
      stdio: ["pipe", "ignore", "ignore"],
    });
  } finally {
    // Windows lets go of a program's folder a moment after the program ends. One that it still holds is left there: it
    // is empty, and in the system's temporary folder.
    try {
      rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {}
  }
  if ((ran.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") {
    throw new Error(`${NOT_READ} gitleaks is not on the PATH`);
  }
  if (ran.error !== undefined) throw new Error(`${NOT_READ} gitleaks did not run to its end: ${ran.error.message}`);
  if (ran.status !== 0 && ran.status !== FOUND) {
    throw new Error(
      `${NOT_READ} gitleaks ended with ${ran.status}, which says neither that the text holds a secret nor that it ` +
        "holds none",
    );
  }
  return ran.status === FOUND;
}
