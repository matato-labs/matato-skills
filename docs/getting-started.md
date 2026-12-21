# Install Matato Skills

Choose the Codex plugin or the Pi package.

## Codex plugin

Install all skills from the Git marketplace:

```sh
codex plugin marketplace add matato-labs/matato-skills
codex plugin add matato-skills@matato
```

For a specific release, append a tag to the repository name, for example
`matato-labs/matato-skills@v1.0.0`. Alternatively, extract the plugin archive
from [GitHub Releases](https://github.com/matato-labs/matato-skills/releases)
and use the extracted `./matato-skills` directory instead of the repository
name. Keep that directory. Use only one marketplace source at a time.

Restart Codex and try `$matato-skills:review Review only my unstaged change.`
Only `bdd-view`, `browser-testing`, and `web-search` allow automatic invocation.
The plugin does not register Pi extensions. Live evaluations require Pi.

Codex caches plugins. To update an unpinned Git install, run
`codex plugin marketplace upgrade matato`, then repeat
`codex plugin add matato-skills@matato` and restart Codex.

## Pi package

Install Git and Pi first. Configure a provider and select a model that can access the target source. Review the [extension code](../extensions/subagents/index.ts) before you install it. Pi loads executable code from packages.

### Install from Git

```sh
pi install git:github.com/matato-labs/matato-skills
```

To edit the package instead, follow the [local setup](../README.md#development). Use one installation, not both. Restart Pi or run `/reload` in an open session.

### Try a read-only review

Start Pi in a trusted Git repository with a small unstaged change. Check the target with `git diff` first. Enter this in Pi, not in your shell:

```text
/skill:review Review only my unstaged change. Do not edit files.
```

Expect findings tied to the change or a report that the review found none. Compare `git diff` again. The [review skill](../skills/review/SKILL.md) should leave the patch unchanged.

You do not need a browser, a search token, or an external server for this example. See [skill selection](skills.md) before you use workflows that can edit files.
