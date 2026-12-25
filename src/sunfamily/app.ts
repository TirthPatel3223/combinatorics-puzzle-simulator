import type { AppContext } from '../apps/context';

export function start(ctx: AppContext, model: 'heavens-eyes' | 'big-dipper' | 'cullinan'): void {
  ctx.panelEl.textContent = model;
}
