# Loh Qian Kai Portfolio

Static portfolio website built for GitHub Pages using the content and images from `https://qkloh25.github.io/`.

## Files

- `index.html` - page structure and portfolio content
- `fyp.html`, `eeg-analysis.html`, `shopee-code-league.html`, `ros-navigation.html` - local case-study pages copied from the original article content and restyled for this site
- `career-timeline.html` - separate animated career timeline concept page; not linked into the main homepage yet
- `assets/styles.css` - responsive styling
- `assets/timeline.css`, `assets/timeline.js` - styling and scroll animation for the timeline concept
- `assets/main.js` - project filters and keyboard-accessible image galleries
- `assets/scan.js` - interactive knight, scan animation and two-step tour
- `assets/images/` - local project images

Open `index.html` directly or serve the folder with any static web server.

The pages link to `styles.css`, `scan.js` and `main.js` with a version, such as
`?v=20261223-4`. Change it in every page whenever you publish an edit to one of these
files, so returning visitors don't get a new page with an old saved stylesheet.

## Knight demonstration

The scan plays once, when most of the knight has scrolled into view. The stripes
shift through one round, then a beam crosses the knight and the points drop into
place behind it. Then the height bands fill in from the farthest to the nearest.
**Replay** runs it again. Drag the knight or the slider to
compare the solid surface and height map.
Select **How the scan works** and then **Project light** to scan the whole
knight. Afterwards, select an angle to hold the stripes at that shift, and select
it again to return to the map. With reduced motion turned on, the finished
views appear without the animation.

The height bands are drawn in `index.html` (`.relief`). They and the
`assets/images/knight*.webp` files are registered views of an
illustrative model. The knight is a simulation, separate from the professional
results on the page. Keep the artwork aligned in the same square frame.
The four quadrants of `knight-fringes.webp` store cosine and sine combinations
of a pattern calculated from the surface depth. The canvas combines them
with time-dependent weights to shift the projected phase without moving the
model. Edit `shiftMs`, `sweepMs`, `settleMs` and `bandMs` in `assets/scan.js` to adjust the
speed of the stripes, the beam, the points and the height bands. The page no longer
uses `knight-points.webp`, the earlier blue points.
