import { describe, expect, it } from 'vitest';
import { backName, directionOf, forwardName, partName, placeOf, wayOf } from '../src/ui/turnNames';

describe('what a turn button is called', () => {
  it('leaves the amount and the direction out of the part', () => {
    for (const [code, name] of [['U', 'U'], ["R'", 'R'], ['F2', 'F'], ["F2'", 'F'], ['UF+', 'UF'], ['UF±', 'UF'], ['UF−', 'UF'], ['UFq', 'UF'], ["UFq'", 'UF'], ['Uw', 'Uw'], ['2R', '2R'], ['M1', 'M1'], ['q', 'q']]) {
      expect(partName(code), code).toBe(name);
    }
  });

  it('says where the part is', () => {
    expect(placeOf('U')).toBe('Top');
    expect(placeOf("DBL'")).toBe('Bottom back left');
    expect(placeOf('RB')).toBe('Back right');
    expect(placeOf('Ufr')).toBe('Top, front right');
    expect(placeOf('3R')).toBe('3rd layer from the right');
    expect(placeOf('Uw')).toBe('Top, two layers');
    expect(placeOf('E')).toBe('Middle, top to bottom');
  });

  it('is silent about names that are no place', () => {
    for (const name of ['A', 'M3', 'B7', 'UD', 'UU', 'GY', 'Disc', 'Uo']) expect(placeOf(name), name).toBe('');
  });

  it('gives the direction of the part', () => {
    expect(directionOf('UFR')).toEqual([1, 1, 1]);
    expect(directionOf('L')).toEqual([-1, 0, 0]);
    expect(directionOf('A1')).toBeUndefined();
  });

  it('reads the direction off the name or the data', () => {
    expect(wayOf('U', {})).toBe('cw');
    expect(wayOf("U'", {})).toBe('ccw');
    expect(wayOf('U2', {})).toBe('half');
    expect(wayOf("U2'", {})).toBe('ccw');
    expect(wayOf('UF−', {})).toBe('ccw');
    expect(wayOf('↺ 30°', {})).toBe('ccw');
    expect(wayOf('−45°', {})).toBe('ccw');
    expect(wayOf('U', { ccw: '1' })).toBe('ccw');
    expect(wayOf('U', { dir: '-1' })).toBe('ccw');
    // A title that explains Shift-click tells nothing about the click itself.
    expect(wayOf('U', {}, 'U: clockwise (Shift-click: anticlockwise)')).toBe('cw');
  });

  it('names the turn back', () => {
    expect([backName('U'), backName("U'"), backName('UF±'), backName('U+')]).toEqual(['U′', 'U', 'UF−', 'U−']);
    expect(forwardName('UF±')).toBe('UF+');
  });
});
