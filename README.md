# <img src="drafts/icons/volleyball.png" width="44" align="top" alt=""> VolleyStats

**A volleyball stat tracker for your phone. Tap what happened, see what needs work.**

![Web app](https://img.shields.io/badge/web%20app-any%20phone-2346C8) ![JavaScript](https://img.shields.io/badge/JavaScript-no%20frameworks-2346C8) ![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages%20%2B%20D1-2346C8)

<img src="docs/home.webp" width="205" alt="Home: a score for each of five skills, with a line marking strong"> <img src="docs/log.webp" width="205" alt="Logging a game: one big button for each result, grouped by skill"> <img src="docs/spot.webp" width="205" alt="Logging where a kill landed by tapping a spot on the court"> <img src="docs/heat-map.webp" width="205" alt="The heat map in dark mode, showing where attacks scored and where errors went">

<img src="docs/desktop-log.webp" width="415" alt="Logging on a computer: every button on one screen, with the court underneath showing where attacks landed"> <img src="docs/desktop-history.webp" width="415" alt="History on a computer in dark mode, with one session open to show each set and all five scores">

A volleyball stat tracker for logging my own games and going over film after. I wanted something I could pull up on my phone at a match
without having to fight Excel (macros are annoying to use without an Office sub so). You tap a button every time you touch the ball, and it
works out how you're doing and what needs work.

It's built for more than one person, so my friends can log their own sessions from the same app. No frameworks since I'm not really familiar
with React, just plain HTML, CSS and JavaScript.

---

## Features

- **Tap to log.** One big button for each result. If you fat-finger one, undo steps back through all of them, not just the last.
- **Track what you want.** Any mix of attacks, blocks, digs, passes and serves.
- **Simple or Detailed.** Simple is just the result of each ball, so you can keep up with a live game. Detailed has the full breakdown for when you're watching film (thanks Kobe).
- **Heat map.** Tap where each attack went and see where you actually score, and where your errors go. It's optional, and you can go back and add spots to an old session after watching the tape.
- **A score for each skill.** See how close you are to strong. Tap one and it tells you how it adds up, plus your last three scores.
- **Set by set.** Every set gets its own numbers, and the scores add up all of them.
- **Picks up where you left off.** Leave halfway through a game and it's waiting for you under Log.
- **History.** Search by team name or month, sort by newest, oldest or best score, then edit a session, add notes or delete it.
- **More than one player.** Everyone has their own sessions. Tap the person icon in the top right to switch or add someone.
- **Light and dark mode.** Follows your phone, or you can pick.

---

## Privacy

No ads and no tracking. Everything you log sits in the Cloudflare database of whoever is running the app.

There's one password for everybody though, and anyone who has it can see and change everyone's stats and notes. It's for friends, so that's
fine for now.

Fonts load from Google and Chart.js loads from jsDelivr, so those two can see your IP address like on most websites.

---

## Put it online

You'll need a Cloudflare account (the free one is fine) and [Wrangler](https://developers.cloudflare.com/workers/wrangler/install-and-update/), which is
Cloudflare's command line tool.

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

- Attack efficiency is `(kills + blocks that scored - errors) / attacks`. 30% and up is strong. It can go negative.
- A good pass is Perfect or Good, since both give your setter real options. I'm not only counting the perfect ones because I'm only human and passing is hard man.
- The scoring is my own take and might change.
- Pushing to GitHub doesn't deploy anything, you have to run the deploy command.

---

## Project structure

| File | What's in it |
|---|---|
| `public/app.js` | The screens, charts and scoring that are live now |
| `public/data.js` | The only file that talks to the server |
| `public/style.css` | The styles that go with it |
| `functions/api/[[route]].js` | The server. Checks the password, then reads and saves |
| `schema.sql` | Database tables |
| `seed.sql` | The sample season |
| `drafts/` | The v1.0 screens. Open `fresh.html` to try them with a sample season |

If you want the long version, [how it works](docs/how-it-works.md) goes through every screen, the database, the API and why I did things the way I did.

---

## #TODO

- Connect the v1.0 screens in `drafts/` to the database and make them the live app
- Export to CSV and import from CSV
- Per-user stats comparison view
- Date range filter on History (right now it's exact-date only)
- Per-set efficiency chart (not just per-session)
- Update live preview at the bottom of log session window to be conscious of stat mode

---

## Credits

- Logo: [Volleyball net icons created by surang - Flaticon](https://www.flaticon.com/free-icons/volleyball-net)
- Charts: [Chart.js](https://www.chartjs.org)
- Fonts: Anybody and Atkinson Hyperlegible Next, both under the [Open Font License](drafts/fonts/OFL-anybody.txt)

The sessions in the screenshots are made up.
