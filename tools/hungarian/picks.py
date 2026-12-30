"""The balls of the Hungarian Rings on three photos, by place.

Places are named after the model's: ring L or R and a number from the upper crossing (L0 = R0 is that crossing, L15 = R15 the
lower one), counted outwards (L anticlockwise, R clockwise). The museum photo stands like the model; the two of Storer's archive
show the puzzle turned by half a turn. The photos are not in the repository (dev-assets is ignored):

  museum-01.jpg    https://twistypuzzles.com/museum/large/01251-01.jpg
  storer-blue.jpg  https://www.cs.brandeis.edu/~storer/JimPuzzles/SLIDE/HungarianRings/HungarianRingsPhoto.jpg
  storer-green.jpg https://www.cs.brandeis.edu/~storer/JimPuzzles/SLIDE/HungarianRings/HungarianRingsGreen.jpg
"""

PHOTOS = 'dev-assets/hungarian-rings/photos'

PLACES = [f'L{k}' for k in range(20)] + [f'R{k}' for k in range(1, 20) if k != 15]


def _ring(name, numbers, points):
    return {f'{name}{k}': p for k, p in zip(numbers, points)}


# Picked by eye; fit.py moves each to the middle of its blob. The museum picks are on the photo enlarged four times.
MUSEUM = {p: (x / 4, y / 4) for p, (x, y) in {
    **_ring('L', range(20), [
        (705, 450), (612, 390), (510, 358), (395, 360), (285, 395), (200, 465), (130, 560), (105, 660), (105, 760), (145, 875),
        (205, 965), (300, 1030), (405, 1058), (515, 1055), (620, 1018), (705, 955), (778, 860), (802, 755), (800, 645), (770, 540)]),
    **_ring('R', [*range(1, 15), *range(16, 20)], [
        (795, 395), (895, 362), (1003, 362), (1105, 395), (1195, 455), (1262, 545), (1305, 650), (1303, 765), (1265, 870),
        (1205, 958), (1115, 1022), (1012, 1058), (900, 1058), (795, 1030), (630, 860), (602, 755), (603, 640), (625, 510)]),
}.items()}

BLUE = {
    **_ring('L', range(1, 20), [
        (690, 750), (775, 818), (888, 858), (1015, 870), (1135, 855), (1240, 805), (1318, 725), (1362, 640), (1372, 535),
        (1350, 440), (1283, 350), (1185, 290), (1075, 245), (962, 230), (848, 255), (742, 300), (662, 373), (612, 462), (598, 560)]),
    'L0': (627, 660),
    **_ring('R', [*range(1, 15), *range(16, 20)], [
        (500, 690), (378, 685), (268, 645), (182, 580), (125, 495), (110, 400), (125, 305), (180, 225), (262, 155), (362, 105),
        (470, 80), (583, 92), (688, 130), (775, 190), (865, 350), (855, 450), (815, 540), (733, 612)]),
}

GREEN = {
    **_ring('L', range(1, 20), [
        (800, 765), (910, 825), (1035, 850), (1165, 845), (1290, 810), (1380, 745), (1445, 650), (1470, 555), (1455, 450),
        (1400, 355), (1312, 270), (1200, 220), (1085, 190), (960, 195), (850, 225), (755, 295), (690, 385), (665, 480), (670, 585)]),
    'L0': (725, 685),
    **_ring('R', [*range(1, 15), *range(16, 20)], [
        (610, 712), (485, 720), (355, 700), (250, 655), (170, 575), (125, 480), (115, 375), (145, 280), (222, 190), (320, 125),
        (435, 80), (548, 75), (665, 100), (760, 145), (905, 318), (912, 420), (885, 525), (825, 605)]),
}


def _colours(spec):
    out = {}
    for colour, places in spec.items():
        for p in places.split():
            out[p] = colour
    assert sorted(out) == sorted(PLACES), sorted(set(PLACES) ^ set(out))
    return out


def _span(ring, a, b):
    return ' '.join(f'{ring}{k}' for k in range(a, b + 1))


# Which colour sits where on each photo. The museum shows the arrangement the model starts from.
COLOURS = {
    'museum-01.jpg': _colours({
        'red': f'{_span("L", 0, 5)} {_span("L", 16, 19)}', 'yellow': _span('L', 6, 14), 'black': _span('R', 1, 10),
        'blue': f'L15 {_span("R", 11, 14)} {_span("R", 16, 19)}'}),
    'storer-blue.jpg': _colours({
        'red': f'L0 {_span("R", 1, 5)} {_span("R", 16, 19)}', 'blue': _span('R', 6, 14), 'yellow': _span('L', 1, 9),
        'black': _span('L', 10, 19)}),
    'storer-green.jpg': _colours({
        'yellow': f'L0 {_span("L", 1, 9)}', 'red': _span('R', 1, 9), 'green': f'{_span("R", 10, 14)} L15 {_span("R", 16, 19)}',
        'black': f'{_span("L", 10, 14)} {_span("L", 16, 19)}'}),
}

PICKS = {'museum-01.jpg': MUSEUM, 'storer-blue.jpg': BLUE, 'storer-green.jpg': GREEN}
