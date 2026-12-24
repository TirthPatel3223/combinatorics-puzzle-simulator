"""The photographs of the layover: which part of which picture, and the position the puzzle is in. dev-assets/ is not in the repo."""


def circ(style, faces, rho): return {'circles': {'style': style, 'rho': rho, 'faces': faces}}


W, C = 1.18, 1.2
J = []


def job(name, id, photo, roi, alg='', **k): J.append(dict(name=name, id=id, photo=photo, roi=roi, alg=alg, **k))


def wit(name, id, faces, photo, roi, alg='', **k): job(name, id, photo, roi, alg, bad=circ('locked', faces, 1.02), **k)


F = (0, 0, 350, 350)
wit('w333-a', '3x3x3-super', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x3-1.jpg', (560, 30, 1095, 640))
wit('w333-b', '3x3x3-super', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x3-3.jpg', (20, 20, 560, 625))
wit('w333-00', '3x3x3-super-00', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x3-00-cuboid-1.jpg', (480, 120, 820, 520), up='B')
wit('w334-a', '3x3x4-super', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x4-1.jpg', (520, 15, 1000, 560))
wit('w334-b', '3x3x4-super', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x4-3.jpg', (10, 5, 520, 550), up='D')
wit('w334-01-a', '3x3x4-super-01', {'U': 1, 'D': 0}, 'photos/witeden-super-3x3x4-01-cuboid-1.jpg', (480, 110, 830, 530))
wit('w334-01-b', '3x3x4-super-01', {'U': 1, 'D': 0}, 'museum/07859-01.jpg', F)
wit('w335-i-a', '3x3x5-super-i', {'U': 0}, 'photos/witeden-super-3x3x5-i-cuboid-1.jpg', (460, 80, 790, 550))
wit('w335-i-b', '3x3x5-super-i', {'U': 0}, 'museum/07860-01.jpg', F)
wit('w335-ii-a', '3x3x5-super-ii', {'U': 1}, 'photos/witeden-super-3x3x5-ii-cuboid-1.jpg', (455, 55, 800, 575))
wit('w335-ii-b', '3x3x5-super-ii', {'U': 1}, 'museum/07861-01.jpg', F)
wit('w335-00-a', '3x3x5-super-00', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x5-00-cuboid-1.jpg', (460, 65, 815, 565))
wit('w335-00-b', '3x3x5-super-00', {'U': 0, 'D': 0}, 'museum/07862-01.jpg', F)
wit('w335-01-a', '3x3x5-super-01', {'U': 0, 'D': 1}, 'photos/witeden-super-3x3x5-01-cuboid-1.jpg', (460, 65, 815, 565))
wit('w335-01-b', '3x3x5-super-01', {'U': 0, 'D': 1}, 'museum/07863-01.jpg', F)
wit('w336-a', '3x3x6-super', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x6-cuboid-1.jpg', (465, 75, 770, 560))
wit('w336-b', '3x3x6-super', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x6-cuboid-2.jpg', (470, 60, 780, 545))
job('cubic-a', '3x3x4-cubic', 'photos/cube4you-cubic-3x3x4-1.jpg', (385, 10, 750, 430), up='U', seg={'chroma': 70}, bad={'widths': {'X': [2, 2, 2], 'Y': [1.4, 1.6, 1.6, 1.4], 'Z': [2, 2, 2]}})
job('cubic-b', '3x3x4-cubic', 'photos/cube4you-cubic-3x3x4-2.jpg', (390, 40, 745, 430), up='U', seg={'chroma': 70}, bad={'widths': {'X': [2, 2, 2], 'Y': [1.4, 1.6, 1.6, 1.4], 'Z': [2, 2, 2]}})
S = {'style': 'stem', 'rho': .5, 'faces': {'U': 0, 'D': 0}}
job('w224-a', '2x2x4-super', 'photos/witeden-super-2x2x4-cuboid-1.jpg', (455, 80, 775, 550), 'F2 L2', seg={'groove': 14, 'white': 150}, bad={'circles': S})
job('w224-b', '2x2x4-super', 'photos/witeden-super-2x2x4-cuboid-2.jpg', (470, 80, 790, 550), 'F2 L2', seg={'groove': 14, 'white': 150}, bad={'circles': S})
job('tomz-a', '4x4x6-super', 'photos/tomz-super-4x4x6-cuboid-1-1.jpg', (365, 70, 790, 590))
wit('w333-00-b', '3x3x3-super-00', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x3-00-cuboid-2.jpg', (465, 120, 810, 520), up='B')
wit('w334-01-c', '3x3x4-super-01', {'U': 1, 'D': 0}, 'photos/witeden-super-3x3x4-01-cuboid-2.jpg', (460, 110, 815, 530))
wit('w335-i-c', '3x3x5-super-i', {'U': 0}, 'photos/witeden-super-3x3x5-i-cuboid-2.jpg', (110, 80, 445, 550))
wit('w335-00-c', '3x3x5-super-00', {'U': 0, 'D': 0}, 'photos/witeden-super-3x3x5-00-cuboid-2.jpg', (460, 65, 815, 565))
wit('w335-01-c', '3x3x5-super-01', {'U': 0, 'D': 1}, 'photos/witeden-super-3x3x5-01-cuboid-2.jpg', (462, 65, 815, 550))
# Turned positions of the museum's photographs: they show what the circles do.
wit('w334-01-white', '3x3x4-super-01', {'U': 1, 'D': 0}, 'museum/07859-04.jpg', F, partial=[['U', 51]])
wit('w334-01-yellow', '3x3x4-super-01', {'U': 1, 'D': 0}, 'museum/07859-05.jpg', F, partial=[['D', -49]], up='D')
wit('w335-i-turn', '3x3x5-super-i', {'U': 0}, 'museum/07860-03.jpg', F, partial=[['U', 46]])
wit('w335-ii-turn', '3x3x5-super-ii', {'U': 1}, 'museum/07861-03.jpg', F, partial=[['U', 50]])
wit('w335-00-flip', '3x3x5-super-00', {'U': 0, 'D': 0}, 'museum/07862-06.jpg', F, 'R2 L2')
wit('w335-01-flip', '3x3x5-super-01', {'U': 0, 'D': 1}, 'museum/07863-06.jpg', F, 'R2 L2')
JOBS = J
