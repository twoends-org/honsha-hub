# Security

## Reporting a vulnerability

Report it in private: on this repository's page, open **Security** and then **Report a vulnerability**. Do not open an
issue or a pull request for it, since both are public.

Say what you found, in which file or command, how to see it happen, and what it lets someone do. The report is read by
whoever maintains the plugin. No time for an answer is promised.

## Which version

The plugin has no numbered versions: each commit of `main` is one. A report is read against the head of `main`, and a
correction lands there. `claude plugin update honsha-hub@honsha` takes it, in a terminal, on Windows with
PowerShell.

## What counts

The plugin's scripts run on the machine of whoever uses it, as that person. What counts is anything that lets a project's
files, a thing to do that someone typed on the host, or an answer of a program make those scripts do what the person did not
ask: run a command, write outside the home, send what the home holds elsewhere, or show a secret.

Anyone may install the plugin, so what counts is what any of them can meet, alone or in a group, with changes that others
wrote among their own. That whoever maintains it would not meet it is no reason to leave it. A hole is always corrected. A
weak point is corrected, or whoever maintains the plugin accepts it, with the reason why it is not corrected, in a list that
they keep in private: no file here declares one.

The home is the one folder of the person's that holds what their projects have in common, and not the user's home
directory.
