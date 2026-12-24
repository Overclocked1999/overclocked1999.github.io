// Builds the articles section of dualstack.work.gd from Markdown.
//
//   articles/_posts/YYYY-MM-DD-slug.md  →  articles/slug/index.html
//                                        +  articles/index.html
//                                        +  articles/feed.xml
//
// Run: npm install && npm run build
// A GitHub Action runs this on every push to main, so contributors only add Markdown.

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Marked } from "marked";
import hljs from "highlight.js";

const SITE = "https://dualstack.work.gd";
const REPO = "https://github.com/Overclocked1999/overclocked1999.github.io";
const ROOT = new URL("..", import.meta.url).pathname;
const POSTS = join(ROOT, "articles/_posts");
const OUT = join(ROOT, "articles");
const REQUIRED = ["title", "author", "summary"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Minimal front matter: `key: value` lines and `key: [a, b]` lists. */
function parse(file, text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error(`${file}: missing front matter (--- block at the top).`);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const kv = /^([a-z_]+):\s*(.*)$/i.exec(line);
    if (!kv) throw new Error(`${file}: can't read front matter line "${line}".`);
    let v = kv[2].trim();
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(",").map((x) => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    else v = v.replace(/^["']|["']$/g, "");
    meta[kv[1].toLowerCase()] = v;
  }
  for (const k of REQUIRED) if (!meta[k]) throw new Error(`${file}: front matter needs "${k}".`);
  const fm = /^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)\.md$/.exec(file);
  if (!fm) throw new Error(`${file}: name it YYYY-MM-DD-your-title.md (lowercase, hyphens).`);
  return { ...meta, date: fm[1], slug: fm[2], tags: Array.isArray(meta.tags) ? meta.tags : meta.tags ? [meta.tags] : [], body: m[2] };
}

const marked = new Marked({
  gfm: true,
  renderer: {
    // Raw HTML in posts is shown as text: posts come from pull requests, so keep them to Markdown.
    html: ({ text }) => esc(text),
    code({ text, lang }) {
      const l = lang && hljs.getLanguage(lang) ? lang : null;
      const html = l ? hljs.highlight(text, { language: l }).value : esc(text);
      return `<div class="code"><div class="bar"><span>${esc(lang || "text")}</span><button class="copy" type="button">copy</button></div><pre><code class="hljs">${html}</code></pre></div>`;
    },
    image({ href, title, text }) {
      const img = `<img src="${esc(href)}" alt="${esc(text)}" loading="lazy">`;
      return `</p><figure><button class="zoom" type="button" aria-label="Enlarge image">${img}</button>${title ? `<figcaption>${esc(title)}</figcaption>` : ""}</figure><p>`;
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      const ext = /^https?:\/\//.test(href) && !href.startsWith(SITE);
      return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ""}${ext ? ' target="_blank" rel="noopener"' : ""}>${inner}</a>`;
    },
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      const id = text.replace(/<[^>]+>/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>${text}</h${depth}>`;
    },
  },
});

const readingTime = (md) => Math.max(1, Math.round(md.replace(/```[\s\S]*?```/g, "").split(/\s+/).length / 220));
const niceDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const abs = (u) => (u?.startsWith("/") ? SITE + u : u);

const STYLE = `
  :root{--bg:#141413;--panel:#1a1917;--line:#2e2d2a;--text:#ecebe6;--muted:#9c9a92;--accent:#e0875f;--accent2:#e0875f;--mono:ui-monospace,"JetBrains Mono","Cascadia Code",Consolas,monospace}
  *{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth}
  body{background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.7}
  a{color:var(--accent2);text-decoration:none}a:hover{text-decoration:underline}
  .wrap{max-width:760px;margin:0 auto;padding:0 22px}.wide{max-width:1000px}
  nav{position:sticky;top:0;z-index:10;background:rgba(20,20,19,.88);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
  nav .wrap{display:flex;justify-content:space-between;align-items:center;height:56px;max-width:1000px}
  .logo{font-family:var(--mono);font-weight:700;color:var(--text)}.logo span{color:var(--accent)}
  nav ul{list-style:none;display:flex;gap:20px;font-family:var(--mono);font-size:.88rem}nav ul a{color:var(--muted)}nav ul a.on,nav ul a:hover{color:var(--text);text-decoration:none}
  #progress{position:fixed;top:0;left:0;height:2px;width:0;background:linear-gradient(90deg,var(--accent),var(--accent2));z-index:20}
  header.hero{padding:64px 0 28px}.eyebrow{font-family:var(--mono);font-size:.78rem;color:var(--accent);letter-spacing:.08em;text-transform:uppercase}
  h1{font-size:clamp(1.9rem,5vw,2.7rem);line-height:1.15;letter-spacing:-.02em;margin:10px 0 14px}
  .lede{color:var(--muted);font-size:1.12rem}
  .meta{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:18px;font-family:var(--mono);font-size:.82rem;color:var(--muted)}
  .tags{display:flex;flex-wrap:wrap;gap:6px}.tag{font-family:var(--mono);font-size:.74rem;padding:2px 9px;border:1px solid var(--line);border-radius:999px;color:var(--accent2);background:var(--panel)}
  .cover{margin:26px 0 8px;border:1px solid var(--line);border-radius:12px;overflow:hidden}.cover img{display:block;width:100%}
  article.post{padding:10px 0 50px;font-size:1.04rem}
  article.post p,article.post ul,article.post ol,article.post blockquote{margin:0 0 18px}
  article.post ul,article.post ol{padding-left:24px}article.post li{margin-bottom:6px}
  article.post h2{font-size:1.45rem;margin:42px 0 14px;letter-spacing:-.01em}article.post h3{font-size:1.15rem;margin:30px 0 10px}
  .anchor{color:var(--line);margin-right:8px;font-family:var(--mono);text-decoration:none}h2:hover .anchor,h3:hover .anchor{color:var(--accent)}
  article.post :not(pre)>code{font-family:var(--mono);font-size:.88em;background:#222120;border:1px solid var(--line);padding:1px 6px;border-radius:5px}
  blockquote{border-left:3px solid var(--accent);padding:4px 16px;color:#c9c7bf;background:rgba(224,135,95,.05);border-radius:0 8px 8px 0}
  hr{border:0;border-top:1px solid var(--line);margin:34px 0}
  table{border-collapse:collapse;width:100%;margin:0 0 18px;font-size:.94rem;display:block;overflow-x:auto}th,td{border:1px solid var(--line);padding:8px 11px;text-align:left}th{background:var(--panel)}
  figure{margin:26px 0}figure .zoom{display:block;width:100%;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#000;padding:0;cursor:zoom-in}figure img{display:block;width:100%}
  figcaption{font-size:.86rem;color:var(--muted);text-align:center;margin-top:8px}
  .code{margin:0 0 20px;border:1px solid var(--line);border-radius:10px;background:#1a1917;overflow:hidden}
  .code .bar{display:flex;justify-content:space-between;align-items:center;padding:6px 12px;border-bottom:1px solid var(--line);font-family:var(--mono);font-size:.72rem;color:var(--muted)}
  .copy{font-family:var(--mono);font-size:.7rem;background:transparent;color:var(--muted);border:1px solid var(--line);border-radius:5px;padding:2px 8px;cursor:pointer}.copy:hover{color:var(--accent);border-color:var(--accent)}
  pre{padding:14px 16px;overflow-x:auto;font-family:var(--mono);font-size:.84rem;line-height:1.6}
  .hljs-keyword,.hljs-built_in,.hljs-type{color:#c4a7ff}.hljs-string,.hljs-regexp{color:#a5e3a0}.hljs-number,.hljs-literal{color:#f7b77a}.hljs-comment{color:#5f6b75;font-style:italic}.hljs-title,.hljs-title.function_{color:#7dc8ff}.hljs-attr,.hljs-property,.hljs-variable,.hljs-params{color:#e6c07b}.hljs-meta{color:#f28fad}
  .post-foot{border-top:1px solid var(--line);padding:26px 0 10px;display:grid;gap:18px}
  .author{display:flex;gap:14px;align-items:center}.av{width:44px;height:44px;border-radius:50%;background:var(--panel);border:1px solid var(--line);display:grid;place-items:center;font-family:var(--mono);color:var(--accent);font-weight:700}
  .pn{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pn a{border:1px solid var(--line);border-radius:10px;padding:12px 14px;background:var(--panel);font-size:.92rem}.pn small{display:block;color:var(--muted);font-family:var(--mono);font-size:.72rem}.pn .next{text-align:right}
  .cta-box{border:1px dashed var(--line);border-radius:12px;padding:18px 20px;background:var(--panel)}.cta-box strong{display:block;margin-bottom:4px}
  .list{display:grid;gap:16px;padding:10px 0 60px}
  .card{display:grid;grid-template-columns:220px 1fr;gap:20px;border:1px solid var(--line);border-radius:12px;background:var(--panel);overflow:hidden;transition:transform .2s,border-color .2s}
  .card:hover{transform:translateY(-3px);border-color:var(--accent);text-decoration:none}
  .card .thumb{background:#000 center/cover no-repeat;min-height:150px}.card .body{padding:18px 20px 18px 0}
  .card h2{font-size:1.2rem;color:var(--text);margin:6px 0 6px;line-height:1.3}.card p{color:var(--muted);font-size:.95rem}
  .filters{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 4px}.filters button{font-family:var(--mono);font-size:.78rem;padding:4px 12px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--muted);cursor:pointer}.filters button.on{border-color:var(--accent);color:var(--accent)}
  #lightbox{position:fixed;inset:0;z-index:50;background:rgba(5,7,10,.94);display:flex;align-items:center;justify-content:center;padding:30px;cursor:zoom-out}#lightbox[hidden]{display:none}#lightbox img{max-width:100%;max-height:100%;border-radius:8px;border:1px solid var(--line)}
  footer{border-top:1px solid var(--line);padding:30px 0 50px;color:var(--muted);font-family:var(--mono);font-size:.84rem}footer .wrap{display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;max-width:1000px}
  @media(max-width:640px){.card{grid-template-columns:1fr}.card .body{padding:0 18px 18px}.card .thumb{min-height:170px}.pn{grid-template-columns:1fr}}
  @media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
`;

const SCRIPT = `<script>
(()=>{const b=document.getElementById('progress');if(b)addEventListener('scroll',()=>{const h=document.documentElement;b.style.width=(h.scrollTop/(h.scrollHeight-h.clientHeight)*100)+'%'},{passive:true});
document.querySelectorAll('.code').forEach(c=>{const btn=c.querySelector('.copy');btn&&btn.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(c.querySelector('code').innerText);btn.textContent='copied ✓'}catch{btn.textContent='failed'}setTimeout(()=>btn.textContent='copy',1500)})});
const lb=document.getElementById('lightbox');if(lb){const im=lb.querySelector('img');document.querySelectorAll('figure .zoom img').forEach(i=>i.parentElement.addEventListener('click',()=>{im.src=i.src;im.alt=i.alt;lb.hidden=false}));lb.addEventListener('click',()=>lb.hidden=true);addEventListener('keydown',e=>{if(e.key==='Escape')lb.hidden=true})}
const f=document.querySelector('.filters');if(f){f.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;f.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===t));const tag=t.dataset.tag;document.querySelectorAll('.card').forEach(c=>{c.hidden=!!tag&&!c.dataset.tags.split(',').includes(tag)})})}})();
</script>`;

function page({ title, description, url, image, body, type = "website" }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<link rel="icon" href="/favicon.ico?v=170752cd" sizes="48x48"><link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon.png?v=a710ae2a"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=6f8178ae">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" type="application/rss+xml" title="dualstack articles" href="${SITE}/articles/feed.xml">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(abs(image))}">\n<meta name="twitter:card" content="summary_large_image">` : ""}
<style>${STYLE}</style>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="/assets/terminal.css">
</head>
<body>
<div id="progress"></div>
<div id="lightbox" hidden><img alt=""></div>
<nav><div class="wrap"><a class="logo" href="/">dual<span>stack</span></a><ul><li><a href="/#projects">projects</a></li><li><a class="on" href="/articles/">articles</a></li><li><a href="/contact/#about">about</a></li><li><a href="/contact/">contact</a></li></ul></div></nav>
${body}
<div class="sf">
<style>
  .sf{position:relative;z-index:1;border-top:1px solid #2e2d2a;background:linear-gradient(180deg,rgba(26,25,23,.6),#141413);color:#9c9a92;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:.9rem;line-height:1.6}
  .sf *{box-sizing:border-box}
  .sf-in{max-width:1000px;margin:0 auto;padding:44px 24px 26px;display:grid;grid-template-columns:1.4fr 1fr 1.3fr;gap:30px}
  .sf-brand{font-family:ui-monospace,"JetBrains Mono",Consolas,monospace;font-weight:700;color:#ecebe6;font-size:1.05rem}
  .sf-brand span{color:#e0875f}
  .sf p{margin:8px 0 0;max-width:34ch}
  .sf-open{display:inline-flex;align-items:center;gap:8px;margin-top:12px;padding:4px 11px;border:1px solid rgba(224,135,95,.4);border-radius:999px;font-family:ui-monospace,Consolas,monospace;font-size:.76rem;color:#e0875f;text-decoration:none}
  .sf-open:hover{background:rgba(224,135,95,.08);text-decoration:none}
  .sf-open i{width:7px;height:7px;border-radius:50%;background:#e0875f}
  .sf h4{margin:0 0 10px;font-family:ui-monospace,Consolas,monospace;font-size:.74rem;letter-spacing:.1em;text-transform:uppercase;color:#ecebe6;font-weight:600}
  .sf ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}
  .sf a{color:#9c9a92;text-decoration:none}
  .sf a:hover{color:#e0875f;text-decoration:none}
  .sf-k{color:#6b6961;font-family:ui-monospace,Consolas,monospace;font-size:.76rem;margin-right:6px}
  .sf-bot{max-width:1000px;margin:0 auto;padding:14px 24px 34px;border-top:1px solid #262522;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-family:ui-monospace,Consolas,monospace;font-size:.78rem}
  @media(max-width:700px){.sf-in{grid-template-columns:1fr 1fr}.sf-in>div:first-child{grid-column:1/-1}}
</style>
<div class="sf-in">
  <div>
    <div class="sf-brand">dual<span>stack</span></div>
    <p>Overclocked1999: systems, security and infrastructure engineer. Greece → California.</p>
    <a class="sf-open" href="/contact/"><i></i>open to work</a>
  </div>
  <div>
    <h4>Site</h4>
    <ul>
      <li><a href="/#projects">Projects</a></li>
      <li><a href="/articles/">Articles</a></li>
      <li><a href="/contact/#about">About me</a></li>
      <li><a href="/contact/#reach">Contact</a></li>
    </ul>
  </div>
  <div>
    <h4>Reach me</h4>
    <ul>
      <li><span class="sf-k">mail</span><a href="mailto:overclocked1999@gmail.com">overclocked1999@gmail.com</a></li>
      <li><span class="sf-k">git</span><a href="https://github.com/Overclocked1999" target="_blank" rel="noopener">github.com/Overclocked1999</a></li>
      <li><span class="sf-k">chat</span><a href="https://discord.gg/H57wPhjNM" target="_blank" rel="noopener">Discord · the_farlandsman</a></li>
      <li><span class="sf-k">link</span><a href="https://guns.lol/overclocked1999" target="_blank" rel="noopener">guns.lol/overclocked1999</a></li>
    </ul>
  </div>
</div>
<div class="sf-bot"><span>© 2026 Overclocked1999</span><span>dualstack.work.gd · served over IPv4 + IPv6</span></div>
</div>
${SCRIPT}
</body>
</html>
`;
}

function build() {
  const files = existsSync(POSTS) ? readdirSync(POSTS).filter((f) => f.endsWith(".md")) : [];
  const posts = files
    .map((f) => ({ ...parse(f, readFileSync(join(POSTS, f), "utf8")), file: f }))
    .filter((p) => p.draft !== "true")
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const slugs = new Set();
  for (const p of posts) {
    if (slugs.has(p.slug)) throw new Error(`Two posts use the slug "${p.slug}".`);
    slugs.add(p.slug);
  }

  // Remove pages of posts that no longer exist.
  for (const d of readdirSync(OUT, { withFileTypes: true })) {
    if (d.isDirectory() && !d.name.startsWith("_") && !slugs.has(d.name)) rmSync(join(OUT, d.name), { recursive: true });
  }

  posts.forEach((p, i) => {
    const url = `${SITE}/articles/${p.slug}/`;
    const newer = posts[i - 1];
    const older = posts[i + 1];
    const initial = (p.author.trim()[0] || "?").toUpperCase();
    const authorLink = p.author_url ? `<a href="${esc(p.author_url)}" target="_blank" rel="noopener">${esc(p.author)}</a>` : esc(p.author);
    const html = page({
      title: `${p.title} — dualstack`,
      description: p.summary,
      url,
      image: p.cover,
      type: "article",
      body: `<main class="wrap">
<header class="hero">
  <span class="eyebrow">Article</span>
  <h1>${esc(p.title)}</h1>
  <p class="lede">${esc(p.summary)}</p>
  <div class="meta"><span>by ${authorLink}</span><span>${niceDate(p.date)}</span><span>${readingTime(p.body)} min read</span></div>
  ${p.tags.length ? `<div class="tags" style="margin-top:12px">${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>` : ""}
  ${p.cover ? `<div class="cover"><img src="${esc(p.cover)}" alt="${esc(p.cover_alt || p.title)}"></div>` : ""}
</header>
<article class="post">
${marked.parse(p.body)}
</article>
<div class="post-foot">
  <div class="author"><div class="av">${esc(initial)}</div><div><strong>${authorLink}</strong><br><small style="color:var(--muted)">${esc(p.author_bio || "Contributor to dualstack")}</small></div></div>
  <div class="pn">${older ? `<a href="/articles/${older.slug}/"><small>← older</small>${esc(older.title)}</a>` : "<span></span>"}${newer ? `<a class="next" href="/articles/${newer.slug}/"><small>newer →</small>${esc(newer.title)}</a>` : "<span></span>"}</div>
  <div class="cta-box"><strong>Write for dualstack</strong>Have something on systems, security or infrastructure worth sharing? Articles are Markdown files submitted by pull request. <a href="${REPO}/blob/main/articles/README.md" target="_blank" rel="noopener">How to contribute →</a> · <a href="${REPO}/edit/main/articles/_posts/${esc(p.file)}" target="_blank" rel="noopener">Suggest an edit to this article</a></div>
</div>
</main>`,
    });
    mkdirSync(join(OUT, p.slug), { recursive: true });
    writeFileSync(join(OUT, p.slug, "index.html"), html);
  });

  const tags = [...new Set(posts.flatMap((p) => p.tags))].sort();
  const index = page({
    title: "Articles — dualstack",
    description: "Articles on systems, security, networking and the projects at dualstack.work.gd, by Overclocked1999 and contributors.",
    url: `${SITE}/articles/`,
    image: posts[0]?.cover,
    body: `<main class="wrap wide">
<header class="hero">
  <span class="eyebrow">// articles</span>
  <h1>Notes from the stack</h1>
  <p class="lede">Systems, security and networking: how the projects here were built, what broke, and what was learned. Written by Overclocked1999 and contributors.</p>
  ${tags.length ? `<div class="filters"><button class="on" data-tag="">all</button>${tags.map((t) => `<button data-tag="${esc(t)}">${esc(t)}</button>`).join("")}</div>` : ""}
</header>
<div class="list">
${posts
  .map(
    (p) => `<a class="card" href="/articles/${p.slug}/" data-tags="${esc(p.tags.join(","))}">
  <div class="thumb" style="background-image:url('${esc(p.cover || "/assets/dsmcp-inspector.png")}')" role="img" aria-label="${esc(p.cover_alt || p.title)}"></div>
  <div class="body"><span class="eyebrow">${niceDate(p.date)} · ${readingTime(p.body)} min · ${esc(p.author)}</span><h2>${esc(p.title)}</h2><p>${esc(p.summary)}</p></div>
</a>`,
  )
  .join("\n")}
${posts.length ? "" : "<p>No articles yet.</p>"}
</div>
<div class="cta-box" style="margin-bottom:60px"><strong>Write for dualstack</strong>Articles are Markdown files added by pull request, and the site builds itself. <a href="${REPO}/blob/main/articles/README.md" target="_blank" rel="noopener">Read the contributor guide →</a></div>
</main>`,
  });
  writeFileSync(join(OUT, "index.html"), index);

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>dualstack articles</title>
<link>${SITE}/articles/</link>
<atom:link href="${SITE}/articles/feed.xml" rel="self" type="application/rss+xml"/>
<description>Systems, security and networking articles from dualstack.work.gd</description>
<language>en</language>
${posts
  .map(
    (p) => `<item>
  <title>${esc(p.title)}</title>
  <link>${SITE}/articles/${p.slug}/</link>
  <guid>${SITE}/articles/${p.slug}/</guid>
  <pubDate>${new Date(`${p.date}T09:00:00Z`).toUTCString()}</pubDate>
  <author>${esc(p.author)}</author>
  <description>${esc(p.summary)}</description>
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;
  writeFileSync(join(OUT, "feed.xml"), rss);
  console.log(`Built ${posts.length} article(s).`);
}

try {
  build();
} catch (err) {
  console.error(`Article build failed: ${err.message}`);
  process.exit(1);
}
