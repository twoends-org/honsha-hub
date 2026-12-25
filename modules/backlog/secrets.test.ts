// What the plugin asks of gitleaks, asked of a stand-in that keeps what it was given: no test runs gitleaks itself.

import assert from "node:assert/strict";
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "../../base/paths.ts";
import { samePath } from "../../base/projects.ts";
import { holdsSecret } from "./secrets.ts";
import { temporaryFolder } from "../../base/testing.ts";
import { gitleaksThat } from "./gitleaks-testing.ts";

/** What the stand-in takes for a secret. */
const SECRET = "a-made-up-secret";

test("gitleaks reads a text on its input, with no shell, and says by its status whether it holds a secret", () => {
  const gitleaks = gitleaksThat({ secret: SECRET });
  // What a shell would change reaches gitleaks as it was written, and no word of its command line holds it.
  const plain = "Sell the first book, in $HOME and `date`.\n\nBefore the fair.\n";
  assert.equal(holdsSecret(plain, gitleaks.command), false);
  assert.equal(holdsSecret(`The key is ${SECRET}.`, gitleaks.command), true);
  // It is told to print no secret, to pass over no line that asks to be passed over, and to end with a status of its
  // own where it finds one.
  const args = ["stdin", "--no-banner", "--redact", "--ignore-gitleaks-allow", "--exit-code", "3"];
  assert.deepEqual(gitleaks.reads(), [
    { args, input: plain },
    { args, input: `The key is ${SECRET}.` },
  ]);
});

test("gitleaks runs by its own rules alone: in an empty folder of the call's own, with no variable of its own", () => {
  // A `.gitleaks.toml` or a `.gitleaksignore` of the folder that gitleaks runs in, and a configuration that the
  // environment names, each decide how it reads: the folder that the home's command runs from holds the first two here,
  // and the environment both of the third.
  const from = temporaryFolder();
  writeFileSync(join(from, ".gitleaks.toml"), "[allowlist]\nregexes = ['''.''']\n");
  writeFileSync(join(from, ".gitleaksignore"), "\n");
  // The system's folder of temporary files is, for this test, one of its own: what a call leaves there is seen.
  const temporary = temporaryFolder();
  const given = {
    GITLEAKS_CONFIG: join(from, ".gitleaks.toml"),
    GITLEAKS_CONFIG_TOML: "[allowlist]",
    TEMP: temporary,
    TMP: temporary,
    TMPDIR: temporary,
  };
  const before = Object.fromEntries(Object.keys(given).map((name) => [name, process.env[name]]));
  const stood = process.cwd();
  // The stand-ins are made first: each keeps its own files in a temporary folder of the tests.
  const gitleaks = gitleaksThat({ secret: SECRET });
  const [failing, unending] = [gitleaksThat({ ends: 1 }), gitleaksThat({ ends: "never" })];
  process.chdir(from);
  Object.assign(process.env, given);
  try {
    assert.equal(tmpdir(), temporary);
    assert.equal(holdsSecret(`The key is ${SECRET}.`, gitleaks.command), true);
    // The variables are the process's still: they are kept from gitleaks alone.
    assert.deepEqual([process.env.GITLEAKS_CONFIG, process.env.GITLEAKS_CONFIG_TOML], Object.values(given).slice(0, 2));
    const [run] = gitleaks.runs();
    assert.ok(run !== undefined, "gitleaks did not run");
    assert.deepEqual([run.holds, run.variables], [[], []]);
    // The folder is neither the one that the command ran from nor the home's: it was made for the call, and is gone
    // after it, also where gitleaks failed or was stopped.
    assert.ok(!samePath(run.folder, from) && !samePath(run.folder, PLUGIN_ROOT), run.folder);
    assert.ok(samePath(dirname(run.folder), temporary), run.folder);
    assert.deepEqual(readdirSync(temporary), []);
    assert.throws(() => holdsSecret("Sell the first book", failing.command), {
      message: /since gitleaks ended with 1,/,
    });
    assert.throws(() => holdsSecret("Sell the first book", unending.command, 500), { message: /ETIMEDOUT/ });
    assert.deepEqual(readdirSync(temporary), []);
  } finally {
    process.chdir(stood);
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("a gitleaks that is not there, that ends in another way or that does not end is an error, with nothing that it printed", () => {
  assert.throws(() => holdsSecret("Sell the first book", [join(temporaryFolder(), "no-such-program")]), {
    message: "the text was not read for secrets, since gitleaks is not on the PATH",
  });
  // A status that says neither is no pass: a gitleaks that failed, or that does not know a word that it was given.
  for (const status of [1, 126]) {
    const failing = gitleaksThat({ secret: SECRET, ends: status });
    assert.throws(() => holdsSecret(`The key is ${SECRET}.`, failing.command), {
      message:
        `the text was not read for secrets, since gitleaks ended with ${status}, which says neither that the text ` +
        "holds a secret nor that it holds none",
    });
  }
  assert.throws(() => holdsSecret("Sell the first book", gitleaksThat({ ends: "never" }).command, 500), {
    message: /^the text was not read for secrets, since gitleaks did not run to its end: .*ETIMEDOUT/,
  });
});

test("a folder of the call's own that cannot be taken away is said as that, and not as a text that was not read", () => {
  const gitleaks = gitleaksThat({ secret: SECRET });
  // The folder is taken away all the same, so that the test leaves nothing, and the taking away is said to fail.
  const held: string[] = [];
  const stuck = (folder: string): void => {
    held.push(folder);
    rmSync(folder, { recursive: true, force: true });
    throw new Error("EBUSY: the folder is held");
  };
  assert.throws(
    () => holdsSecret("Sell the first book", gitleaks.command, undefined, stuck),
    (error: Error) => {
      assert.equal(
        error.message,
        `the text was read for secrets, and the folder that gitleaks ran in was not taken away, ${String(held[0]).replaceAll("\\", "/")}: EBUSY: the folder is held`,
      );
      return true;
    },
  );
  assert.equal(gitleaks.reads().length, 1);
  // Where gitleaks did not read the text either, that is what is said.
  assert.throws(() => holdsSecret("Sell the first book", gitleaksThat({ ends: 1 }).command, undefined, stuck), {
    message: /^the text was not read for secrets, since gitleaks ended with 1,/,
  });
});
