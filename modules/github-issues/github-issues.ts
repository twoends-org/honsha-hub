// The things to do as issues of the home's repository on GitHub. What GitHub has no field for, a label says: the
// project, a priority that is not normal, and that a session was started.

import { originOf } from "../../base/git.ts";
import { type Kept, PRIORITIES, type Priority, refuseChanged, type Tracker } from "../../base/module.ts";
import { slashes } from "../../base/printing.ts";
import {
  closeIssue,
  ensureLabel,
  type Gh,
  type Issue,
  issue,
  issues,
  labelIssue,
  openIssue,
  type Readers,
  readersOf,
  reopenIssue,
  repositoryOf,
  rewriteIssue,
} from "./gh.ts";

interface Label {
  name: string;
  colour: string;
}

const PROJECT_LABEL = "project:";
const PRIORITY_LABEL = "priority:";

const STARTED: Label = { name: "started", colour: "fbca04" };

const projectLabel = (project: string): Label => ({ name: `${PROJECT_LABEL}${project}`, colour: "1d76db" });

function priorityLabels(priority: Priority): Label[] {
  if (priority === "normal") return [];
  return [{ name: `${PRIORITY_LABEL}${priority}`, colour: priority === "high" ? "b60205" : "c5def5" }];
}

/** GitHub holds one label for names that differ in capitals alone, and no project's name holds one. */
const projectIn = (label: string): string | null => {
  const name = label.toLowerCase();
  return name.startsWith(PROJECT_LABEL) ? name.slice(PROJECT_LABEL.length) : null;
};

/**
 * Of the labels of two priorities the sooner one counts, and an issue closed otherwise than as completed was given up.
 * The day of its close is the one at Greenwich, so that it is the same on every machine.
 */
export function keptOf({ number, title, body, labels, open, reason, closed, author }: Issue): Kept {
  const [project = null, ...others] = labels.map(projectIn).filter((each) => each !== null);
  return {
    number,
    title,
    text: body,
    project: others.length > 0 ? null : project,
    priority: PRIORITIES.find((each) => priorityLabels(each).some(({ name }) => labels.includes(name))) ?? "normal",
    started: labels.includes(STARTED.name),
    closed:
      open || closed === null ? null : { day: closed.slice(0, "2026-01-31".length), done: reason === "completed" },
    marks: labels,
    openedBy: author,
  };
}

const READ_BY: Record<Exclude<Readers, "anyone">, (owner: string) => string> = {
  invited: (owner) => `${owner}, and whom they invited to the repository`,
  organization: (owner) =>
    `whom the organization ${owner} lets into the repository: by its settings on GitHub that may be all its members`,
  company: (owner) =>
    `every member of the company that ${owner} belongs to, since the repository is internal on GitHub and not private`,
};

export function githubIssues(root: string, gh?: Gh): Tracker {
  const origin = originOf(root);
  const repository = origin === null ? null : repositoryOf(origin);
  if (repository === null) {
    throw new Error(
      `the home's folder, ${slashes(root)}, has no remote \`origin\` that names a repository on GitHub, and the things ` +
        "to do are the issues of that repository. Where its address names GitHub by an alias of ssh, the `ssh` on the PATH " +
        "has to say so, by `ssh -G <alias>`",
    );
  }
  /** GitHub gives an issue no label that its repository does not hold. */
  const ensured = (labels: Label[]): string[] => {
    for (const { name, colour } of labels) ensureLabel(root, repository, name, colour, gh);
    return labels.map(({ name }) => name);
  };
  /** Asked each time: a repository may be made public at any moment, by a hand on GitHub. */
  const readBy = (does: "opened" | "changed"): string => {
    const readers = readersOf(root, repository, gh);
    if (readers === "anyone") {
      throw new Error(
        `${repository} is public on GitHub, and no entry is ${does} there: anyone would read the names of the person's ` +
          "projects, and the entry's words. The person makes it private, in its settings on GitHub",
      );
    }
    const [owner = ""] = repository.split("/");
    return READ_BY[readers](owner);
  };
  return {
    place: `the issues of ${repository}`,
    read: (which) => issues(root, repository, which, gh).map(keptOf),
    one(number) {
      const found = issue(root, repository, number, gh);
      return found === null ? null : keptOf(found);
    },
    open({ title, text, project, priority }) {
      const readers = readBy("opened");
      const labels = ensured([projectLabel(project), ...priorityLabels(priority)]);
      const number = openIssue(root, repository, { title, body: text, labels }, gh);
      return { number, readers };
    },
    change({ number, marks }, { priority, started }) {
      const wanted = [
        ...(priority === undefined ? [] : priorityLabels(priority)),
        ...(started === true ? [STARTED] : []),
      ];
      const unwanted = [
        ...(priority === undefined ? [] : PRIORITIES.filter((each) => each !== priority).flatMap(priorityLabels)),
        ...(started === false ? [STARTED] : []),
      ];
      const add = wanted.filter(({ name }) => !marks.includes(name));
      const remove = unwanted.map(({ name }) => name).filter((name) => marks.includes(name));
      if (add.length === 0 && remove.length === 0) return;
      labelIssue(root, repository, number, { add: ensured(add), remove }, gh);
    },
    rewrite(item, { title, text, project }) {
      const readers = readBy("changed");
      const wanted = project === undefined ? [] : ensured([projectLabel(project)]);
      // GitHub writes whatever stands there by then: between this look and the write nothing else is asked.
      const now = issue(root, repository, item.number, gh);
      refuseChanged(now === null ? null : keptOf(now), item);
      const labels = now?.labels ?? [];
      const add = labels.some((label) => projectIn(label) === project) ? [] : wanted;
      const remove = project === undefined ? [] : labels.filter((label) => ![null, project].includes(projectIn(label)));
      rewriteIssue(root, repository, item.number, { title, body: text, add, remove }, gh);
      return readers;
    },
    close({ number }, done) {
      closeIssue(root, repository, number, done ? "completed" : "not planned", gh);
    },
    reopen({ number }) {
      reopenIssue(root, repository, number, gh);
    },
  };
}
