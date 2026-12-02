# Drift

**A browser digest that's worth opening.** Only the headlines worth your time
for each topic you follow — as many as clear the bar, none if none do — behind
one icon in your toolbar. No feed to scroll, no inbox
to clear, no tab to keep open.

A Chrome extension (Manifest V3), no build step, no dependencies, no backend.

> _Screenshot goes here — popup open over a real page._

---

## Why it exists

Most readers sort by timestamp and show you whatever landed most recently.
That's how a design feed leads with a desktop-wallpaper roundup, and how a
week-old article ends up wearing a "new" badge.

The bet behind Drift is that **mediocre content is worse than no content** — a
digest that's reliably unremarkable stops getting opened within a week, and you
don't get that habit back. So most of the work here went into what *doesn't*
reach you.

## What that meant in practice

**Recency is not relevance.** Items older than two days are dropped rather than
used as filler. "New" means published in the last 24 hours, read off the
article itself rather than its position in the list — so a slow topic's lead
story never claims to be fresh when it isn't.

**Agreement is a signal.** When two independent outlets cover the same story,
Drift merges them and ranks the result above single-source items. Getting this
working was the interesting part: plain word overlap can't separate "the same
story" from "both about the NFL", because both share words. Weighting each word
by how rare it is in the batch fixes it — two outlets covering one event share
proper nouns like *Jagex* or *Nemotron*, while unrelated pieces in a topic share
its common vocabulary. Measured against a day of live feeds, the unweighted
version merged **zero** pairs; it was dead code that looked like a feature.

**Things you depend on rot quietly.** Drift reads 92 feeds it doesn't control.
ESPN started answering HTTP 202 with an empty body — a success code carrying
nothing — and the Sports tab lost a source for nine days without a word. That
status also passed every "did it work" check, so the empty result overwrote the
cached copy, destroying the fallback meant for exactly this. Feeds now carry a
health record, back off when they keep failing, recover on their own, and are
listed in settings when they stop answering.

**Agreement alone selects for the generic.** Ranking on how many outlets carry
a story sounds like a quality signal, and half of it is — but a story everyone
ran is the one nobody owns. Measured live, the New York Times filed 22 world
stories in a day and not one was corroborated, so the ranking buried all of
them beneath a celebrity death that two outlets happened to carry. Drift now
weights agreement by *whose* agreement it is, and credits an outlet for its
own front-page judgement.

**Where you put a topic is a statement about it.** Dragging topics into your
own order doesn't just rearrange tabs — it tells Trending how much each one is
worth. Measured on one day's feeds, moving sports from first to last took it
from two of the six Trending slots to one, without touching any other signal.

**Trending isn't limited to your topics.** It is the best of what you follow
plus the front pages of a few major outlets, so a story the whole press is on
appears even if you don't follow its topic. Those outlets feed Trending and
nothing else, and the setting is switchable.

**It notices what you read.** A story you opened comes back marked "Update" when
the story moves on, rather than vanishing because you'd already read about it.
"Developing" marks a story outlets are still filing on right now. It learns
which outlets you tend to open and lets them lead a little more often — it only
reorders stories that already made the cut. All of it stays on the device, is
shown back to you in Settings, and can be erased. Optional alerts fire for the
very biggest stories only: at most one a day, never overnight, off by default.

**A quiet day is a real answer.** There's no quota. A story has to clear a
quality bar to be shown; a busy topic shows up to eight, a slow one may show
none, and says so plainly instead of padding. Nothing beats mid.

**It remembers you.** Stories you opened drop out. Stories shown repeatedly and
ignored fall behind newer ones. Clustering runs across all your topics at once,
so a story that's both AI news and startup news appears once, not twice.

## Privacy as an architecture decision, not a policy page

Installing Drift requests **no permissions at all**. Access to a publisher is
requested when you pick a topic that uses it, and the optional floating bubble
— the only part that touches page content — is registered at runtime via
`scripting.registerContentScripts` only if you turn it on.

The first version declared a content script matching `<all_urls>`, which makes
Chrome show *"Read and change all your data on all the websites you visit"* —
the scariest prompt it has, for a product that just reads RSS. Moving every host
to `optional_host_permissions` removed it entirely.

There's no account, no server, and no analytics. Publisher logos are bundled in
the extension; story photos load from the publisher that ran the story, with no
referrer, and can be switched off. They are never loaded in the floating bubble:
it lives inside other people's pages, and a page can list every image loaded
into it — a photo there would tell each site you visit what you read. Reading
history never leaves the device. [Full policy](store/PRIVACY.md).

## A constraint worth knowing about

MV3 service workers have no DOM, so `DOMParser` doesn't exist there — which is
inconvenient when your whole job is parsing XML. Rather than bundle a library or
stand up an offscreen document, `background.js` contains a small hand-rolled
RSS/Atom reader handling both formats, CDATA and numeric entities. Verified
against live feeds: 25 items, zero malformed, no leftover markup.

## Running it

```
1. chrome://extensions  →  Developer mode on
2. Load unpacked  →  select this folder
3. Click the Drift icon, pick your topics
```

## Layout

```
background.js     service worker: fetch → parse → rank → cache
shared/data.js    topics, feeds, and helpers shared by every surface
popup/            the toolbar popup — the default surface
daily/            full-page digest for the once-a-day check-in
content/          optional floating bubble, registered only if enabled
options/          topic picker, display mode, settings
store/            privacy policy and Web Store listing copy
```

[NOTES.md](NOTES.md) has the architecture in more depth, including storage keys
and an honest list of known gaps. [LAUNCH.md](LAUNCH.md) tracks what's left
before a store submission.

## Status

Working prototype, running against 35 live RSS feeds across 10 topics. Not yet
on the Chrome Web Store.
