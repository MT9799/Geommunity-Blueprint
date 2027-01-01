# Geommunity Blueprint

[中文](../README.md) | [English](#)

A geometry-construction playground you can use right in the browser: solve bundled levels, draw freely on the board, create your own problems, and let the built-in solver work out a construction for you. No dependencies, no installation — **just open the page**.

> Live site: <https://mt9799.github.io/Geommunity-Blueprint/>

## Four entry points

| Entry point | What it is for |
| --- | --- |
| **Board** | Free drawing with every tool unlocked — good for sketching and studying constructions. |
| **Levels** | Play the bundled levels; solve them and challenge yourself on the step target. |
| **Maker** | Create your own problem, mark the givens and the goal, then test-play it. |
| **Solver** | Draw a figure, mark the givens and the goal, and let the program find the construction steps. |

## Tools and drawing

- Tools are grouped as **general / point / line / circle / construct**; the small badge at the bottom right of a group button shows the tool currently selected in that group. Every kind of figure (points, lines, circles, …) can have its own style preset in the floating bar. While a tool is active, the figures already picked are shown in the floating bar and a preview follows the cursor.
- While drawing, the cursor **snaps**: first to existing points and intersections (including "hidden intersections" that do not have a point object yet), then to the nearest line / circle — the figure is drawn wherever it snapped.
- **Identical figures are never drawn twice**: connecting AB again or drawing another circle with centre A and radius AB does not create a second copy. Hidden or invalid figures do not count as duplicates and cannot be picked.
- **Dragging a figure**: if all of a figure's defining points are free points, dragging the figure translates the whole figure; otherwise dragging pans the canvas. The move tool supports **multi-select** (`Ctrl/Cmd+A` selects everything, hold `Ctrl/Cmd` and click to add to the selection); selected figures can be moved, restyled and deleted together.
- The **style brush** first takes a figure as the style source, then copies its colour / width / label to every figure you click next. **Switch line type** changes a line, ray or segment to the next type with one click. The **eraser** deletes a figure and the figures that depend on it; there is a normal eraser and a point eraser (which can only select point objects).
- The **measurement tools** include length, angle, area and relation checks. They can measure figures on the board, or take two figures and check their relation.
- The **element list** (menu) shows the objects on the canvas, toggles their visibility, opens their details and adds missing marks.
- Shortcuts: `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Shift+Z` or `Ctrl/Cmd+Y` redo, `Ctrl/Cmd+S` save a record, `H` hide / show the figure selected with the move tool, `Delete` / `Backspace` delete the selected figures.
- In move mode, clicking a figure (phone) or right-clicking it (desktop) opens a **context menu** for quick style changes.

## Level list and search

- Pack pages and the search page accept titles / subtitles / keywords / steps (`5L`, `6E` or `5` all work); space-separated terms are ANDed. Entering search from a pack searches that pack by default.
- Lists show 20 levels per page; returning from a level restores your previous list position.

## Playing a level

- **Goal**: produce the level's goal (it lights up gold) to clear the level. The target on the thumbnail (for example `5L 6E`) means: **L** counts tool uses (advanced tools count as 1L), **E** counts basic figures (lines and two-point circles), and multi-solution levels also require every solution (V). **L / E only light up once you have produced a solution**; when the goal leaves the canvas (undo / clear) the ticks go out and are evaluated again when you produce it again.
- **Completion card**: slides in when you produce a new solution, shows your steps against the target, and retracts after 5 seconds or when you undo back to an unfinished state.
- **Tool restrictions**: some levels allow straightedge only (move / point / line / intersection), compass only (move / point / circle / intersection), a **grid** (the problem ships with a grid, equivalent to straightedge construction inside the grid), or a special tool set; only the allowed tools appear in the toolbar.
- **Undo** while a tool is half-finished (there is a translucent preview following the cursor) cancels only that half-finished construction, not the previous step. The menu also has **Clear canvas**, **Explore view** (shows where the goal should go for reverse exploration), **Design mode** (reveals every hidden figure and automatically marks the givens and goal), and **Open solver** (requires at least one solution first).
- **View answers** lists the recorded solution diagrams for the level; **tap one to open it full screen**. Answer diagrams configured with a record also have a **Step-by-step drawing** button that walks through the construction.
- **Maker / Solver** follows the same rules when opened from the maker's test play.

## Maker and solver

- The **marking tools** live in the top menu: "Mark given" offers given / labelled given / movable point, and "Mark goal" offers goal (judged) / goal (shown) / explore (shown). Click an object on the canvas to add or remove its mark; the mark panel groups marks and its ✕ clears all of them.
- **Movable points can only be draggable free points** (clicking an intersection or a point on a figure shows a notice). Points in the maker and solver have no labels by default; turn them on in "Point style".
- **Multiple solutions**: with "Mark goal / goal (shown)" selected, the switch bar shows a solution selector `1`, `+`, `−`; the number switches the current solution, `+` adds a group and `−` removes the last group.
- **Recommended marking rules**:
  - If a given figure is asymmetric (for example a triangle-restoration problem where the roles of the points are already fixed), prefer a **labelled given** for those asymmetric figures.
  - If the problem does not give a point that is used only to adjust a given figure (for example a defining point of a given line or a point on a given circle), prefer a **movable point**.
  - Mark the natural figures you definitely need to construct as **goal (judged)** (the point, line or circle without its centre that must be produced). For example, if A, H and I are given and you restore triangle ABC, mark only the **lines** AB, AC and BC as goal (judged).
  - Mark the **complete** goal figure as **goal (shown)** (the required points, segments and endpoints, including a circle's centre). In the same triangle example, mark point **A**, B, C and **segments** AB, AC and BC as goal (shown).
  - Mark **non-given** goal figures as **explore (shown)** (required points, segments and endpoints, including a circle's centre). In the same triangle example, mark points B, C and **segments** AB, AC and BC as explore (shown).
- **Import / export gmt**: the menu can view the code, save it to a file, paste code or read a file.
- **Test play** is entered from the maker menu and works exactly like playing a level: only the givens show until the goal is produced, and going back restores the editing state.
- The **solver** only recognises "given" and "goal (judged)". Its known conditions come only from objects marked "given"; with no given marks at all, every object on the canvas except the goal is treated as a condition.
- **Solver parameters** set the maximum number of steps, allowed tools (compass & straightedge / straightedge only / compass only / grid), time limit and how many solutions to look for, then click **Start**. The step limit is the length you want; raise it gradually from a small value if the search stalls. The search returns as soon as it finds a solution: each solution is shown immediately and can be opened step by step while the search continues. The panel also has a progress bar, and advanced options (parallel threads, tolerance, solution genericity check, stepwise search, heuristic search, …) collapsed by default with settings saved automatically. The search can be paused at any time and supports resuming from a checkpoint.
- **Solutions are drawn on the canvas** in translucent magenta step by step; with several solutions the right-hand list shows "Solution 1 (N steps) …", and clicking a row switches to that solution. A solution is only an overlay: it cannot be selected or exported and does not affect your own drawing. Each solution has a **Text steps** button with a Chinese explanation.
- **Search results are not guaranteed correct**: they only match the goal for the current set of numbers. Check every solution yourself (drag a given slightly or redraw it) or enable **solution genericity check**.
- **Too few given points can cause false "no solution"**: the solver does not add points automatically. If a very simple level cannot be solved because there are too few given points (as in some straightedge-only levels), draw one or two extra movable points (free points or points on a figure) and mark them as given.
- The **relation radar** is a helper for finding hidden relations. Tick the categories and press "Start detection" to list, as you draw, **multiple collinear points / multiple concyclic points / parallel & perpendicular lines / fixed angles / ratios on a line / equidistant centres / angle bisectors / compass radius copies** on the board. Click a result to highlight it in translucent purple; the mark follows the figures and is labelled "invalid" if the relation stops holding. It only checks and displays — it never changes the canvas or inserts a point.
- **Credits**: the solver's search core was developed by [Ander](https://github.com/Aricler-Ander) and [zzzzzz](https://github.com/qssac2); this project uses its JavaScript port. The heuristic search is ported from [墨染荷韵](https://github.com/CarefreeSongs712)'s bs v12, and the relation radar from [YX-hueimie](https://github.com/YX-hueimie)'s Geosolver.

## Grid construction

- The menu of the board / maker / solver has **Generate grid** to the right of the menu button; it sets the row and column counts and the unit length.
- The interface treats the grid as **one block**: clicking any grid line selects them all, the element list and mark panel show only one "grid line" row, and the grid cannot be marked.
- In play mode nothing can be constructed outside the grid.
- In the maker and solver, generating a grid adds it to the givens.

## Records (saved constructions)

- **Menu → Records** opens the record panel: it lists only records for the current mode or level. Each row shows index / name (the save time by default, renameable) / steps (black when the goal was produced, gold for a reached L / E target). The plus button at the top left saves manually, and **level play saves a record automatically when you produce the goal**; "Select" at the top right exports or deletes records in bulk.
- A record stores **the construction (gmt text) + the list of figures that can be undone + a style table + basic information** on this device. Loading it restores exactly the saved state, and you can keep undoing / redoing from there. The view is fitted automatically to the figure (or grid).
- **Import / export** accepts gmt code or files (several at once), shows the code, or saves `.gmt` / `.gmts` files; it can also import and export GeoGebra `ggb` files (experimental: completeness and accuracy are not guaranteed; objects with no GeoGebra counterpart such as points at infinity are skipped with a notice, and multi-solution judging / grid metadata in the settings lines are not written to `ggb`). The exported format is described under "Additional information in record files". The homepage's **Clear cache** lists all local records by mode.
- Every list reads local records: on the level page and in level lists / pack pages / search, a level whose goal you have produced shows its target steps in black, and the reached target (L or E) in gold.

## Other

- To return to a previous page correctly, use the **Back** button on each page rather than the browser's Back button.
- **Help**: "Menu → Help" in each workspace explains the current screen; hovering the menu and buttons also fills the information bar with a description.
- **Project notes**: "Project notes" at the top right of the homepage (in the footer on phones) fetches this file and renders it as a dialog; you can also read the changelog there.
- **Chinese / English**: switch languages at the top right of the homepage; the choice is remembered.

---

## Advanced: local deployment

(For contributors and problem authors who want to **run the site themselves**, **add or remove levels**, or **edit gmt directly**. Regular players can stop here.)

Run `python -m http.server 8000` in the repository root and open `http://localhost:8000`. For GitHub Pages, publish from the repository root.

The root `package.json` only carries two convenience scripts: `npm start` (start a local static server) and `npm run check` (syntax-check the scripts).

## Advanced: save formats

### How GMT maps onto the board

Levels and the board's "Import / export gmt" all use the same parser.

**Pre-drawn commands**

| gmt | Base on the board | Notes |
| --- | --- | --- |
| `A=[x,y]` | free point | coordinates match gmt (y axis points down) |
| `Line[A,B]` / `Segment[A,B]` / `Ray[A,B]` | line / segment / ray | |
| `Circle[A,B]` | circle (two-point base) | A is the centre, B lies on it |
| `Compass[A,B,C]` | circle (compass base) | C is the centre, AB the radius |
| `Circle3[A,B,C]` | circle (three-point base) | through A, B and C |
| `#geom=c:SemiCircle[A,B]` | semicircle | c's base is still written as `Circle[med,A]`; the semicircle is to the left of directed AB |
| `#geom=c:Arc[A,B,C]` | arc | c's base is written as `Circle[A,B]`; clockwise from B to C |
| `#geom=c:Arc3[A,B,C]` | three-point arc | c's base is written as `Circle3[A,B,C]`; from A to C through B |
| `Intersect[object1,object2,x,known point]` | intersection | see "Intersection arguments" below |
| `Linepoint[object,x]` | point on an object | see "How the parameter is computed" below |
| `Midpoint[A,B]` | midpoint | |
| `Perp[A,s]` / `Parallel[A,s]` | perpendicular / parallel | |
| `PBisect[A,B]` | perpendicular bisector | |
| `ABisect[A,B,C]` | angle bisector | B is the vertex |
| `CenterPoint[c]` | circle centre | cannot be used for a segment's midpoint |
| `EdgePoint[s,x]` | point at infinity / endpoint | line s in the negative / positive direction (`x=0/1`): for a line it is the imaginary point at infinity; for a ray `x=0` returns the ray's start endpoint while `x=1` is still at infinity; for a segment `x=0/1` return its two endpoints (matching the original game). Degenerate endpoints behave as ordinary points; the point at infinity itself is never drawn |
| `PolarPoint[s,c]` | pole | the pole of line s with respect to circle c (the inverse of the polar line) |
| `Tangent[A,c,x]` | tangent | one tangent to circle c through A; `x` counts counter-clockwise from the centre towards A |
| `PolarLine[A,c]` | polar line | the polar line of point A with respect to circle c |
| `CopyAngle[A,B,C,D,E]` | copied-angle ray | vertex E, with D a point on the starting side |
| `FixAngle[A,B,x]` | fixed-angle ray | vertex A, starting side AB, rotated counter-clockwise by x degrees |
| `ShiftSeg[A,B,C]` | translated segment | C′ = C + A − B; returns segment C–C′ (parse / export only, no construction tool) |

`#geom=` is a board extension and may appear anywhere in the gmt; programs that do not support it read the base object as a full circle. `#internal=id` marks an object as an internal construction object; ids starting with `med` are treated as internal automatically. Internal objects still take part in dependencies and export, but are not shown on the canvas, in the element list, in styles or in user selection.

> **Important**: `#internal` and the `med` prefix exist **only for compatibility** — semicircles, plus internal helper objects needed when exporting gmt for tools the original game does not support that will be added later (copied circle, two-line angle bisector, two-circle tangents, etc.). When importing someone else's level / record, keep any `med*` or `#internal` objects as-is; do not rename or delete them, or figures depending on them will break. **Never use `med` prefixes or `#internal` marks when writing your own gmt** — they are internal dependency placeholders and do not participate in display or interaction.

> `ShiftSeg` can be imported and exported back, but no construction tool is provided for it. `Linepoint` parameters on segments / rays are clamped to the original game's range (Segment `[0.001,0.999]`, Ray `≥0.001`).

> Do not use an `EdgePoint` to define figures other than lines / segments / rays (such as `A` in `Line[A,B]` or `CopyAngle[A,B,C,D,E]`), or precision problems may occur.

> Tools such as line–circle tangents, two-circle tangents, two-line angle bisectors and copied circles cannot yet be exported to gmt. Those tools are temporarily removed from the board and will return once compatible.

**How the parameter is computed (`Linepoint[object,x]`)**

Points on a circle use radians from the positive x axis (clockwise positive, matching the canvas); points on a line use multiples of the distance between the defining points, by line type:

| Line type | Meaning of `x` |
| --- | --- |
| line / ray / segment | the first defining point is the origin, one unit = the distance between the defining points |
| parallel | the defining point is the origin (`x=0` is the defining point) |
| perpendicular | the parameter starts one unit before the defining point (`x=1` is the defining point `A`, `x=0` is one unit back from `A` along the perpendicular) |
| perpendicular bisector | centred at the midpoint M of AB, starting from A rotated 90° clockwise |
| angle bisector | starts at the vertex; one unit changes with the figure, see below |
| tangent | one unit = the radius of the tangent circle |

**How long one unit of an angle bisector is**: not a fixed 100. Draw the perpendicular to the bisector through the vertex and take the **smallest** of "the distances from the defining points on the two sides of the angle to that perpendicular" and "50 canvas units"; **twice** that value is one unit.

Write `x` in gmt using that convention; points clicked on the board use the same conversion, so "what you draw" and "what a loaded level contains" agree.

**Intersection arguments (`Intersect[object1,object2,x,known point]`)**

The third argument `x` of `Intersect` is the intersection's identity; the board computes and stores it with the same convention, so an intersection never jumps to the other candidate when the figure moves:

* line and line: a single intersection, `x=0`;
* line and circle: candidates are numbered along the **direction of the line** (first defining point → second defining point); which one is picked follows the rules below (as measured in the original game):
  * **the first `Intersect` on the same pair of bases always takes the "non-defining" candidate** — writing `x` as 0 or 1 makes no difference (with `c1=Circle[A,B]` and `s1=Line[B,A]`, both `E=Intersect[c1,s1,0]` and `F=Intersect[c1,s1,1]` pick the point on the circle that is not B);
  * **the second and later ones** take `x` literally (same example with `s1=Line[A,B]`: number 0 is B and number 1 is the other point);
  * the "defining point" is **the circle's radius endpoint** (`B` in `Circle[A,B]`) — the point you clicked when drawing the circle, already on the circle;
  * when a candidate position is a **figure's defining point** (that radius endpoint lies on this line, the two circles share the radius endpoint, the line was drawn through that point, …) — in other words, the intersection the pair **already has** — write that point as the **fourth argument** (see below), or a series of problems may occur;
* circle and circle: candidates run counter-clockwise from **object 1's centre → object 2's centre**, picked the same way as line/circle;
* **segments / rays**: `x` still follows the candidate order of the underlying line; it is not renumbered just because only one intersection is in range. When no candidate is in range the original list is kept, the index is used as usual and the result is marked "invalid but not deleted";

The fourth argument of `Intersect` (the `F` in `Intersect[s3,c2,1,F]`) is **the already-known intersection**, normally one of the pair's defining points in a regular construction order. It is automatically recorded as known, so the "other intersection" gets a fixed identity. Since the identity is settled, the third argument no longer matters, and export writes `Intersect[figure1,figure2,-,known point]` (with a circle AB carrying C and a line DC through it, the other intersection is `Intersect[s1,c1,-,C]`).

Once the intersection arguments are set, the intersection is "remembered": when a segment or ray changes so that the intersection leaves it (or the two objects stop intersecting), the point becomes **invalid but not deleted** (not drawn, not used in constructions) and recovers automatically once they intersect again.

**Setting lines**

| gmt | Purpose |
| --- | --- |
| `initial` | objects shown initially (black, unlabelled) |
| `named` | labelled initial conditions (also shown initially). In `named=A.M`, `A` is the variable name and `M` the label to display; with just `A`, the label is `A`. An optional third segment is the label angle (clockwise positive, 0° = right, default -45° = 45° counter-clockwise), e.g. `A.A.90` |
| `hidden` | objects hidden on the board while drawing (never shown) |
| `movepoints` | movable points: shown and draggable while the move tool is active, hidden after switching tools |
| `result` | the goal; several lines are allowed (multiple solutions). In `a:b,c,d` the part before the colon is the object to **judge** and the part after is the figure to **show once solved** (used when a line is judged but a segment is shown); with no colon the judged objects are shown themselves. A check runs after every figure is produced: as soon as any single `result` line's judged objects all exist, the level is cleared and the corresponding figures show in gold; producing several counts as multiple solutions |
| `explore` | what is highlighted gold in explore view, independent of the display part after `result`'s colon |
| `rules`, `ver`, `check_level` | skipped by the parser (`rules` constraints are not implemented yet) |

**Multiple-solution marks**: solution 1 uses `result`, solution k uses `result k` (`result2`, `resultShown2` …); when importing / exporting, each `result=` line is one solution. The exported format is fixed at "one `result=judged:shown` line per solution", **with an empty line kept for an empty solution** (the line number is the solution number); the setting lines `initial=` / `named=` / `movepoints=` / `result=` / `explore=` are always written whether or not anything is marked, left empty when nothing is marked, for easy comparison and hand editing.

**A few display rules that match the files**

* Only `initial` and `named` objects are shown at first; "solutions" pre-drawn in the gmt are hidden (the board's "Import gmt" does the opposite and shows everything for editing);
* Labels go only to `named` objects; objects in `initial` show their figure but no label;
* After a level loads, the initial figure is centred automatically (the canvas origin is at the top left, gmt coordinates are centred on the figure);
* Point objects are drawn above lines and circles; among line objects segments sit above rays which sit above lines, regardless of drawing order;
* In the maker / solver an object's "style colour" and "mark colour" are separate: marking it as given / goal switches it to black / gold, and unmarking returns it to its own style colour (free points red, other points and lines / circles grey);
* Coordinate-defined points and points on an object listed in `initial` / `named` can be dragged like movable points (they appear blue while the move tool is active and return to normal when it is deselected).

> `named` supports multi-character labels and sub / superscripts (such as `M1`, `M'`, `M_1`, `M^2`), but programs that do not support the rule take only the first character as the label.

### Additional information in record files

The text exported by the records panel is a readable gmt: after the object and mark lines comes a blank line and a block of `recordname=` / `time=` / `saved=` / `mode=` / `pack=` / `levelid=` / `reached=` / `steps=5:6` / `undolist=3,5,7` / `styles=a#ff0000,a~1,a$` / `metrics=m1:a:A.B.C:#0080001a~1$!+15*2%Area1`. Several records merged into one `.gmts` are separated by a `# ===== record N =====` line above each. The old layout (v1.1.3 and earlier: three JSON lines `# undolist=` / `# styles=` / `# info=`) still reads.

- A **grid** travels in the header's `#grid=m,n,unit` / `#gridstyle=…` lines rather than being repeated in `styles`: they carry its size, unit and line style, and loading a record / level / test play turns them back into one whole grid block.
- **`undolist` is the list of figures that can be undone**, written as the object line numbers of that gmt: level play only lists the figures you drew yourself (the level's own figures cannot be undone away, matching how undo works while playing), every other mode lists all of them; undo / redo restore or peel them back one by one.
- The **style table writes only what differs from defaults**: black, width 1, points labelled, lines and circles unlabelled, solid and visible are defaults. `a#ff0000` colour, `a~1` … `a~5` point / line width (**grade number**, 1 smallest to 5 largest), `a$` label on / `a^` label off, `a&` dashed (lines and circles), `a@` hidden / `a!` visible, `a%a1` display name `a1`, `S1>1` segment mark type (1–6). In the free board the default point labels are written out too; in level play and the maker every non-given object writes its visibility explicitly (`a@` / `a!`).
- **Measurement objects** do not enter gmt; they only appear in the trailing `metrics=` line of a record: each object is written as `id:type:base ids (dot-separated):#RRGGBB[AA]~grade[$^][@!]+fontSize*digits%name`, with several objects separated by commas. Types `l` / `d` / `a` mean length / angle / area; area has two extra hexadecimal digits after the six colour digits for fill opacity (`00`–`ff`), `~1` … `~5` are width grades (angles have one extra `~1` … `~5` for arc radius), `$` / `^` show / hide labels, and `!` / `@` show / hide the object.


## Advanced: problem authoring and data

### Where level data lives

| Path | Contents |
| --- | --- |
| `data/levels/<pack id>/<index>.<level id>/…` | **one folder per level**: the gmt, problem diagram, recorded solution images and solution gmt all live here |
| `data/thumbs/levels/<pack id>/<index>.<level id>/…` | the level diagram's thumbnail (same name as the diagram, `.webp`; generated) |
| `data/packcovers/<pack id>.png / .jpg / .webp` | pack cover (the large image on the left of an overview card) |
| `data/thumbs/packcovers/…` | pack cover thumbnails |
| `data/levelpacks.json` | the **pack** list |
| `data/levels.json` | the flat **level** list |

The two JSON files each own one thing and there is no extra override table: one describes packs, one describes levels, and the pages read them directly.

### Level information fields

Edit those two files directly — whatever you write there is what the page shows; anything you leave out falls back to the page default.

**`data/levelpacks.json` (packs, an array; the order is the overview order)**

| Field | Purpose | When omitted |
| --- | --- | --- |
| `id` | pack id (a level's `pack` field refers to it) | — |
| `name` | pack name (overview card, level list title) | — |
| `description` | pack description (overview card, level list subtitle) | card: "Geometry problems from the source archive."; list: "N levels — pick one to start." |
| `cover` | overview card cover (relative to `data/`; any image path) | tries `data/packcovers/<pack id>.png` / `.jpg` / `.webp` in turn |
| `icon` | fallback image when no cover is found (relative to `data/`) | the pack's first level with a diagram |
| `source` | where the material came from, for reference only | — |

**`data/levels.json` (levels, a flat array; the order inside a pack is the list order)**

| Field | Purpose | When omitted |
| --- | --- | --- |
| `id` | level id (short name, also the file name; keep it short and follow the existing style) | — |
| `pack` | owning pack id | — |
| `file` | GMT file path (relative to `data/`) | — |
| `title` | level title (list, level-page thumbnail title, page title) | — |
| `subtitle` | description inside the level-page thumbnail (when the card is opened) | hidden; entering through the board's "Test play" defaults to "GMT loaded" |
| `targetSteps` | steps (right of the list, bottom of the level page), e.g. `5L / 6E` | the list shows "steps not recorded" |
| `diagram` | diagram path (relative to `data/`) | the list shows a ◇ placeholder and the card has no image |
| `note` | hover hint on the level list row | none |
| `tools` | tool restriction: `"straightedge"` / `"compass"` / `"grid"` (grid straightedge) / a special tool set (I line, O circle, C compass, L perpendicular, Z parallel, T perpendicular bisector, A angle bisector, 3 three-point circle, ③ 1L three-point circle), e.g. `"OC3"` | unrestricted, all tools |
| `keywords` | keywords used by search | search only looks at title and `subtitle` |
| `solutions` | recorded solution diagrams: `[{"file": "levels/<pack id>/<level id>/5L.png", "star": "5L", "gmt": "levels/<pack id>/<level id>/5L.gmt"}, …]` | no recorded answer diagrams ("View answers" greyed out) |

Example (one entry of `data/levels.json`):

```json
{
    "id": "ewp11",
    "pack": "ewp",
    "file": "levels/ewp/ewp11/ewp11.gmt",
    "title": "EWP11",
    "subtitle": "A point A lies inside a circle; draw a chord through A whose length equals the radius.",
    "targetSteps": "5L / 6E",
    "diagram": "levels/ewp/ewp11/ewp11.png",
    "note": "",
    "tools": "",
    "keywords": ["EWP", "chord", "radius", "multi-solution"],
    "solutions": [
        {"file": "levels/ewp/ewp11/5L.png", "star": "5L", "gmt": "levels/ewp/ewp11/5L.gmt"},
        {"file": "levels/ewp/ewp11/6E.png", "star": "6E", "gmt": "levels/ewp/ewp11/6E.gmt"},
        {"file": "levels/ewp/ewp11/2V.png", "star": "2V", "gmt": "levels/ewp/ewp11/2V.gmt"}
    ]
}
```

Field order follows the two tables above; fields that do not apply are written as an empty string / empty array (the page treats them as "not written", i.e. the default), while switch-like fields such as `tools` are simply left out when unrestricted — do not leave an empty string. File and directory names contain no underscores — always hyphens `-`.

**Adding a pack / level**: create `data/levels/<pack id>/<level id>/`, put that level's `.gmt`, diagram and solution images inside (run `npm run thumbs` once to generate same-named `.webp` thumbnails under `data/thumbs/levels/…`), then add a pack to `levelpacks.json` and a level to `levels.json` (`file` / `diagram` / `solutions` all use `levels/<pack id>/<level id>/<file name>`).

> `data/levels/ewp/` still holds five problem diagrams that were not used at the time (`EWP021.png`, `EWP049.png`, `EWP066.png`, `EWP088.png`, `EWP091.png`; these levels are not in `levels.json`). Their goals are not uniquely determined, so no level has been written yet; a future update may add them.

### Step-by-step drawing for an answer (optional)

Each answer can carry a `gmt` field pointing to the **record text** for that solution. With it, the numbered answer row gains a **Step-by-step drawing** button at the right; clicking it opens a stripped-down board **in this window** (`board.html?mode=stepview&gmt=…`) with that record loaded.

To keep undo, marks and other behaviour correct, the file should use the record export format. In practice, just use the record auto-saved after drawing the solution in the solver.

### About the source material

The problems and solution diagrams come from material collected by the "Geommunity Blueprint" authoring project: one folder per level with the problem image, the best solution known at the time and the gmt code (solutions of unofficial problems are kept in a separate `Solutions` folder so players can think first).

The material has been organised into `data/` as described above: each level has its own folder `data/levels/<pack id>/<level id>/` containing that level's gmt, problem diagram and solution images; `levelpacks.json`'s `source` field still keeps the original directory name as a reference. Copyright of the material and solution diagrams belongs to their original authors.
