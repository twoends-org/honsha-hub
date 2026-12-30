// The last changes of a project, by its own git, which asks no remote: those of the default branch of `origin` as the clone
// last fetched it, or else of the branch that the folder is on.

import { NOT_FROM_THE_REMOTE, refuseToFetch, runGit } from "../../base/git.ts";
import { shown } from "../../base/printing.ts";

export interface Change {
  /** ISO 8601, with the offset that whoever made the change had. */
  at: string;
  title: string;
}

export interface Changes {
  /** As `origin/main`: null where the folder is on no branch. */
  branch: string | null;
  /** The newest first. */
  last: Change[];
}

const HOW_MANY = 3;

const TITLE_LIMIT = 200;

const ORIGIN = "refs/remotes/origin/HEAD";

const shortOf = (ref: string): string => ref.replace(/^refs\/(?:heads|remotes)\//, "");

const asked = (folder: string, words: string[]) => runGit(folder, words, NOT_FROM_THE_REMOTE);

/** Whole names: a tag can take the place of a short one. Null where git holds no such reference. */
function ledTo(folder: string, name: string): string | null {
  const ref = asked(folder, ["symbolic-ref", "--quiet", name]);
  if (!ref.ok) return null;
  return asked(folder, ["show-ref", "--verify", "--quiet", ref.out]).ok ? ref.out : null;
}

/** Throws where git cannot work there, or cannot be kept from the remote. */
export function changesIn(folder: string): Changes {
  const there = asked(folder, ["rev-parse", "--git-dir"]);
  if (!there.ok) throw new Error(there.said);
  refuseToFetch(folder);
  const ref = ledTo(folder, ORIGIN) ?? ledTo(folder, "HEAD");
  const branch = ref === null ? null : shortOf(ref);
  if (ref === null && !asked(folder, ["rev-parse", "--verify", "--quiet", "HEAD"]).ok) return { branch, last: [] };
  const log = asked(folder, [
    "log",
    `--max-count=${HOW_MANY}`,
    "--no-show-signature",
    "--format=%cI %s",
    ref ?? "HEAD",
    "--",
  ]);
  if (!log.ok) throw new Error(log.said);
  // Whole, since the line of a commit with no title ends with a blank.
  const last = log.whole
    .replace(/\n$/, "")
    .split("\n")
    .map((each) => {
      const at = each.slice(0, each.indexOf(" "));
      return { at, title: shown(each.slice(at.length + 1), TITLE_LIMIT) };
    });
  return { branch, last };
}
