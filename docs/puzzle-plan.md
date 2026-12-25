# Puzzle Cabinet plan

Written 2026-12-25, revised the same day after Edwin's steer ("like Klotski: rare puzzles that are hard to find, made digital"). Status: **all fifteen built and live** (v1.9.0–v1.12.0); see docs/overnight-log.md.

## The idea

A section of **classic physical puzzles** (wooden sliding blocks, ring puzzles, peg boards, dissection sets, puzzle boxes), each made into a good digital version. Many of these are centuries old and loved, but online they exist only as clunky old Flash-style pages or not at all. Ours should feel like the real object: wood and brass, pieces that slide and click, sound and a light buzz on each move. Each puzzle comes with a short card telling its story ("Known in China as Huarong Dao, sold in Europe from about 1900…").

Every puzzle here is traditional and in the public domain. We use the traditional names, or our own where a modern product owns a name. For example, Klotski was the name of a 1990s Windows game, so ours uses the old Chinese name, **Huarong Pass**.

## How each puzzle works

| Part | What it is |
|---|---|
| **The classic** | The famous original layout, exactly as sold (Huarong Pass's "Forget-me-not" start, the English 33-hole peg board, 9 Chinese rings). Its known best solution is the target: "the best is 81 moves". |
| **Levels** | 30–60 variants that get harder, from historic layouts and ones we generate. A computer search checks every one: it can be solved, and the fewest moves is known. |
| **Daily** | One puzzle a day, the same for everyone, on the daily board (moves, then time). |
| **Stars** | 3 stars for the best possible moves, 2 for close, 1 for solved. |
| **Help** | Undo, restart, and a hint that shows the next move of a best solution from where you are now (the solver works from any position). |

Shared kit, built once: the level picker with stars, saved progress (synced to the account like stats), the solver framework (a search over positions for the sliding and moving puzzles, a fit checker for the dissections), drag with snapping and turning, the story card, the wood-and-brass look, and click/clack sounds.

## The puzzles

### Wave 1: sliding and moving (exact solvers, so par is always right)

1. **Huarong Pass** (the Klotski-type sliding block puzzle). Wooden blocks in a 4×5 tray: a big 2×2 block, upright and flat 1×2s, and small squares. Slide the big block out of the bottom gap. Includes the classic (81 moves at best) plus about 40 historic and generated layouts, from 10 to 100+ moves. Blocks are dragged in any direction and glide; a drag can go round a corner as one move. *Effort: M.*
2. **Chinese Rings** (Baguenaudier, about 1,000 years old). Rings on a long loop of wire. A ring can only go on or off when the ring next to it is on and every ring beyond that is off. Take them all off. 3 rings take 5 moves; 9 rings take 341, and the pattern is the reward. Levels go from 3 to 9 rings, and the daily starts halfway. Almost nobody has made a good digital one. *Effort: S–M.*
3. **Peg Solitaire** (France, 1600s). Jump a peg over its neighbour into a hole and take it away. Leave one peg, in the centre for full marks. Boards: English (33 holes), French (37), triangle (15), plus historic challenge positions (make a cross, finish on a set hole). *Effort: S–M.*
4. **River Crossing** (riddles from the 700s on). A little river scene: wolf, goat and cabbage; three explorers and three bears (the old missionaries and cannibals); jealous couples; a family crossing a bridge by torchlight against the clock. Each level is a different set of rules about who can be left alone with whom. *Effort: M.*

### Wave 2: dissections and packing (drag the pieces)

5. **Tangram** (China, about 1800). Seven pieces; fill a silhouette such as a cat, a boat or a running man. Pieces snap to 45° turns and a fine grid so it's precise on a phone. Historic silhouettes plus the famous paradoxes (two figures that look the same, but one has an extra foot). *Effort: L.*
6. **Stomachion** (Archimedes, about 250 BC). 14 pieces that make a square, plus pictures to make: an elephant, a ship. The oldest known puzzle in the world, and very rare online. *Effort: M (shares Tangram's drag kit).*
7. **Four Pieces** (the T puzzle and friends). Just 4 pieces, yet "make a T" famously stumps people. Then an arrow, a house and a chevron. Quick and great for a daily. *Effort: S.*
8. **Pentomino Box** (1950s). The 12 five-square pieces; pack them into 6×10, 5×12 or 3×20 boxes, then shapes with holes. Thousands of answers to most boxes, so any answer counts and finding one is the challenge. *Effort: M.*

### Wave 3: the unusual ones

9. **Rolling Die**. Roll a die over a board of numbered squares. It may only land on a square that matches its top face. Reach the goal with the 6 on top. The old rolling-cube mazes; the die really turns as it rolls (3D). *Effort: M.*
10. **Four Cubes** (the 1900s colour-cube puzzle, our own name). Four cubes with coloured faces; turn and stack them so each of the four sides of the stack shows all four colours. Real 3D cubes you spin with your finger. *Effort: M.*
11. **Twin Rings** (two rings of coloured balls that cross at two points). Turn either ring to sort the balls into their colours. Our own name for the old interlocking-rings type. *Effort: M.*
12. **Matchsticks** (Victorian parlour puzzles). "Move 2 matches to make 3 squares", "fix the sum". Hand-made puzzles, perfect for a daily: one a day for a year needs a set of about 365. *Effort: S code, but the puzzles take time to write and check.*
13. **Water Jugs** (1600s, Bachet). A 3 and a 5 litre jug, measure exactly 4; then three jugs, odd sizes, fewest pours. *Effort: S.*
14. **Twelve Coins**. One fake coin among twelve, heavier or lighter; three weighings on a balance to find it and say which. A strategy puzzle with a real scale that tips. *Effort: S–M.*
15. **Secret Box** (Japanese puzzle boxes, about 1890s). A wooden box whose panels slide in a hidden order: 4 moves, then 7, 12, 21… Find the order to open it and get a small prize inside. Each box is its own mechanism. *Effort: L (each box is hand-designed).*

## Order

| Step | What |
|---|---|
| 0 | Shared kit and a new **Puzzles** category (merging Logic in), with the cabinet look |
| 1 | Huarong Pass and Chinese Rings |
| 2 | Peg Solitaire and River Crossing |
| 3 | Four Pieces, Tangram and Stomachion (one drag kit for all three) |
| 4 | Pentomino Box, Rolling Die, Water Jugs, Twelve Coins |
| 5 | Four Cubes, Twin Rings, Matchsticks, Secret Box |

Each release: solver tests (every level solvable, par equals the true best), an end-to-end test that plays the classic and a level, phone and computer screenshots, dark mode, the speed budget (each puzzle's code under 25 KB) and a log entry.

## Decisions for Edwin

1. **Merge Logic into Puzzles** (recommended), or keep both categories?
2. **Levels plus daily** for each puzzle (recommended), or daily only?
3. **Start with Huarong Pass and Chinese Rings** (recommended), or a different pair from the list?
