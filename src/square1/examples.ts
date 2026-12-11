/** Well-known algorithms for the panel; tests/square1/engine.test.ts checks what each one does. */
export const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Flip the middle', text: '/ (6,0) / (6,0) / (6,0)' },
  { name: 'Swap edge pairs', text: '(1,0) / (-1,-1) / (0,1)' },
  { name: '3-cycles', text: '/ (3,-3) / (3,0) / (-3,0) / (0,3) / (-3,0) /' },
  {
    name: 'Parity: two edges',
    text: '/ (3,3) / (1,0) / (-2,-2) / (2,0) / (2,2) / (0,-2) / (-1,-1) / (0,3) / (-3,-3) / (0,2) / (-2,-2) / (-1,0)',
  },
];
