# 45. your new life — The Lobster website

Interactive website built from the Figma file **"The Lobster — Concept Presentation" → Section 1**.
Plain HTML + CSS + JavaScript: no build step, no dependencies. Open `index.html` in a browser and it works.

## The story (Figma frames 01–10 → scenes)

| Scene (in `index.html`) | Frames | What happens |
|---|---|---|
| `#login` | 01 Identification · 02 Decoding · 03 Verified | Type any ID, press **VERIFY** or Enter → random letters resolve into VERIFIED → brackets contract → light archive |
| `#folder` | 04 Folder · 05 Evasive button · 06 Message · 07 Letter | Folder tilts in 3D after the cursor, the sheet moves with parallax; SEND TO TRASH jumps away; OPEN MESSAGE slides the sheet up (scrolling is locked until then); scrolling reveals the letter (the folder leaves by mid-way), a pause to read, then a glowing scan line runs down and back up, pulling the dark assessment behind it. Once the letter is open, moving the mouse over the background reveals faint pixel images (`assets/img/pixel-*.png`, positions in `data-images` on `#reveal`). Everything is one reversible scroll timeline: scrolling up plays it backwards, all the way to putting the sheet back into the folder |
| `#assessment` | 08 Initialisation · 09 Questionnaire · 10 Selected | Small brackets expand, question and six options appear one by one; pick up to three (click again to deselect) |

Selected options are kept in `window.lobster.state.preferences` (also saved in sessionStorage) for the next questionnaire stages.

Jump straight to a scene while editing: `index.html#folder` or `index.html#assessment`.

## Files

```
index.html          all scenes (one <section class="scene"> per part of the story)
css/base.css        colours, fonts, the scaling unit, positioning helpers
css/screens.css     layout + states of every scene, phone layout at the bottom
js/app.js           what happens on clicks / swipes and the order of scenes
assets/img/         SVG/PNG exported from Figma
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
- **Avenir Black / Avenir Next Heavy** — used automatically on Mac and iPhone; others see *Nunito Sans* 900 (free, similar).
- **Arbel Hagilda** is replaced by the free Google font *Share Tech Mono*.

## Publishing for free (auto-updates on every push)

**Vercel:** vercel.com → sign in with GitHub → *Add New… → Project* → import `thelobsterweb` →
Framework preset **Other**, leave build settings empty → *Deploy*.

**Netlify:** app.netlify.com → *Add new site → Import an existing project* → GitHub → `thelobsterweb` →
leave *Build command* empty, *Publish directory* `.` → *Deploy*.

Either one gives a free `*.vercel.app` / `*.netlify.app` address and re-publishes automatically after every change on the `main` branch.
