// Drawing on a paused picture, and saving it with the drawing on top.

export function createInk(picture: HTMLCanvasElement, ink: HTMLCanvasElement) {
  const pen = ink.getContext("2d")!;
  let strokes: [x: number, y: number][][] = [];
  /** Wipes the drawing and fits it to the picture. */
  const clear = () => {
    strokes = [];
    ink.width = picture.width;
    ink.height = picture.height;
    pen.strokeStyle = "#ff4b3e";
    pen.lineWidth = ink.height / 225;
    pen.lineCap = pen.lineJoin = "round";
  };
  const draw = (event: PointerEvent) => {
    const [x, y] = [event.offsetX / ink.clientWidth, event.offsetY / ink.clientHeight];
    strokes.at(-1)!.push([x * 2 - 1, 1 - y * 2]);
    pen.lineTo(x * ink.width, y * ink.height);
    pen.stroke();
  };
  ink.addEventListener("pointerdown", (event) => {
    ink.setPointerCapture(event.pointerId);
    pen.beginPath();
    strokes.push([]);
    draw(event);
  });
  ink.addEventListener("pointermove", (event) => event.buttons && draw(event));

  return {
    clear,
    /** The middle and the end of every stroke, from -1 to 1 across the picture and up it. */
    marks: () =>
      strokes.map((stroke) => {
        const middle = [0, 1].map((axis) => (Math.min(...stroke.map((spot) => spot[axis])) + Math.max(...stroke.map((spot) => spot[axis]))) / 2);
        return { middle, end: stroke.at(-1)! };
      }),
    picture() {
      const sheet = new OffscreenCanvas(picture.width, picture.height);
      const both = sheet.getContext("2d")!;
      both.drawImage(picture, 0, 0);
      both.drawImage(ink, 0, 0);
      return sheet.convertToBlob();
    },
  };
}

export function download(name: string, file: Blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
