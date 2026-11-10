// Minimal types for the one jsdom call in lint.ts (no @types/jsdom pinned in spec 3).
declare module "jsdom" {
  export class JSDOM {
    constructor(html?: string, options?: { pretendToBeVisual?: boolean });
    readonly window: Window & typeof globalThis;
  }
}
