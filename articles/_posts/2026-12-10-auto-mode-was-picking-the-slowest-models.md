---
title: My AI router was picking the slowest models. Measuring fixed it.
author: Overclocked1999
author_url: https://github.com/Overclocked1999
author_bio: Developer at NeuroByte Technologies; builds HOLY OMEGA, KoreAI and dualstack-mcp.
summary: KoreAI's Auto mode felt like 2-3 tokens per second. The cause was a hard-coded preference list on top of free endpoints whose speed changes by the minute. How I measured it from production and made routing follow the numbers.
tags: [ai, performance, nextjs]
cover: /assets/articles/koreai-model-picker.png
cover_alt: KoreAI's model picker with tags and measured tokens per second
---

The day KoreAI 1.0 shipped, the first bug report was short: *"auto is very slow, like 2, 3 tokens per second."*

Auto is KoreAI's default. It reads each message, decides whether it is light, medium or heavy, and sends it to an NVIDIA model that fits. The individual models were fine when picked by hand. Auto made them slow.

## Don't guess, measure

My first theories were the usual ones: the stream being buffered somewhere on Vercel, the browser re-rendering too much Markdown, the server's SSE transform reading one chunk at a time. Each one is a fix you can write in ten minutes, and each one would have been a guess.

I couldn't reach NVIDIA's API from my development machine's network, so I measured where the problem actually lived: on the deployed site. KoreAI already ran a background health check of every model. I changed it from a one-word, non-streamed request into a short **streamed** reply ("count from 1 to 60") and recorded two numbers per model:

- **time to first token**: how long until anything comes back;
- **tokens per second** after that.

Then I exposed them on `/api/models` and read the live numbers.

## The numbers

| Model | Tokens/s | Auto used it for |
|---|---|---|
| Mistral Large 4 | ~3.8 | medium questions |
| Nemotron 3.5 Lightning | ~6 | quick questions |
| Nemotron 3 Ultra | ~7 | hard questions |
| GLM-5.3 Flash, MiniMax M3.1 Flash | no answer in 45 s | backups |
| Inkling 2 Mini | ~329 | nothing |
| Nemotron 3.5 Super VL | ~108 | nothing |
| Kimi K3.1 Pro | ~72, after 16.5 s of waiting | hard questions |

There it was. Auto's preferred models for every tier were among the slowest on the free endpoints at that moment, while models running at 60 to 330 tokens per second sat unused. The user's "2, 3 tokens per second" matched Mistral Large 4 almost exactly.

The other finding was worse for any fixed list: **the speeds move**. Lightning measured about 23 tokens per second on one check and about 6 a few minutes later. A list that is right today is wrong this afternoon.

## Route by what you measured

The fix keeps the preference list as a starting order and lets measurements override it:

1. Models that are down are skipped (that part existed already).
2. Every model that is **slow** goes behind every model that is not. Slow means fewer than 15 tokens per second, more than 8 seconds to the first token, or a timeout in the last 15 minutes.
3. For light questions, where speed is the whole point, the fast models are also sorted by measured tokens per second.
4. For hard questions, quality order is kept among the fast ones. Kimi streams quickly but took 16.5 s to start, so it waits until that improves.

Real replies feed the same numbers: when a reply of 40 tokens or more finishes, its speed is folded in with some smoothing, so one odd reply doesn't flip a verdict.

The tests use the numbers measured in production, not invented ones. "Never put a slow model first when a fast one exists" is checked for every tier against that exact table.

## One more serverless detail

Vercel runs several instances of the same function, and each keeps its own memory. The health data lived in memory, so a new instance started with no measurements and fell back to the static list: exactly the slow behaviour. Now a chat request also starts the background probe, so every instance learns speeds within a minute of serving its first message.

## What I'd tell someone building a router

- A preference list for free or shared endpoints is a starting point, not a decision. Measure throughput as well as errors: "slow" and "down" are different problems.
- Read the numbers where the users are. My local setup couldn't even reach the API; production could.
- Keep the evidence. The test fixture is the production measurement, so the next refactor can't quietly reintroduce the bug.

The model picker now shows each model's measured tokens per second, so you can see the same numbers Auto uses. Try it at [kore-ai-lake.vercel.app](https://kore-ai-lake.vercel.app/), or read the [routing code](https://github.com/Overclocked1999/KoreAI/blob/main/lib/catalog.ts).
