/**
 * What one puzzle of the Sunminx family is: twelve face axes, colours and texts. Everything else (which
 * faces are neighbours, the ten rim slots of each face, the pieces, the moves) follows from the face
 * normals, see geometry.ts and pieces.ts. One file per puzzle in specs/.
 *
 * Model units: the pieces are the Sunminx's, whose inscribed circle of a face has radius 0.618.
 */

import type { Vec3 } from '../puzzle/vec';

export type ModelId = 'heavens-eyes' | 'big-dipper' | 'cullinan';

export interface FaceSpec {
  /** Name used on the buttons and in the notation: capital letters only, all different. */
  readonly name: string;
  /** Outward normal, any length. y is up and z towards the viewer. */
  readonly normal: Vec3;
  /**
   * Distance of the face's plane from the centre, model units. Leave it out to get the distance at
   * which neighbouring Sunminx pieces meet: 0.618 / tan(half the angle between the normals).
   */
  readonly distance?: number;
  /** Sticker colour. */
  readonly color: string;
}

/** Four faces around a four-fold corner, where four three-colour pieces make an inverted pyramid. */
export interface ClusterSpec {
  /** The four faces, in any order. */
  readonly faces: readonly [string, string, string, string];
  /** The face whose colour its four small inner stickers have. */
  readonly color: string;
}

export interface ViewSpec {
  /** Direction (model frame) that points at the viewer. */
  readonly toward: Vec3;
  /** Direction shown pointing up. */
  readonly up: Vec3;
}

export interface SunSpec {
  readonly model: ModelId;
  /** The app's puzzle id: also the favicon and docs file name. */
  readonly id: string;
  /** Exactly the tab label. */
  readonly name: string;
  readonly year: number;
  readonly designer: string;
  /** One word or two for the solid, e.g. "rhombic dodecahedron". */
  readonly solid: string;
  /** Size line of the panel, e.g. "120-145 mm". */
  readonly size: string;
  /** Twelve faces: the first `topRow` of them on the panel's "Top" rows, the others on "Bot". */
  readonly faces: readonly FaceSpec[];
  readonly topRow: number;
  readonly clusters: readonly ClusterSpec[];
  /**
   * Hand of the two kites each face has at its four-face corners, where either hand fits: 'a' or 'b'
   * (the Sunminx's kite-a and kite-b) by face name. Left out: in turn around each corner. It must leave
   * 60 of each hand.
   */
  readonly clusterKites?: Readonly<Record<string, 'a' | 'b'>>;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', ViewSpec>>;
  /** Buttons under the algorithm field. "Block" must end with a face blocked. */
  readonly examples: readonly { readonly name: string; readonly text: string }[];
  /** Footer paragraph of the panel (plain text). */
  readonly about: string;
}
