import {
  AXIS_INDEX,
  type Box6,
  CUBE_GROUP,
  axisGen,
  boxCenter,
  boxesFaceAdjacent,
  boxesOverlapStrict,
  rotateBox,
  rotateFace,
} from './geometry';
import { checkCircleMove, circlesOverlap, discFace, placeKey } from './circles';
import { type CuboidModel, type CuboidSticker, boxKey } from './model';
import { type CuboidMoveCatalog, type SliceSpec, buildMoveCatalog } from './moves';

export type TurnAmount = -1 | 1 | 2;

export interface CuboidMove {
  readonly token: string;
  readonly amount: TurnAmount;
}

export type MoveCheck =
  | { readonly ok: true; readonly moving: readonly number[] }
  | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[] };

export interface CuboidReport {
  readonly solved: boolean;
  readonly shapeShifted: boolean;
  readonly bandagedTokens: readonly string[];
  /** Turns that have nothing to turn at the moment. */
  readonly idleTokens: readonly string[];
  readonly moveCountHint: string;
}

/**
 * Exact, collision-free, rotation-invariant state engine for every cuboid in the catalog.
 *
 * State per piece `p`:
 *   - `boxes[p]`: exact integer AABB [x0, x1, y0, y1, z0, z1] in doubled cubie coordinates.
 *   - `ori[p]`: exact orientation index in `CUBE_GROUP` (0..23).
 *
 * Mechanical enforcement per cuboid rule:
 *   - `domino`:   enforces 180°-only on unequal axes; always maintains cuboid silhouette.
 *   - `tower`:    inner M×M×M core cuts are always free (90°/180°); outer cap cuts (`|cut| >= coreHalf`)
 *                 require all M² immediate cap slots to be occupied (no floating / broken-track caps).
 *   - `extended`: exact AABB box-straddle bandaging (`boxMin < cut < boxMax`) on every cut plane.
 *   - `brick`:    enforces 180°-only on mixed-parity axes, no straddlers, axis-center support on
 *                 the turning slice, slice self-connectivity to its axis center, and post-move
 *                 single-component face connectivity (zero collisions, zero detached floating pieces).
 */
export class CuboidState {
  readonly model: CuboidModel;
  readonly catalog: CuboidMoveCatalog;
  readonly boxes: Box6[];
  readonly ori: Int32Array;

  private constructor(model: CuboidModel, catalog: CuboidMoveCatalog, boxes: Box6[], ori: Int32Array) {
    this.model = model;
    this.catalog = catalog;
    this.boxes = boxes;
    this.ori = ori;
  }

  static solved(model: CuboidModel, catalog?: CuboidMoveCatalog): CuboidState {
    const cat = catalog ?? buildMoveCatalog(model);
    const boxes = model.pieces.map((p) => p.homeBox);
    const ori = new Int32Array(model.pieces.length);
    return new CuboidState(model, cat, boxes, ori);
  }

  clone(): CuboidState {
    return new CuboidState(this.model, this.catalog, this.boxes.slice(), this.ori.slice());
  }

  /** Right-handed 90°-step count around `slice.axis` for a move of `amount` (+1 CW, -1 CCW, 2 half). */
  static rotSteps(slice: SliceSpec, amount: TurnAmount): number {
    if (amount === 2) return 2;
    return -slice.side * amount;
  }

  /** Whether pieces can share a cubie: a circle piece and the ring piece round it. */
  private get hasCircles(): boolean {
    const style = this.model.spec.circles?.style;
    return style === 'free' || style === 'locked';
  }

  /** Look up a slice by token (throws if unknown for this cuboid). */
  sliceFor(token: string): SliceSpec {
    const s = this.catalog.byToken.get(token);
    if (!s) throw new Error(`Unknown slice '${token}' for cuboid '${this.model.spec.id}'`);
    return s;
  }

  /**
   * Check whether a slice move (optionally with explicit `amount`) is physically legal.
   * Returns either `{ ok: true, moving }` or `{ ok: false, reason, blockers }`.
   */
  checkMove(token: string, amount: TurnAmount = 1): MoveCheck {
    const slice = this.catalog.byToken.get(token);
    if (!slice) return { ok: false, reason: `unknown slice ${token}`, blockers: [] };

    // 1. Parity / 180°-only enforcement.
    if (amount !== 2 && !slice.quarterAllowed) {
      return {
        ok: false,
        reason: `${slice.token} only allows 180° half turns`,
        blockers: [],
      };
    }

    if (this.hasCircles) return checkCircleMove(this, slice);

    const ai = AXIS_INDEX[slice.axis];
    const c = slice.cut;
    const straddlers: number[] = [];
    const moving: number[] = [];

    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      const lo = b[ai * 2];
      const hi = b[ai * 2 + 1];
      if (lo < c && c < hi) {
        straddlers.push(i);
      } else if (slice.side === 1 ? lo >= c : hi <= c) {
        moving.push(i);
      }
    }

    // 2. Exact geometric box-straddle check (handles Extended 3×5×7, Cubic 3×3×N, and general safety).
    if (straddlers.length > 0) {
      return {
        ok: false,
        reason: `${straddlers.length} piece${straddlers.length === 1 ? '' : 's'} straddle the ${slice.token} cut`,
        blockers: straddlers,
      };
    }

    if (moving.length === 0) {
      return { ok: false, reason: `${slice.token} slice is empty`, blockers: [] };
    }

    const rule = this.model.spec.rule;

    // 3. Domino & Extended: straddle check + parity check are complete and exact!
    if (rule === 'domino' || rule === 'extended') {
      return { ok: true, moving };
    }

    // 4. Tower & Center-Shifted iCubes: outer cap cuts require a complete M×M immediate cap layer.
    if (rule === 'tower') {
      const coreHalf = this.model.spec.coreHalf!;
      if (Math.abs(c) < coreHalf) {
        return { ok: true, moving };
      }
      return this.checkTowerCap(slice, coreHalf, moving);
    }

    // 5. Asymmetric shape-shifting bricks & Super Floppy: axis-center support + exact connectivity.
    return this.checkBrickMove(slice, amount, moving);
  }

  /**
   * Tower / iCube outer cap cut legality:
   * Every one of the M² unit grid slots immediately outside `slice.cut` must be covered by pieces
   * (supports both unit 1×1×1 caps and extended multi-cell caps like Calvin's Flat 2×4×6), and no
   * piece in the moving cap may overhang outside [-coreHalf, +coreHalf] in the transverse plane.
   */
  checkTowerCap(slice: SliceSpec, coreHalf: number, moving: number[]): MoveCheck {
    const ai = AXIS_INDEX[slice.axis];
    const ui = ((ai + 1) % 3) as 0 | 1 | 2;
    const vi = ((ai + 2) % 3) as 0 | 1 | 2;
    const layerCenter = slice.cut + slice.side; // immediate cap layer center along axis

    const occupied = new Set<string>();
    const overhanging: number[] = [];

    for (const id of moving) {
      const b = this.boxes[id];
      const uLo = b[ui * 2];
      const uHi = b[ui * 2 + 1];
      const vLo = b[vi * 2];
      const vHi = b[vi * 2 + 1];
      if (uLo < -coreHalf || uHi > coreHalf || vLo < -coreHalf || vHi > coreHalf) {
        overhanging.push(id);
      }
      if (b[ai * 2] < layerCenter && layerCenter < b[ai * 2 + 1]) {
        for (let u = uLo + 1; u <= uHi - 1; u += 2) {
          for (let v = vLo + 1; v <= vHi - 1; v += 2) {
            occupied.add(`${u},${v}`);
          }
        }
      }
    }

    if (overhanging.length > 0) {
      return {
        ok: false,
        reason: `protruding pieces block ${slice.token}`,
        blockers: overhanging,
      };
    }

    // Grid centers for an M×M core: -(M-1), -(M-3), ..., +(M-1)
    let missing = 0;
    const gridCenters: number[] = [];
    for (let g = -(coreHalf - 1); g <= coreHalf - 1; g += 2) gridCenters.push(g);
    for (const u of gridCenters) {
      for (const v of gridCenters) {
        if (!occupied.has(`${u},${v}`)) missing++;
      }
    }

    if (missing > 0) {
      // Highlight remaining immediate-layer cap pieces + any adjacent core pieces on missing slots.
      const blockers: number[] = [];
      const coreLayerCenter = slice.cut - slice.side;
      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i];
        if (b[ai * 2] < layerCenter && layerCenter < b[ai * 2 + 1]) {
          blockers.push(i);
        } else if (b[ai * 2] < coreLayerCenter && coreLayerCenter < b[ai * 2 + 1]) {
          let touchesMissing = false;
          for (let u = b[ui * 2] + 1; u <= b[ui * 2 + 1] - 1 && !touchesMissing; u += 2) {
            for (let v = b[vi * 2] + 1; v <= b[vi * 2 + 1] - 1; v += 2) {
              if (!occupied.has(`${u},${v}`)) {
                touchesMissing = true;
                break;
              }
            }
          }
          if (touchesMissing) blockers.push(i);
        }
      }
      const total = gridCenters.length * gridCenters.length;
      return {
        ok: false,
        reason: `${total - missing}/${total} cap slots aligned on ${slice.token}`,
        blockers: blockers.length > 0 ? blockers : moving,
      };
    }

    return { ok: true, moving };
  }

  /**
   * Brick / Super-Floppy legality:
   *   1. All axis-center grid cells immediately outside `slice.cut` must be occupied (the turning
   *      axle engages the slice; prevents spinning detached overhanging wings in mid-air).
   *   2. Every piece in `moving` must be face-connected (within `moving`) to those axis-center cells.
   *   3. After rotating `moving`, the entire puzzle must remain a single face-connected component.
   */
  private checkBrickMove(slice: SliceSpec, amount: TurnAmount, moving: number[]): MoveCheck {
    const ai = AXIS_INDEX[slice.axis];
    const ui = ((ai + 1) % 3) as 0 | 1 | 2;
    const vi = ((ai + 2) % 3) as 0 | 1 | 2;
    const layerCenter = slice.cut + slice.side;

    const uEven = this.model.spec.widths[(['X', 'Y', 'Z'] as const)[ui]].length % 2 === 0;
    const vEven = this.model.spec.widths[(['X', 'Y', 'Z'] as const)[vi]].length % 2 === 0;
    const uTargets = uEven ? [-1, 1] : [0];
    const vTargets = vEven ? [-1, 1] : [0];

    const centerSeeds: number[] = [];
    let matchedTargets = 0;

    for (const ut of uTargets) {
      for (const vt of vTargets) {
        let found = -1;
        for (const id of moving) {
          const ctr = boxCenter(this.boxes[id]);
          if (ctr[ai] === layerCenter && ctr[ui] === ut && ctr[vi] === vt) {
            found = id;
            break;
          }
        }
        if (found >= 0) {
          centerSeeds.push(found);
          matchedTargets++;
        }
      }
    }

    const needed = uTargets.length * vTargets.length;
    if (matchedTargets < needed) {
      return {
        ok: false,
        reason: `center alignment broken on ${slice.token}`,
        blockers: moving,
      };
    }

    // Verify all moving pieces are face-connected within `moving` to the axis-center seeds.
    const visited = new Set<number>(centerSeeds);
    const queue = centerSeeds.slice();
    while (queue.length > 0) {
      const cur = queue.pop()!;
      const cb = this.boxes[cur];
      for (const other of moving) {
        if (visited.has(other)) continue;
        if (boxesFaceAdjacent(cb, this.boxes[other])) {
          visited.add(other);
          queue.push(other);
        }
      }
    }
    if (visited.size !== moving.length) {
      const detached = moving.filter((id) => !visited.has(id));
      return {
        ok: false,
        reason: `${slice.token} slice is disconnected`,
        blockers: detached,
      };
    }

    // Verify the post-move puzzle remains a single face-connected component (never shears a piece
    // off into mid-air).
    const rot = CUBE_GROUP.pow(axisGen(slice.axis), CuboidState.rotSteps(slice, amount));
    const movingSet = new Set(moving);
    const postBoxes = this.boxes.map((b, i) => (movingSet.has(i) ? rotateBox(rot, b) : b));

    const allVisited = new Set<number>([0]);
    const bfs = [0];
    while (bfs.length > 0) {
      const cur = bfs.pop()!;
      const cb = postBoxes[cur];
      for (let j = 0; j < postBoxes.length; j++) {
        if (allVisited.has(j)) continue;
        if (boxesFaceAdjacent(cb, postBoxes[j])) {
          allVisited.add(j);
          bfs.push(j);
        }
      }
    }

    if (allVisited.size !== postBoxes.length) {
      const detached: number[] = [];
      for (let j = 0; j < postBoxes.length; j++) if (!allVisited.has(j)) detached.push(j);
      return {
        ok: false,
        reason: `${slice.token} would detach pieces`,
        blockers: detached,
      };
    }

    return { ok: true, moving };
  }

  /** Piece indices currently belonging to `token`'s half-space (assuming non-straddling). */
  movingPieces(token: string): number[] {
    const slice = this.sliceFor(token);
    if (this.hasCircles) {
      const res = checkCircleMove(this, slice);
      return res.ok ? [...res.moving] : [];
    }
    const ai = AXIS_INDEX[slice.axis];
    const c = slice.cut;
    const out: number[] = [];
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (slice.side === 1 ? b[ai * 2] >= c : b[ai * 2 + 1] <= c) out.push(i);
    }
    return out;
  }

  /** Apply a move in-place. When `check` is true (default), throws on illegal/bandaged moves. */
  apply(move: CuboidMove, check = true): this {
    const slice = this.sliceFor(move.token);
    let moving: readonly number[];
    if (check) {
      const res = this.checkMove(move.token, move.amount);
      if (!res.ok) throw new Error(`Illegal move ${move.token}: ${res.reason}`);
      moving = res.moving;
    } else {
      moving = this.movingPieces(move.token);
    }

    const rot = CUBE_GROUP.pow(axisGen(slice.axis), CuboidState.rotSteps(slice, move.amount));
    for (const id of moving) {
      this.boxes[id] = rotateBox(rot, this.boxes[id]);
      this.ori[id] = CUBE_GROUP.mul(rot, this.ori[id]);
    }
    return this;
  }

  applyAll(moves: readonly CuboidMove[], check = true): this {
    for (const m of moves) this.apply(m, check);
    return this;
  }

  /**
   * True iff the puzzle currently occupies its original cuboid envelope (exact same box set as solved,
   * up to whole-puzzle rotation).
   */
  isCuboidShape(): boolean {
    for (let g = 0; g < 24; g++) {
      let ok = true;
      for (let i = 0; i < this.boxes.length; i++) {
        if (!this.model.homeBoxKeys.has(boxKey(rotateBox(g, this.boxes[i])))) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
    return false;
  }

  /**
   * Exact rotation-invariant solved check that also allows swaps of identical same-color center
   * pieces on the same face while rejecting any buried or misoriented stickers.
   */
  isSolved(): boolean {
    const pieces = this.model.pieces;
    const extByBox = this.model.exteriorFacesByBoxKey;

    // Fast path: exact identity state.
    let exactId = true;
    for (let i = 0; i < pieces.length; i++) {
      if (this.ori[i] !== 0 || boxKey(this.boxes[i]) !== boxKey(pieces[i].homeBox)) {
        exactId = false;
        break;
      }
    }
    if (exactId) return true;

    // General path: test all 24 whole-puzzle rotations g ∈ CUBE_GROUP.
    for (let g = 0; g < 24; g++) {
      let ok = true;
      for (let i = 0; i < pieces.length; i++) {
        const rb = rotateBox(g, this.boxes[i]);
        const disc = discFace(this, i);
        const extFaces = extByBox.get(this.model.spec.circles ? placeKey(rb, disc && rotateFace(g, disc)) : boxKey(rb));
        if (!extFaces) {
          ok = false;
          break;
        }
        const combinedOri = CUBE_GROUP.mul(g, this.ori[i]);
        const stickers = pieces[i].stickers;
        for (let s = 0; s < stickers.length; s++) {
          const st = stickers[s];
          const worldFace = rotateFace(combinedOri, st.face);
          if (worldFace !== st.color || !extFaces.has(worldFace)) {
            ok = false;
            break;
          }
        }
        if (!ok) break;
      }
      if (ok && this.model.spec.framed) ok = this.stripsMatch(g);
      if (ok) return true;
    }
    return false;
  }

  /** `framed` models: whether every sticker looks as in the solved puzzle, strips included, after turning the puzzle by `g`. */
  private stripsMatch(g: number): boolean {
    const look = (rot: number, s: CuboidSticker) =>
      `${rotateFace(rot, s.face)}${s.color}:${(s.strips ?? []).map((t) => rotateFace(rot, t.side) + t.color).sort().join()}`;
    const home = new Map(this.model.pieces.map((p) => [boxKey(p.homeBox), p.stickers.map((s) => look(0, s)).sort().join('|')]));
    return this.model.pieces.every(
      (p, i) =>
        home.get(boxKey(rotateBox(g, this.boxes[i]))) ===
        p.stickers.map((s) => look(CUBE_GROUP.mul(g, this.ori[i]), s)).sort().join('|'),
    );
  }

  /** Verify zero pairwise strict interior overlap across all pieces (used in tests). */
  hasOverlaps(): boolean {
    if (this.hasCircles) return circlesOverlap(this);
    const sorted = this.boxes.slice().sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length && sorted[j][0] < sorted[i][1]; j++) {
        if (boxesOverlapStrict(sorted[i], sorted[j])) return true;
      }
    }
    return false;
  }

  /** All primary UI tokens that are currently bandaged (for both 90° and 180° where applicable). */
  bandagedTokens(): string[] {
    const out: string[] = [];
    for (const s of this.catalog.primary) {
      const testAmount: TurnAmount = s.quarterAllowed ? 1 : 2;
      const check = this.checkMove(s.token, testAmount);
      // Nothing to turn is not the same as blocked.
      if (!check.ok && !(s.beyond && check.blockers.length === 0)) out.push(s.token);
    }
    return out;
  }

  report(): CuboidReport {
    const solved = this.isSolved();
    const shapeShifted = !this.isCuboidShape();
    const bandaged = this.bandagedTokens();
    return {
      solved,
      shapeShifted,
      bandagedTokens: bandaged,
      idleTokens: this.catalog.primary.filter((s) => s.beyond && !bandaged.includes(s.token) && !this.checkMove(s.token, 2).ok).map((s) => s.token),
      moveCountHint: `${this.model.pieces.length} pieces · ${this.model.totalStickers} stickers`,
    };
  }
}
