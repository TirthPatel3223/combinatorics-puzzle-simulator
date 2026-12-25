import type { AppContext } from '../apps/context';

export function start(ctx: AppContext): void {
  ctx.panelEl.textContent = 'LanLan Gear Megaminx';
}
