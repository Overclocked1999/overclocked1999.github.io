---
title: Reviewing your first outside pull requests
author: Overclocked1999
author_url: https://github.com/Overclocked1999
author_bio: Systems, security and infrastructure engineer. Builds HOLY OMEGA, KoreAI and dualstack-mcp.
summary: Two days after dualstack-mcp went public, a stranger sent two pull requests. What I checked before clicking anything, why GitHub held the CI run, and how both ended up in a release.
tags: [open-source, security, github]
cover: /assets/articles/first-pr-approve.png
cover_alt: A first-time contributor's pull request waiting for workflow approval on GitHub
---

[dualstack-mcp](/dualstack-mcp/) had been public for two days when [@userisaziz](https://github.com/userisaziz) picked up two issues I had labelled `good first issue`: one docs change, one code change. Exciting, and also the moment a security tool's maintainer has to remember that a pull request is code from someone you don't know.

## Why GitHub didn't run the tests

Both pull requests showed **1 workflow awaiting approval**:

![A first-time contributor's pull request with a workflow awaiting approval](/assets/articles/first-pr-approve.png "GitHub holds CI for first-time contributors until a maintainer approves it")

For first-time contributors, GitHub doesn't run Actions workflows automatically. A workflow runs whatever the pull request's branch says, and a malicious one could change the workflow itself to mine crypto or try to reach secrets. Workflows triggered from a fork don't receive the repository's secrets, but the approval step is the moment to look before anything runs.

So the order was: **read first, then approve CI, then merge.**

## What I checked

**The file list.** The docs pull request touched `docs/examples.md` and one line of the README. The code pull request touched `src/tools/tls.ts`, its tests and the changelog. Neither touched `.github/`, `package.json` or any dependency, which is where I'd look first for anything that runs code during CI or install.

**The security boundary.** dualstack-mcp refuses to probe private addresses, so an AI model can't be tricked into scanning your own network. The code change made `tls_inspect` check up to four of a host's addresses instead of just the first. The question was whether the new connections went through the same guard:

- every address it connects to came from the already-guarded resolution step;
- it connects to those IP addresses directly, without a second DNS lookup, so DNS rebinding can't slip in a private address;
- it is capped at four addresses, two at a time.

That held, so the change was safe to run.

**The docs against reality.** Every command in the new examples matched a real CLI flag. One example asked for MX records but showed none; a nit, not a blocker.

## Then CI, then merge

With the diff read, I approved the workflow. Tests passed on Node 20, 22 and 24, and I squash-merged both. "Closes #4" and "Closes #2" in the pull request descriptions closed the issues automatically.

Two follow-ups mattered as much as the merge:

- **A thank-you comment**, saying specifically why the change was good. First contributions are easy to lose if nobody replies.
- **A release that credits them.** The 0.4.0 changelog names the contributor next to each change.

## What I'd tell a new maintainer

- Write small, specific issues and label them `good first issue`. That is exactly how this contributor found the project.
- Look at the file list before the code: workflow files, build scripts and dependencies first.
- Ask one question about your project's security boundary for every change, and check that it still holds.
- Approve CI only after reading. Don't run a stranger's code on your own machine just to see what happens.
- Merge, thank, release, credit.
