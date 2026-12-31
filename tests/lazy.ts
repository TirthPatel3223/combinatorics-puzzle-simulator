/**
 * Something made only when a test first asks for it. A describe block runs for every puzzle of a file, also on a machine that has only
 * some of the file's tests to run (tools/test/parts.mjs): what takes time belongs in the tests, or in here.
 */
export function lazy<T>(make: () => T): () => T {
  let made: { readonly it: T } | null = null;
  return () => (made ??= { it: make() }).it;
}
