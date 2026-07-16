# betterjoshua

A private daily diary for tracking sleep, health & exercise, mood, habits
and activities — with a colour-score calendar and a progress view with
photos. Plain HTML/CSS/JS, no build step, deploys straight to Netlify
from GitHub.

## Files

```
index.html      Today's entry — the daily diary form (default page)
calendar.html   Colour-score calendar (month grid)
progress.html   Stats, a mood/sleep trend chart, and the photo timeline
settings.html   Manage your habit list + export/import/clear data
style.css       All styling. Section 1 at the top ("DESIGN TOKENS") is
                where colours/fonts/spacing live — change values there
                and the whole site updates.
app.js          All data storage + scoring logic, shared by every page.
                Read the comment block at the top first.
netlify.toml    Tells Netlify this is a static site with nothing to build.
```

## How data is stored

There's no backend or database — everything is saved in the browser's
**localStorage**, which means:

- Data is private to this browser/device. It will NOT sync between your
  phone and laptop by itself.
- Clearing your browser data (or using a private/incognito window) will
  erase it.
- **Use Settings → Export data** to download a `.json` backup regularly.
  Settings → Import data restores from that file (also how you'd move
  data to a new device/browser).

If you later want entries to sync across devices, that means adding a
real backend (e.g. a small database + login) — everything currently
reads/writes through the functions in `app.js`, so that change would
mostly happen there rather than across every page.

## Making common edits

**Change the colours or fonts** → `style.css`, section 1 at the top.
Everything else references these variables, so one edit updates the
whole site.

**Change the default habit list** → `app.js`, `CONFIG.defaultHabits`
near the top. (Once you've used the site, your actual list is whatever
you've set on the Settings page — this default only applies before
you've customised anything.)

**Change how the colour score is calculated** → `app.js`,
`CONFIG.scoreWeights` (how much mood/habits/sleep/exercise each count)
and the `computeScore()` function just below it.

**Add a new field to the daily entry** (e.g. weight, water intake):
1. Add it to `blankEntry()` in `app.js`.
2. Add an input for it in `index.html`, inside whichever `<section class="card">` makes sense.
3. In the `<script>` at the bottom of `index.html`, read/write it in
   `loadDateIntoForm()` and `saveFormIntoEntry()` — copy the pattern
   used for an existing similar field (e.g. `sleepHours`).

**Add a whole new page**: copy `progress.html` as a starting point (it
has the sidebar/topbar shell), rename it, then add a matching
`<li><a href="yourpage.html" data-nav="yourpage">...</a></li>` to the
sidebar **on every page**, including the new one, with a matching
`data-page="yourpage"` on its `<body>`.

## Deploying (Netlify + GitHub)

1. Push this folder to a GitHub repo (root of the repo, or a subfolder —
   just point Netlify's "Base directory" at wherever these files live).
2. In Netlify: **Add new site → Import an existing project → GitHub**,
   pick the repo.
3. Build settings: leave the build command empty and set publish
   directory to `.` (or the subfolder if you used one) — `netlify.toml`
   already has this set, so the defaults should just work.
4. Deploy. Every push to your main branch auto-deploys.

Because everyone's data lives in their own browser (not on Netlify),
this works for a single person using it on their own device(s) with no
extra setup. If you want it password-protected so nobody else can
stumble onto it, Netlify's free tier includes basic **password
protection** under Site settings → Access control.

## Known limitations (worth knowing before you rely on it)

- **Storage limit**: localStorage typically caps around 5–10MB per
  site. Photos are auto-resized on upload (see `resizeImageFile()` in
  `index.html`) to keep this manageable, but a couple of years of daily
  photos could still get close to the ceiling eventually. Export/trim
  old photos if you notice saves failing.
- **No sync/login**: by design, for simplicity — see "How data is
  stored" above.
- **No undo** on Settings → Clear all data, beyond restoring your last
  export.

## What to try first

Open `index.html`, fill in a few days (backdate using the date picker),
then check `calendar.html` to see the colour-score stamps appear, and
`progress.html` for the trend chart and photo timeline.
