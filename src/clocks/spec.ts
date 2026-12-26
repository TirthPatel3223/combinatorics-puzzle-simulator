/** What one clock is made of. Lengths are in dial pitches (the distance between two neighbouring dials). */

export type Vec2 = readonly [number, number];

/** Colours of one side. */
export interface SideColours {
  plate: number;
  dial: number;
  /** Pointer, or the line of a maze clock. */
  hand: number;
  /** The twelve o'clock mark. */
  twelve: number;
  /** The other hour marks. */
  hour: number;
  /** The ends of the pins on this side. */
  pin: number;
  /** The ring round a dial that carries the hour marks, where it is not plate-coloured. */
  ring?: number;
}

export type Outline =
  /** A disc of radius r with a round lobe over every wheel (`lobes` in the order of the wheels; none: a plain disc with a slot). */
  | { kind: 'disc'; r: number; lobes: readonly number[] }
  /** The rounded hull of discs of radius r round the wheels. */
  | { kind: 'hull'; r: number }
  /** A Reuleaux triangle on the three wheels, grown by r (the QiYi Triangle). */
  | { kind: 'reuleaux'; r: number };

export interface ClockSpec {
  id: string;
  name: string;
  maker: 'Cube4You' | 'QiYi';
  /** Dial and pin centres, seen from the front with twelve o'clock up. The back is the mirror image. */
  dials: readonly Vec2[];
  pins: readonly Vec2[];
  /** For each pin, the dials its gear meshes with. */
  mesh: readonly (readonly number[])[];
  /** Dials that are gear wheels you can turn by hand; their front and back faces are one part. */
  wheels: readonly number[];
  outline: Outline;
  /** Radius of a dial face, of the circle of hour marks, and of a pin. */
  dialR: number;
  ringR: number;
  pinR: number;
  /** Radius and teeth of a wheel, and teeth of the gear on a pin. */
  gearR: number;
  wheelTeeth: number;
  pinTeeth: number;
  /** How far a pin stands out. */
  reach: number;
  screws: readonly Vec2[];
  screwR: number;
  /** Half the thickness of the body. */
  half: number;
  front: SideColours;
  back: SideColours;
  /** Maze clocks: the line through the dials, as dial numbers in order. */
  maze?: readonly number[];
  /** Width of a clear case outside the plates (QiYi). */
  clear?: number;
  /** Pins are named by corner and scrambles are written as at competitions. */
  wca?: boolean;
  /** Facts for the panel. */
  meta: string;
  about: string;
}
