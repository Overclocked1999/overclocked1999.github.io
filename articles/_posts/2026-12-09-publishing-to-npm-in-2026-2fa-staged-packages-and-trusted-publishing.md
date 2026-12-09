---
title: "Publishing to npm in 2026: 2FA, staged packages and trusted publishing"
author: Overclocked1999
author_url: https://github.com/Overclocked1999
author_bio: Systems, security and infrastructure engineer. Builds HOLY OMEGA, KoreAI and dualstack-mcp.
summary: My first npm publish hit three walls in an hour - a rejected token, a 2FA prompt my security key couldn't answer, and a package that showed up as 0.0.0-stage. How each one works, and the setup I ended with.
tags: [npm, security, ci, open-source]
cover: /assets/articles/npm-trusted-publishing.png
cover_alt: Diagram of npm trusted publishing from a GitHub Actions release workflow
---

Publishing [dualstack-mcp](/dualstack-mcp/) to npm should have been one command. npm's publishing rules have tightened a lot, and most tutorials still describe the old way. Here's what actually happened, in order.

## Wall 1: the CI token was rejected

My release workflow published with an `NPM_TOKEN` secret, a granular access token. The run failed:

![npm rejecting the publish with E403](/assets/articles/npm-e403.png "The token worked for login, but not for publishing")

npm now requires two-factor authentication for publishing. A token can only publish without 2FA if it was created with **bypass two-factor authentication** enabled, and the token page says plainly that such tokens are being restricted: it showed this one would be revoked in January 2027. Tokens with write access also expire after 7 days by default (90 at most).

Rather than build a release process on a token type that is being phased out, I published the first version by hand.

## Wall 2: `Enter OTP:` with no code to enter

From my own machine, `npm publish` asked for a one-time password. I had set up 2FA with a **security key / passkey**, which never produces a six-digit code, so there was nothing to type. The fix is to let npm confirm in the browser instead:

```bash
npm publish --access public --auth-type=web
```

npm prints a link, you approve with the key, and the publish continues:

![npm publish completing after browser authentication](/assets/articles/npm-web-auth.png "Web authentication works with passkeys and security keys")

Two smaller lessons from the same hour:

- npm only allowed publishing once 2FA was actually enabled on the account. Before that, even an interactive publish failed with the same E403.
- `npm login` waits for you to press Enter before opening the browser. Anything you type at that prompt, like the next command, is used up by the prompt and never runs.

## Wall 3: the package was `0.0.0-stage`

Right after publishing, `npm view dualstack-mcp` showed one version: `0.0.0-stage`, described as a temporary placeholder for staged publishing. For a minute it looked like the publish had gone wrong. It hadn't: npm was still processing the upload, and a couple of minutes later `0.4.0` appeared as `latest`. If you see the placeholder, wait before you republish.

## The setup I ended with: trusted publishing

With the package existing on npm, releases can move to **trusted publishing**. Instead of a stored token, npm trusts one specific repository and workflow, and GitHub Actions proves its identity with a short-lived OIDC token on every run:

![How trusted publishing works](/assets/articles/npm-trusted-publishing.png "Tag push, GitHub Actions, OIDC, npm: no secret stored anywhere")

What it takes:

1. On npmjs.com, open the package's **Settings → Trusted Publisher → GitHub Actions** and enter the owner, repository and workflow file (`release.yml`).
2. Give the workflow permission to request an OIDC token, and use an npm CLI recent enough to do the exchange (11.5.1 or later; Node 24 ships with one):

```yaml
permissions:
  contents: write
  id-token: write

steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with:
      node-version: 24
      registry-url: https://registry.npmjs.org
  - run: npm ci
  - run: npm run check
  - run: npm publish --access public
```

3. Make sure `repository.url` in `package.json` points at the same GitHub repository.
4. Delete the old `NPM_TOKEN` secret and revoke the token.

Provenance attestations come for free: npm records which workflow run built the package.

## The order I'd do it in next time

1. Enable 2FA on the npm account (a security key is fine; remember `--auth-type=web`).
2. Publish the first version by hand.
3. Configure trusted publishing on the package, then let a tag push do every release after that.
4. Never store a publish token in CI.
