declare const brand: unique symbol;

/**
 * Nominal "branded" type: a primitive tagged with a unique brand so that two
 * values backed by the same primitive are not interchangeable by the compiler.
 */
export type Brand<T, B extends string> = T & { readonly [brand]: B };
