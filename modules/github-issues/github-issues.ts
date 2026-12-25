// The things to do as issues of the home's repository on GitHub. What GitHub has no field for, a label says: the
// project, a priority that is not normal, and that a session was started. The labels are read by their exact names, and
// any other label of an issue is none of the plugin's.

import { originOf } from "../../base/git.ts";
import { type Kept, PRIORITIES, type Priority, type Tracker } from "../../base/module.ts";
import { slashes } from "../../base/printing.ts";
import {
  closeIssue,
  ensureLabel,
  type Gh,
  type Issue,
  isPrivate,
  issue,
  issues,
  labelIssue,
  openIssue,
  repositoryOf,
} from "./gh.ts";

/** A label that the module gives an issue, and the colour that GitHub shows it in. */
interface Label {
  name: string;
  colour: string;
}

const PROJECT_LABEL = "project:";
const PRIORITY_LABEL = "priority:";

/** The label of an issue that a session was started for. */
const STARTED: Label = { name: "started", colour: "fbca04" };

/** The label that says which project an issue is of. */
const projectLabel = (project: string): Label => ({ name: `${PROJECT_LABEL}${project}`, colour: "1d76db" });

/** The label that says a priority, or none for normal, which is said by no label. */
function priorityLabels(priority: Priority): Label[] {
  if (priority === "normal") return [];
  return [{ name: `${PRIORITY_LABEL}${priority}`, colour: priority === "high" ? "b60205" : "c5def5" }];
}

/**
 * An issue as a thing to do. One with the labels of two priorities is as soon as the sooner one. A closed one was done
 * where GitHub says that it was closed as completed, and was given up otherwise. The day of its close is the one that
 * GitHub's moment names, at Greenwich, so that it is the same on every machine.
 */
export function keptOf({ number, title, body, labels, open, reason, closed }: Issue): Kept {
  const [project, ...others] = labels.filter((label) => label.startsWith(PROJECT_LABEL));
  return {
    number,
    title,
    text: body,
    project: project === undefined || others.length > 0 ? null : project.slice(PROJECT_LABEL.length),
    priority: PRIORITIES.find((each) => priorityLabels(each).some(({ name }) => labels.includes(name))) ?? "normal",
    started: labels.includes(STARTED.name),
    closed:
      open || closed === null ? null : { day: closed.slice(0, "2026-01-31".length), done: reason === "completed" },
    marks: labels,
  };
}

/** The issues of the repository on GitHub that the home's remote `origin` names. */
export function githubIssues(root: string, gh?: Gh): Tracker {
  const origin = originOf(root);
  const repository = origin === null ? null : repositoryOf(origin);
  if (repository === null) {
    throw new Error(
      `the home's folder, ${slashes(root)}, has no remote \`origin\` that names a repository on GitHub, and the things ` +
        "to do are the issues of that repository",
    );
  }
  /** Has the repository hold the labels, and gives back their names: GitHub gives an issue no other. */
  const ensured = (labels: Label[]): string[] => {
    for (const { name, colour } of labels) ensureLabel(root, repository, name, colour, gh);
    return labels.map(({ name }) => name);
  };
  return {
    place: `the issues of ${repository}`,
    read: (which) => issues(root, repository, which, gh).map(keptOf),
    one(number) {
      const found = issue(root, repository, number, gh);
      return found === null ? null : keptOf(found);
    },
    open({ title, text, project, priority }) {
      // Asked each time: a repository may be made public at any moment, by a hand on GitHub.
      if (!isPrivate(root, repository, gh)) {
        throw new Error(
          `${repository} is public on GitHub, and no entry is opened there: anyone would read the names of the person's ` +
            "projects, and the entry's words. The person makes it private, in its settings on GitHub",
        );
      }
      const labels = ensured([projectLabel(project), ...priorityLabels(priority)]);
      return openIssue(root, repository, { title, body: text, labels }, gh);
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
    close({ number }, done) {
      closeIssue(root, repository, number, done ? "completed" : "not planned", gh);
    },
  };
}
