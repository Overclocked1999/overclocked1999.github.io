---
title: "Rebuilding KoreAI: live models, branching chats and share links without a server"
author: Overclocked1999
author_url: https://github.com/Overclocked1999
author_bio: Developer at NeuroByte Technologies; builds HOLY OMEGA, KoreAI and dualstack-mcp.
summary: Half of KoreAI's models had been retired and the UI felt dated. Version 1.0 asks providers what exists, keeps every edit as a branch, stores everything in the browser and shares chats through the URL fragment.
tags: [ai, nextjs, security]
cover: /assets/articles/koreai-artifact-preview.png
cover_alt: KoreAI 1.0 previewing a generated HTML page in the artifact panel
---

KoreAI started as a small streaming chat front end for NVIDIA's free models. By December half of its hard-coded models were outdated, some returned errors, and the interface looked like every other weekend project. Version 1.0 is a rewrite. These are the decisions that mattered.

## Ask the provider what exists

The old code had lists like `heavy: ["…", "openai/gpt-oss-20b", "z-ai/glm-5.3"]`. When NVIDIA retired a model, KoreAI kept offering it until someone noticed.

Now the server asks each provider's `/models` endpoint for the live list, caches it for ten minutes, and drops anything that isn't a chat model (embeddings, rerankers, safety classifiers, speech). A small table adds friendly names and tags for models I know; anything new still shows up, with tags guessed from its id. A background probe sends each model a tiny request and hides the ones that don't answer.

The result: when a model disappears, it disappears from KoreAI too, with no deploy.

## Bring your own key, safely

KoreAI 1.0 talks to NVIDIA, OpenAI, Anthropic, OpenRouter and Groq. Visitors can add their own keys, which stay in their browser and go out only with their own requests.

The requests go through KoreAI's server, so the obvious risk is a proxy that sends anything anywhere. The rule I chose: **provider base URLs are fixed in the server code and never taken from the request.** A key labelled "OpenAI" can only ever be sent to `api.openai.com`. Keys are checked for a sane character set and never logged.

Every provider's stream is translated into one small event format (`text`, `reasoning`, `sources`, `usage`, `error`) before it reaches the browser. The client doesn't care whether an answer came from an OpenAI-style API or Anthropic's Messages API. The same layer moves `<think>` blocks that some models write into the answer over to the reasoning channel, even when the tag is split across two chunks.

## Conversations are trees

Editing a message or regenerating an answer used to overwrite. Now each message has a `parentId`, and the screen shows one branch from the root to a `leafId`. An edit adds a sibling, so you can flip between versions (`< 2 / 3 >`) and nothing is lost. "Branch into a new chat" copies one path into a fresh conversation.

It is a small data structure with a lot of edge cases (switching to an older edit should show *that* edit's newest reply), so it got its own unit tests before any UI existed.

## Everything stays in the browser

Chats, projects and settings now live in IndexedDB instead of localStorage, which matters once people attach images. Old 0.4 workspaces migrate automatically: flat message lists become one-branch trees, the old saved key moves into the new key settings, and old "memories" become custom instructions.

## Share links without a share server

I wanted read-only share links but no database. The chat is serialised to JSON, compressed with the browser's built-in `CompressionStream("deflate-raw")`, base64url-encoded and put **after the `#`** in the link. Browsers never send the fragment to a server, so nothing is uploaded and the link is the only copy. A 5,000-character message compresses to under 400 characters of link.

The trade-off is honest: anyone with the link can read the chat, long chats make long links, and images are left out.

## Artifacts

Code blocks over 15 lines, and any HTML, SVG or Mermaid block, become cards that open a side panel with Code and Preview tabs. Previews run in an iframe with `sandbox="allow-scripts"` and no same-origin access, so a generated page can run its own JavaScript but can't touch KoreAI or its storage.

## Shipping it

78 tests cover the stream parsers, the tree, migration, share links, validation and the request builders. A mock NVIDIA server let me run the whole app in a browser, including a model that answers 404 "end of life", to check that Auto falls through to the next one.

The first real-world bug arrived the same day: Auto was slow. That story is in [a follow-up article](/articles/auto-mode-was-picking-the-slowest-models/).

Source: [github.com/Overclocked1999/KoreAI](https://github.com/Overclocked1999/KoreAI) · Live: [kore-ai-lake.vercel.app](https://kore-ai-lake.vercel.app/)
