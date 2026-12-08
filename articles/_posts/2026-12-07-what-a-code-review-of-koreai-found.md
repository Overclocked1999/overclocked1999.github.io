---
title: What a code review of KoreAI found, and how it was fixed
author: Overclocked1999
author_url: https://github.com/Overclocked1999
author_bio: Developer at NeuroByte Technologies; builds HOLY OMEGA, KoreAI and dualstack-mcp.
summary: A keyword router that matched "capital" as "api", a chat that drifted to the expensive model, and storage writes on every token. Notes from reworking an AI chat app.
tags: [nextjs, ai, performance]
cover: /assets/articles/koreai-review-answer.png
cover_alt: KoreAI answering a question with a code block
---

[KoreAI](https://kore-ai-lake.vercel.app/) is a streaming AI chat workspace built with Next.js. Before calling it finished, I had it reviewed line by line. These are the problems that mattered, in the order they would have hurt users.

## 1. The router matched words inside words

In Auto mode KoreAI sorts each message into a Light, Medium or Heavy tier and picks a model to match. The first version decided with substring checks, so a question about the *capital* of France contained `api`, "trust" contained `rust`, and "latest" contained `test`.

The fix was to build every keyword list as a word-boundary pattern:

```ts
const words = (list: string[]) => new RegExp(`\\b(?:${list.join("|")})\\b`, "i");
const CODE = words(["function", "class", "import", /* … */]);
```

A small change, but routing decides cost and speed for every message.

## 2. Auto mode drifted to Heavy on long chats

The classifier read the whole conversation. Once any earlier message mentioned code or architecture, every later message kept scoring as Heavy, so a long, casual chat ended up slow and expensive. Now only the latest user message is classified.

## 3. Saving on every token

Chats are kept in browser storage. The original code wrote the whole conversation on every streamed token, which on a long answer means hundreds of synchronous writes and visible stutter. Saves are now coalesced, at most one every 400 ms, and flushed when the page closes; the screen itself repaints once per animation frame.

## 4. Stop left a blank message

Pressing *Stop* before the first token arrived left an empty assistant bubble in the history. Now an empty reply is removed, and a partial one is kept and marked as stopped.

## 5. Buttons that did nothing

Several controls in the interface were decoration: they rendered but had no behaviour. Every one now works or was removed. A UI that lies about what it can do costs more trust than a missing feature.

![Settings, including bring-your-own-key](/assets/articles/koreai-review-settings.png "Settings: model choice and bring-your-own API key")

## 6. Paying for strangers' usage

A public demo with a server-side key is an invitation to burn through it. KoreAI now has a per-visitor rate limit on the shared key, and users can paste their own key to lift it. Their key stays in their browser and is sent only with their own requests.

## Takeaways

- Read your heuristics with real sentences, not test words.
- Anything that runs per token runs hundreds of times per answer.
- Test the unhappy paths: stop, retry, empty, offline.

The full change list is in the [repository](https://github.com/Overclocked1999/KoreAI).
