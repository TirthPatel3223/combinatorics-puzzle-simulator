/**
 * Undo/redo stack of moves made since the last scramble or reset. Generic over the move type so
 * every puzzle can use it; `invert` turns a recorded move into the move that undoes it.
 *
 * Everything can be undone, but only the moves of applied algorithms are listed on the Moves card:
 * neither a scramble (it has a card of its own) nor single turns.
 */
export class MoveHistory<M> {
  private done: Entry<M>[] = [];
  private undone: Entry<M>[] = [];
  private applying = false;

  constructor(private readonly invert: (m: M) => M) {}

  /** Record a new move (drops anything that could have been redone). */
  push(move: M): void {
    this.done.push({ move, listed: this.applying });
    this.undone = [];
  }

  /** Runs `play`; the moves it records are those of an applied algorithm. */
  apply<T>(play: () => T): T {
    this.applying = true;
    try {
      return play();
    } finally {
      this.applying = false;
    }
  }

  /** Returns the move that undoes the last move, or null. */
  undo(): M | null {
    const e = this.done.pop();
    if (e === undefined) return null;
    this.undone.push(e);
    return this.invert(e.move);
  }

  /** Returns the move to redo, or null. */
  redo(): M | null {
    const e = this.undone.pop();
    if (e === undefined) return null;
    this.done.push(e);
    return e.move;
  }

  clear(): void {
    this.done = [];
    this.undone = [];
  }

  /** Every recorded move. */
  get moves(): readonly M[] {
    return this.done.map((e) => e.move);
  }

  /** The moves of applied algorithms, for the Moves card. */
  get listed(): readonly M[] {
    return this.done.flatMap((e) => (e.listed ? [e.move] : []));
  }

  /** Moves that redo would re-apply, in the order they would be applied. */
  get redoable(): readonly M[] {
    return this.undone.map((e) => e.move).reverse();
  }

  /** Those of `redoable` that the Moves card lists. */
  get redoableListed(): readonly M[] {
    return this.undone.flatMap((e) => (e.listed ? [e.move] : [])).reverse();
  }

  get canUndo(): boolean {
    return this.done.length > 0;
  }

  get canRedo(): boolean {
    return this.undone.length > 0;
  }
}

interface Entry<M> {
  readonly move: M;
  readonly listed: boolean;
}
