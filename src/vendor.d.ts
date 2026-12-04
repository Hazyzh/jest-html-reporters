// Tabulator's browser ESM distribution does not ship TypeScript declarations.
// Keep its dynamic integration at the boundary; report data is typed in model.ts.
declare module '*tabulator_esm.js' {
  export const Tabulator: any;
  export const DataTreeModule: any;
  export const SortModule: any;
  export const FormatModule: any;
  export const ResizeTableModule: any;
}
