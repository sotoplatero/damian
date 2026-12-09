# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

- **Development server**: `pnpm dev` (or `npm run dev`)
- **Production build**: `pnpm build`
- **Preview production build**: `pnpm preview`
- **Type checking**: `pnpm check`
- **Type checking (watch mode)**: `pnpm check:watch`
- **Tests**: `pnpm test` (vitest, run once) / `pnpm test:watch`

This project uses **pnpm** as the package manager.

**`pnpm check` reports 0 errors and 0 warnings, and that is the baseline now.** It was
1 known error for a long time (a `deserialize` result typed `{}` in `places-evaluator`);
that one is fixed, so anything `check` says from here on is yours. Keep this line honest:
a stale baseline is worse than none, because it hides the error you added.

**`pnpm check` passing is not the same as the build passing, and the difference has already
shipped a broken deploy.** The course landed importing `parseCopy` from `$lib/content`, a
module deleted a commit earlier. `check` called it a missing module — one line among the
known ones, easy to wave through. `vite build` refused outright with `EISDIR`, because
`$lib/content` now resolves to the `content/` *directory*. **Run `pnpm build` before pushing
anything that touches imports**: Vercel builds on push, and a failed build means production
silently stays on the old version.

A fresh git worktree needs nothing generated before `pnpm check` is trustworthy. It used
to: `src/lib/paraglide/` was written by a Vite plugin and gitignored, so a clean checkout
reported errors that weren't real. **Paraglide was removed in August 2026** and with it that
whole trap — see Language below.

Tests cover the pure modules only — `src/lib/authors/*`, `src/lib/tools/archive/*`, `src/lib/tools/scene/*`, `src/lib/tools/newsletter/*` (rules and the About pass), `src/lib/archive-api.ts`,
`src/lib/tools/actionable/*`, `src/lib/resources/*`, `src/lib/publication.ts`, `src/lib/gap.ts`, the `_preloads` parser and the archive walk with `fetch` mocked.
**277 tests in 25 files** as of 8 December 2026 (the archive-API shape reader, the newsletter audit's rules and About pass, and `/tool/scene`'s SVG checks, direction picker and Pexels reader joined); there are no component tests, because the DOM adds nothing here and would drag in jsdom for nothing.

**`pnpm eval:actionable` is not a test and must never become one.** It judges twenty
real pages with a real model over the real internet: it costs money and minutes.
That is why it has its own config (`vitest.eval.config.ts`) and its own extension
(`evals/*.eval.ts`) instead of a filename `pnpm test` could one day sweep up.
`EVAL_RUNS=3` judges each page three times and reports the majority — read why
under `/tool/actionable`.

## Tech Stack

- **Framework**: SvelteKit (Svelte 5 with runes)
- **Styling**: Tailwind CSS 4 + DaisyUI, on top of a small custom theme (see Styling)
- **Markdown**: only for the emails (`marked` renders `src/lib/emails/*.md`); pages carry
  their copy as plain strings/HTML
- **Internationalization**: none. Spanish only, copy written where it is used
- **TypeScript**: Strict mode enabled

## Language

**Code is written in English. Copy is written in Spanish.**

- English: file and folder names, route segments, identifiers (types, functions,
  variables, CSS classes) and **code comments**. `describe`/`it` test descriptions count
  as code.
- Spanish: everything a visitor reads — the copy strings inside the page components and
  their `copy.ts` modules, the bodies of `src/lib/emails/*.md`, the strings inside
  `src/lib/courses/*/course.ts`, which is course content that happens to live in a `.ts`
  file. The editorial notes to Damian inside `src/routes/+page.svelte` are Spanish on
  purpose: their reader is Damian, not the next programmer.

Older files still have Spanish comments from before this rule. They are not wrong, just
old — **translate one when you are already editing it for another reason, not as a separate
sweep.** This is a far bigger job than it looks: **39 tracked code files still carry Spanish
comments** (measured August 2026), so the rule describes where the codebase is going, not
where it is. `newsletter.ts`, `rate-limit.ts`, `tools/list.ts`, `og-cards.ts` and `app.css`
were migrated exactly that way while `/author` was built, and
`components/InlineForm.svelte` while the resource pages were rebuilt. The heaviest still to go are
`tools/newsletter/rules.ts` (90 comments), `tools/10-post-types/types.ts` (52),
`tools/newsletter/prompt.ts` (38), `tools/newsletter/report.ts` (33),
`routes/tool/newsletter/+server.ts` (31), `tools/repurpose/formats.ts` (27) and
`server/openai.ts` (25).

A slug can be Spanish when it *is* content: `/course/el-dinero-no-desaparece` is the
course's title, the same way a post slug would be. The route segment around it (`course`,
`tool`, `author`) is English.

## Architecture

### Home Page

The home route (`/`) is a **Swiss poster** since 23 September 2026: a centred mango hero with
the headline and one email field, the tools as rows that each open their own page, the
downloads as covers, a short «who writes» block with the latest issues, and an ink close with
the second email field.

- **The criterion that shapes it is in PRODUCT.md («Site and Newsletter: The Criterion»): the
  newsletter tells the story, the site does the work.** Nothing on the site copies or summarises
  an issue. The home links the three latest issues by title and date, read live from
  Substack's `/api/v1/archive` in `src/routes/+page.server.ts` (2.5 s cap, in-memory cache,
  `s-maxage=900`), shaped by the pure `src/lib/issues.ts`. If Substack doesn't answer, the list
  simply isn't drawn — a slow Substack never makes a slow home.
- **The home carries no tool fields.** Each tool and each download has its own page with its
  own field; on the home a row is a door that says what goes in (`takes` in
  `src/lib/tools/list.ts`, «Metes …») and a download shows a cover (`cover` in
  `src/lib/resources/list.ts`). Three fields on the whole page: the hero, the
  «¿Qué haces a mano cada semana?» block, and the close.
- **All copy is written directly in `src/routes/+page.svelte`.** There used to be a
  `src/lib/content/*.md` system; Damian removed it in August 2026. Don't bring it back.
- There is an editorial notes block at the top of that component addressed to Damian —
  **read it before editing the copy**, it records decisions that look like mistakes otherwise
  (for example: the story says "sin decírselo a mis amigos", never "a nadie", because
  "a nadie" reads as abandoning his wife).
- Each tool page carries its own `const t = {...}` with its strings. Copy shared by two
  files lives in a module: `src/lib/tools/newsletter/copy.ts` (page + emailed report).
- **THE PAGE ASKS TWICE**: the hero for whoever arrives already convinced, the close
  (`id="alta"`) for whoever just read the page. They are never on screen together.
  **Both hand off to Substack's own subscribe page with the address prefilled**
  (`subscribeUrl` in `src/lib/publication.ts`). The close used to be Substack's iframe; it went
  because it put 320px of third-party white box over the ink close, and the signup is the same
  — it is confirmed on Substack either way. THIS IS NAVIGATION, NOT THE API — the API is the
  thing behind Cloudflare that cannot be called and must not be tried again. MEASURED on the
  live publication: `?email=` arrives prefilled in that page's own field, `+` included. If
  Substack ever stops honouring the parameter, the worst case is one retype, which is why it is
  a query string and not a POST. The note under the field names Substack out loud because the
  button leaves this site. `PUBLICATION_EMBED_URL` is still exported and currently unused.
- **`src/lib/publication.ts` holds our own Substack addresses**, and is not
  `server/newsletter.ts` or `server/substack.ts` — those two read OTHER people's
  publications.
- The old self-hosted signup (`SubscribeForm.svelte` → `/api/subscribe` → Resend + welcome
  email) was **removed in August 2026 as unused**; it lives in git history. The tools still
  subscribe addresses into Resend server-side via `subscribe()` in `resend.ts`.
- Substack's subscribe API cannot be called from the server: it sits behind Cloudflare
  and returns a challenge to anything that isn't a real browser. Don't try again.

### Tools

Every tool under `src/routes/tool/*` is reachable by URL; only the ones in
`src/lib/tools/list.ts` show on the home page. Add an object there and it appears.

| Tool | State |
|---|---|
| `archive` | Listed. Downloads **somebody else's** whole archive as a zip. The only tool whose deliverable is a file served in the response, the only one with no free step, and the only one limited to one per address. See below. |
| `actionable` | **Listed as beta** (October 2026). Judges an article, plans a tool, builds it behind a signed link. The generated tools live at `/tool/actionable/<token>`. See below. |
| `10-post-types` | **Live by URL, unlisted** since October 2026. Kept alive because the skill calls it. |
| `repurpose` | Listed. Built on the site theme. |
| `newsletter` | **Listed** since December 2026, as «Audita tu newsletter entera». Audits a whole Substack from what it shows publicly: homepage, About page (judged and rewritten), the latest issues. Absorbed `substack-about`, whose addresses 308 here. See below. |
| Cartel | **Listed, and not in this repo.** A sentence in, an image out. It is its own Next app (`projects/imaginer`, `github.com/sotoplatero/imaginer`) at `cartel.damiansoto.me`, so its `href` in the list is absolute — the only one. Asks for no address. `CommandPalette` navigates to an absolute `href` with `location`, because `goto` refuses another origin. |
| `scene` | **Live by URL, unlisted** (December 2026: Damian keeps it off the home page while the designs are worked on). A sentence in, the sentence composed over a Pexels photo out. Asks for no address. Listing it is one object in `tools/list.ts`. See below. |

`lyra`, `uuid-generator` and `character-counter` were removed; `postcard` in October 2026
(see the note after `/tool/newsletter`); `7-frameworks` and `places-evaluator` the same month.

**The criterion behind the October 2026 cut** (Damian, acting on a brand review): a tool earns
the home page by doing something the visitor's own chat window can't — data they couldn't
gather (`archive`), a verdict with judgement behind it (`actionable`, `newsletter`), or output
verified against its source (`repurpose`). A tool that only asks a model to write, behind an
email gate, argues against the thesis: `10-post-types` came off the home page for that reason
and `7-frameworks` was deleted for it. `places-evaluator` was deleted as off-brand (Google
Places scoring for local businesses, plain DaisyUI). Both are in git history; the beta flag
on a list entry (`beta` in `tools/list.ts`) prints «beta» on its home row.

**Researched, not built.** Reading someone's whole archive to decide what a tool
should be is expensive, so the reading gets written down in `docs/` and nobody redoes
it. `docs/oscar-feito-map.md` inventories Oscar Feito's 27 posts: what the community
actually engages with, the ten hook types and the other enumerable material, the
candidate tool (rewrite the hook of a post that flopped), what was ruled out and why,
and the two arguments against building it at all. Read it before starting that tool.

`10-post-types`, `repurpose` and `newsletter` follow the same shape:
**something in → free preview on screen → full result emailed in exchange for the address.**
The expensive half never reaches the browser.

**`/tool/10-post-types`** takes **a written idea, not a URL** — nothing is fetched. It orders
the idea (topic, audience, angle, proof) and writes that one topic as ten social posts, one
per type in `src/lib/tools/10-post-types/types.ts`. The first (`practico`) is free on screen;
the other nine are emailed. A post type has no steps, so the model returns one `text` per
type.

The input used to be a scraped URL, which required having a site that said something usable.
Text works for someone who doesn't. The trade-off is that it can arrive in two words, so the
server enforces `IDEA_MIN`/`IDEA_MAX` (20–2000 chars, duplicated in the page and named in the
copy file) and the prompt is told to work with little and set `confidence: baja` when it does.
The field is a textarea, so `InlineForm` doesn't fit — `TextareaForm.svelte` is its stacked
sibling, and submits on Ctrl/Cmd+Enter because Enter has to insert a newline.

The ten types are translated and condensed from Neal O'Grady's "The 10 Types of Posts" — a
`hint` says how to write the type, not what it is; don't change one without checking the
source. **The article's example screenshots were read** (they can be: download the image and
open it) and six hints now carry the concrete mechanism from a real post — anaphora plus a
naming line for `observacion`, results-first for `caso`, mock-naive satire for
`contracorriente`. Which post each came from is listed in `types.ts`. The other four kept
their hints because their screenshots are a carousel cover and an infographic: no text
structure to take from a picture.

**The real posts are not copied into `example`.** That field is rendered on the public page,
so pasting them would republish Naval's and Lara Acosta's writing on Damian's site. Structure
goes in the `hint` (a shape belongs to nobody), the `example` stays ours: one per type, all
ten on the same off-topic subject (running a first 10K) so they read as "the same topic, ten
ways", and far enough from any real user's topic that the model copies the form and not the
subject. Each `example` is used twice — as a shape anchor in the prompt and on the locked
cards, so a visitor sees each type's flavour while their own nine stay in the email.

Shares `voice.ts` with the other tools. Lista and Práctico are the only types allowed
line-separated items, and `format.ts` escapes leading markdown so those lines survive the
email shell.

**`/tool/repurpose`** takes an article URL and returns nine short notes, in **two families**
split by the email gate (`src/lib/tools/repurpose/formats.ts`):

- **`articulo`** — `cifra`, `escena`, `caso`, `leccion`, `cita`. What the piece already says,
  re-cut. **Free on screen**, because it is the visitor's own material.
- **`mas-alla`** — `consecuencia`, `objecion`, `limite`, `pregunta`. What the piece opens and
  never closes. **Emailed**, because it is the half the article does not contain.

**The old repertoire was nine ways of saying the thesis and it produced nine paraphrases.**
Measured, August 2026: run on an article carrying 65 businesses for $0.45, a restaurant with
917 reviews and no website, and 36% of Miami plumbers offline, it wrote three notes with no
number, no name and no scene in them. The analysis was excellent and the writing ignored it.

So a note is now **one atom of the article, not one view of the whole**, and that is enforced
rather than requested. Each note returns an **`ancla`**: the exact material it stands on,
copied from the analysis. The server checks three things and treats a failure as a failed
generation, not a delivery (`format.ts`, all pure and tested):

**On the set (all nine):**

- `collidingAnchors` — no two notes stand on the same material, **compared within an anchor
  slot**. Comparing everything against everything failed a good set because the quote note
  stood on «La lista cruda cuesta centavos» and a tension quoted that sentence back: different
  atoms, overlapping words.
- `duplicateNotes` — no two notes SAY the same thing, compared on the text, no slot logic.
  The anchor rules guard the input and a model can satisfy them and still repeat itself:
  measured, `leccion` and `cita` came back byte-identical.

**On each note:**

- `anchorIsKnown` — a literal fragment of the scraped article (exact containment) **or** a
  condensation of something the analysis listed (`sharesMark`: shared figure, shared
  mid-sentence proper name, or four shared consecutive words). Checking only the analysis list
  rejected good sets — the model writes from the whole article, not from the proofs it
  enumerated. Exact containment alone is also wrong: a model condenses.
- `hasRequiredMark` — **only `cifra` (a figure) and `caso` (a proper name).** The rule is
  KEEP THE MARK YOUR MATERIAL HAS: the mark must be in the note, in its anchor, and in the
  article. **If the anchor has none, the requirement is waived** — some articles carry no
  named example at all, and demanding one demands an invention. Measured: an article about a
  method failed every attempt until the waiver existed. Nothing else has a mechanical
  requirement.
- `addsBeyondAnchor` — the note contributes at least six words the anchor didn't have.

**Do not add a general "the note must carry its material" rule. It was tried and removed.**
It fought `addsBeyondAnchor` head-on — carry the material literally enough to pass and you
have added nothing of your own; rewrite it in your words and the carrying is gone — and since
the model cannot see the rule, runs on the same article oscillated between the two failures.
Everything unmeasurable belongs in the `hint`.

**`anchorFailure` has two scopes and mixing them was a bug.** `fresh` is what this call just
wrote and may judge; `all` is the nine, used only for the set-wide rules. The delivery step
writes four but holds nine and no longer has the article text, so re-judging the five free
ones there failed them against a narrower source of truth than the one that approved them.

**The extract step needs `max_output_tokens: 7000`**, not the 3500 it ran on before, and a
**strict JSON schema** (`extractSchema` / `writeSchema`). Asking for `ancla` in prose was not
enough: the model returned valid JSON with the field missing, the set was rejected, and the
retry is what pushed the endpoint past its time limit in production.

The analysis carries **`tensiones`** — what the article sets up and doesn't close — and the
four `mas-alla` notes anchor one each. Without it, "go past the article" is an invitation to
wander.

**Do not reinstate the URL mandate.** The old design required the source link in ≥2 notes,
had a `puerta-articulo` format whose only job was to send readers away, and force-appended
the link (`ensureSourceLinks`) when the model declined. That is optimising against the reader
and the algorithm both: zero-click content (Amanda Natividad, Rand Fishkin) says a
distributed piece stands alone and the click is *additive, not required*, and Meta reported
97.3% of Facebook posts that get views carry no external link. `pieceUsesOnlySourceUrl` stays
— an alien URL is still a bug — and everything else about the link is the model's per-note
call.

**The `mas-alla` notes are labelled as the model's reading** on screen and in the email
(`FAMILY_LABEL` / `FAMILY_NOTE`, read by both so they can't drift). Somebody is about to
publish them under their own name; they have a right to know which four are inference.

The quote note's verbatim quote is verified after extraction. The shared guards live in
`src/lib/tools/quotes.ts`: normalize the haystack with `normalizeQuoteText` before
`verifyQuote`. Markdown escaping is shared in `markdown.ts`.

**`/tool/archive`** takes a publication's address and hands back a zip holding **ONE markdown
file**: a short head, the index of every entry, and the newest bodies one after another.

**It is for reading SOMEBODY ELSE'S newsletter** — the one you want to study, keep, or hand to
a model. Your own archive Substack exports for you, so the first version's copy («tu
newsletter», «todo lo que has publicado») pointed people at a button they already had. The
page says so out loud now, and the ownership line is not a footnote: the head of the file names
the author and says the writing is theirs.

**One file, since 14 August 2026 — it was `LEEME.md` + `indice.csv` + a `posts/` folder.**
Damian collapsed it: what people do with this is hand it to a model, and a folder of 150 files
has to be reassembled first. The CSV went with it, and with the CSV the figures in Excel; the
index is now a line per entry (`buildIndexSection`), marked «solo en el índice» when the body
isn't below. What must NOT go is the honesty the README carried — the real counts, what is
missing and why, and whose writing this is. Those are the head of the file (`buildHead`), and
the caveat list only appears when something really is missing. Bodies keep their own headings,
pushed down two levels so they sit under their post (`demoteHeadings`), and that skips fenced
code, because a shell comment inside one starts with `#`. **The zip stays** for the email: the
attachment rides a request body Vercel cuts at 4.5 MB, and markdown deflates to about a
quarter.

**«Lo que mejor le funcionó» — the verdict on top of the raw material (October 2026).**
`src/lib/tools/archive/analysis.ts`, pure and tested, reads the INDEX alone (likes, comments,
restacks are already in it), so it costs no request and no model call. It appears on screen
the moment `start` returns — the download takes minutes and this part needn't wait — and as a
section of the markdown between the head and the index, with the same words
(`ANALYSIS_COPY`, read by both).

- **Each post is ranked against the median of its own neighbours in time (`WINDOW` posts on
  each side), not against the archive.** Raw «most liked» is a list of the newest posts of
  the biggest year: an old post was written for a fraction of today's audience. The lift
  (×N over its moment) also makes a 20-like newsletter and a 2,000-like one comparable.
- **Out of the ranking:** paid posts (only paying readers can like them, so they always
  sink next to free neighbours), posts younger than `SETTLE_DAYS` (still collecting), imported
  posts (filler dates make a random neighbourhood). `childComments` is not counted: it
  includes the author's own replies.
- **A standout needs ×2 AND 10 interactions above its baseline.** MEASURED: with a ratio
  alone, kloshletter (a daily digest around 5 interactions) got ten «standouts» at 10–14 —
  noise presented as a finding. Now it says «Ningún post se despega», which is the honest
  answer; The Honest Broker's real hits (×6–×22: «The State of the Culture», the Spotify
  piece) are untouched.
- The method sentence is printed ABOVE the list on purpose: a ranking whose rule isn't
  stated is an opinion dressed as a number. The whole section vanishes with the RSS fallback
  (no figures), all-zero figures, or fewer than `MIN_POSTS` dated posts.

**THE BROWSER DRIVES THE DOWNLOAD, and that is the whole architecture.** A body is one
request to `/p/{slug}` (`body_html` arrives empty from the archive; `/api/v1/posts/by-slug/`
302s to the page), so a 1333-post archive is 1333 requests and no serverless function can sit
through it. So the work is cut into batches and **the tab is what accumulates state**: `start`
reads the index once and returns it, `batch` returns a slice of bodies and says how many slugs
it consumed, and `src/routes/tool/archive/+page.svelte` keeps asking until the archive runs
out — then builds the zip itself. There is no store in this project and no cron to drive one,
and this shape needs neither.

Two earlier shapes are recorded here because both looked right:

- **One request that did everything.** It fit the clock and not the archive: the bodies had to
  be capped, and a complete archive was impossible by construction.
- **A free step that showed the index first.** There was nothing to show — the counts of
  somebody else's publication are a receipt, not a sample — so it cost a second request and
  protected nothing. The address is asked for in the first form because that is where the
  price is.

Everything else that is unusual about it:

- **The deliverable is built in the tab**, from `buildExport` + `zip`, both pure and importable
  in the browser. It is also mailed as an attachment afterwards, which is the copy, not the
  delivery — and the delivery is the part that can fail: **a browser only guarantees a download
  when a gesture of the visitor's is behind it**, and this click lands minutes after the last
  one. Chrome's per-site "automatic downloads" permission blocks it silently too. So the blob
  stays alive in `saveHref` (**not** revoked on a timer) and the final screen carries a
  «Guardar el zip» button — a real click on the same file. Don't write copy that asserts the
  download already happened.
- **`batch` is signed, not sessioned.** `signPass`/`verifyPass` in `tokens.ts` bind a pass to
  `slug|email` with a timestamp inside the signature. Without it the expensive half would be
  reachable without ever handing over an address. There is no store, so a signature that
  carries its own claim is the only thing that works across instances.
- **One download per address** (`archiveExport`, a month-long window), checked with
  `remaining()` and only counted with `overLimit()` **after the index has been read**:
  `overLimit` counts every attempt, which is right for a limit of fifteen and cruel for a
  limit of one — a mistyped address would spend somebody's only go.
- **A restack is another person's post** and a podcast body is a player, so `bodyCandidates`
  drops both. The index keeps them.

**`BODY_CAP` is 150 and it is a PRODUCT decision — do not present it as a technical one.**
Two earlier caps (150, then 50) were read off a Substack that the previous measurement had
just hammered: **a drained bucket looks exactly like a small bucket**, and the second reading
shaped the whole tool around a wall that isn't there. From a rested bucket, **200 unique post
pages in a row draw no 429**, and one that does clears in about 31 s. The download stops at 150
and ASKS — «descargar estos 150» or «seguir con los N que faltan» — because MEASURED against
real publications, 150 posts is about the last year: honest-broker.com's newest 150 cover Aug
2025 → Aug 2026 and its actual last year is **147**. A count beats a date window twice over:
bounded cost whatever the publication's rhythm, and immune to the 447 Honest Broker posts dated
in the year 2000. What the date rule was after is information, so `monthsCovered` puts the
covered months on screen and in the README.

**Measured end to end, 12 August 2026, in the browser:** Kloshletter's 167 posts complete in
**74 s including a 40 s pause** when Substack answered 429 mid-way — the pause is the design
working, not a failure. The index walk is 21.5 s for The Honest Broker's 1333 posts, bodies come
at **2.9/s sustained**, and zipping 167 entries takes **137 ms** in Chromium. A batch stops at
`BATCH_DEADLINE_MS` (40 s) and `CHUNK` is 50 rather than "as many as fit", because the count
only moves when a batch returns and a full batch froze it for forty seconds.

**After a 429 the loop comes back SLOWER, and batch size is not the lever.** What Substack
counts is requests per second, so a smaller `CHUNK` only buys more round trips at the same
pace; the only number that changes anything is the wait between post pages. The page starts at
`SPACING_START_MS` (100 ms, the measured 2.9/s), **doubles it on every refusal** up to 800 ms,
never speeds back up within a download, and sends it to the server, which clamps it between
`BODY_SPACING_MS` and `BODY_SPACING_MAX_MS` — a pace that arrives in a request body is bounded
at both ends. Without it, an 84-post publication took two pauses in one download: coming back
at the same rate after a refusal earns the same refusal. The ETA hangs off the current spacing
for the same reason (`BODY_TRIP_MS`), or it promises two minutes and takes six.

**There is no progress bar.** It only moved when a batch returned, so it sat still for
seventeen seconds at a time and read as frozen. While it works, the FORM stays on screen with
its fields disabled and the count inside the submit button — a spinner promises nothing it
can't keep. Only the two states with nothing left to ask for (the cap, the end) replace it.

`src/lib/tools/archive/zip.ts` is a hand-written zip writer — four record types, no zip64, and
it throws rather than writing a silently wrong file. It compresses with `CompressionStream`
('deflate-raw'), a browser global that Node has had since 18, so **one implementation serves
the tab and the tests**; entries that deflate bigger than they started are stored instead.
Verified by extracting with `Expand-Archive` and `unzip`; its test reads the bytes back the way
an extractor does and inflates them with `node:zlib`, a second implementation checking the
first.

`src/lib/tools/archive/html.ts` converts `body_html` to markdown, and it is NOT
`newsletter.ts`'s `toPlainText`: that one flattens a body to count things in it, and nobody
reads the output. This one is the product. Substack's own furniture (subscribe box, share
button, paywall panel) is removed **by walking nested `<div>`s**, because the first `</div>`
is never the right one. Two traps recorded in its tests: matching the outer list first merged
`a` and `b` into `ab`, and the global ` ?\n ?` cleanup ate the indentation of nested items.
MEASURED on three real bodies: the only named entities Substack emits are `&quot;` and
`&amp;`, so `decode` needs no entity table. **Don't blacklist `pencraft`** — newer posts wrap
ordinary paragraphs in it and it empties the body.
**`/tool/actionable`** takes an article URL and turns it into a working tool, in three
steps: **judge → plan → link**. Only generators, v1.

**The judgment is the product; the generation is the easy half.** That framing is the
brief's and it drives everything here: making a tool out of a spec gets easier every
month, so the only defensible part is deciding what to refuse. A product that converts
everything produces garbage. **The refusal is the feature, not the error state**, and
the page is written that way.

**The plan step is not optional and must not be skipped.** Nothing goes from URL to
finished tool: the visitor sees the form we intend to build, with every field's
`cambia` — what changes in the answer when that field changes — and edits or deletes it
before anything exists. A plan nobody can touch is a slot machine with extra clicks, and
whether people edit it is one of the two numbers worth watching (never edited = the step
is theatre; always edited = the interpretation is bad).

**A generated tool is DATA, not code** (`src/lib/tools/actionable/spec.ts`): a form
(`campos`), the procedure in our own words (`reglas`), and the shape of the answer
(`cuantos`, `variedad`). One generic page paints any of them, one endpoint runs them.
Having the model write a page instead would mean storing and serving somebody else's
markup on this domain, and it buys nothing a form and a prompt don't already do.

**There is no database: the link IS the storage.** The spec travels inside the URL,
deflated, base64url, with an HMAC after it (`src/lib/server/actionable-link.ts`). That
is what makes a shared link survive a redeploy, a cold start and a second serverless
instance — none of which the in-memory cache everything else here uses survives.

- **The signature is not decoration.** Without it anyone could write their own spec into
  a URL and run it: our OpenAI key, their prompt. The runtime only executes specs this
  site produced. Secret: `ACTIONABLE_SECRET`, falling back to `UNSUBSCRIBE_SECRET`,
  which is the one already configured in production. **With neither it refuses to build
  a link** — an unsigned link is worse than no link.
- **Deflate is load-bearing, measured.** The first plan built from a live article came to
  ~2.700 characters raw and the build failed with an invisible `server_error`. Deflated
  it is ~1.360.
- **`toFieldId` must not be changed.** Ids are derived from the labels at READ time, so a
  new slug rule silently renames the fields of every tool already shared. The signature
  still checks out; the form just stops matching and a completely filled form comes back
  `incomplete_form`. This was measured by moving a `.trim()` one line.

**The email gate is on the GENERATED tool, not on Actionable.** Judging and building are
free and ungated — a form in front of the judgment would charge for the part that has to
earn trust. The tool the author then shares asks each reader for an address to run, and
that address goes to the list. That is the business case, and it sits where the value
already landed. Nothing is emailed: the results appear on screen, because a generated
tool that made you check your inbox would be used exactly once.

Run limits are keyed by **IP on the free counter**, not by email on the delivery one:
three a day per address would make using the same generated tool twice impossible, and
whether anyone does is the one number the brief calls the real signal.

**The generated tool never reproduces the source's sentences** (`copiesSource`): eight
consecutive words shared with the article is a paste, not a coincidence, and the plan is
regenerated naming the lifted fragment. The brief asks for this from the start rather
than retrofitted, and it also produces better tools — a model that cannot copy has to
have understood.

**Four axes, verified, then arithmetic.** The model never gives a verdict. It defends
`procedimental`, `parametrizable`, `repetido` and `tedioso` one by one, each with a
**verbatim quote checked server-side** against the page (`verifyQuote`, the same lock as
the newsletter audit), and `verdictFor` in `judgment.ts` turns what survived into one of
four outcomes. `otra-forma` — it converts, but into a shape v1 doesn't build — is a
refusal on screen and **the most valuable line in the rejection log**, because it says
which shape to build second. The log is `console.log` in the endpoint, one JSON line per
judgment: there is no store here, and an empty database would have been worse than a grep.

**The two axes that are not votes.** The brief holds all four in tension and counts them;
measured, that let five of twenty through:

- **`tareaDeTrabajo`** — a separate yes/no: is the reader's task work, done on a material
  they make or manage? Paul Graham on what to work on defends all four axes honestly,
  with real quotes, and no axis can see the problem. What sees it is that there is
  nothing to put in. Asked as a narrow question because "be strict" is not a criterion.
- **`procedimental`** is a gate, not a vote. Without a procedure there is nothing to
  convert, and every false positive measured was three agreeable axes carrying a fourth
  with nothing under it.

**What the corpus caught, and none of it was a prompt-wording problem:**

- **The nav menu was eating the budget.** Baremetrics spent its first 900 characters on
  its own product menu and the character cap cut off the end of the article; the model
  answered "the procedure isn't all there" and was right, we hadn't shown it. `scrape.ts`
  now drops `<nav>`, `<footer>` and `<aside>` — **not `<header>`**, which holds the h1 on
  half the web — and this tool reads 18.000 characters, not 6.000.
- **The model translated its quotes.** On an English page the shared `voice.ts` won
  ("todo en español") and every quote came back in beautiful Spanish, failed verification
  at once, and good how-tos were refused. The instruction that fixed it lives in the
  **schema's `description`**, not in the prompt.
- **Property order in the schema is thinking order.** A model fills the JSON front to
  back. `tarea` and `pasos` come before the axes so it has to enumerate the procedure
  before claiming there is one, and `queHace` comes before `forma` — naming what comes
  out of the tool and only then labelling it is what stopped nearly every page from being
  filed as a `guia`, including six pages of copywriting formulas.
- **Both guards leave the model's reason arguing the opposite of the mark**, so an axis we
  overruled carries `descartado` and the page prints the check's line instead of the
  model's. A tool whose pitch is showing its interpretation cannot contradict itself.

**`pnpm eval:actionable` — twenty pages, ten that obviously convert and ten that
obviously don't** (`evals/corpus.ts`, half Spanish and half English on purpose). The
downloads are cached in `evals/.cache` so only the model is paid for on a re-run, and the
full judgment of all twenty lands in `evals/.out/actionable.json`. **Read that file. The
number is not the measure** — a run that sorts 20/20 with reasons nobody would sign is a
failure with a nice score.

**Where the judgment stands, measured 9 August 2026: 20/20 by majority of three passes,
but six of the twenty change their answer between passes.** The API takes no temperature and the
grey pages genuinely wobble — `sirve / sirve / no` on the same cached bytes. So a single
pass is a coin flip reported as a measurement, `EVAL_RUNS=3` exists for that reason, and
**the yes/no is what holds; the shape does not.** Every negative was stable except
Notion's product page. Don't tune anything against a single run.

**The wobbling shape is the argument FOR the plan step, not a bug to chase.** A page
that comes back `generador` on one pass and `checklist` on the next is a page whose
shape is genuinely arguable, and the visitor is a better judge of it than a second model
call would be. It was unlisted for that reason until October 2026 — not because it was
broken, but because whether people accept the plan or fight it was the thing left to find
out. Only traffic answers that, so it is now listed and marked beta.

**One label in the corpus was wrong and got changed; that is allowed and the rule is
written there.** `sive.rs/dj` was filed as "an anecdote with a moral" and the judgment
kept converting it — correctly, because the page says "here's what I do and recommend"
and enumerates ten rules. A label changes when the page isn't what you thought. It never
changes because the judgment disagreed with you. Measuring coverage against a target
until the target is hit is the exact mistake `/tool/newsletter` already made.

**`/tool/scene`** takes a sentence and returns an image DESIGNED for it: the model reads the
text, finds candidate photos on Pexels, LOOKS at them, chooses one and draws the whole piece as
an SVG it writes by hand. Cartel (the other image tool) is typography alone and lives in its own
app; this one is in this repo and its whole point is the photo.

**There are no templates, and that is Damian's decision, not a style.** Three rounds came first
and he rejected all three: one fixed layout, then four (`cartel`/`partido`/`marco`/`bloque`) —
«un desastre» — then a free schema of boxes (a photo box, fields of colour, text blocks) —
«básico y sin arte». **The third is the lesson: a schema of boxes IS a template, one level
down.** Whatever the model decided, every image came out as a photo in a rectangle next to a
block of text, because that was all the schema could say. Don't bring back a layout, a theme, a
list of designs to pick from, or a structured design format.

**The taste rule is also Damian's: a STRONG photo — hard contrast, odd, out of place — and
never a pretty landscape.** Written once (`TASTE` in `src/lib/tools/scene/prompt.ts`), used by
every call.

- **Read → search → design → check → look** (`src/routes/tool/scene/+server.ts`). READ is text
  only (`gpt-6-luna`): the story, the picture that tells it sideways, **one** search, the
  canvas. SEARCH keeps the first six photos of that one Pexels search (it was three searches of
  three; Damian asked for one, for time). DESIGN sends those six as images (640px,
  `detail: low`) to `gpt-6.2-sol` at `effort: medium`, which returns the
  photo it chose, what it sees in it (`mirada`), three conceptually different `opciones`, the
  `idea`, and the SVG. CHECK is `svgProblems`. LOOK runs **only when CHECK found something**
  (Damian chose time over a second look at every design): the SVG is rendered and shown back to
  the model at `effort: low` with the problems, and it redraws it.
- **What the design is about, in Damian's words (8 December 2026): art made with the letters**
  — each letter, alignment, letter and line spacing, shapes, signs, perspective — **and the
  photo is one more element**: the model never GENERATES an image, but the photo can be
  transparent, repeated, deformed, masked, textured. **He was explicit that this is «una guía,
  no un patrón»**: the prompt gives culture, medium and standard and leaves the decisions to
  the model. Two readings of his words already went wrong: one SVG prompt forbade treating the
  photo (every photo came out as a dead rectangle beside the type), and one listed the
  possibilities as a menu. Write possibilities as possibilities.
- **Two designs per ask, in two of FOUR DIRECTIONS** (`DIRECTIONS` in `prompt.ts`): the letter
  is the drawing, the letter inside the photo, full colour and geometry, letters that move.
  There were six; «una idea, un objeto» and «sistema y silencio» came out flat in the test and
  again in the tool, and with two drawn from six 60 % of asks carried one of them, so Damian
  took them out the same day. Damian, 8 December 2026, after a contact sheet of the
  same three texts in all six (a temporary dev route, deleted): «Entra» for all six, and «cada
  generación muestra dos diseños». The two share the reading and the candidate photos and run
  in parallel. `pickDirections`: a new ask takes
  any two, «Otras dos» takes two not on screen. A
  redesign sends back the candidate `photos`, so it never searches again. MEASURED in that
  contact sheet: **a direction changes the look, not the idea** — within one text all six
  chose the same photo and the same conceit, because the idea is settled by the reading and
  the one search before the direction enters. «Idea» and «sistema» came out the flattest.
- **A default in the prompt becomes every design.** Damian, 8 December: «todos los carteles
  generan letras blancas sobre fondo oscuro y la imagen siempre sale recortada». Two lines did
  it: the colour rule said «negro y blanco, más un acento como mucho», and the example of the
  photo element carried `preserveAspectRatio="xMidYMid slice"`, which crops to fill a box. The
  model copied both, every time. The prompt now says the ground is chosen from zero each time
  (paper, a full colour, the photo, or black for a reason), and that `meet` shows the photo
  whole, `slice` crops it and `none` deforms it, none of them the default. «Dark ground, light
  letters by habit» and «the photo in a cropped rectangle beside the text» are on its list of
  template giveaways. Taste still pulls toward dark photos (Damian's rule), so expect some.
- **Composition and movement** are in the prompt as the craft of named designers — the
  diagonal (Lissitzky, Rodchenko, Klutsis), stepped rhythm (Weingart), brutal scale and type
  off the edge (Scher), tight against loose (Lubalin), interval and grid (Müller-Brockmann),
  working emptiness — plus SUPPORTING ELEMENTS (bars, arcs, rules, arrows, marks, giant
  punctuation) that are **drawn as shapes, never written as `<text>`**: every `<text>` counts
  as the visitor's words.
- **The SVG is free**: clip paths and masks, filters (two inks, threshold, grain), blend modes,
  transforms, free paths, the photo as many times as wanted. The prompt forbids only what
  reaches outside the picture or that the renderer can't draw: `<style>`, classes,
  `<foreignObject>`, `<textPath>`, `<tspan>`, other images, other fonts. The photo is
  `<image href="foto">`; the renderer swaps it in. Font attributes inherit from `<g>`, so a word
  set letter by letter does not repeat them on every letter.
- **The prompt names designers to teach the CRAFT, not a look**, and lists what a template
  does, not what a design should be. **A list of moves becomes a menu and a rule can BE the
  template**: the box version's hierarchy rule («the memorable words huge, the rest small»)
  produced six designs out of six as a small mono lead-in plus a huge phrase, on two models.
- **Rendering** (`src/lib/server/scene-render.ts`): resvg (`@resvg/resvg-wasm`) can't be given
  font files in this build, so every `<text>` is laid out with opentype.js
  (`@shuding/opentype.js`, real advance widths, kerning, letter-spacing) and replaced by the
  `<path>` of its glyphs, keeping fill, transform, opacity and blend mode — a line inside a
  `<clipPath>` becomes a path inside it. **Both packages came with `@vercel/og` and were added as
  direct dependencies at the versions the lockfile already had**; the wasm and the TTFs are
  imported `?inline`, which is why `vite.config.ts` has `assetsInclude: ['**/*.wasm']`.
  Outlines also ended the ligature holes satori left («newsletter» with a gap after `tt`).
- **Safety** (`cleanSvg` in `design.ts`): no scripts, styles, handlers or links; an `href` is
  `foto` or one of the drawing's own `#ids`, a `url()` only an `#id`; the canvas size is forced
  to the format's.
- **The visitor's words are never rewritten.** The letters of every `<text>`, read in order
  and without the signature, must be the text's letters, each once (`keepsText`). Capitals are
  a liberty and **spaces don't count**: a design that sets letters one by one draws the gap
  between words as distance. The reviewed SVG is kept if its letters are right and it fits in
  an address, else the first one, else `plainSvg` (photo, ink band, the text that fits) — wrong
  words are never drawn. `svgProblems` also names type under 2.2 % of the width, a line off the
  canvas, **two pieces of text on top of each other**, and **lines that read in the wrong order
  on the picture** (`readingOrder`). The overlap check exists because a «400» landed on «leen»
  and the model's look at its own proof did not see it; the order check because `keepsText`
  reads the `<text>` elements in the document, and a design drew «mejora,» ABOVE «Lo que no se
  mide no» with the elements in the right order. The rule: going down, or right on the same
  row, reads on; going UP only reads on when the line starts right of where the previous one
  ends (a new column, letters that climb). All of it is measured with the real fonts **where
  the line lands on the canvas**: every transform around a `<text>` is composed into one
  matrix (`readTransform`), so `translate` and `scale` are followed and the size checked is the
  size drawn. Turned, skewed or flipped lines, and lines inside a clip path, are skipped.
  MEASURED on the 22 saved designs of 8 December: about half the transforms around type were
  `translate`/`scale` alone (skipping every transformed line left «letra que se mueve» with
  nothing measured), and none of the 22 drew a false alarm.
- **ONE CANVAS: 4:5, 1080×1350** (`SCENE_FORMAT` in the endpoint). Damian took the format
  picker out on 8 December 2026 and asked which shape to start with: 4:5 is the tallest the
  LinkedIn and Instagram feeds show uncropped on a phone. The reading step no longer chooses a
  format either. A format change used to be a whole new design of a minute, which read as «it
  only changes the size». `FORMATS` keeps the other three for the day one comes back.
- **The entry is a wall of real posters, not the tool-page header** (Damian, 8 December
  2026): ink strips of posters above and below a mango band with the headline, the field
  in a chat box (the button inside the field, bottom right: `TextareaForm inset`). No note
  under the field: Damian took it out, Pexels credit included. The posters are REAL outputs of this tool, in `static/scene-wall/` (each
  with a `.webp.json` saying so) and listed in `WALL` in the page; replacing one is a file
  and a line. Never put an invented poster there. The field stays on the first screen at
  every size — that, and the rest of the deviation, is written down in DESIGN.md.
- **The result leaves the 46rem reading column** — two 4:5 images in it came out about 22rem
  wide. Its width is computed in CSS (`--col` in the page): the smaller of half the screen and
  what fits the screen's HEIGHT, so the pair is seen whole without scrolling (measured at
  1440×900-class screens: 556×695 each, buttons ending above the fold). The bar (back link
  left, «Otras dos» right), the two images and their buttons share the same edges. **Copiar
  and Descargar sit UNDER each image**, one control in two halves the image's width; they were
  above it only so they stayed put while the canvas changed height, which no longer happens.
- **The page shows the two SVGs; the PNG is only made on Descargar and Copiar** (Damian,
  8 December: «lo que se muestra en la web es el html»). The endpoint returns `svg` from
  `browserSvg`: the letters already outlined (the same paths the PNG is drawn from, so screen
  and file cannot disagree and the page loads no fonts), the photo as Pexels' own address at
  1600px, and **every id prefixed**, because the SVG goes straight into the page with
  `{@html}` and a model's `id="c"` must not meet one of the page's. It is the server's own
  output after `cleanSvg`, shown only to whoever asked for it. The PNG
  (`/tool/scene/image.png?d=<token>`, about 1 s) runs only when somebody takes the image;
  Copiar hands `ClipboardItem` the fetch as a promise, which keeps the click's gesture alive
  while it renders. The design (format, photo address, SVG) travels sealed in the address
  (`sealDesign`, on the shared `src/lib/server/seal.ts` that `actionable-link.ts` also uses), so
  nothing is stored and a hand-written SVG is refused before anything is fetched; `cleanSvg`
  runs again when it is opened. The photo host is checked twice (`readSealedDesign`,
  `photoDataUri`). **No notes with the images**: Damian took out the story, idea and credit
  notes («eso no te lo pedí»), and before that the photo switcher. **Pexels is credited
  nowhere on the page since 8 December 2026** (the form note went too); its API guidelines
  ask for a visible link to Pexels, so that is an open question for Damian, not a decision.
- **Limits**: `sceneDesign` (30/day per IP — every ask is two designs, each a vision call, two
  when it is looked at again) and
  `sceneImage` (120/day: only downloads and copies render).
- **No email gate**: there is no second half to hold back.
- **`PEXELS_API_KEY`** (free, 200 requests/hour, one per image). Without it the endpoint
  answers `photos_unavailable`. The client is `src/lib/server/pexels.ts`.
- The image's typefaces are its own, not the site's, in `src/lib/fonts/postcard/`: Space
  Grotesk 400/500/700, Instrument Serif 400 and italic, JetBrains Mono 400/500, and since
  8 December (Damian chose «3–4 expressive ones») Anton, Archivo Black, Abril Fatface and
  Permanent Marker — a condensed grotesque, a heavy wide one, a fat Didone, a marker hand. All
  free, from `github.com/google/fonts`, licences in `licenses/`; every Spanish character checked
  in all four. The prompt carries each one's measured widths.
- **resvg's wasm can be started once per process**, so its start-up promise lives on
  `globalThis`: the dev server reloads `scene-render.ts` on every edit while resvg stays loaded,
  and every render after a hot reload failed with «Already initialized» until it did.

**Measured 8 December 2026, looking at every PNG.** SVG prototype, two texts: sol at `low` drew
a good idea timidly (842 output tokens, one text size); sol at `medium` drew real ideas (a red
thread out of the photo and round the last line; the cinema photo cut into a projector beam on
one spectator); `gpt-6.2-astra` was slower (43–47 s), four times the price and no better. With
the look at every proof a whole image took 82–94 s; with the look only on problems and the
seven faces, three texts took **57–69 s**, of which 15–19 s were connect retries on this
machine (read is 4–5 s without them), design 40–52 s, PNG about 1 s. SVGs run 1.4–2.5k
characters; `SVG_MAX` is 16k and the sealed token is capped at 12k so the address stays under
what Vercel accepts. «Otras dos» skips read and search but still designs and looks.

**Measured again the same day, with the whole brief and one search, through the endpoint**:
`medium` took 55–66 s an image (design 36–51 s, read 3–5 s); `low` took **20–49 s**. Low went
in for speed and came back out once two designs ran side by side: its effort varied, some
designs were drawn in 8–12 s as 1.1–1.7k characters of SVG, and Damian called that pair «una
mierda». At `medium` with four directions, three texts at once (six designs in flight) took
72–88 s an ask, designs of 2.1–5k characters, none of them flat. One ask alone is about a
minute, and the page says so.
On
this Windows machine the connection to OpenAI and Pexels sometimes times out: `openai.ts`
tries three times when the request never got there, the photo fetch twice.

**`/tool/newsletter`** audits a whole Substack from what it shows publicly. **Listed since
December 2026**, when it absorbed the About tool (`/tool/substack-about`, which now 308s here,
page and API both, so old skill installs keep working).

**What «complete» means here, and it is enforced, not claimed:**

- **Six areas** (`DIMENSIONS` in `rules.ts`): promesa, acerca, prueba, constancia, contenido,
  conversión. Each prints WHAT IT COVERS beside its count (`dimensionScope` in `copy.ts`), so
  «nada que señalar» says where nothing was found. Keep that scope true to the rules: a scope
  naming something no rule looks at is a lie with a tick next to it.
- **What wasn't judged is said, never shown as clean.** `aboutStatus` is `judged`, `unread` or
  `failed`; when the main model pass fails (`diagnosis: null`) the report says only the
  measured half stands. Measured while building it: with the model down, the first draft
  printed «Acerca de — nada que señalar» for a page nobody had read.
- **What no outside audit can see** (welcome email, opens, subscriber sources, the pinned
  post) is its own section, `blindSpots`. The welcome email is the most-cited surface after
  the About page in the research, so the section says what it should contain.

**The research behind it** (December 2026, 18 sources published on Substack: Mike Thomson's
audit of ten small Substacks, Nate Silver's of the top 25 in US politics, Write • Build •
Scale's live audits, Iván López, Toni Herrera, Veronica Llorca-Smith, Substack's own guides).
It entered three ways, and only where several sources agreed AND it can be judged from outside:

- **Measured rules**, each calibrated on eight live publications before writing it:
  `sin-frecuencia` (8 of 18 sources; Thomson found 6 of 10 never state it; 7 of our 8 do),
  `acerca-vacio`, `sin-foto-autor` (8 of 8 have one), `posts-sin-imagen` (Substack measured ~2×
  likes with a preview image; kloshletter, a daily digest, uses none, hence `leve`).
  **`statesFrequency` must not read a price as a rhythm**: «$6 per month» on honest-broker's
  About silenced the first version.
- **`WHERE_TO_LOOK` in `prompt.ts`: places, not questions.** The open channel gets five zones
  the sources agree on and the explicit right to find nothing in any of them. Not a yes/no per
  item — that was tried and found three of ten real findings.
- **The About pass** (`about.ts`), a second model call in parallel: five fixed criteria (the
  one place a fixed list is right — every cold visitor asks an About page the same five
  questions), a `flojo` criterion must quote the page and the quote is verified like every
  other, and the rewrite goes in the mail. An empty About page is one measured finding, not
  five «falta».

**Measured end to end with the model, 7 December 2026** (sotoplatero, kloshletter,
honest-broker). The first reports were readable and contradicted themselves four ways, each
fixed at its source and pinned by a test:

- **The About page belongs to the About pass alone.** The open channel re-judged it anyway,
  so it cannot file under `acerca` (`OPEN_DIMENSIONS`) and the About text it is shown is left
  out of its haystack, so a quote from it fails the lock.
- **The homepage buttons are Substack's.** A measured finding said so, and an open finding
  in the same report proposed new button text. The guardrail now says it cannot be changed.
- **The rewrite goes in the publication's language, NAMED from `pub.language`.** Told «the
  publication's language» it came back Spanish half the time, because `voice.ts` says «todo
  en español, sin una sola excepción»; naming it (`pasteLanguage`) in the schema description,
  the input and an exception placed AFTER `STYLE` gave 4 of 4. The judgement stays Spanish.
- **`cadencia-irregular` reads the promise first**: telling someone whose About says «Los
  sábados» to «elige un día fijo» is advice they already took.

**Not adopted, on purpose:** SEO fields, titles over 60 characters and the default subscribe
button stay non-defects (only 1–2 sources ask for them, with no data; our calibration says
everyone does them). Welcome-page headline texts are empty in 5 of 5 publications measured.

There is a **reference audit** — a hand-written audit of one real publication against real
data — that the report is measured against. It is **deliberately not in this repo**: it names
a real publication and criticises it, and this repo is public. Ask Damian for it before
reworking the judgement half. Everything durable that came out of it is written down here and
in the comments of `src/lib/tools/newsletter/`, so you are not blocked without it:

- The measure of a finding is **"does this help the person who writes the newsletter — will
  they change something tomorrow?"**, judged by reading, not by counting.
- Using the reference as a checklist to hit is a **mistake that was already made**: the prompt
  got tuned until one specific known finding appeared, which is a hidden questionnaire
  overfitted to a single publication. Don't hint at findings you already know.
- A deliberate operational choice is not a defect. The prompt says so; that instruction came
  from grading someone's mid-migration setup as GRAVE and being wrong.
That file is a hand-written audit of Kloshletter against real data, and it is the target the
report is measured against. It is *not* a checklist to hit: measuring coverage against it
led to overfitting the prompt to one publication, and that mistake is recorded there.

Two halves, deliberately:

- `src/lib/tools/newsletter/rules.ts` holds the **measured** rules — everything countable.
  Deterministic, can't hallucinate a number, and each carries a **written fix** (`propuesta`)
  with the literal Substack settings path. That lives in code and not in the prompt because
  it isn't opinion: a model invents the path.
- The model gets an **open channel**: the full text of the five sampled issues, and no list
  of questions. Unbounded findings, and an empty array is explicitly a valid answer.

**Severities are calibrated against four real publications and the evidence is written in
`rules.ts` — do not raise them without new data.** Notably *not* defects, because everyone
does them: empty SEO fields, titles over 60 characters, the default "Suscribirse" button,
and `showIntroModule: false`.

**Every open finding must carry a verbatim quote, verified server-side** against the same
material the model was given (`verifyQuote`). A finding whose quote isn't found is dropped
whole. This is the only thing keeping the open channel honest — it has already caught a
model synthesis presented as evidence.

**There is no score.** `score()`, `PENALTY` and `impact` were deleted. Two formulas were
tried and both failed for one structural reason: any aggregate over findings gets worse as
discovery improves. Summing gave a 39k-subscriber bestseller **2 out of 100**; averaging
five dimensions passed a publication abandoned 101 days. The report now shows a state
(`roto` / `fugas` / `sano`, from a one-line rule) plus counts. The long version is in
`tally` in `rules.ts`. **Don't reintroduce a number without solving that problem first.**

**Do not add a check for Substack's boilerplate meta description** ("Click to read…, a
Substack publication"). It was tried: all five publications have it, because Substack
appends it to everyone's tagline and it cannot be removed. Flagging it invents a defect
with no possible fix. Instead the report shows it verbatim and says whose it is.

`src/lib/tools/newsletter/report.ts` builds the emailed report as **one loop** over the
findings — it used to be eleven conditional sections, and each could vanish silently. It is
the same document as the screen with the locked half opened, and it deliberately repeats
what was shown free: the email is the only artifact left after the tab closes. Section
labels are read from the same `src/lib/tools/newsletter/copy.ts` the page uses, so they
cannot drift. **No markdown tables** — the email shell doesn't style them and they overflow
at 320px.

`src/lib/server/newsletter.ts` shapes the snapshot: the homepage (meta tags,
`window._preloads` — **142 keys, of which we read a couple of dozen; the header comment says
which and why**) and Substack's undocumented `/api/v1/archive`. The transport underneath it
lives in **`src/lib/server/substack.ts`** (`get` with the SSRF guard, `readBody` with the byte
cap, `decode`, `preloads`, `toOrigin`), shared with `/tool/archive` — the
`_preloads` parsing and the guard are expensive to get right and must not exist
twice. Post bodies need one extra request each: `body_html` comes back empty from the archive
and `/api/v1/posts/by-slug/` 302s to the page. Bodies are fetched in **both** steps — if only
the paid step had them, screen and email would disagree.

**`window._preloads` has had three shapes, and `preloads()` reads all of them.** Current
(measured October 2026): plain JSON inside `<script type="application/json"
id="preloads-json">`, every `<` written as `<`. Before it, an escaped string inside
`JSON.parse("...")`; before that, a bare object. When Substack switched to the first and only
the second was read, every publication came back as "not a Substack" and every post body came
back empty — at once, across every tool that reads Substack. `substack.test.ts` pins all three.
`skill/damiansoto/scripts/archivo.mjs` carries its own copy and needs the same change.

**`/postcard` was removed in October 2026.** It painted four downloadable PNG postcards of a
publication's public history (satori, with its own fonts and a Claude Design handoff). Git
history has the whole thing — `src/lib/authors/{postcard,metrics,copy}.ts`,
`server/author-card.ts`, `author-cache.ts`, `postcard-render.ts` and the TTFs. Its addresses,
and the older `/author/...` ones, are printed on cards already shared, so both catch-alls
(`src/routes/{postcard,author}/[...rest]`) 307 to the home page. What it left behind and is
still in use:

- `src/lib/server/substack-archive.ts` is the one module that walks a publication, now for
  `/tool/archive`. It walks `/api/v1/archive` to exhaustion and falls back to `/feed`.
  **The endpoint changed shape in December 2026**: it now answers `{ posts, nextCursor }`,
  caps `limit` at 25, rejects `offset` with a 400, and pages with `?cursor=`. Every reader
  assumed an array, so the audit, the archive tool, the home's latest issues and the skill's
  `archivo.mjs` all went blind at once without failing loudly. **`readArchivePage` in
  `src/lib/archive-api.ts` reads both shapes and is the only place allowed to**; the walk
  follows the cursor when it comes and the old offset when it doesn't. Under the old shape,
  `offset=0` returned at most 23 posts, hence `offset += received.length`. Measured on the new
  one: honest-broker.com, 1373 posts in 55 pages, no duplicate — twice the requests it used to
  take, which matters for `start`'s 60 s limit and for 429s.
- **Imported archives lie about dates.** **435 of The Honest Broker's 1330 posts are dated
  `2000-01-01`**, and `first_post_date` lies on two of the three reference publications.
  Anything with a shape in time is floored at `created_at`.
- `src/lib/authors/slug.ts` (address → slug → origins to try) and `fixtures.ts` stayed where
  they were because `/tool/archive` and its tests import them.

### The skill (`skill/`, served at `/skill`)

`skill/damiansoto/` is a **Claude Code skill** that carries four of the tools into somebody
else's terminal. It installs with `npx skills add https://damiansoto.me/skill`.

**Three things make that one line work, all of them found by failing, all of them generated by
`skill/build.mjs`:**

1. **A discovery index at `/skill/.well-known/agent-skills/index.json` AND one at the root.**
   The `skills` CLI (vercel-labs/skills) discovers through `.well-known` before it will even
   consider downloading the URL, and **with a URL that carries a path it does NOT fall back to
   the root index** — «Not falling back to the root skills index because that would install
   every skill the host publishes». The root one serves bare `npx skills add
   https://damiansoto.me`. This is also why `/skill` can stay an HTML page for people: the CLI
   never asks for it.
2. **A `digest`, the zip's sha256, which the CLI verifies.** Generated, never hand-written: a
   new zip with the old digest breaks the install for everyone and the error names nothing.
3. **The zip is FLAT — `SKILL.md` at its root.** After the digest check the CLI does
   `files.get("SKILL.md")` on the extracted archive and returns null if it isn't there. With
   everything nested under `damiansoto/` the install failed with a «No matching skills» that
   says nothing about any of this. The cost is that unzipping by hand needs a destination
   folder: `unzip -d ~/.claude/skills/damiansoto`.

**`claude skill add` does not exist** — Claude Code 2.1.268 has `claude plugin`, not
`claude skill`. Installing from a URL is `npx skills add`, or the zip by hand.

**IT DOES NOT REIMPLEMENT THE TOOLS. IT CALLS THEM.** `scripts/damiansoto.mjs` is an HTTP
client of `/tool/repurpose`, `/tool/10-post-types` and `/tool/newsletter` — the same
two-step protocol `src/lib/tools/client.ts` speaks from the browser. **So the email gate stays
exactly where it was**: the free step prints in the terminal, `unlock` takes the address,
subscribes it and mails the other half. The paid half never reaches the terminal, because
`unlock` answers `{ok:true}` and nothing else.

**The first version did the opposite and it was wrong three times over.** It ported the
prompts, the nine note formats, the ten post types and the voice rules into markdown inside
the skill and wrote the notes with the user's own model. It worked, and: it captured no
address at all, which empties the reason the gate exists; it was a second copy of every prompt
with nothing to stop the two drifting; and it redistributed the real posts by Naval Ravikant,
Lara Acosta and Neal O'Grady that six of the ten types anchor on — fed to the model in the
site, never rendered, but a skill is unzipped and opened in an editor. **Don't port a prompt
into the skill.**

- **`/tool/archive` is the one exception, and it is local.** Its work is hundreds of requests
  to Substack and none to the model, so routing it through the server would spend bandwidth
  for nothing and inherit the 150-body cap the web has only because a tab has to stay open.
  `scripts/archivo.mjs` does the whole walk on the user's machine: no address, no cost, and
  `--todo` reaches the full 1.300. Measured against kloshletter (174 posts) and
  honest-broker.com (1345, of which 436 carry imported dates).
- **It is ONE skill with a router `SKILL.md` and one file per job under `reference/`**, not
  five skills. Those files describe the request and response SHAPE, not the content — so
  **changing the body an `unlock` expects breaks the skill silently, with an error that reads
  like the user's fault** (`incomplete_article`).
- **`/skill` asks for no address**, and that is not a hole: the gate is still in each endpoint,
  so a form in front of the download would charge twice for the same thing. That is also what
  keeps it out of `/recursos/`, where every download asks.
- **The zip has no version in its URL**, same reason as `cervantes.zip`. Shipping a version is
  `node --experimental-strip-types skill/build.mjs`; the flag is there because the builder
  imports `src/lib/tools/archive/zip.ts` rather than carrying a second zip writer.
- `DAMIANSOTO_URL` points the client somewhere else. That is how it is tested against
  `localhost:5173`.
- `src/routes/skill/+layout.svelte` exists because outside
  `/tool/` and `/recursos/` a page inherits no shell, and without `ToolShell` its front door reads
  as a different site. Its page also learned that **`.steps` is DaisyUI's** — the class name
  collides and lays the list out in columns — and that `.box-text` clamps to two lines, so it
  is card vocabulary and not body copy.
- **It is not on the home page yet.** It is neither a tool (nothing is pasted in) nor a
  resource by this site's definition (it asks for no address), so which list it belongs in is
  still Damian's call.

### Resources (the downloads)

`/recursos/<slug>` is a **file you take away**, as against a tool, which you use here and
which ends when the tab closes. They are two lists and two sections on the home page —
`src/lib/resources/list.ts` next to `src/lib/tools/list.ts` — because a download mixed in
among the tools reads as a fifth tool that doesn't work. `og-cards.ts` reads both, so a new
resource gets its share card from its own `name` and `blurb`; `toSlug` strips `/recursos/`
as well as `/tool/`, since `/og/[slug].png` can only serve a flat slug.

The segment is Spanish, against the rule that route segments are English (`tool`, `course`,
`author`). **Damian's decision, 8 August 2026**, not a slip.

There is no `capturesEmail` flag on a resource: every one of them asks for an address, which
is what a resource IS here. The page says so **before the field** — «al descargarlo te
suscribes» — not in the confirmation, where it no longer matters. That sentence is
`SUBSCRIBE_NOTE` in the list, shared and not per-resource: the day it reads more gently on
one page than another is the day it stops being true on that page.

**ADDING A LEAD MAGNET IS AN OBJECT IN A FILE, NOT A ROUTE.** Since 2 September 2026 there is
ONE page (`src/routes/recursos/[slug]/+page.svelte`) and ONE endpoint
(`recursos/[slug]/api/+server.ts`), and everything that differs between two downloads is data:
`src/lib/resources/list.ts` for the public half (headline and its `mark`, the lead, `contents`,
the requirement sentence, the meta tags) and `RESOURCE_DELIVERY` in `src/lib/server/resend.ts`
for the two server-only halves (the email template and the filename). The slug is the address,
the lookup key and the share-card key at once.

It was a folder per resource until then — `+page.svelte` (95 lines) plus `api/+server.ts` (58)
— and the two that existed were **byte-identical apart from which sender got called**, which
the second one's own header comment said out loud. Two copies is a coincidence; three would
have been a system nobody designed. `resourceHref()` is the only thing that builds
`/recursos/<slug>`, so the home page, ⌘K and `og-cards.ts` cannot disagree about where a
resource lives.

**Two entries, and forgetting the server one is the only way to half-add a download.** It is
not silent: `hasResourceDelivery(slug)` is checked by the endpoint *before* it accepts an
address, so a visitor gets an error instead of a «va para tu correo» that nothing follows.
`src/lib/resources/list.test.ts` covers the invariants TypeScript can't — a `mark` that is
really a fragment of its `headline` (an edit that breaks it loses the page's only colour,
silently), unique url-safe slugs, a non-empty `contents`, and that every resource still
resolves to a share card.

**`contents` is there because both pages used to go headline → one paragraph → give me your
address**, and the file itself was never described: no format, no contents, nothing. A lead
magnet page that doesn't show the magnet is asking for trust it hasn't earned. **What is
deliberately NOT in the data is the file's weight in KB**: Cervantes' ZIP is overwritten in
place on every new build, so a typed size goes stale silently and nobody finds out.

**`/recursos/cervantes`** delivers Cervantes, a folder that opens in Claude Code, learns one
author's voice from their published newsletter and writes their issues with them. It is
built in a **separate, public repo** (`projects/cervantes`, `github.com/sotoplatero/cervantes`)
and only distributed here.

- **The ZIP is served from that repo's GitHub release, not from `static/`** (November 2026).
  The mail links `releases/latest/download/cervantes.zip` (`CERVANTES_RELEASE_URL` in
  `src/lib/resources/cervantes.ts`), which GitHub resolves to whatever release is marked
  Latest — so **shipping a new build is publishing a release there**, nothing to do in this
  repo. The asset must keep the name `cervantes.zip`. Links mailed before the move point at
  `/cervantes.zip`; `src/routes/cervantes.zip/+server.ts` 302s them to the same place. Still
  no version in any URL: Cervantes carries no version marker by design, so a link mailed
  months ago has to keep giving the latest.
- The repo being public means the email gate on this page is a courtesy, not a lock: anyone
  who finds the repo gets the same zip without an address.
- The endpoint is the gated half of a tool with the tool removed — nothing scraped, no model
  call, nothing on screen. It reuses the `toolDelivery` limits rather than naming its own.
- **`sendResourceEmail` builds the link from the request origin**, and `PUBLIC_SITE_URL`
  only overrides it. The unsubscribe link can trust that variable; this one can't, because a
  broken download link is the entire mail — and the variable is not in the local `.env`, so
  the first test send went out pointing at `/cervantes.zip` with no host in front of it.

**`/recursos/stackpostal`** delivers a **blank project, not the extension**: a `stackpostal/`
folder with `CLAUDE.md`, `LEEME.md` and `docs/`, and not one line of code. The reader opens it
in Claude Code, which builds StackPostal (a Chrome extension that draws their Substack figures
as an image) on their machine. Copy that says «descarga la extensión» or «la postal» is wrong.
Its page has **no contents list**: the lead is a short explanation of how it works, and
`contents` is optional for exactly that case. Under every download's field there is ONE
paragraph: the requirement, then `SUBSCRIBE_NOTE` (which now also says what Objeto Brillante
is; `NEWSLETTER_NOTE` was folded into it).
Built in `projects/stackpostal`; shipping a new version is re-zipping that folder over
`static/stackpostal.zip`, no version in the URL (Cervantes moved to a GitHub release; this one
hasn't).

**On every download page the field is on the first screen** (Damian, October 2026): the
contents list comes after the field, not before it. Measured, before/after, at 8 sizes from
360×740 to 1920×1080 — with the list first, the field landed 76–496px below the fold.

### OpenAI

**All model calls go through `src/lib/server/openai.ts`.** All three tools use it; none has its
own `fetch`. When an external API needs wiring, the client goes in a reusable `$lib/server`
module — not duplicated per endpoint.

It uses **`POST /v1/responses`**, not `chat/completions`. The reason isn't novelty: `text.format`
accepts a **strict JSON schema**, so the model cannot return a shape we didn't expect. With
`json_object` the JSON was valid but the shape wasn't guaranteed, and sections vanished from
reports in silence.

Four things that each cost a 400, documented in the file: the output cap is
`max_output_tokens`; only the default temperature is accepted; the answer is **not** in
`choices[0].message.content` — it's in `output[]`, where reasoning models put a `reasoning`
item first, so you walk the array looking for the `message`; and with `json_object` (no
schema) the word **"json" must appear in `input`**, not in `instructions` — the client appends
it when missing. That last one is a real difference from `chat/completions`, where system and
user shared one `messages` array, and it broke both non-schema tools until it was found by
actually running them.

**Run the tools after touching this file.** Type-checking passes either way; the failures are
all 400s from the API.

**A 401 with a key you just changed in `.env` is probably the OS, not the key.**
`$env/dynamic/private` lets a variable set in the environment win over `.env`, so an old
`OPENAI_API_KEY` set system-wide keeps being sent. The error masks the key but prints its
last four characters: compare them with `.env` before suspecting anything else.

The stale one on this machine ended `Z10A` and sat at the SYSTEM level; it was deleted on
8 December 2026, but a terminal or editor opened before that still carries it until restarted.

**The model is fitted to the job, and never picked from memory.** The existing tools run
`gpt-5.4-mini`, chosen by Damian in July 2026 after benchmarking eight. Since 7 December 2026
his rule is: study OpenAI's current catalogue and use the model that fits what the call has to
do, and say why next to the constant. `/tool/scene` is the first to follow it: `gpt-6-luna` to read
the text (measured against `gpt-5.4-mini`) and `gpt-6.2-sol` with
eyes to design the SVG (`effort: medium`; `low` was tried and its effort varied too much) and to look at its own render (`effort: low`),
measured against sol at low and against `gpt-6.2-astra` (the look only runs when there are
measured problems); the readings are next to `READ_MODEL`
and `DESIGN_MODEL`. The client takes `images` (by URL or a `data:` URL, sent in the same user
message as the input) and `effort` (`reasoning.effort`; set it only with a measurement beside
it).

### Rate limits

**All limits live in `src/lib/server/rate-limit.ts`.** Every endpoint that costs money or
sends mail goes through `overLimit()`. Read the header comment before changing a number:
it explains why the expensive path is keyed by **email** and the free path by IP (an IP is
not a person — offices and mobile networks share them).

The counter is **in memory, so it's per instance**: the real limit is the configured one
times however many instances are warm. It stops real abuse but it is not exact. Making it
exact needs a shared store (Redis/KV) and only the inside of `overLimit` would change.

### Email

Resend sends everything. **There is no cron.**

- The only emails anything sends are the tool deliveries (`tool-*.md`, rendered on demand
  with `renderStandalone`) and they share the private `sendToolEmail` body in `resend.ts`.
- `00-03.md` in the same folder are **drafts for Substack posts, sent by nothing** (00 is
  the welcome email Damian should paste into Substack's settings). The machinery that once
  sent them (`/api/subscribe`, `sendSequenceEmail`) was removed in August 2026 as unused;
  git history has it. Damian exports the Resend contacts and imports them into Substack by
  hand.
- Templates carry `subject:` and `preheader:` in their frontmatter; lines starting with
  `#` there are comments and never ship.
- **`renderStandalone` substitutes variables only in the body, after parsing the
  frontmatter.** Doing it before once injected content into the frontmatter and shipped
  emails with no subject. Don't undo that.
- Model output is escaped before going into email markdown, or a line starting with `#` or
  `-` renders as a heading or a list in the mail client.
- The shell carries a small `<style>` block for what can't be inlined, because `marked`
  generates the HTML from markdown and never passes through it. Gmail honours it; clients
  that don't fall back to default indentation and still read fine.

### Styling

**`DESIGN.md` is the authority and it is rewritten from the built world each time — read it
before touching the home page, `/recursos` or a tool page's shell.** The world since
23 September 2026 is a **Swiss typographic poster**: Schibsted Grotesk (self-hosted, 400/500/
700/900) set very large on a 12-column grid, one committed colour, hairline rows, no cards and
no radius. The worlds before it were a classifieds column, a workshop shadow board and
ruled-stripe paper; don't reach back into any of them.

The theme is in `src/app.css`: `@theme` holds the palette, `@layer components` the vocabulary
tool pages share (`.section`, `.box`, `.box-title`, `.box-text`, `.body-text`, `.muted`,
`.link-quiet`, `.eyebrow`, `.screen-center`, `.meter`, `.chip`, `.poster`, the slider), and the
unlayered rest holds the shell, the frame and the home page's poster classes (`.wide`,
`.grid-12`, `.poster-hero`, `.door`, `.wanted`, `.file`/`.cover`, `.letter-*`,
`.poster-close`).

**The shell:** the home page runs full-bleed bands inside `.wide` (max 1320px); every other
page sits in `.page-column` (46rem), chosen by `isHome` in `+layout.svelte`. `ToolShell`
centres a tool in the height left under the header.

**Rules that look like preferences and are not:**

- **MANGO `#ffc21a` IS A FIELD AND A HIGHLIGHTER, NEVER TEXT ON THE PAPER.** Chosen by Damian
  on 23 September 2026. MEASURED: 1.44:1 on paper. It is the hero's ground, the second line of
  the close on ink (11.28:1), a cover, and a marker stroke behind ink text (the `<mark>` in a
  tool headline, the letter's second sentence). Anything that must be READ on a light ground —
  a hover colour, an arrow — uses `--color-signal-deep` `#7a5800` (5.82:1).
- **SUBSTACK BLUE MEANS «THIS PUTS YOU ON THE LIST», AND ONLY THAT.** It is `#006ae6`, one step
  darker than Substack's `#0076ff`, because MEASURED their blue carries white text at 4.17:1,
  under AA for an 18px label (ours is 4.99:1). `InlineForm` defaults an email field's button to
  blue (`subscribes`), a text field's to ink. **`.btn-primary` is INK site-wide**; a DaisyUI
  button that does subscribe opts back in with `.is-subscribe`. Those overrides are UNLAYERED:
  DaisyUI writes `.btn-primary` into the utilities layer, which beats `@layer components`
  whatever the specificity.
- **EVERY FORM IS THE INK FRAME** (`.frame` > `.frame-field` + `.frame-button`): 4px of ink
  around the field and its button, side by side from 640px, stacked below; `.frame-stack` keeps
  a textarea or a two-field form stacked at every width. `InlineForm`, `TextareaForm`
  and `/tool/archive` use it. A hand-rolled form that looks like the
  shared one behaves like it.
- **A submit button is disabled for being busy, never for being empty.** Fields are `required`
  (and `minlength` on the idea textarea), so the browser blocks the submit and names the field
  in the visitor's own language. `TextareaForm`'s Ctrl/Cmd+Enter goes through `requestSubmit`
  so that validation runs.
- **No kicker above a heading, no 01/02/03 numbering on the home rows.** The heading carries
  its own weight; the rows are not a sequence.
- **Depth:** no shadows on interface surfaces. The only one is an object on a page — the
  download `.cover` — a real offset shadow.
- **Motion: one authored moment, the mark's hover spin** (quintic ease-out; an overshoot on a
  star symmetrical every 90° reads as a wobble), plus one entrance on the hero only. Nothing
  loops. Everything is inside `prefers-reduced-motion: no-preference`, smooth scroll included.
- **Display sizes:** the home headline caps at 8.5rem, a tool headline is
  `clamp(2.5rem, 8.4vw, 4.6rem)`, tracking -0.04em. Reading text stays at `1.125rem` (or
  `1.25rem` inside `.prose`) and notes at `0.875rem`; `text-base`/`text-lg` in markup means a
  class is missing from `app.css`.
- **`--color-muted` is `#6b6862`: 4.96:1 on paper, 5.46:1 on the sheet.** `.muted` carries the
  line under every form that says handing over an address subscribes you. Don't lighten it.

**The tool-page header is one pattern, and every tool uses it.** A `<section
class="screen-center">` wrapping an `<article class="prose prose-xl prose-neutral
max-w-none">` with a real `<h1>` (that is what picks up the display size and the mango marker
on its `<mark>`), **one** lead sentence, then the form, then a `.muted` note under it. If a
second paragraph feels necessary ABOVE the form, it is usually the note under the field.

**A tool that sells itself is a POSTER, like the home (Damian, 21 October 2026).** Visitors
land on a tool from a shared link without ever seeing the home, and a headline plus a field
asked them for an address on a page that had shown them nothing. So the page ASKS TWICE,
like the home, and it is SET like the home — the first pilot sat in the 46rem column with
grey boxes and small headings, and Damian rejected it as «no sigue el mismo diseño que la
landing». The shape:

- **Opt in with `export const load = () => ({ poster: true })` in the tool's `+page.ts`.**
  The root layout then drops `.page-column` (`fullBleed`) and `tool/+layout.svelte` drops
  `ToolShell`, whose vertical centring would float a short state in the middle of paper.
- **The mango hero holds the tool**: `.poster-hero` with `.poster-title.tool-title` (a size
  under the home's, capped at the 6rem display ceiling), the lead, the frame and
  `.poster-note`. No marked phrase there: a mango bar on a mango field is invisible. The
  tool WORKS in the hero too — progress (`.hero-status`, `.hero-stop`, `.hero-error`, all ink
  on mango, never grey) and the cap/done `.box`es take the form's place on the field.
- **Under it, `ToolPitch.svelte` runs home bands**: `.band-title` with a `.marker` phrase
  (`MarkedTitle.svelte`), `.facts` rows (the door's grid, unlinked), the method as the
  letter band, the questions as rows. It shows only before anything has been asked — once
  there is a result, the result is the pitch, in its own band.
- **The ink close asks again with a REAL second form** (`.poster-close`, the home's `#alta`),
  drawn by the same snippet and bound to the same state: one state, two doors. Submitting
  from the close scrolls to the top, where the work shows.
- The data is a `ToolPitch` (`src/lib/tools/pitch.ts`), one per tool beside its code; the
  order is fixed: **a real example first**, then what you take, how it decides (and what it
  refuses), the practical questions, the close. Every band headline carries a `mark` that
  must be a fragment of it (pinned by `pitch.test.ts`).
- **The example is a real run on Damian's own material**, drawn by the same component as a
  visitor's real result. Archive's is Objeto Brillante's index as of 21 October 2026,
  analysed by the same function at render (`src/lib/tools/archive/pitch.ts`), so it cannot
  drift from what the tool does. Never somebody else's writing republished here.
- **It sells the result and the judgement, never the tool as a product**, and it has no
  slot for testimonials, ratings or user counts: none exist and none may be made up.
- `issue` is optional on purpose: a tool with no issue of its own goes without the block
  rather than linking to one that is merely nearby. Archive's is unset until Damian says
  which issue tells its making.
- **Piloted on `/tool/archive`.** The other tools still end at the note under the form.

**Cascade traps, still true:**

- **`.prose` maps `--tw-prose-*` onto the site's tokens in an UNLAYERED block**, or the plugin
  paints its own zinc next to our ink.
- **`.letter-heading` is declared as `.letter-heading, .prose .letter-heading`**: Typography
  wraps its selectors in `:where()`, so both tie at (0,1,0) and the LAYER decides — `@plugin`
  writes into utilities, after `@layer components`. Any class meant to beat `prose` on an
  element inside it needs the compound selector.
- **`app.html`'s font preloads must name the files `app.css` declares** (400 and 900 of
  Schibsted Grotesk). The explanation lives in `app.css`, because a comment in `app.html` is a
  payload that ships on every request. The subset has no arrows and no ✦: both are SVG
  (`Arrow.svelte`, the mark in the layout).

**`src/routes/+error.svelte` is a real surface, not a fallback.** `/recursos` and `/tool` are
both 404s and both are the obvious thing to type after landing on `/recursos/cervantes`. It
reads the same two lists the home does, as doors, so a new tool appears on it on its own. It
does **not** print `page.error.message`, which arrives from the framework in English.

**Every field has an accessible name that is a NAME, never the placeholder.** There is no
visible `<label>` on this site by design; `InlineForm` defaults an email field's name, a text
field passes `fieldLabel`, and hand-rolled forms use a visually hidden `<label>` or
`aria-label`. A detached `<span class="eyebrow">` is not a label.

**`.box-text` clamps to 4 lines under 640px, not 2.** MEASURED at 390px, `line-clamp-2` clipped
six of seven blurbs mid-word; most readers arrive on a phone.

`src/lib/tools/voice.ts` holds the shared writing rules for everything a model writes:
Spanish voice plus the anti-AI rules (vary sentence rhythm, repeat words instead of hunting
synonyms, no triplets, blacklist of ~30 words and ~20 stock phrases). Both tools import it
so their output doesn't sound like two different people.

### There is no i18n, and that was a removal

**Paraglide JS (inlang) was ripped out in August 2026. Don't put it back without a second
language to show for it.** It had been wired through six places for one page's worth of
strings: a Vite plugin generating `src/lib/paraglide/`, `messages/{en,es}.json`,
`project.inlang/`, a `handle` hook whose only job was to fill `%paraglide.lang%` in
`app.html`, a `reroute` hook stripping locale prefixes, and one `import * as m` in
`places-evaluator`. Everything else on the site already carried its copy where it is used.

What the removal bought, beyond one fewer dependency:

- **`pnpm check` went from 1 known error to zero**, and a fresh worktree no longer needs a
  build before `check` can be trusted — the generated folder was gitignored, so a clean
  checkout used to report errors that weren't real.
- **`src/hooks.ts` and `src/hooks.server.ts` are gone entirely.** Neither did anything else.
  If a `handle` hook is ever needed again, it starts from an empty file.
- `app.html` carries `lang="es"` literally. The site is Spanish; the placeholder was the only
  reason that value was ever dynamic. **Nothing in `app.html` explains that, on purpose:** a
  comment in there is not documentation, it is a payload — it shipped in the HTML of every
  page on every request until somebody grepped for it.
- **The dev server stopped reloading itself.** The plugin rewrote its own cache under
  `project.inlang/cache/` seconds after boot, Vite watched those files, and every rewrite
  forced a page reload — which killed anything long-running in the tab, `/tool/archive`'s
  download loop included. That was diagnosed while building it and it is the least obvious
  thing on this list.

### SvelteKit Configuration

- `adapter-auto` (auto-detects the platform)
- Preprocessors: vitePreprocess and mdsvex
- **No hooks.** `src/hooks.ts` and `src/hooks.server.ts` existed only for Paraglide and were
  deleted with it.
- `$lib` maps to `src/lib/`
- `tsconfig.json` sets `types: ["node"]` because `src/lib/server/scrape.ts` uses `node:dns`
  and `node:net` for its SSRF guards

### Security

`src/lib/server/scrape.ts` downloads URLs typed by anyone who visits a tool, so it validates
the target first: only http/https, and it blocks loopback, private ranges, link-local
(`169.254.x`, where cloud metadata lives) and IPv4-mapped IPv6 — revalidating on every
redirect. **Read the comments before touching that file.** `src/lib/server/newsletter.ts`
reuses the same guard.
