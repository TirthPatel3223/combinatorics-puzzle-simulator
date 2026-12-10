"""Hand-picked face corners in each reference photo (dev-assets/duoaxis/photos).

Corners are given in the face's canonical order TL, TR, BR, BL as seen from outside:
world x = R(red), y = U(white), z = F(green);
U up=-z right=+x | D up=+z right=+x | F up=+y right=+x
B up=+y right=-x | R up=+y right=-z | L up=+y right=+z
These are rough (about 10 px); fit.py refines them against the cut model.
"""

A = "cubein_Mf8-AJ-Duo-Axis-Cube-3.jpg"
B = "cubein_Mf8-AJ-Duo-Axis-Cube-4.jpg"
C = "cubein_Mf8-AJ-Duo-Axis-Cube.jpg"
D = "cubein_H69094ccb2ee94a318e0365006069246fG.webp"
E = "cubein_Hf7413449e97547e1b4fc4b32f5cdf1f7v.webp"
F = "cubicle_black.jpg"
H = "museum_07.jpg"  # mf8 milky body: grooves are pale, not black
I = "zii_02.jpg"  # blue, red, yellow
J = "zii_03.jpg"  # orange, green, white

VIEWS = [
    ("U", "A", A, [(412, 305), (84, 184), (378, 76), (692, 184)]),
    ("B", "A", A, [(84, 190), (412, 308), (412, 700), (102, 568)]),
    ("L", "A", A, [(415, 310), (692, 185), (672, 540), (415, 700)]),
    ("D", "B", B, [(418, 290), (116, 196), (400, 121), (698, 200)]),
    ("F", "B", B, [(418, 700), (118, 590), (112, 195), (418, 302)]),
    ("L", "B", B, [(685, 592), (422, 700), (420, 302), (702, 198)]),
    ("U", "C", C, [(560, 692), (560, 402), (736, 303), (736, 568)]),
    ("B", "C", C, [(556, 402), (556, 692), (320, 598), (303, 328)]),
    ("R", "C", C, [(736, 300), (558, 398), (303, 325), (498, 234)]),
    ("U", "D", D, [(605, 640), (190, 728), (120, 448), (697, 352)]),
    ("F", "D", D, [(700, 345), (125, 440), (68, 100), (512, 53)]),
    ("B", "E", E, [(40, 213), (335, -5), (692, 163), (428, 475)]),
    ("R", "E", E, [(110, 440), (40, 215), (425, 478), (395, 648)]),
    ("D", "E", E, [(560, 450), (398, 645), (430, 478), (695, 168)]),
    ("U", "F", F, [(693, 268), (697, 550), (478, 470), (474, 207)]),
    ("B", "F", F, [(700, 550), (697, 268), (877, 192), (870, 462)]),
    ("L", "F", F, [(695, 265), (474, 205), (665, 140), (875, 190)]),
    # museum_02.jpg (AJ's 2014 prototype) is deliberately left out: it splits
    # several cells differently from the mass-produced mf8 puzzle.
    ("D", "H", H, [(186, 203), (14, 86), (172, 2), (335, 85)]),
    ("B", "I", I, [(75, 160), (500, 97), (822, 232), (360, 318)]),
    ("R", "I", I, [(75, 660), (75, 160), (360, 318), (360, 835)]),
    ("D", "I", I, [(812, 720), (362, 835), (362, 320), (822, 232)]),
    ("U", "J", J, [(815, 245), (800, 742), (303, 835), (305, 300)]),
    ("F", "J", J, [(303, 298), (303, 835), (102, 620), (100, 133)]),
    ("L", "J", J, [(815, 243), (303, 298), (100, 133), (578, 70)]),
    ("R", "K", "zii_10.jpg", [(345, 395), (345, 875), (130, 645), (115, 175)]),
    ("F", "K", "zii_10.jpg", [(835, 270), (345, 395), (115, 175), (590, 80)]),
]

# Views whose grooves are found by low saturation instead of darkness.
PALE_GROOVES = {"DH", "RK", "FK"}
