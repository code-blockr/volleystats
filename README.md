<div align="center">

<img src="drafts/icons/volleyball.png" width="112" alt="VolleyStats logo: a blue, white and yellow volleyball">

# VolleyStats

**A volleyball stat tracker for your phone. Tap what happened, see what needs work.**

![Web app](https://img.shields.io/badge/web%20app-any%20phone-2346C8) ![JavaScript](https://img.shields.io/badge/JavaScript-no%20frameworks-2346C8) ![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages%20%2B%20D1-2346C8)

<img src="docs/home.webp" width="205" alt="Home: a score for each of five skills, with a line marking strong"> <img src="docs/log.webp" width="205" alt="Logging a game: one big button for each result, grouped by skill"> <img src="docs/spot.webp" width="205" alt="Logging where a kill landed by tapping a spot on the court"> <img src="docs/heat-map.webp" width="205" alt="The heat map in dark mode, showing where attacks scored and where errors went">

<sub>The new look, still a work in progress.</sub>

</div>

A volleyball stat tracker for logging my own games and going over film after. I wanted something I could pull up on my phone at a match
without having to fight Excel (macros are annoying to use without an Office sub so). You tap a button every time you touch the ball, and it
works out how you're doing and what needs work.

It's built for more than one person, so my friends can log their own sessions from the same app. No frameworks since I'm not really familiar
with React, just plain HTML, CSS and JavaScript.

---

## Features

- **Tap to log.** One big button for each result. If you fat-finger one, undo steps back through all of them, not just the last.
- **Track what you want.** Just attacking, attacking and blocking, or the full game with digs and passes.
- **Standard or Detail.** Standard has fewer buttons so you can keep up with a live game. Detail has the full breakdown for when you're watching film (thanks Kobe).
- **Set by set.** Every set gets its own numbers, plus a game total.
- **Charts.** One for each skill once you have two sessions, since a single point doesn't tell you anything about a trend.
- **Explains itself.** Tap the ⓘ next to a score and it tells you how it got there.
- **History.** Sort your sessions, find one by date, then edit it, add notes or delete it.
- **Doesn't lose your stuff.** If you close the tab halfway through a session, it's still there when you come back.
- **More than one player.** Everyone has their own sessions. Switch in the top right.

---

## The new look

This is what the screenshots are. It's in [`drafts/`](drafts) and it's still a preview, so nothing you tap in there gets saved yet. What's coming with it:

- **Serves.** Aces, in play and errors.
- **Heat map.** Tap where each attack went and see where you actually score. You can go back and add spots to an old session after watching the tape. The server can already save these, the live screens just can't enter them yet.
- **Pick your skills.** Any mix of attacks, blocks, digs, passes and serves, instead of three set modes.
- **Light and dark mode.** Follows your phone, or you can pick.
- **Search.** By team name or month.

---

## Privacy

No ads and no tracking. Everything you log sits in the Cloudflare database of whoever is running the app.

There's one password for everybody though, and anyone who has it can see and change everyone's stats. It's for friends, so that's fine for now,
but don't put anything in the notes you wouldn't say in the group chat.

Fonts load from Google and Chart.js loads from jsDelivr, so those two can see your IP address like on most websites.

---

## Run it yourself

You'll need [Node.js](https://nodejs.org) and [Wrangler](https://developers.cloudflare.com/workers/wrangler/install-and-update/), which is
Cloudflare's command line tool. No Cloudflare account needed if you're only running it on your own computer.

**1. Get the code**

Clone or download this repo.

**2. Pick a password**

Make a file called `.dev.vars` in the main folder. Git ignores it.
```
APP_PASSWORD=pick-something
```

**3. Set up the database**

The second line adds a sample season so you have something to look at. Skip it if you want to start empty.
```bash
wrangler d1 execute volleystats-db --local --file=schema.sql
wrangler d1 execute volleystats-db --local --file=seed.sql
```

**4. Run it**
```bash
wrangler pages dev
```
Open the address it gives you and type in your password.

If you only want to see the new look, open `drafts/fresh.html` in your browser. No setup.

---

## Put it online

You'll need a Cloudflare account, the free one is fine.

**1. Create the database**
```bash
wrangler d1 create volleystats-db
```
Drop the database ID it gives you into `wrangler.toml`, then add the tables:
```bash
wrangler d1 execute volleystats-db --remote --file=schema.sql
```

**2. Create the site and set the password**
```bash
wrangler pages project create volleystats --production-branch main
wrangler pages secret put APP_PASSWORD --project-name volleystats
```

**3. Deploy**
```bash
wrangler pages deploy public --project-name volleystats --branch main
```

**Already have it online?** Run the `schema.sql` line again before you deploy. It only adds tables that are missing, so your data is safe. If you
skip it, the new `spots` table won't be there and your sessions won't load.

---

## Notes

- Attack efficiency is `(kills + blocks that scored - errors) / attacks`. 30% and up is strong. It can go negative if you're having a rough night.
- A good pass is a 3 or a 4, since both give your setter real options. I'm not only counting 4s because I'm only human and passing is hard man.
- The scoring is my own take and might change.
- Pushing to GitHub doesn't deploy anything, you have to run the deploy command.

---

## Project structure

| File | What's in it |
|---|---|
| `public/app.js` | Every screen, the charts and the scoring |
| `public/data.js` | The only file that talks to the server |
| `public/style.css` | All the styles |
| `functions/api/[[route]].js` | The server. Checks the password, then reads and saves |
| `schema.sql` | Database tables |
| `seed.sql` | The sample season |
| `drafts/` | The new look. `fresh.html` is the one that won, the rest are the ones that didn't |

If you want the long version, [how it works](docs/how-it-works.md) goes through every screen, the database, the API and why I did things the way I did.

---

## #TODO

- Move the new look into the real app
- Export to CSV and import from CSV
- Per-user stats comparison view
- Date range filter on History (right now it's exact-date only)
- Per-set efficiency chart (not just per-session)
- Update live preview at the bottom of log session window to be conscious of stat mode

---

## Credits

- Logo: [Volleyball net icons created by surang - Flaticon](https://www.flaticon.com/free-icons/volleyball-net)
- Charts: [Chart.js](https://www.chartjs.org)
- Fonts in the new look: Anybody and Atkinson Hyperlegible Next, both under the [Open Font License](drafts/fonts/OFL-anybody.txt)

The sessions in the screenshots are made up. I wish I passed like that.
