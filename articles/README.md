# Writing for dualstack

Articles on systems, security, networking and infrastructure are welcome, from anyone. Each article is one Markdown file; the site builds itself when your pull request is merged.

## 1. Add your article

Create `articles/_posts/YYYY-MM-DD-short-title.md` (lowercase, hyphens), starting with this block:

```markdown
---
title: How I made my homelab reachable over IPv6
author: Your Name
author_url: https://github.com/your-username
author_bio: One line about you
summary: One or two sentences that make someone want to read it.
tags: [ipv6, networking]
cover: /assets/articles/your-cover.png
cover_alt: What the cover image shows
---

Your article in Markdown...
```

`title`, `author` and `summary` are required. Add `draft: true` to keep a post out of the build.

## 2. Add images (optional)

Put them in `assets/articles/`, prefixed with your slug, e.g. `assets/articles/homelab-ipv6-topology.png`. Keep each under about 500 KB, and 1600 px wide at most.

```markdown
![What the image shows, for screen readers](/assets/articles/homelab-ipv6-topology.png "Caption shown under the image")
```

## 3. Open a pull request

Fork the repository, add your files, and open a pull request. Once it's merged, a GitHub Action builds the page, the articles index and the RSS feed.

To preview locally:

```bash
npm install
npm run build
npx serve .     # then open http://localhost:3000/articles/
```

## Guidelines

- **Original work only**, written by you. If you've published it elsewhere, say where.
- **Technical and specific**: real commands, real numbers, what went wrong and how you fixed it. No marketing.
- **Security content must be defensive**: how to find, fix or prevent problems in systems you own. No exploits against other people's systems.
- **Markdown only**: raw HTML is shown as text.
- You keep the copyright; by submitting, you allow it to be published here with credit to you.
