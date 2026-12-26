"""Where the puzzle is in each photo: mesh, photo, box of the puzzle as shares of the picture, yaw, pitch, more."""
P = [
 ('calvins-bandaged-2x2-asymmetric','calvins-bandaged-2x2-ai-asymmetric-0',(.54,.27,.93,.87),-50,28),
 ('calvins-bandaged-2x2-latch','calvins-bandaged-2x2-ai-latch-0',(.55,.27,.93,.87),-50,28),
 ('calvins-bandaged-2x2-symmetric','calvins-bandaged-2x2-ai-symmetric-0',(.55,.24,.97,.89),-40,25),
 ('calvins-maze-300-cube','calvins-bandaged-3x3-maze-300-cube-0',(.52,.21,.92,.86),-45,28),
 ('calvins-4x4-challenger','calvins-bandaged-4x4-challenger-0',(.48,.30,.935,.93),-35,20),
 ('calvins-evil-twin-4x4','calvins-evil-twin-4x4-0',(.225,.09,.78,.91),-40,22),
 ('calvins-evil-twin-4x4@U','calvins-evil-twin-4x4-1',(.27,.16,.81,.875),-40,22,dict(v=2,hollow=1)),
 ('calvins-evil-twin-4x4@Ui','calvins-evil-twin-4x4-1',(.27,.16,.81,.875),-40,22,dict(v=2,hollow=1)),
 ('calvins-padlock-cube','calvins-padlock-bandaged-3x3-0',(.60,.33,.93,.9),-25,25,dict(v=2,hold='UF',hollow=1)),
 ('calvins-padlock-cube','calvins-padlock-bandaged-3x3-4',(.245,.15,.67,.88),-35,25,dict(v=2,hold='UB',hollow=1)),
 ('calvins-padlock-cube','calvins-padlock-bandaged-3x3-5',(.25,.13,.69,.87),-45,25,dict(v=2,hold='UL',hollow=1)),
 ('calvins-padlock-cube','calvins-padlock-bandaged-3x3-8',(.29,.13,.72,.88),-40,25,dict(v=2,hold='UF',hollow=1)),
 ('troy-truncated-3d-star','calvins-troy-truncated-3d-star-0',(.585,.28,.95,.85),-45,25,dict(v=4,hide=[((.585,.80),(.66,.85),(.77,.86),(.88,.82),(.96,.78),(.96,1),(.585,1))],search=1,hollow=1)),
 ('troy-truncated-3d-star','calvins-troy-truncated-3d-star-1',(.055,.21,.345,.71),-45,30,dict(v=3,hollow=1)),
 ('chimera-5x5-asymmetric','chimera-bandaged-5x5-asymmetric-0',(.53,.21,.95,.86),-45,28),
 ('cubestyle-constrained-3x3x2','cubestyle-constrained-3x3x2-0',(.565,.34,.905,.90),-35,25),
 ('cubetwist-bandaged-kit@bar','cubetwist-bandaged-3x3-diy-kit-0',(.045,.24,.51,.84),-45,25),
 ('cubetwist-bandaged-kit','cubetwist-bandaged-3x3-diy-kit-0',(.495,.25,.945,.86),-45,25),
 ('david-tricky-cube','david-3x3-tricky-cube-v1-0',(.465,.24,.955,.88),-35,15),
 ('devil-twin-5x5','devil-twin-5x5-0',(.45,.19,.945,.86),-25,8),
 ('eitans-tricube','eitans-tricube-0',(.265,.09,.74,.94),0,10,dict(v=2,tri=1,hollow=1,hide=[((.2,.80),(.36,.86),(.5,.94),(.5,1),(.2,1)),((.8,.80),(.64,.86),(.5,.94),(.5,1),(.8,1))])),
 ('evgeniy-spiral-3x3','evgeniy-bandaged-3x3-spiral-cube-0',(.52,.2,.92,.84),-45,28),
 ('evgeniy-bricks-4x4','evgeniy-bandaged-4x4-bricks-cube-0',(.525,.23,.94,.87),-45,28),
 ('evgeniy-spiral-4x4','evgeniy-bandaged-4x4-spiral-cube-0',(.535,.23,.92,.87),-45,28),
 ('evgeniy-spiral-5x5','evgeniy-bandaged-5x5-spiral-cube-0',(.515,.22,.935,.88),-45,28,dict(v=2)),
 ('evgeniy-fence-4x4','evgeniy-fence-cube-bandaged-4x4-0',(.535,.23,.94,.87),-45,28),
 ('harley-jammed-512','harley-jammed-512-cube-0',(.525,.21,.945,.87),-45,28),
 ('harley-jammed-512','harley-jammed-512-cube-1',(.54,.2,.96,.87),-45,28),
 ('justin-pocket-change','justin-bandaged-5x5-pocket-change-0',(.55,.2,.985,.87),-45,28,dict(v=1)),
 ('muscle-man','muscle-man-fused-3x3-4x4-3x3-puzzle-0',(.115,.15,.89,.85),-45,20,dict(v=2,hollow=1)),
 ('okamoto-latch-cube-2','okamoto-latch-cube-ii-2-latches-0',(.525,.23,.94,.87),-45,28,dict(v=2)),
 ('okamoto-latch-cube','okamoto-official-latch-cube-0',(.095,.03,.885,.96),-45,30,dict(v=2)),
 ('okamoto-latch-cube','st_Rubik3x3x3LatchPhoto',(.01,.01,.99,.99),-45,30),
 ('okamoto-latch-cube','st_Rubik3x3x3LatchBack',(.01,.01,.99,.99),-45,30),
 ('okamoto-quarter-turn-cube','okamoto-quarter-turn-cube-0',(.13,.03,.85,.97),-45,30),
 ('tim-button-cube','tim-button-cube-1-hole-1-2-0',(.425,.22,.935,.98),-25,18,dict(v=2,hollow=1)),
 ('tomz-constrained-cube-270','tomz-constrained-3x3-cube-270-0',(.525,.22,.96,.865),-45,20),
 ('tomz-constrained-cube-180','tomz-constrained-cube-180-0',(.53,.22,.95,.865),-45,20),
 ('tomz-constrained-cube-180','tomz-constrained-cube-180-1',(.55,.22,.92,.78),-45,25,dict(v=2)),
 ('tomz-constrained-cube-90','tomz-constrained-cube-90-0',(.525,.22,.96,.865),-45,20),
 ('tomz-constrained-cube-90','tomz-constrained-cube-90-1',(.555,.22,.935,.79),-45,25,dict(v=2)),
 ('tomz-constrained-cube-ultimate','tomz-constrained-cube-ultimate-0',(.54,.21,.97,.85),-45,20),
 ('troy-3d-star','troy-3d-star-0',(.535,.23,.93,.86),-20,20,dict(v=3,search=1,hollow=1)),
 ('troy-3d-star','troy-3d-star-1',(.027,.27,.335,.74),-45,30,dict(v=3,hollow=1)),
 ('witeden-ai-bandaged-cube','witeden-ai-bandaged-cube-0',(.53,.2,.965,.95),-45,30),
 ('witeden-ai-bandaged-cube','witeden-ai-bandaged-cube-2',(.03,.08,.5,.93),-45,30),
 ('witeden-camouflage-3x3x3','witeden-camouflage-3x3x3-0',(.525,.16,.98,.95),-45,30),
 ('witeden-camouflage-3x3x3','witeden-camouflage-3x3x3-2',(.025,.07,.49,.95),-45,30),
 ('witeden-camouflage-3x3x3','witeden-camouflage-3x3x3-3',(.027,.1,.49,.95),-45,30),
 ('witeden-roadblock-1','witeden-roadblock-i-0',(.495,.21,.967,.83),-30,18),
 ('witeden-roadblock-2','witeden-roadblock-ii-0',(.52,.1,.975,.95),-45,30),
 ('witeden-roadblock-2','witeden-roadblock-ii-2',(.01,.04,.5,.97),-45,30),
 ('x-cube-master','x-cube-master-0',(.282,.155,.709,.757),0,5,dict(v=2,roll=45,boxed=1,hollow=1)),
 ('x-cube-master','x-cube-master-1',(.308,.107,.756,.767),25,8,dict(v=11,full=1,boxed=1,hollow=1,points=[((1.5,3.5,1.5),(157,62)),((-1.5,3.5,1.5),(57,180)),((3.5,1.5,1.5),(273,68)),((3.5,-1.5,1.5),(371,153)),((-3.5,1.5,1.5),(62,305)),((-3.5,-1.5,1.5),(157,398)),((1.5,-3.5,1.5),(366,276))])),
 ('z-bandaged-cube-a','z-bandage-cube-3x3-a-0',(.52,.22,.97,.88),-35,25),
 ('z-bandaged-cube-b','z-bandage-cube-3x3-b-0',(.52,.22,.97,.88),-35,25),
 ('z-bandaged-cube-c','z-bandage-cube-3x3-c-0',(.52,.22,.96,.88),-35,25),
 ('cubetwist-bandaged-pyraminx','cubetwist-bandaged-pyraminx-0',(.185,.1,.85,.9),0,0,dict(tetra=1)),
]
# Colours that are two shades of one: the darker rims of the Latch Cubes' faces.
SAME = {'okamoto-latch-cube': {6: -1, 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5}, 'okamoto-latch-cube-2': {7: 2, 8: 5}, 'david-tricky-cube': {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}}


# The same cubes in their boxes: near top corner, far top corners on the left and right, near bottom corner, and the gold seal.
# Read off a sheet on which the left 0.6 of the photo is 364 wide.
_CARD = [(0, 195), (60, 218), (110, 250), (165, 268), (215, 268), (330, 238), (330, 420), (0, 420)]
_SEAL = [(248, 85), (330, 85), (330, 190), (290, 190), (248, 130)]
_MID = [(150, 118), (250, 118), (250, 180), (205, 238), (150, 225)]
def _boxed(mesh, photo, near, left, right, foot, seal=_SEAL, card=_CARD, tall=404, dark=100, hold=None):
    at = lambda q: (q[0] / 364 * .6, q[1] / tall)
    P.append((mesh, photo, (.03, .12, .56, .9), 0, 0, dict(v=5 if hold else 4, boxed=1, dark=dark, hold=hold, corners=[at(q) for q in (near, left, right, foot)], hide=[[at(q) for q in card]] + ([[at(q) for q in seal]] if seal else []))))
_boxed('calvins-bandaged-2x2-asymmetric', 'calvins-bandaged-2x2-ai-asymmetric-0', (157, 155), (52, 98), (290, 132), (165, 300))
_boxed('calvins-bandaged-2x2-latch', 'calvins-bandaged-2x2-ai-latch-0', (166, 152), (51, 95), (301, 130), (171, 315))
_boxed('calvins-bandaged-2x2-symmetric', 'calvins-bandaged-2x2-ai-symmetric-0', (142, 150), (32, 100), (302, 120), (147, 325))
_boxed('calvins-maze-300-cube', 'calvins-bandaged-3x3-maze-300-cube-0', (163, 155), (50, 110), (303, 135), (167, 303))
_boxed('chimera-5x5-asymmetric', 'chimera-bandaged-5x5-asymmetric-0', (160, 150), (35, 92), (295, 115), (168, 320))
_boxed('david-tricky-cube', 'david-3x3-tricky-cube-v1-0', (111, 95), (41, 72), (306, 86), (117, 325), [(284, 60), (364, 60), (364, 420), (284, 420)], [(0, 235), (100, 330), (100, 250), (150, 230), (190, 255), (290, 250), (290, 420), (0, 420)], hold='UB')
_boxed('devil-twin-5x5', 'devil-twin-5x5-0', (105, 95), (40, 87), (320, 88), (112, 310), [(272, 60), (364, 60), (364, 420), (272, 420)], [(0, 260), (100, 290), (170, 285), (364, 270), (364, 420), (0, 420)])
_boxed('evgeniy-spiral-3x3', 'evgeniy-bandaged-3x3-spiral-cube-0', (158, 155), (46, 95), (298, 135), (165, 300))
_boxed('evgeniy-bricks-4x4', 'evgeniy-bandaged-4x4-bricks-cube-0', (156, 155), (36, 85), (304, 120), (163, 315))
_boxed('evgeniy-spiral-4x4', 'evgeniy-bandaged-4x4-spiral-cube-0', (170, 153), (55, 90), (310, 123), (175, 300))
_boxed('evgeniy-spiral-5x5', 'evgeniy-bandaged-5x5-spiral-cube-0', (145, 155), (48, 90), (300, 120), (150, 310))
_boxed('evgeniy-fence-4x4', 'evgeniy-fence-cube-bandaged-4x4-0', (184, 155), (44, 100), (316, 120), (188, 310))
_boxed('harley-jammed-512', 'harley-jammed-512-cube-0', (162, 150), (42, 95), (307, 115), (165, 310), [(140, 110), (232, 110), (232, 190), (200, 235), (140, 215)], hold='UR')
_boxed('justin-pocket-change', 'justin-bandaged-5x5-pocket-change-0', (170, 160), (38, 95), (318, 115), (175, 320))
_boxed('okamoto-latch-cube-2', 'okamoto-latch-cube-ii-2-latches-0', (151, 155), (49, 105), (299, 115), (156, 300), None)
_boxed('tomz-constrained-cube-270', 'tomz-constrained-3x3-cube-270-0', (152, 155), (25, 90), (312, 110), (157, 310), _MID)
_boxed('tomz-constrained-cube-ultimate', 'tomz-constrained-cube-ultimate-0', (166, 155), (21, 93), (316, 110), (170, 312), _MID)
_boxed('witeden-roadblock-1', 'witeden-roadblock-i-0', (115, 125), (55, 110), (290, 115), (120, 315), None, [(0, 285), (364, 285), (364, 455), (0, 455)], 455, hold='UF')
