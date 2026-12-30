/** Transparent sheets as large as the window, drawn in CSS pixels. */

export type Sheet = CanvasRenderingContext2D;

export function createSheet(): Sheet {
  const ratio = Math.min(2, window.devicePixelRatio);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(window.innerWidth * ratio);
  canvas.height = Math.ceil(window.innerHeight * ratio);
  const sheet = canvas.getContext("2d");
  if (!sheet) throw new Error("Splash: no 2D canvas");
  sheet.scale(ratio, ratio);
  sheet.lineCap = sheet.lineJoin = "round";
  // as thin as the text of the page: otherwise macOS thickens it, and it changes when the page takes over
  sheet.textRendering = "geometricPrecision";
  return sheet;
}

export function wipe(sheet: Sheet) {
  sheet.save();
  sheet.resetTransform();
  sheet.clearRect(0, 0, sheet.canvas.width, sheet.canvas.height);
  sheet.restore();
}

export function layOver(sheet: Sheet, other: Sheet) {
  sheet.save();
  sheet.resetTransform();
  sheet.drawImage(other.canvas, 0, 0);
  sheet.restore();
}
