"""The product photos and where each clock roughly is in them: centre, dial pitch and the direction of twelve o'clock (degrees
clockwise); -1 at the end for a photo of the back."""
A = 'dev-assets/clocks/photos/'
B = 'dev-assets/clocks/cubein/'
PHOTOS = {
    'cube4you-3x3-clock-plus': [(A + 'cube4you-3x3-clock-plus-0.jpg', (450, 302), 109, 24)],
    'cube4you-4x4-clock': [(A + 'cube4you-4x4-clock-0.jpg', (450, 298), 108, 0)],
    'cube4you-5x5-clock': [(A + 'cube4you-5x5-clock-0.jpg', (454, 294), 90, 0)],
    'cube4you-5x5-clock-plus': [(A + 'cube4you-5x5-clock-plus-1.png', (594, 572), 168, 1)],
    'cube4you-6x6-clock': [(A + 'cube4you-6x6-clock-0.jpg', (450, 302), 68, 0)],
    'cube4you-7x7-clock': [(A + 'cube4you-clock-7x7-1.png', (602, 545), 127, 0)],
    'cube4you-7x7-plus-clock': [(A + 'cube4you-7x7-plus-clock-0.png', (394, 299), 59, 0)],
    'cube4you-8x8-clock': [(A + 'cube4you-8x8-clock-0.png', (393, 285), 53, 0)],
    'cube4you-8x8-maze-clock': [(A + 'cube4you-8x8-maze-clock-0.png', (406, 288), 54, 0)],
    'cube4you-maze-4x4-clock': [(A + 'cube4you-maze-4x4-clock-2.png', (596, 590), 213, 0), (A + 'cube4you-maze-4x4-clock-1.png', (622, 578), 205, -8)],
    'cube4you-4x4-uni-wheel-clock': [(A + 'cube4you-4x4-uni-wheel-clock-0.png', (401, 298), 101, -29.5)],
    'cube4you-5x5-uni-wheel-clock': [(A + 'cube4you-5x5-uni-wheel-clock-0.png', (398, 297), 90, -1)],
    'cube4you-6x6-uni-wheel-clock': [(A + 'cube4you-6x6-uni-wheel-clock-0.png', (399, 287), 91, 0)],
    'cube4you-clock-21': [(A + 'cube4you-clock-21-0.png', (413, 297), 102, 0)],
    'cube4you-hexagram-13-clock': [(A + 'cube4you-hexagram-13-clock-0.jpg', (447, 310), 121, 36.4)],
    'cube4you-hexagram-19-clock': [(A + 'cube4you-hexagram-19-clock-0.jpg', (451, 302), 111, 40.6)],
    'cube4you-hexagram-19-uni-wheel-clock': [(A + 'cube4you-hexagram-19-uni-wheel-clock-0.png', (388, 297), 105, -9)],
    'cube4you-hexagram-22-clock': [(A + 'cube4you-hexagram-22-clock-1.png', (600, 590), 206, -9)],
    'cube4you-hexagram-37-clock': [(A + 'cube4you-hexagram-37-clock-0.png', (421, 283), 73, 40), (B + 'cube4you-hexagram-clock-37-magnetic-2.img', (388, 408), 105, 180)],
    'cube4you-triangle-10-clock': [(A + 'cube4you-triangle-10-clock-1.png', (663, 645), 215, 10), (B + 'cube4you-triangle-10-magnetic-clock-3d-printed-0.img', (412, 478), 179, 0, -1)],
    'cube4you-pentagon-clock': [(A + 'cube4you-pentagon-clock-0.png', (197, 191), 73, 0), (A + 'cube4you-pentagon-clock-0.png', (601, 394), 75, 2, -1)],
    'qiyi-magnetic-clock': [(A + 'qiyi-magnetic-clock-blue-0.jpg', (631, 366), 97, 0), (A + 'qiyi-magnetic-clock-blue-1.jpg', (624, 720), 190, 0)],
    'qiyi-triangle-clock': [(A + 'qiyi-triangle-clock-magnetic-0.png', (612, 330), 102, 0)],
    'qiyi-pentagram-clock': [(A + 'qiyi-pentagram-clock-magnetic-0.png', (623, 312), 76, 0)],
}

# More photos, by where the outermost dials are in them, clockwise. Which of them is which is found from the red twelve o'clock marks.
# The last number is 1 for the front and -1 for the back. A list of layout points in front means those dials instead.
C = B + 'cube4you-'
U = B + 'cube4u-'
CORNERS = {
    'cube4you-3x3-clock-plus': [(B + 'c4u-clk-0.img', [(216, 159), (571, 159), (657, 486), (143, 492)], 1)],
    'cube4you-4x4-clock': [(U + '4x4-clock-magnetic-1.img', [(380, 121), (709, 304), (441, 599), (93, 356)], -1)],
    # The shop calls this one a Plus, but it has five dials along a side and 16 pins.
    'cube4you-5x5-clock': [(U + '5x5-clock-plus-magnetic-0.img', [(291, 146), (693, 217), (569, 569), (78, 428)], -1)],
    'cube4you-5x5-clock-plus': [(U + '5x5-clock-plus-magnetic-2.img', [(69, 46), (226, 37), (238, 200), (83, 242)], 1)],
    'cube4you-6x6-clock': [(U + '6x6-clock-magnetic-0.img', [(252, 93), (687, 177), (609, 609), (75, 460)], 1)],
    'cube4you-7x7-clock': [(C + '7x7-clock-magnetic-0.img', [(201, 110), (721, 220), (589, 693), (90, 612)], 1)],
    'cube4you-7x7-plus-clock': [(C + '7x7-clock-plus-m-0.img', [(95, 262), (555, 97), (692, 526), (279, 706)], -1)],
    'cube4you-8x8-clock': [(C + '8x8-magnetic-clock-3d-printed-1.img', [(168, 190), (619, 200), (695, 557), (95, 552)], 1)],
    'cube4you-8x8-maze-clock': [(C + '8x8-magnetic-clock-3d-printed-3.img', [(60, 40.6), (200, 39.6), (208.5, 198), (43, 197)], 1)],
    # Its dials have the colour of the plate: these are the ends and bends of the line, along it.
    'cube4you-maze-4x4-clock': [(A + 'cube4you-maze-4x4-clock-2.png', [(280, 262), (496, 262), (496, 474), (272, 474), (272, 900), (486, 900), (486, 692), (696, 692), (696, 900), (910, 900), (904, 486), (706, 486), (706, 280), (910, 282)], 1),
                                (A + 'cube4you-maze-4x4-clock-1.png', [(260, 314), (480, 286), (504, 488), (290, 516), (356, 940), (568, 908), (536, 692), (746, 666), (774, 870), (960, 832), (900, 436), (688, 464), (676, 264), (880, 244)], -1)],
    'cube4you-4x4-uni-wheel-clock': [(C + '4x4-unicycle-magnetic-clock-0.img', [(80, 90), (111, 71.6), (131, 104), (99.6, 123)], 1, [(-.5, .5), (.5, .5), (.5, -.5), (-.5, -.5)])],
    'cube4you-5x5-uni-wheel-clock': [(C + '5x5-unicycle-magnetic-clock-0.img', [(123, 53), (219, 105), (170, 203), (64, 148)], 1, [(0, 2), (2, 0), (0, -2), (-2, 0)])],
    'cube4you-6x6-uni-wheel-clock': [(C + '6x6-unicycle-magnetic-clock-0.img', [(70, 23.4), (139, 23.4), (141, 129.5), (61.6, 129.5)], 1, [(-1.4142, 2.1213), (1.4142, 2.1213), (1.4142, -2.1213), (-1.4142, -2.1213)])],
    'cube4you-clock-21': [(C + 'clock-21-magnetic-0.img', [(42.4, 64.3), (139, 38.5), (169.4, 134), (70, 166)], 1)],
    'cube4you-hexagram-13-clock': [(B + 'c4u-hexagram-clock-13-magnetic-0.img', [(495, 147), (686, 347), (581, 601), (321, 670), (127, 493), (216, 242)], -1)],
    'cube4you-hexagram-19-clock': [(B + 'c4u-hexagram-clock-19-magnetic-0.img', [(80, 47), (160.6, 43.5), (210, 105), (171, 191), (73.6, 190), (32.4, 114)], -1)],
    'cube4you-hexagram-19-uni-wheel-clock': [(C + 'unicycle-19-magnetic-clock-0.img', [(235, 159), (552, 165), (673, 397), (559, 641), (244, 645), (124, 397)], -1)],
    'cube4you-hexagram-22-clock': [(C + 'hexagram-clock-21-magnetic-3d-printed-0.img', [(65, 96), (196.6, 48.5), (255, 201), (122, 252)], 1, [(-1.5, 1.732), (1.5, 1.732), (1.5, -1.732), (-1.5, -1.732)])],
}
