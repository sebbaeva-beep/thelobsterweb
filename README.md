# 45. your new life — The Lobster website

Interactive website built from the Figma file **"The Lobster — Concept Presentation" → Section 1**.
Plain HTML + CSS + JavaScript: no build step, no dependencies. Open `index.html` in a browser and it works.

## The story (Figma frames → scenes)

| Scene (in `index.html`) | Figma frames | What happens |
|---|---|---|
| `#login` | MacBook Pro 16" – 6, 8, 14 | Type an ID, press **VERIFY**: letters scramble, then **VERIFIED** |
| `#folder` | 12, 15, 16, 17 | "send to trash" runs away; **open message** pulls the sheet out; click/swipe the sheet to open the letter; arrow ↓ continues |
| `#assessment` | 19, 20, 21 | "WHAT DEFINES YOUR FUTURE": pick three options, each gets a glowing dashed line |

Jump straight to a scene while editing: `index.html#folder` or `index.html#assessment`.

## Files

```
index.html          all scenes (one <section class="scene"> per part of the story)
css/base.css        colours, fonts, the scaling unit, positioning helpers
css/screens.css     layout + states of every scene, phone layout at the bottom
js/app.js           what happens on clicks / swipes and the order of scenes
assets/img/         SVG/PNG exported from Figma
assets/fonts/       put licensed font files here (see below)
```

### How sizes work
Everything is drawn on the Figma 1728 × 1117 grid. `--u` is "one Figma pixel", scaled to fit the window,
so a 30 px Figma text is `font-size: calc(30 * var(--u))`. Positions can be copied straight from Figma:

```html
<p class="pos" style="--x:683; --y:497">text</p>      <!-- top-left at Figma x/y -->
<p class="pos-r" style="--r:1007; --y:497">text</p>   <!-- right edge at Figma x -->
```

Phones (narrow screens) use a 900-px-wide grid instead; their overrides are at the end of `css/screens.css`.

### Adding a new Figma frame
1. Copy a `<section class="scene …">` block in `index.html`, give it a new `id`.
2. Add its styles to `css/screens.css` (or a new CSS file linked in `index.html`).
3. Register it in `js/app.js` (`scenes = { … }`) and call `show("your-id")` from the previous scene.
For a completely separate page, copy `index.html` to e.g. `about.html` — it can reuse the same CSS.

### Fonts
- **Avenir Black / Avenir Next Heavy** — used automatically on Mac and iPhone; others see *Nunito Sans* (free, similar).
- **Arbel Hagilda** — save the licensed web font as `assets/fonts/ArbelHagilda-Regular.woff2` and it is used everywhere.
  Until then visitors who don't have it installed see *Share Tech Mono*.

## Publishing for free (auto-updates on every push)

**Vercel:** vercel.com → sign in with GitHub → *Add New… → Project* → import `thelobsterweb` →
Framework preset **Other**, leave build settings empty → *Deploy*.

**Netlify:** app.netlify.com → *Add new site → Import an existing project* → GitHub → `thelobsterweb` →
leave *Build command* empty, *Publish directory* `.` → *Deploy*.

Either one gives a free `*.vercel.app` / `*.netlify.app` address and re-publishes automatically after every change on the `main` branch.
