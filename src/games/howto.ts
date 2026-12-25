// How-to-play paragraphs for each game, written into each game page's static HTML by scripts/pages.ts.
// Kept out of the registry so they are not in the JavaScript every page loads; the side panel reads
// them back from the page. Keep this file free of imports (scripts/pages.ts reads it in plain Node).
export const HOW_TO: Record<string, string[]> = {
  'blind-timer': [
    'Each day has one target time, the same for everyone, such as 7.30 seconds. Press Start, count in your head, and press Stop when you think the time is up. The clock hides after the first second.',
    'Try as many times as you like. Your closest try is your result for the day, and the share says how many tries it took.',
  ],
  'reaction-chain': [
    'Tap the panel to start a round. Wait while it is red, then tap as soon as it turns green. A tap while it is still red, or faster than 100 ms after it turns green, counts as 500 ms.',
    'After five rounds you get your average reaction time in milliseconds, and your fastest clean round. A run needs at least three taps after green to count as a result.',
  ],
  'odd-one-out': [
    'Each grid hides exactly one emoji that is different. Tap it to go to the next level, where the grid gets bigger and the difference gets smaller.',
    'You have 60 seconds in total, starting from your first tap. A wrong tap takes 3 seconds off. Your score is the number of levels you clear.',
  ],
  'memory-path': [
    'Squares on a 4×4 grid light up one at a time. When they stop, tap the same squares in the same order. Each round adds one step, and after eight steps the squares light up faster.',
    'One wrong tap ends the game. Your score is the longest path you repeated. Turn sound on to hear a note for each square.',
  ],
  'pitch-match': [
    'Press Listen to hear the target tone. Move the slider, play your tone, and press Lock in when they sound the same. Sound on is best; with it off, watch the wave instead: it shows the target while it plays, then your tone, and the higher the tone, the more tightly packed the waves.',
    'There are three tones a day, the same for everyone. Being one semitone off (one piano key) scores 50%; matching exactly scores 100%. Try as many times as you like; your best try counts and the share says how many it took.',
  ],
  'tap-duel': [
    'Two players. On one phone, each takes a half of the screen; online, each plays on their own phone (make a room and send the link). Wait for the signal, then tap as fast as you can: the first tap after it wins the round.',
    'Tap before the signal and the round goes to the other player. Taps within 10 milliseconds of each other are a tie and the round is played again. First to three wins the duel.',
  ],
  'color-recall': [
    'A colour fills the screen for two seconds, then hides. Rebuild it with the hue, saturation and lightness sliders and press Lock in. After each colour you see yours next to the real one.',
    'There are three colours a day, the same for everyone. Each match is scored by how different the two colours look to the human eye (the CIEDE2000 measure), and your day’s result is the average. Try as many times as you like; your best try counts. Each try gets its own three colours, the same for everyone.',
  ],
  'count-flash': [
    'Each field of dots shows for 0.8 seconds, which is too short to count. Type your estimate and lock it in; the field comes back with the real number.',
    'There are five fields a day, from about a dozen dots to three hundred, the same for everyone. Your result is your average error: how far your guesses were from the real counts, as a percentage (guessing 30 for 20 dots is 50% off). Try as many times as you like; your best try counts. Each try of the day gets its own five fields (the same for everyone), so the counts you see after one try never help the next.',
  ],
  'tug-of-taps': [
    'Put the phone between you; each player gets one half of the screen. After a 3-2-1 countdown, tap your half with two thumbs, left side then right side, as fast as you can. Every alternating tap pulls the rope one step toward you; tapping the same side twice does nothing.',
    'The first player to pull the rope 20 steps to their side wins. Taps before Go don’t count, and both players can tap at the same time. On a computer, one player alternates A and S, the other K and L.',
  ],
  'angle-eye': [
    'Each round asks for one thing by eye: make an angle of a given size, mark the exact middle of a line, extend a line to twice its length, or mark the centre of a circle. Drag the handle (or use the arrow keys) and lock in.',
    'After each round the true answer appears in green with how far off you were. Each round scores up to 10, for a total out of 100. Send the link to a friend and they get the exact same ten rounds.',
  ],
  'reaction-online': [
    'Create a room and send the link (or the five-letter code) to a friend. When you are both in, press Ready; the host starts the duel. Each round both screens say Wait, then turn green; tap as fast as you can.',
    'Each phone times its own reaction from the moment it turned green, so a slow connection never decides a round. Tapping before green loses the round. First to three rounds wins; Rematch keeps you in the same room.',
  ],
  'flip-grid': [
    'Each day has one 5×5 puzzle, the same for everyone. Tapping a tile flips it and the tiles directly above, below and beside it, from lit to off or back. Turn every tile off to solve it.',
    'Par is the fewest moves that can solve the day\'s grid. Undo as often as you like; only a solved grid counts. Try as many times as you like; your fewest moves is your result. On a computer, use the arrow keys and Space, and Z to undo.',
  ],
  'spot-race': [
    'Create a room and send the link (or the five-letter code). Two to eight players can join. When everyone is ready, the host starts the race and every phone gets the same sequence of grids.',
    'Tap the one emoji that is different to go to the next level; a wrong tap costs 3 seconds. Everyone sees each other’s level live. After 60 seconds the most levels wins; on a tie, whoever got there first. A player who leaves keeps their last level.',
  ],
  'stack-tower': [
    'A block slides back and forth above the tower. Tap (or press Space) to drop it. Whatever hangs over the block below is cut off, so the next block is narrower. Drop it almost exactly on top and it keeps its full width.',
    'Every five blocks the slide gets faster. Miss the tower completely and the try is over. Everyone gets the same tower each day, with the same starting width and speeds. Try as many times as you like; your tallest tower counts.',
  ],
  'pour-line': [
    'Press and hold anywhere on the glass to pour from the tap; let go to stop. The stream already in the air still lands after you let go, so stop a moment early. Pour past the rim and the try is spilled.',
    'Every day has one glass, the same for everyone: its shape, the height of the line and how fast the tap runs. Narrow parts of a glass fill faster. Your score is how far the settled drink is from the line, as a share of the glass height. Try as many times as you like; your closest pour counts. On a computer, hold Space.',
  ],
  'chain-pop': [
    'Tap one bubble. It pops and sends out a ring; any bubble the ring reaches pops too and sends out its own ring. Big bubbles send bigger rings. Then sit back and watch the chain run.',
    'Every day has one board of 60 bubbles, the same for everyone. Your score is how many popped from your one tap. Try as many times as you like; your longest chain counts. On a computer, choose a bubble with the arrow keys and press Space.',
  ],
  'fair-slice': [
    'Each shape gets one straight cut: swipe across it and it splits in two, showing each half’s share of the area. Aim for 50% / 50%. A swipe that misses the shape doesn’t count; if a cut leaves three or more pieces, every piece on one side of the line counts as that side.',
    'There are five shapes a day, the same for everyone, getting harder from a square to a wobbly blob. Your score is how far your cuts were from a fair half, on average. Try as many times as you like; your best try counts. On a computer, turn and move the cut with the arrow keys (hold Shift for fine steps) and press Space.',
  ],
  'tidy-up': [
    'The organiser has an outline for each thing in the mess below. Drag a thing onto its outline and it clicks into place, as long as it is the right way round: tap a thing to turn it a quarter turn. Coins and buttons fit any way round.',
    'The clock starts at your first touch. Dropping a thing into someone else’s outline sends it back and adds 2 seconds. Send the link to a friend and they tidy the exact same mess. On a computer, Tab to a thing, move it with the arrow keys, turn it with R and drop it with Enter.',
  ],
  'domino-drop': [
    'A winding line of dominoes has five gaps where the run would stop. Tap to place a spare domino; it lines up with its neighbours, you can drag it to adjust and tap it again to turn it. Then press Push. A domino tips the next only if it is close enough and roughly in the way it falls; blocks stop the run.',
    'Every day has one board, the same for everyone. Your score is how many of the 40 dominoes fall. Try as many times as you like; your best run counts. On a computer, move a cursor with the arrow keys, press Enter to place or turn a spare, and Space to push.',
  ],
  'odd-pick': [
    'Every day has one question with five options, the same for everyone, like “Pick a fruit” or “Pick a number”. Choose the one you think the fewest people will pick, and lock it in. One pick a day.',
    'The split is hidden until the day is over, so nobody can copy the crowd. Come back tomorrow to see how everyone picked and how rare your pick was. Only the number of picks for each option is stored; nothing about you.',
  ],
  'guess-the-crowd': [
    'Every day has one number question, the same for everyone, like “How many hours did you sleep last night?”. Slide to your own answer, then guess the average answer of everyone who plays today. One answer a day.',
    'You then see how everyone answered so far, with your answer, your guess and the real average marked. Your score is how far your guess was from the average, as a share of the range; within 3% is a great read of the crowd. Until 20 people have answered you get a provisional score from the answers so far; the final one comes later. Then there is a bonus This or That: pick a side of a two-way question and guess how everyone else split. Only the answers are stored, never who gave them.',
  ],
  'beat-keeper': [
    'Press Start and tap along with eight beats: you hear them (with sound on) and see the circle pulse. Then the beat goes silent and the circle fades. Keep tapping in time for eight more beats, on the screen or with Space.',
    'Your score is how far your silent taps were from the real beats, on average, in milliseconds; a missed beat counts as half a beat out, and so does every extra tap. The reveal shows each tap against its beat and whether you drifted fast or slow. Everyone gets the same tempo each day. Try as many times as you like; your best counts.',
  ],
  'pipe-turn': [
    'Water comes from the tap on the left. Tap a pipe to turn it a quarter turn; water flows through every pipe that connects back to the tap, so you can see how far it gets. Connect it all the way to the plant on the right.',
    'Every day has one 6×6 board, the same for everyone. Par is the number of turns the puzzle was made with; beat it if you can. Try as many times as you like; your fewest turns counts. On a computer, move with the arrow keys and turn with Space.',
  ],
  'light-path': [
    'The laser on the left fires a beam to the right. Tap a square to place a mirror, tap it again to flip it the other way, and a third time to take it away. The beam bounces off mirrors, passes through targets and stops at walls. Light every target.',
    'You have three mirrors at most. Every day has one board, the same for everyone; par is the fewest mirrors it can be solved with, and fewer moves breaks ties. Try as many times as you like; your best try counts. On a computer, move with the arrow keys and press Space to place or flip a mirror.',
  ],
  'pendulum-stop': [
    'Tap to start the pendulum swinging, then tap again to stop it. If the bob stops inside the coloured zone, the next round starts: a little faster, with a smaller zone somewhere else. One miss ends the run.',
    'Your score is how many rounds you cleared in a row. Send the link to a friend and they get exactly the same swings and zones. Tap, click or press Space.',
  ],
  'steady-line': [
    'Put your finger (or the mouse) on Start and trace the channel all the way to the flag. Touch an edge or lift your finger and the try ends. The channel gets narrower as it goes.',
    'Every day has one path, the same for everyone. Your score is how far you got; if you make it all the way, your time counts instead, and faster is better. Try as many times as you like; your best try counts.',
  ],
  'shape-recall': [
    'Each shape (a zigzag, a curve, a loop) shows for two seconds, then hides. Draw it from memory in one stroke with your finger or the mouse. Your drawing is laid over the real shape, with how closely they match.',
    'Size, position and the direction you draw in don’t matter, only the shape. There are three shapes a day, the same for everyone, and your result is the average match. Try as many times as you like; your best try counts. This game needs a touch screen, mouse or pen. Each try gets its own three shapes, the same for everyone.',
  ],
  'paint-mix': [
    'Five colours a day, easiest first: a tint, two paints, two paints with white, a dark shade, and a soft mix of all three. Tap a pot to add a drop of red, yellow, blue, white or black and watch it swirl in. Paint mixes like real paint: yellow and blue make green, white lightens, black darkens.',
    'Paint can’t come back out, and you share one tube of paint across all five colours, so plan before you pour: to fix too much yellow you have to add more of everything else. Your score for each colour shows only after you lock it in, judged by how different the colours look to the human eye; matching the exact mix earns a star. Every colour can be matched exactly. Each try gets five new colours and your best day counts. On a keyboard, 1 to 5 add paint.',
  ],
  'orbit-drop': [
    'The ball circles a planet. Tap anywhere on the space (or press Space) to let go: it flies straight off in the direction it is moving at that moment. If its path crosses the next planet’s dashed ring, it is caught and starts circling that planet instead.',
    'Each planet is a little further away, spins a little faster and has a slightly smaller ring to catch. One miss and the ball drifts off into space; your score is how many planets you reached. Every run is new; a challenge link gives your friends the same run.',
  ],
  'balance-beam': [
    'A seesaw sits on its pivot with dark weights fixed to it, so it tips. Choose a weight from the tray (1 to 5, two of each) and tap a free peg to put it there; tap it again to take it off. The beam tips and wobbles as you go.',
    'Each weight turns a beam by its size times its distance from the middle, so a 2 four pegs out balances a 4 two pegs out. From Thursday to Sunday a second beam hangs from the first: it has to sit level too, and everything on it pulls on the top beam where it hangs. Level it all with as few of your weights as you can; par is the fewest possible. One puzzle a day, the same for everyone; your best try counts. On a keyboard, the arrows choose a peg and 1 to 5 place a weight.',
  ],
  'untangle-lights': [
    'Lights are joined by wires, all tangled up. Drag a light anywhere on the board and its wires follow; wires that cross another wire glow red. Untangle them until no two wires cross.',
    'Every tangle can be undone: it was made from a layout with no crossings, then scrambled. Each time you drag a light counts as one move, and par is one move per light, so a sharp eye beats it. Monday has 8 lights, Sunday 12; one tangle a day, the same for everyone. On a keyboard, Tab to a light and move it with the arrows.',
  ],
  'word-ladder': [
    'You get a start word and an end word, both four letters. Type a word that changes just one letter of the last word in your ladder, and keep going until you reach the end word: COLD, CORD, WORD, WORM, WARM.',
    'Every step has to be an everyday English word (no names, no rude words). Par is the shortest ladder there is: 3 steps on Monday, up to 6 on Sunday. You can take back your last word; your fewest steps of the day count. One ladder a day, the same for everyone.',
  ],
  'garden-path': [
    'Draw one path from the seedling to the flower that visits every square of the garden exactly once, moving up, down, left or right. Drag through the squares; drag back to undo a step, or tap a square on the path to cut it back to there.',
    'Stones tell you what the path does on their square: on a filled stone (●) it turns, on a hollow stone (○) it goes straight through. Every garden has exactly one answer; your time counts, and the clock keeps going if you leave and come back. 5×5 early in the week, 6×6 at the weekend. On a keyboard, the arrows step the path.',
  ],
  'hidden-word': [
    'There’s a hidden five-letter word. Type a guess (any real five-letter word) and press Enter. Each letter is then marked: green means the right letter in the right spot, yellow means the word has that letter in another spot, grey means it isn’t in the word (or not that many times). The keyboard keeps track of what you’ve learned.',
    'You have six guesses. If a guess has a letter twice but the word has it once, only one of them is marked. One word a day, the same for everyone, and only that game counts, so think before you press Enter. Afterwards you can play practice rounds with new words, just for fun (they don’t go on the board).',
  ],
  'two-words': [
    'Two hidden five-letter words, side by side. Every guess goes on both boards at once and each board marks it for its own word: green is the right letter in the right spot, yellow is in that word somewhere else, grey is not in it. Once you find a word, its board stops.',
    'You have seven guesses to find both. The keyboard shows each letter’s mark for each board (left half, right half). Two new words a day, the same for everyone; after them, practice rounds with new words, just for fun.',
  ],
  'four-words': [
    'Four hidden five-letter words at once. Every guess goes on all four boards, and each board marks it for its own word: green is the right letter in the right spot, yellow is in that word somewhere else, grey is not in it. A found word’s board stops taking guesses.',
    'You have nine guesses for all four. Each key on the keyboard is split into four corners, one per board, so you can see where a letter has been ruled in or out. Four new words a day, the same for everyone; after them, practice rounds with new words, just for fun.',
  ],
  'eight-words': [
    'Eight hidden five-letter words. Every guess goes on all eight boards; each marks it for its own word (green: right spot, yellow: another spot, grey: not in it). A found word’s board stops taking guesses.',
    'You have thirteen guesses for all eight, so plan guesses that test lots of common letters early. Each key shows eight small marks, one per board. Eight new words a day, the same for everyone; after them, practice rounds with new words, just for fun.',
  ],
  'stick-up': [
    'A stick stands on a ball. Move the ball left and right under it, by dragging your finger, moving the mouse or holding the arrow keys, to keep the stick from falling. It starts with a slight lean, so move straight away: the ball has to go the way the stick leans, a little further than you’d think.',
    'After three seconds the wind starts gusting, shown by the streaks and the wind meter. A gust pushes the top of the stick, so lean it into the wind to hold it steady. Each gust is a little stronger, so every run ends sooner or later; your score is how long the stick stayed up. A challenge link gives your friends the same wind.',
  ],
  'tilt': [
    'Tilt the board up, down, left or right by swiping, with the arrow buttons or with the arrow keys. Every marble rolls in a straight line until it hits the edge, a black block or another marble. A marble that rolls onto the hole with its own shape (● ▲ ■) drops in; any other hole is just floor to it.',
    'Get every marble into its hole in as few tilts as you can. Par is the fewest possible, found by trying every way. Monday has a small board and two marbles; by the weekend it’s bigger, with three. You can undo, and if there’s no way left to finish the game says so. One board a day, the same for everyone; your best try counts.',
  ],
  'sum-path': [
    'Start on the top-left square and draw a path to the bottom-right one, moving up, down, left or right and using each square at most once. The numbers on the squares you pass through add up, and the total shows above the grid. Hit the target exactly when you reach the end.',
    'The straight way rarely adds up, so you’ll need to wander, but every extra square counts against you: par is the fewest squares that can make the target. Drag back to undo, or tap a square on the path to cut it back. Monday is a 5×5 grid; from Thursday it’s 6×6 with longer detours. One grid a day, the same for everyone; your best try counts. On a keyboard, the arrows step the path.',
  ],
  'rule-stack': [
    'Pick a colour and tap squares of the 4×4 grid to paint them; tap a square again to clear it. Each colour also has a shape (● ▲ ■ ◆), so you can play without telling colours apart. The rules so far are listed under the grid, each with a ✓ or ✗.',
    'When every rule holds, a new one arrives, like “no two red squares touch” or “every row has a blue”, and it may break your grid. There are twelve rules a day; all twelve can always hold at once. Your score is how many you clear, then your time. Each try gets twelve new rules; the first is the same for everyone. On a keyboard, arrows move, 1 to 4 paint and 0 clears.',
  ],
  'dots-and-boxes': [
    'Take turns drawing one line between two neighbouring dots. Whoever draws the fourth side of a box claims it and must draw again. When every line is drawn, the player with more boxes wins. Tap near a line to draw it; on a keyboard, Tab to a line and press Enter.',
    'Play the computer (easy is a 3×3 board, medium and hard are 4×4), a friend on this phone, or a friend on their own phone with a room link. The trick: near the end, every line gives boxes away. Count the safe lines left so your opponent has to open the first long chain, and sometimes leave the last two boxes of a chain to keep control. Hard plays that way.',
  ],
  'letter-race': [
    'Make a room and send the link: two to eight friends, each on their own phone. When the host starts, everyone gets the same seven letters after a three-second countdown. Tap letters (or type them) to spell a word and press Enter; each letter can be used as often as it shows on the tiles. Words need three letters or more and must be in the word list.',
    'You have one minute. Points go by length: 1 for three letters, 2 for four, 4 for five, 6 for six and 10 for a word that uses all seven. When time is up, a word that only you found scores double. Shuffle the tiles to see new words; at the end you see everyone’s words and some that nobody found. The word list is common English words from SCOWL.',
  ],
  'higher-lower': [
    'Create a room and send the link (or the five-letter code); two to eight players can join. When everyone is ready, the host starts the quiz. Each question shows one country’s population or land area; say whether a second country’s number is higher or lower. You have ten seconds.',
    'The fastest right answer gets 3 points, the next 2, and every other right answer 1. Each phone times its own answer, so a slow connection doesn’t cost you. Ten questions, then the final scores. The numbers are the World Bank’s: population for 2023 and land area for 2022.',
  ],
  'quick-draw': [
    'Create a room and send the link (or the five-letter code); two to eight players can join. Everyone takes one turn to draw. The drawer sees a word and has 45 seconds to draw it; everyone else sees the drawing appear live and types guesses.',
    'The first right guess scores 2 points, and the drawer gets 1 for a drawing someone guessed. Plurals and capitals don’t matter, and a guess one letter off shows “close!” only to you. Guesses are shown only to your room and are filtered for rude words.',
  ],
  'huarong-pass': [
    'Blocks sit in a tray four squares wide and five tall, with a gap in the bottom edge. Drag a block (or tap it, then tap where it should go) to slide it through the empty squares; it can turn corners. Get the big block to the bottom middle and it slides out.',
    'One move is one block moved any distance, and moving the same block again straight away is still the same move, the way the puzzle has always been counted. Each tray says the fewest moves possible, found by a computer trying every position. Three stars means you matched it without a hint.',
    "Known in China as Huarong Dao, after the pass where the warlord Cao Cao (the big block) escaped his enemies' generals (the long blocks) and soldiers (the small ones). Sliding-block trays like it were sold in Europe and America from about 1900. The classic layout, level 37 here, takes at least 81 moves.",
  ],
  'chinese-rings': [
    "Rings hang on a wire loop, numbered from the loop's open end on the right. Tap a ring to move it on or off. Ring 1 can always move. Any other ring can move only when the ring just before it is on and every ring before that is off.",
    'That one rule makes a long chain: three rings take 5 moves, five take 21, nine take 341. Each level says the fewest moves; going back the way you came costs extra. Some levels ask you to put rings on, or to make a pattern, shown above the loop.',
    "Called the Baguenaudier in France and Cardano's rings in Italy, the puzzle is known in China as the Nine Linked Rings, and is said to be about a thousand years old. Its sequence of moves is the same one later used in computers as the Gray code.",
  ],
  'four-cubes': [
    "The cubes stand in a column, every face painted one of four colours, and each colour has its own mark (circle, square, triangle, diamond). Turn the cubes until each of the stack's four long sides shows every colour once. Drag across a cube to roll it a quarter-turn that way, or pick a cube and use the turn, tip and lean keys. Turning the whole stack to look round the back is free, and the strip beside it shows all four sides flat.",
    "Each quarter-turn of one cube counts as one turn; turning the stack to look doesn't count. Every stack has just one answer (the same answer turned round or stood on its head counts once), and the target is the fewest turns from where the cubes start to it, found by a computer trying every way. Three stars means you matched it without a hint. The first levels have two cubes and two colours, then three, then four.",
    'Puzzles of four coloured cubes to be stacked so that every side shows every colour were sold in the first half of the 1900s, under names such as the Great Tantalizer, and a plastic version became a best-seller in the late 1960s. Mathematicians like it because the hard part, which faces go round the sides, can be worked out on paper with a small diagram of the colours instead of by trial and error.',
  ],
  'twin-rings': [
    'Two brass rings of glass marbles cross at two points, so the marbles there belong to both rings. Turn a ring one slot at a time: drag round it, press the arrow keys beside it, or tab to a ring and use the arrow keys on your keyboard. Every colour has its own mark as well. Put each marble on the faint colour behind its slot.',
    'One step is one ring turned by one slot. Each puzzle was mixed up with a number of random steps, and a computer searching from both ends at once finds the true fewest steps back, which is the target shown. Three stars means you matched it without a hint. Early levels have small rings and two colours; later ones have three and four colours on bigger rings.',
    'Puzzles with two crossing rings of balls go back to at least the 1890s, when the first ones were patented in the United States, and the idea has been made again in many forms since. This frame and its patterns are our own.',
  ],
  'matchsticks': [
    'Matches lie on the lines of a grid or as digits and signs. Each puzzle says how many to move (or take away) and what to make: so many squares, of any size, with every match part of a square; or a true sum, where a match can move within a digit, jump to another digit, or turn a minus into a plus. Drag a match to an empty place, or tap it and then tap the place.',
    'The number of matches is fixed, so your time is the score, and any solve without a hint earns three stars. Moving the same match twice still counts as one match moved. When you have used them all and it isn’t right yet, undo or start over. A hint shows one match that moves and where it goes. Every puzzle was checked by a computer that tried every move: each needs exactly the matches it says, and has only one or a few answers.',
    'Matchstick puzzles were a Victorian parlour pastime and turn up in puzzle books from the late 1800s on. A few of the squares puzzles here are old favourites: twelve matches making four small squares, seventeen making six, and twenty-four making a three-by-three grid.',
  ],
  'secret-box': [
    'Drag the box to turn it and see every face. Drag a panel along its groove (or tap it, then tap an arrow) to slide it one step. A panel that something inside is holding just clicks and stays put. Some panels slide but lead nowhere and have to go back. When the lid is free it slides off, and the box opens.',
    'One move is one panel sliding one step, the way these boxes are counted. Each box says the fewest moves that open it, found by a computer trying every position. Three stars means you matched it without a hint; a hint shows the next panel to slide and which way.',
    'Puzzle boxes like this, himitsu-bako, have been made in the Hakone region of Japan since the late 1800s, many covered in yosegi, a marquetry of small pieces of different woods. Box makers name them by how many moves open them, from a few steps to dozens.',
  ],
  'river-crossing': [
    "Everyone starts on the near bank. Tap someone to put them in the boat (tap again to take them out), then tap the boat or Row across. The boat only holds so many, and someone who can row must be aboard. Each level has its own rules, written above the river: who can't be left with whom, or that the bears may never outnumber the explorers on a bank where there are explorers. A crossing that would break a rule is shown going wrong, turned back, and not counted.",
    'One crossing is one trip of the boat, either way. Each level says the fewest crossings possible, found by a computer trying every way the banks can be. On the bridge levels the torch lasts a set number of minutes and each walk takes as long as the slower walker, so the clock is a rule and crossings are still the score. Three stars means you matched the fewest without a hint.',
    'River-crossing puzzles are among the oldest written puzzles. The wolf, goat and cabbage, a family sharing a small boat, and a version of the jealous couples all appear in a collection of problems for young people attributed to Alcuin of York, from about 800 AD. The explorers-and-bears kind (usually told with missionaries) became popular in the 1800s; the torch and the bridge is much newer, from the late 1900s.',
  ],
  'water-jugs': [
    'Tap a jug to pick it up, then tap another jug to pour into it, the drain to empty it, or the tap to fill it. You can also tap the tap first and then a jug, or drag one jug onto another. A pour stops when the first jug is empty or the second is full, because the jugs have no markings in between. Some levels have no tap or drain: then you share out what is already there.',
    'Every fill, empty or pour is one move. Each level shows the fewest moves possible, found by a computer trying every way the jugs can be filled. Three stars means you matched it without a hint.',
    'Claude-Gaspard Bachet de Méziriac put a jug-measuring puzzle in his 1612 book of mathematical recreations, Problèmes plaisans et délectables. The best-known version, sharing eight pints into two equal halves with jugs of 8, 5 and 3, goes back further, to Niccolò Tartaglia in the 1500s.',
  ],
  'twelve-coins': [
    'Tap coins to put them on a pan (tap a pan to choose which one; tap a coin on a pan to take it off), then press Weigh. Both pans need the same number of coins. Use the small chip under each coin to keep notes: maybe heavy, maybe light, or genuine. When you are sure, tap Name the fake and pick the coin and whether it is heavier or lighter.',
    "Each weighing counts. The scale is never lucky for you: the fake isn't decided until it has to be, and each weighing tips whichever way leaves the most answers possible. So naming a coin while two or more answers still fit is always wrong, and that try starts again. Each level shows the fewest weighings that always work, proved by a computer trying every weighing; three stars means you matched it without a hint.",
    'Puzzles about finding a false coin with a balance became famous in the 1940s, when the twelve-coin version, where the fake may be heavier or lighter and you have three weighings, went round among mathematicians and in puzzle columns. It has been a favourite ever since.',
  ],
  'pentomino-box': [
    'Each piece is five squares joined edge to edge; there are twelve shapes, each marked with its letter. Drag a piece from the tray into the box, or tap it and then tap a square in the box. Tap a chosen piece again, or use Turn, to rotate it a quarter turn; Flip turns it over. Tap a piece in the box to take it back out.',
    'Fill the box with no gaps and no overlaps: any way that fits counts. Your time is the score, so faster is better, and every level gives three stars unless you used a hint. A hint puts one piece where it fits in a way that can still be finished, or tells you which piece to take out if the box can no longer be completed.',
    "Solomon Golomb named and studied pentominoes from 1953, and Martin Gardner's magazine column made them famous a few years later. The 6×10 box can be filled in 2,339 different ways (not counting turned or mirrored copies of a filling), the 3×20 box in only two.",
  ],
  'peg-solitaire': [
    'Drag a peg over a neighbouring peg into the empty hole just beyond it, or tap the peg and then the hole. The peg you jumped over comes off the board. On the square boards pegs jump up, down, left or right; on the triangle they jump along its three directions. Finish with a single peg, in the marked hole when there is one.',
    'A run of jumps by the same peg, one straight after another, counts as one move, the way the game has long been counted. Each level shows the fewest moves possible, found by a computer search, and three stars means matching it without a hint. A hint shows the next jump of a winning line from where you are, or tells you when there is no way left to one peg.',
    'The game was played in France by the late 1600s: an engraving dated 1697 shows a princess playing it, and it spread across Europe from there. On the 33-hole English board the classic game, from a full board with the centre empty to one peg in the centre, can be done in 18 moves, and it has been proved that none is shorter.',
  ],
  'rolling-die': [
    'Roll the die one square up, down, left or right: swipe, use the arrow keys, or tap a square next to it. It tips over as it rolls, so a new face comes up on top (opposite faces always add up to 7). It can land on a blank square, or on a numbered square only if that number is the face that comes up. Dark squares are walls.',
    'Reach the brass goal square with 6 on top (or the face the board asks for). Every roll counts as one move, and each board shows the fewest rolls possible, found by a computer trying every square and every way the die can face. Three stars means matching it without a hint; a hint shows the next roll of a shortest way from where you are.',
    'Puzzles about rolling a die or a cube across a grid of squares turned up in puzzle books and magazine columns during the 20th century. These boards are our own, made by computer and checked for the fewest rolls.',
  ],
  'tangram': [
    'Drag the pieces from the tray onto the dark shape on the felt. Tap a piece to turn it an eighth of a turn; the parallelogram can also be flipped over with the Flip key. Pieces snap gently corner to corner. Drag a piece off the felt to put it back. The figure is done when the pieces cover the whole shape and nothing else, in any arrangement that works.',
    'Your time is the score for today’s figure: everyone gets the same one, easier early in the week and hardest at the weekend. In the levels, a figure solved without a hint earns three stars; a hint puts one piece in its place.',
    'The tangram comes from China, where it was known as the seven-board of skill; the first books of its figures were printed there in the early 1800s. It reached Europe and America around 1817 and became a craze. The pieces are cut from one square, and thousands of figures have been published since.',
  ],
  'stomachion': [
    'Drag the pieces from the tray onto the dark shape on the felt; they snap to a grid. Tap a piece to turn it a quarter turn, and use the Flip key to turn it over. Drag a piece off the felt to put it back. The figure is done when the pieces cover the whole shape and nothing else, in any arrangement that works. The first levels use only some of the pieces or fix most of them in place for you.',
    'Your time is the score for today’s figure: everyone gets the same one, with fewer pieces to place early in the week and the hardest figures at the weekend. In the levels, a figure solved without a hint earns three stars; a hint puts one piece in its place.',
    'The Stomachion is described in a fragment of a work by Archimedes, written about 250 BC, that survives in the Archimedes Palimpsest, a prayer book written over his text in the Middle Ages. That makes it one of the oldest known puzzles. The fourteen pieces cut from a square, every corner on a 12 by 12 grid, follow the usual modern reconstruction; in 2003 Bill Cutler found by computer 536 different ways to make the square from them.',
  ],
  'four-pieces': [
    'Drag the four pieces from the tray onto the dark shape on the felt; they snap to a grid. Tap a piece to turn it a quarter turn, and use the Flip key to turn it over. Drag a piece off the felt to put it back. The shape is done when the pieces cover it exactly, in any arrangement that works. The notched pentagon is the awkward one: it rarely goes where you first try it.',
    'Your time is the score for today’s shape: everyone gets the same one, simple shapes early in the week and the trickiest at the weekend. In the levels, a shape solved without a hint earns three stars; a hint puts one piece in its place.',
    'T puzzles like this one were popular giveaways around 1900, printed with a firm’s name as an advertisement. They came in several versions; the pieces here are our own cut of a 6 by 8 T, with the same kind of notched pentagon that makes the classic one hard.',
  ],
}
