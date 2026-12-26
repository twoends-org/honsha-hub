// What the plugin asks of gitleaks: whether a text that is to go to a host holds a secret. gitleaks runs with no shell
// and within a time limit, by its own rules alone, and reads the text on its input. Nothing that it prints is said or
// kept: it may quote what it found.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onThePathAlone } from "../../base/git.ts";
import { slashes } from "../../base/printing.ts";

/** The program, and the words before its own: gitleaks, where a test names no other. */
export type Gitleaks = readonly string[];

const GITLEAKS: Gitleaks = ["gitleaks"];

/** How long a read may take, in milliseconds: gitleaks reaches no network, and reads a text of an entry's size at once. */
const READ_MS = 30_000;

/**
 * What gitleaks is told to end with where it finds a secret. By itself it ends so with 1, as it does where it fails:
 * with a status that no other end of it has, a failure is never taken for a secret, nor for a text that holds none.
 */
const FOUND = 3;

/**
 * The words that gitleaks is given: it reads its input, prints no banner and no secret, passes over no line that asks
 * to be passed over, as one that holds `gitleaks:allow` does in a file, and ends with `FOUND` where it finds a secret.
 */
const WORDS = ["stdin", "--no-banner", "--redact", "--ignore-gitleaks-allow", "--exit-code", String(FOUND)];

/** The variables of gitleaks's own, by the opening of their names: `GITLEAKS_CONFIG` and `GITLEAKS_CONFIG_TOML` among them. */
const OWN_VARIABLES = "GITLEAKS_";

/**
 * The environment of this process without the variables of gitleaks's own, in which one names a configuration
 * and another holds one: whatever set them would decide what gitleaks takes for a secret.
 */
function withoutItsOwn(): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith(OWN_VARIABLES)),
  );
}

/** How an error opens where gitleaks did not read the text: a caller says it as it is, and adds nothing on the read. */
const NOT_READ = "the text was not read for secrets, since";

/** Takes the folder of a call away. Windows lets go of the folder of a program a moment after the program ends. */
function takenAway(folder: string): void {
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

/**
 * Whether gitleaks finds a secret in a text, within `most` milliseconds. Where gitleaks is not there, does not end, or
 * ends with a status that says neither, it is an error: a text that was not read is not taken for one that holds no
 * secret. Where gitleaks read the text and the folder of the call cannot be taken away, that is an error too, which
 * says that the text was read: nothing is left on the machine without a word.
 *
 * gitleaks reads by its own rules, and by nothing that the machine holds: it takes a `.gitleaks.toml` and a
 * `.gitleaksignore` from the folder that it runs in, so it runs in a folder that this call makes, empty, and takes
 * away after; and it is given no variable of its own.
 */
export function holdsSecret(
  text: string,
  command: Gitleaks = GITLEAKS,
  most = READ_MS,
  away: (folder: string) => void = takenAway,
): boolean {
  const [program = "gitleaks", ...before] = command;
  onThePathAlone();
  const folder = mkdtempSync(join(tmpdir(), "honsha-hub-gitleaks-"));
  let ran;
  let left: Error | undefined;
  try {
    ran = spawnSync(program, [...before, ...WORDS], {
      cwd: folder,
      env: withoutItsOwn(),
      input: text,
      encoding: "utf8",
      timeout: most,
      windowsHide: true,
      // What it prints is read by nobody: it goes nowhere.
      stdio: ["pipe", "ignore", "ignore"],
    });
  } finally {
    try {
      away(folder);
    } catch (error) {
      left = error as Error;
    }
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
  if (left !== undefined) {
    throw new Error(
      `the text was read for secrets, and the folder that gitleaks ran in was not taken away, ${slashes(folder)}: ` +
        left.message,
      { cause: left },
    );
  }
  return ran.status === FOUND;
}
