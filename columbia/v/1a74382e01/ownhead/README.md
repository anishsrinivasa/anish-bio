# Players' own heads in the page

- `headmath.wasm`, `headmath_wasm.js`: `src/headmath.cpp` of the engine, built by `tools/person/own/headmath.sh`; `headmath.js` calls it, `../headworker.js` does so in a worker, `../headcook.js` is the page's side of that worker (`cooker()`, `parseCooked()`) and the engine's (`headCook(Module)`).
- `look.js`: the renderer of the door; how to use it stands at its head. `look_shaders.js` and `look_tables.js` are made by `tools/person/own/look.py` out of `shaders/` and `assets/person`: run it again after changes to `face.*`, `strand.*`, `skinlight.glsl`, `ownscatter.frag`, `door*`, `camera.glsl`, `frame.glsl`.
- Beside them at run time: `face.bin`, `skin_n.jpg`, `fine_0eye_n.jpg`, `fine_1hair_n.jpg` of `assets/ownhead/shared`. `tools/web_build.sh` puts them into the site, the pores at half their size; where they are missing `makeLook()` fails and `portrait.js` draws as before.
- `door.js` is the door for a photograph (fetched only once one is chosen), `show.js` turns the head beside it, `ask.js` and `work.js` run the maker `make.js` in a worker, `change.js` changes a finished head without the photograph.
- Two more photographs, half from each side, or a turn before the camera (`turn.js`) are offered once the character stands there; all of it stays on the device.
- Where the maker is in doubt (`tell.doubts`) the door asks with small drawn heads (`doubts.js`); the answer goes back as `choices.hairKind`.
- `web/test/look.mjs` draws files of heads on bodies and writes pictures.

## Hair: handed over on 26 December to `claude/own-heads-hair`

State 0d1c15b7. Numbers are the test people of `tools/person/own/tuned_on.txt`, in the order in which they are measured.

1. How it hangs together (tools/ownhead/src): makeHair() in hair.cpp calls shell() (outline from the picture, thickness over the skull) - tiedBack() in hair_tied.cpp - settle() - dress() (hairline, coverage, colour, kind of curl) - strip() in hair_paint.cpp - shellMesh() and locks() in hair_locks.cpp - roots() or shorn() (what lies in the skin's picture) - finishMesh(). hair_cloth.cpp is caps and scarves, hair_ready.cpp the ten ready heads of hair. Hair::standing() says where short hair becomes skin (the fade). beard.cpp uses hair.h too: build everything anew when that header changes.
2. Works: outline, fades at temples and nape (12, 45, 53), curls and tufts (24, 43, 28), tied hair with a knot (30, 51), red and grey hair (18, 19, 49, 57), hair under caps (41, 42), the turban of 35.
3. Does not work well: 45 stands higher on top than in the picture; 19 has a notch at the left temple; 55 is very dark beside the cheek; 14 has a smooth straight band at the forehead (picture cut there); 39's brown curls come out grey; the scarf of 50 is nearly black and streaked at the side; 41 has a ragged dark patch under the peak; 17 has patches of dark and light beside the cheek; black tops shine grey (gloss of the sky). The engine's single hairs grow out of dreadlocks (15) like wires: the file has no kind for ropes.
4. Tied or short is weak evidence: about 76 of 100 right at one half on 75 people, left out one by one (measured before the last rule for shaved heads); hence the question at the door between .25 and .80.
5. hairMatch in look.cpp (own_get "match", goal .85): median about .95 for people 2 to 28 at the last state. Lowest: 42 .77, 51 .80, 15 .81, 3 .83, 47 .83; 41 .855, 52 .87, 24 and 28 .87. 44 and 57 give no value. It only sees the outline from the picture's own side, so look at the head from the side and from behind as well. I did not use look.py; I looked at sheets in the campus's shaders made with web/test/look.mjs.
6. Address sanitizer on the last state: no error for 17 29 15 50 34 54 44 22 8 and ready styles 0 to 6; styles 7 to 9 were not reached, the run was stopped.
7. I was about to look at all people once more from four sides at the last state. That was not finished: only 18 19 28 51 55 (before the very last changes) and 35 41 50 57 were looked at closely.
8. Next I would have taken: 45's height, the notch of 19, ropes as a kind of their own, fewer cards where the engine grows strands. The pictures of the blind test stay unseen; what was used is in tools/person/own/tuned_on.txt.

### Beards

Works: which people have a beard (s.sure, findBeard), short beards kept in the skin's picture, full beards (s.hang > .13: 06, 09, 34) as a shell plus cards; since the last commit their upper edge follows the picture (Person::cheek, height for every 2 degrees), thins out over 15 mm by single hairs in the skin (beardEdge) and in the shell's coverage (makeBeard), and what the picture does not show beside it is clean skin. own_beard(0) before own_step(2) takes any beard out of skin and mesh (own_beard(1) puts it back).
Does not: the cards of the full beard still look like flat bent bands at its foot and round the chin; 06: the strip before the ears is too even and lighter than the shell, greenish skin under the lip shows where the shell is thin; 09 without beard: lips stay dark because hair hides them; beards of 8 to 13 % hang and cheeks turned away on short beards (29) are untouched.
Next: the engine's strands rooted where Person::cheek and s.bU say (density: smooth(line + .001, line - .015, z)), colours from o.steps in makeBeard; then the shell only as a dark ground below them and the cards go.
Where: tools/ownhead/src/beard.cpp; findBeard is called in colour.cpp, beardEdge right after colour() in api.cpp.

## How far away the face was

`lens.js` reads the focal length that a camera wrote into a JPEG (Exif), on the device; nothing of it is kept or sent. `make.js` hands it to the sums (`own_lens`), together with the shortest it can have been. The points of the face hardly tell the distance, and a face thought too near comes out too broad. On heads of known shape: distance off by 41 % (spread) without the focal length, 6 % with it; portraits from 1.3 to 2 m 4.2 % too broad without, 2.3 % with. Many files have lost it on their way through other programs; then 1 m is taken for likely, as it is where the focal length would put the face nearer than 33 cm (a piece cut out).
