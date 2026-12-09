---
title: A free domain, GitHub Pages, and the HTTPS certificate that never came
author: Overclocked1999
author_url: https://github.com/Overclocked1999
author_bio: Systems, security and infrastructure engineer. Builds HOLY OMEGA, KoreAI and dualstack-mcp.
summary: Setting up dualstack.work.gd on a free domain and GitHub Pages looked done. An audit of my own site said otherwise. Every DNS record you need, and what each audit finding meant.
tags: [dns, ipv6, security, github-pages]
cover: /assets/articles/domain-audit-before.png
cover_alt: A site audit of dualstack.work.gd grading it E (36/100)
---

This site runs on a free subdomain (`work.gd`) and GitHub Pages. Getting it to load took an evening. Getting it *right* took running my own security tool against it and reading the results honestly.

## The setup

GitHub Pages serves a custom domain if two things are true: the repository has a `CNAME` file containing the domain, and the domain's DNS points at GitHub. The free DNS host gave me a records panel; these are the records that matter:

![The DNS records behind dualstack.work.gd](/assets/articles/domain-dns-records.png "Every record the domain needs, and what each one is for")

| Record | Value | Why |
|---|---|---|
| A ×4 | `185.199.108.153` … `185.199.111.153` | GitHub Pages over IPv4 |
| AAAA ×4 | `2606:50c0:8000::153` … `2606:50c0:8003::153` | GitHub Pages over IPv6 |
| CNAME `www` | `overclocked1999.github.io` | so `www.` works too |
| TXT `_github-pages-challenge-<user>` | code from GitHub | proves you own the domain |

A low TTL while you are setting things up saves a lot of waiting; raise it once everything works.

## Then I audited it

The site loaded over `http://`, so it felt finished. Then I pointed [dualstack-mcp](/dualstack-mcp/) at it:

```bash
npx dualstack-mcp audit dualstack.work.gd
```

It came back with **E (36/100)**. Each finding was a real lesson.

### 1. The certificate belonged to GitHub, not to me

`ERR_TLS_CERT_ALTNAME_INVALID`: the certificate covered `*.github.io` and `github.com`, but not `dualstack.work.gd`. GitHub requests a certificate for a custom domain only after its DNS check passes. Mine was never issued, and nothing on the settings page said so; the most likely cause is that the first attempt ran before DNS had settled.

**Fix:** in the repository's *Settings → Pages*, remove the custom domain, save, add it again, and save. That restarts the process; within minutes the page said the certificate had been activated. Once it has been issued, tick **Enforce HTTPS**. That also fixes the audit's next finding: plain HTTP not redirecting to HTTPS.

### 2. One IPv6 record short, and a tool bug

The audit said **IPv4 only**. A direct lookup showed three of GitHub's four AAAA records were there; the fourth (`2606:50c0:8003::153`) was missing. Worth fixing, but three records should still not read as "no IPv6".

The real cause was in my tool. On Windows, the system resolver hides AAAA records when the machine itself has no IPv6 connectivity, so the check never saw them. dualstack-mcp 0.4.1 now asks DNS directly and reports *"IPv6 published, untested from this machine"* instead of blaming the site. Auditing your own site is a good way to find bugs in your own tools.

### 3. Email: grade D for a domain that sends no email

A domain with no SPF or DMARC record can be used as the "From" address in spoofed mail. If the domain never sends email, say so explicitly:

```text
TXT  @        v=spf1 -all
TXT  _dmarc   v=DMARC1; p=reject;
```

`-all` means "no server is allowed to send for this domain"; `p=reject` tells receivers to drop anything that claims otherwise.

### 4. Security headers: a limit of the platform

Content-Security-Policy, X-Frame-Options and X-Content-Type-Options were all missing. GitHub Pages does not let a site set response headers, so the honest answer is: some of these can be added as `<meta>` tags in the pages, and the rest need a host or proxy that allows custom headers. Knowing which findings you *can't* fix on a platform is part of choosing one.

### 5. A CAA record I didn't write

The CAA line showed `0 type "CAA"`, which is not a valid record. That was another formatting bug in my tool: some Node versions add a `type` field to each CAA result, and it was being printed as if it were the tag. Also fixed in 0.4.1.

## What I'd tell anyone doing the same

- "It loads" is not "it's done". Run an audit against your own domain once DNS has settled.
- Remove and re-add the custom domain if the certificate never shows up.
- Publish all four A **and** all four AAAA records.
- If a domain never sends mail, publish `v=spf1 -all` and a `p=reject` DMARC record.
- When your tool and reality disagree, check reality directly before trusting either.
