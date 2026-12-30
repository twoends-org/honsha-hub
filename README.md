# honsha-hub

**A plugin for Claude Code with which you follow all your projects from one place.** What there is to do and on which
project, how each one stands, and what they have in common: configurations, lessons, the settings of your computers.

**[See it on one page](https://twoends-org.github.io/honsha/#hub)**, with the plugin that works inside each project.

It is for whoever keeps several repositories with [Honsha](https://github.com/twoends-org/honsha), the plugin that takes
care of the work inside each one. With one repository, or two, you do not need it.

## What you will have

Three things to keep apart, and only the last one is yours to fill:

| What                                              | What it is                                          | Where it is                                                                  |
| ------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| [`honsha`](https://github.com/twoends-org/honsha) | The plugin that works inside each project           | You install it. It is the same for everyone                                  |
| `honsha-hub`                                      | The plugin that works across the projects: this one | You install it. It is the same for everyone                                  |
| **Your home**, for example `my-home`              | The list of your projects, and what they share      | A folder of yours beside your projects, in **a private repository of yours** |

**Do not copy or fork this repository to make your home.** `/honsha-hub:start` makes the folder for you, with the few
files that it needs.

```mermaid
flowchart LR
    You([You]) --> S[A session<br/>in your home]
    S --> H[(Your home<br/>private)]
    S --> A[Project A]
    S --> B[Project B]
    S --> C[Project C]
```

## What you can ask

You open a session in your home, and ask in your own words:

| You say                                        | What happens                                                                                                      |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| "How are the projects?"                        | It says, for each one and for your home, only what is not as it should be                                         |
| "Write down that the shop needs a search page" | It adds a thing to do, on that project                                                                            |
| "What is next? Let's do it"                    | It opens a session in the right project, which does the work with you. Once you have merged, it is ticked off     |
| "Put the new logo in the shop and in the blog" | It opens a session in each of the two, at the same time, and gives you a link to each                             |
| "Take in this new project"                     | It adds it to the list                                                                                            |
| "Let's look at everything together"            | It looks for what comes back and for the updates, makes you one proposal, and keeps the weak points you accept    |
| "What is out of date?"                         | It makes a page on this computer, with a row for each project, tells you what waits for you, and corrects nothing |
| "Open the portal"                              | It opens a page in your browser with every project and your home: how each one stands and its last changes        |
| "What is open?"                                | It says what waits for you, to do or to decide, how many things are planned, and how many findings change nothing |

New sessions open by themselves in the Claude desktop app. Elsewhere you are given the folder and the first message to
paste.

The home's session changes nothing in a project, with two exceptions, both inside its `.git` folder. It
fetches from the project's remote what was merged. And `honsha-hub status` puts Honsha's git hooks in order where they are
missing or old; `honsha-hub due`, which a schedule may run, does not. The work itself is done by a session in that project.

## Start

You need [Claude Code](https://claude.com/claude-code) **2.1.292 or later**, **Node.js 26 or later** and **git 2.41 or
later**. To keep the things to do on GitHub you also need `gh` 2.45 or later, signed in, and `gitleaks`, which
searches each one for secrets before it is sent.

**1. Install the two plugins.** In a session of Claude Code; leave out `honsha` if you have it already:

```
/plugin marketplace add twoends-org/honsha
/plugin install honsha@honsha
/plugin install honsha-hub@honsha
/reload-plugins
```

**2. Make your home.** In a session opened in any folder, type `/honsha-hub:start`. The session asks you:

- where to put the folder, and what to call it;
- where its repository will be, on GitHub or on the host that you use: you create it, empty and private, or let the
  session do it;
- which modules you want: you can change your mind later;
- which projects to take in. They have to be on this computer. One that has not joined Honsha yet can be taken in too,
  and the session tells you;
- whether you want two scheduled runs, that tell you each day and each Monday what is out of date or unsafe.

Then it makes the folder, takes the projects in and says what is missing in each, and in your home. Where the warnings of
vulnerable dependencies are off on GitHub, it gives you the line that turns them on: you run it, and no session does.

**3. Check that the repository is private**, since it names your projects and says where they are weak. In an organization
on GitHub, look at who reads it too: that may be every member. The command that adds a thing to do says who can read it.

**From then on**, open a session in that folder when you want to talk about all the projects together.

**On another computer**, install the two plugins, type `/honsha-hub:start` again, and say where the repository of your
home is and where your projects are on that computer. The scheduled runs are of one computer: it asks you there too, unless you turned `schedule` off.

## The modules

Your home keeps the ones that you want: the first two are always on, and all the others are optional.

| Module          | What it does                                                                                                                                      | Without it                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `start`         | Makes your home, and has another computer know it                                                                                                 | It is always on                                                                                         |
| `projects`      | Keeps the list of your projects, and says how each one stands                                                                                     | It is always on                                                                                         |
| `backlog`       | Keeps the things to do, and starts the session that does each one. It needs `github-issues`, or a module like it                                  | You keep your own list, and open each project's session by hand                                         |
| `github-issues` | Writes the things to do as issues of your home's repository, where that is on GitHub                                                              | `backlog` has nowhere to write them. On another host, leave `backlog` off or add a module for that host |
| `baselines`     | Keeps the files that projects of the same kind share, and says where one differs                                                                  | They drift apart, and nobody notices                                                                    |
| `lessons`       | Keeps the lessons that hold for all, and has every project on the computer read them                                                              | What one project learnt stays there                                                                     |
| `machine`       | Keeps a copy of Claude Code's settings and instructions and the list of what else a computer needs, and says where one differs. Only you apply it | You set each computer up from memory                                                                    |
| `schedule`      | Says where a computer lacks the scheduled runs that tell you by themselves what is out of date                                                    | Nothing says that they are missing                                                                      |
| `cross-review`  | Looks at all the projects together, for what comes back in several                                                                                | Nobody sees it                                                                                          |
| `due`           | Lists all that is due, in every project and on the computer, and after it, for information, what can be updated, on one page of the computer      | You look at one project at a time                                                                       |
| `portal`        | Opens a page in your browser with every project and your home: how each one stands, its last changes, and when that was read                      | You read in a session how they stand                                                                    |

**Where your home's repository is not on GitHub**, leave `backlog` off, and all the rest works.
[docs/trackers.md](docs/trackers.md) says how to add a module for another host, as Bitbucket or Azure DevOps.

## Good to know

- **Put no secret in your home.** Things to do are searched for secrets before they are sent. With the module `machine`,
  a copy of Claude Code's `settings.json` and `CLAUDE.md` goes in too: `/honsha-hub:start` makes it if you want it, and
  first reads them for keys and passwords. "How are the projects?" has `gitleaks` read that copy again each time, and says
  so where it finds one. Look at them yourself as well.
- **You alone apply the settings of a computer**, in a terminal outside Claude Code and in two steps. Where they differ,
  "How are the projects?" gives you the exact line to paste, on Windows in PowerShell: it shows you all that would change
  and writes nothing. At the end it says how many of the lines above are of `settings.json`, of `CLAUDE.md` and of other files:
  read them all. Its last line is the one that writes, and works only while that is still what would change. What it replaces
  is kept beside it, in a file `<name>.hub.bak`, with a number after it where one is there already. That file holds all
  that was there, a key or a password too: delete it once you do not need it.
- **A newer version**: a session in your home tells you when it starts. You take it with
  `claude plugin update honsha-hub@honsha`, in a terminal, on Windows with PowerShell: cmd would first run a `claude` that
  the current folder holds. Claude Code can do it by itself too, which for this marketplace is off until you
  turn it on: `/plugin`, **Marketplaces**, `honsha`, auto-update.
- **To hear what is out of date without asking**: `/honsha-hub:start` offers you two scheduled tasks of the Claude
  desktop app, and makes them if you say yes; without your yes nothing starts by itself. One, each Monday, is
  `/honsha-hub:due`, the whole list: it tells you in two or three lines what waits for you, and puts the rest on a page.
  It reads you all of it where you ask in the chat, or where the page could not be written; what the text of a task says
  of how to tell you the list changes nothing but the language. The other, each day, is
  `/honsha-hub:due vulnerabilities`, and tells you only of what it did not name before: a malicious package; a
  vulnerability of any package, or an alert of the host's own scan of your code, as CodeQL's on GitHub, that is grave or
  that nobody says how grave it is. What it could not know it tells you each time, but in two cases once, until that
  changes: where the host answers that somebody has to change something first, as to turn its warnings or its scan of the
  code on, and where `honsha` does not know that host. That the scan of the code is not on in a private repository, where
  GitHub sells it, neither tells you: the page does. They run while the app is open and the computer awake. Where no task
  of the app names one of them, "How are the projects?" says so; it cannot see whether one that is there is paused, or was
  deleted.
  If you do not want both, or schedule them in another way, have the session turn the module `schedule` off: the list is
  yours to ask for all the same.
- **The page of what is due** is `.honsha-hub-due.html`, in your user folder: the session gives you the line that opens it.
  It has a row for each project, for your home and for the computer, with what is known of its security, the reviews that
  are due, what is left open and the updates that can wait. A row opens on all that was found there, and on how long the
  checks and the reviews took in the last week and before. Each list writes it anew. It says where your projects are weak:
  so it stays on that computer, nothing publishes it, and you can delete it when you like.
  Of a project whose code no scan of the host's reads, as in a private repository where that scan is not on, it says "none in
  the dependencies" and not "none": nothing looks at the code there.
- **The portal** is a page in your browser that shows and changes nothing: a card for each project and one for your home, in English
  or in Italian, as your browser asks. It says how many known vulnerabilities, reviews due and open points there are, and not
  which. An open point asks something of you now; what waits for the next review of the upkeep, as what a reviewer left open, is a
  number of notes in grey, and a project that has nothing else is in order. What it could not read it says is not known, with why; of the vulnerabilities and the
  alerts, a session in that project can say why. Only the browser that it opened sees it, on this computer alone, and it ends by itself an hour after you last loaded it, which the page then says. How a project stands takes some seconds the first time: the
  page fills by itself. From then on it opens with what it read last, says when that was, and reads again what is old: how a
  project stands after a quarter of an hour, and how it is set on GitHub after a day, so that GitHub is not asked too often, and
  its last changes after a minute. "Read again" reads all at once, as after you changed a setting on GitHub. Where a new
  reading fails, a last answer that knew all stays, and the page says so with why. The last answers are in
  `.honsha-hub-portal.json` in your user folder, for you alone: how many weak points there are, and not which, and the titles of
  the last changes. You can delete it when you like.
- **To open the portal without a session**, ask for a file to double click once, and say in which folder, one that is in no
  repository and where nobody else can write, as your desktop:
  `honsha-hub portal --launcher <folder>` writes it, and it goes on working when the plugin is updated. On Linux your desktop
  may ask you first whether you trust it. It starts a small file in your user folder, `.honsha-hub-portal.mjs`: to take it all
  away, delete the two.
- **An update can wait** until you look at everything together, but not where something that is due asks for it: a known
  vulnerability that it corrects, or a tool of the computer that is too old for Honsha. A tool is due too once a newer
  version of it has been out for more than 30 days, since nothing looks whether that one closes a vulnerability.
- **What the whole list runs**: the commands that each project's `honsha.json` names for the updates, with you not there
  where a schedule starts it. It runs them in a copy that it makes and takes away, of what was merged into the default
  branch of the project's remote, and only once you have pulled it: until then the list says that the updates of that project
  are not known, and how to bring your branch level. Of a project with no remote it copies the last commit of the branch that its
  folder is on, whoever wrote it.
- **A folder that someone handed you with its `.git` inside** may have git start programs of theirs: clone its repository
  anew before you add it. `honsha-hub` refuses one whose settings say how git reaches the remote, by a program, a proxy or a
  sign-in, and names the setting. It has git start no program that they name to watch the folder.
- **To stop using it**: `claude plugin uninstall honsha-hub@honsha`, in a terminal, on Windows with PowerShell. Your
  projects go on as before with `honsha` alone, and your home stays a folder of yours.

[docs/reference.md](docs/reference.md) lists the commands, the skills and the files of a home.

## Work on the plugin

[.claude/rules/plugin.md](.claude/rules/plugin.md) and [CLAUDE.md](CLAUDE.md) say how the plugin itself is changed, and
[docs/project/](docs/project/) how it is made. To report a vulnerability, follow [SECURITY.md](SECURITY.md). The licence is
[MIT](LICENSE).
