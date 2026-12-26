/**
 * Sequences that keep the shape of the Clover Cube and carry petals where its plain turns cannot: half turns of the edges
 * leave each petal among six places of the twenty-four. Found by tools/cubemods/search.gen.ts, picked by cross.gen.ts.
 */
export const CLOVER_ALGORITHMS: readonly string[] = ["UF- UR2- UF UR2+ UF2-", "UF- UR2- UF UR2+ UF+", "UF2- UL BL2- UL2+ BL2+ UL+ UF2+", "UF- FL2- UF+ FL2- DF2- FL2- DF2+"];
