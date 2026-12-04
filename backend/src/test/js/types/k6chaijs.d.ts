// k6 loads this library from its URL: TypeScript only needs the signature of what the scenarios use.
declare module "https://jslib.k6.io/k6chaijs/4.3.4.0/index.js" {
  export function describe(name: string, fn: () => void): boolean;
}
