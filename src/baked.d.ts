declare module 'virtual:baked-geometry' {
  /** Hash in the name of every puzzle's stored geometry (tools/bake/plugin.mjs). */
  export const files: Readonly<Record<string, string>>;
}
