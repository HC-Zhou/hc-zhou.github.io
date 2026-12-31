// Sheet geometry adapted from PRO Threads (Kubai087, MIT). One cap height = 100.
// Both the static SVG and the live shader use these outlines.
import { siteName } from "./content";

type Turn = [left: number, right: number, depth: number];
export type Sheet = {
  bounds: [left: number, right: number, top: number, bottom: number];
  top: Turn;
  bottom: Turn;
  lit: boolean;
  slant?: number;
};

const cap: Turn = [5, -5, 7];
const archLeft: Turn = [10, 15, 18];
const archRight: Turn = [-15, -10, 18];
const glyphs: Record<string, { width: number; sheets: Sheet[] }> = {
  H: {
    width: 68,
    sheets: [
      { bounds: [0, 28, 0, 50], top: cap, bottom: [0, 28, 34], lit: false },
      { bounds: [40, 68, 0, 50], top: cap, bottom: [-28, 0, 34], lit: true },
      { bounds: [0, 28, 50, 100], top: [0, 28, 34], bottom: cap, lit: false },
      { bounds: [40, 68, 50, 100], top: [-28, 0, 34], bottom: cap, lit: true },
    ],
  },
  C: {
    width: 64,
    sheets: [
      { bounds: [0, 29, 0, 100], top: archLeft, bottom: archLeft, lit: false },
      { bounds: [31, 64, 0, 25], top: archRight, bottom: [-18, -5, 12], lit: true },
      { bounds: [31, 64, 75, 100], top: [-18, -5, 12], bottom: archRight, lit: true },
    ],
  },
  "-": {
    width: 32,
    sheets: [{ bounds: [0, 32, 43, 57], top: [3, -3, 4], bottom: [3, -3, 4], lit: true }],
  },
  Z: {
    width: 66,
    sheets: [
      { bounds: [36, 66, 19, 81], top: [-9, 0, 12], bottom: [0, 9, 12], lit: false, slant: -36 },
      { bounds: [0, 66, 0, 21], top: cap, bottom: [4, 0, 10], lit: true },
      { bounds: [0, 66, 79, 100], top: [0, -4, 10], bottom: cap, lit: true },
    ],
  },
  O: {
    width: 68,
    sheets: [
      { bounds: [0, 28, 0, 100], top: [16, 19, 26], bottom: [15, 20, 26], lit: false },
      { bounds: [40, 68, 0, 100], top: [-19, -16, 26], bottom: [-20, -15, 26], lit: true },
    ],
  },
  U: {
    width: 68,
    sheets: [
      { bounds: [0, 28, 0, 100], top: cap, bottom: [16, 21, 32], lit: false },
      { bounds: [40, 68, 0, 100], top: cap, bottom: [-21, -16, 32], lit: true },
    ],
  },
};

function layout(name: string) {
  const sheets: Sheet[] = [];
  let width = 0;
  for (const character of name) {
    const glyph = glyphs[character];
    if (!glyph) return; // Keep the text heading for names outside this small alphabet.
    if (width) width += 9;
    for (const sheet of glyph.sheets) {
      const [left, right, top, bottom] = sheet.bounds;
      sheets.push({ ...sheet, bounds: [width + left, width + right, top, bottom] });
    }
    width += glyph.width;
  }
  return { width, sheets };
}

export const wordmark = layout(siteName);
