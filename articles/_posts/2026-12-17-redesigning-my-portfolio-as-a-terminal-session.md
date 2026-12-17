---
title: Redesigning my portfolio as a terminal session
author: Overclocked1999
author_url: https://github.com/Overclocked1999
author_bio: Developer at NeuroByte Technologies; builds HOLY OMEGA, KoreAI and dualstack-mcp.
summary: The old site looked basic. Five design directions, one winner, and the details that make a terminal theme feel finished: a working prompt, real IPv6 data, motion that respects the visitor, and a backup before touching anything.
tags: [github-pages, open-source]
cover: /assets/articles/site-terminal-home.png
cover_alt: The new dualstack.work.gd home page styled as a terminal session
---

My site worked, but it looked like a template: green-on-black, the same card repeated for every project, and a terminal look sprinkled on everything without a reason. I'm looking for a job, so this page is often the first thing a recruiter sees. Time to fix it.

## Draft before you build

Before writing any HTML I mocked up five directions for the home page side by side:

- **Spec sheet**: dark graphite, a technical data-sheet layout, orange highlights.
- **Editorial**: warm paper, a large serif headline, projects laid out like magazine spreads.
- **Product studio**: near-black, bold type, a grid of cards of different sizes.
- **Agent session**: the whole page as an AI coding agent's terminal session.
- **Terminal hero**: a clean site with one terminal window in the hero.

Seeing them next to each other made the choice easy. The first three looked more "professional" but less like me. I kept the Linux identity and went with the agent session.

## The concept

The home page reads like a session in a terminal coding agent:

- `$ whoami` types my name, then a line under it cycles through roles: systems engineer, security engineer, devops engineer, linux & unix admin, and so on.
- A `neofetch`-style panel shows role, languages, shipped projects and contributions.
- Each section is a question with a tool call as the answer: *what have you built?* → `● Read(~/projects)`, *what do you work with?* → `● Bash(ls /usr/local/bin)` with 19 icon tiles.

## Make the gimmick real

A fake terminal gets old fast, so the parts that look interactive are:

- **The prompt at the bottom works.** `help`, `ls projects`, `cat about.md`, `contact`, `github`, `whoami`, `clear`, and anything else gets `zsh: command not found`.
- **The network line is live.** The page asks an IP echo service over a dual-stack hostname and tells you whether *you* reached it over IPv6 or IPv4. For a site called dualstack, that's the point.

## Motion with manners

Everything animates: the name types itself, sections slide in as you scroll, a glow sweeps along the title bar, cards lift on hover. All of it is wrapped in `prefers-reduced-motion`: CSS animations stop, and the role typewriter, which is JavaScript, shows a single static role and listens for the setting to change. Content never starts hidden without JavaScript either: the "hidden until revealed" state only applies once a `js` class is on the page.

## Icons, honestly sourced

The language and tool icons come from Devicon, an open-source icon set, rather than redrawn logos. A few (Rust, AWS, Bash) are dark artwork that vanished on the dark background, so I made light variants of just those.

## The boring step that matters

Before replacing anything, the old site went to a `backup/original-site` branch on GitHub. A redesign is easy to regret, and a branch is a one-command way back.

Then the rest of the site got the same treatment through one shared stylesheet, so the project pages, articles and contact page match without rewriting each one: the same palette, the same monospace headings, and `far@dualstack:~$` in every top bar.

## Checklist I used

- Test at desktop and phone width, and check nothing scrolls sideways.
- Watch for screenshots that stretch: an `<img>` with `width` and `height` attributes keeps its height unless CSS sets `height: auto`.
- Keep status colours semantic. Green and red still mean "working" and "broken" on the probe page, even though the theme accent is orange.

The result is live at [dualstack.work.gd](https://dualstack.work.gd). Type `help` at the bottom.
