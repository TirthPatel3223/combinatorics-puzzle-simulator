"""The seven puzzles as circles: (x, y, radius, turns in a full circle), y up.

Pocket Quatrium, Pocket Tritium, 9P-ring and the Bauhiniums after the numbers in GeraniumsPot (github.com/grigorusha/GeraniumsPot) and
RingTwist (github.com/JoshMermel/ringtwist, MIT); Curvystar after the same, by its designer Pluton. Screw-Enigma: measured on the
file its designer gives away for printing (oskarvandeventer.nl), circles of 30 mm, 30 sqrt 2 mm apart.
"""
import math

GAP = 1.16
SMALL = 0.5 / math.sin(math.radians(36))
FAR = 0.758
C72 = math.cos(math.radians(72))
CURVY = FAR * C72 + math.sqrt(FAR**2 * C72**2 + 1 - FAR**2)
S = GAP / math.sqrt(2)

DISCS = {
    'pocket-quatrium': [(-GAP / 2, 0, 1, 4), (GAP / 2, 0, 1, 4)],
    'pocket-tritium': [(-S, -S / 2, 1, 4), (0, S / 2, 1, 4), (S, -S / 2, 1, 4)],
    'bauhinium': [(-SMALL / 2, 0, 1, 2), (SMALL / 2, 0, SMALL, 5)],
    'bauhinium-plus': [(-SMALL, 0, SMALL, 5), (0, 0, 1, 2), (SMALL, 0, SMALL, 5)],
    'curvystar': [(-FAR / 2, 0, 1, 2), (FAR / 2, 0, CURVY, 5)],
    '9p-ring': [(GAP * (i % 3 - 1), GAP * (1 - i // 3), 1, 4) for i in range(9)],
    'oskar-screw-enigma': [(-math.sqrt(2) / 2, 0, 1, 6), (math.sqrt(2) / 2, 0, 1, 6)],
}
