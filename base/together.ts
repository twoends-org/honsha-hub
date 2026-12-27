// A program of its own, which `plugin.ts` starts: it runs several lines of the shell and several scripts of this plugin,
// some at once, and prints how each ended. Each is run in a thread of its own, by `runShell` or `runScript`, which wait for
// what they start as every command here waits.
//
//   node together.ts   (on stdin, the jobs as JSON; on stdout, how each ended, in their order)

import { readFileSync } from "node:fs";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { type Job, type Ran, runScript, runShell, type Script } from "./plugin.ts";

/** How many run at once: each starts programs of its own, and the machine is the person's. */
const AT_ONCE = 6;

/** How a job ended, run in a thread. One whose thread broke is a job that did not run, and stops no other. */
function inThread(job: Job | Script): Promise<Ran> {
  return new Promise((resolve) => {
    const thread = new Worker(new URL(import.meta.url), { workerData: job });
    thread.once("message", resolve);
    thread.once("error", (error) => resolve({ status: null, stdout: "", stderr: String(error) }));
  });
}

/** Does one job, in the thread that was started for it. */
const done = (job: Job | Script): Ran => ("words" in job ? runShell(job.words, job.folder, job.most) : runScript(job));

async function runAll(jobs: (Job | Script)[]): Promise<Ran[]> {
  const ended: Ran[] = [];
  let next = 0;
  /** Runs the next job, then the one after it, until none is left. */
  const lane = async (): Promise<void> => {
    const at = next;
    const job = jobs[at];
    if (job === undefined) return;
    next += 1;
    ended[at] = await inThread(job);
    await lane();
  };
  await Promise.all(Array.from({ length: AT_ONCE }, lane));
  return ended;
}

if (isMainThread) {
  const jobs = JSON.parse(readFileSync(0, "utf8")) as (Job | Script)[];
  process.stdout.write(JSON.stringify(await runAll(jobs)));
} else {
  // The port of a thread takes no origin, which is a window's.
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  parentPort?.postMessage(done(workerData as Job | Script));
}
