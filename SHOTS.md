# BLACKTIDE — screenshots

How each screenshot was staged. All four are real renders of the game's own
code in headless Chrome (1280×800), staged synchronously at load by
`game/src/shots.js`: each scene starts from a fresh world with `?seed=7`,
steps the sim forward N fixed ticks with scripted inputs, then freezes on
that frame. No editing, no compositing.

Serve first: `node serve.ts` (http://localhost:8080), then for each shot:

| File | Query | What it shows |
|---|---|---|
| 1-cover.jpg | `?shot=cover&seed=7` | COVER — all four judge elements in one frame: the crimson-sailed sloop under sail on the charted sea, the crew & cargo panel on the right, a black-sailed galleon in view, and the dashed gold cannon arc with its fall-point reticle and a ball in flight. |
| 2-broadside.jpg | `?shot=broadside&seed=7` | A broadside landing: blast particles on a damaged galleon (8 HP left), a second ball mid-flight on its dashed arc, crew reassigned to GUNS. |
| 3-chart.jpg | `?shot=chart&seed=7` | Exploration: a palm island (Tortuga), dashed trade route, compass rose, two distant galleons, open sea in every direction. |
| 4-crew.jpg | `?shot=crew&seed=7` | The crew panel at work: full hold (24/24), 185 gold, hull 64/100, crew on GUNS, island close by, arc drawn to a galleon. |

Capture command used (per shot):

```sh
chromium --headless=new --screenshot=screenshots/<n>-<name>.jpg \
  --window-size=1280,800 --virtual-time-budget=9000 \
  'http://localhost:8080/?shot=<name>&seed=7'
```

PNG captures were converted to JPEG quality 80 (all ≈85 KiB, under the
256 KiB cap, 1280×800).
