// Drawing on a paused picture, and saving it with the drawing on top.

export function createInk(picture: HTMLCanvasElement, ink: HTMLCanvasElement) {
  const pen = ink.getContext("2d")!;
  /** Wipes the drawing and fits it to the picture. */
  const clear = () => {
    ink.width = picture.width;
    ink.height = picture.height;
    pen.strokeStyle = "#ff4b3e";
    pen.lineWidth = ink.height / 225;
    pen.lineCap = pen.lineJoin = "round";
  };
  const draw = (event: PointerEvent) => {
    pen.lineTo((event.offsetX * ink.width) / ink.clientWidth, (event.offsetY * ink.height) / ink.clientHeight);
    pen.stroke();
  };
  ink.addEventListener("pointerdown", (event) => {
    ink.setPointerCapture(event.pointerId);
    pen.beginPath();
    draw(event);
  });
  ink.addEventListener("pointermove", (event) => event.buttons && draw(event));

  return {
    clear,
    save(name: string) {
      const sheet = new OffscreenCanvas(picture.width, picture.height);
      const both = sheet.getContext("2d")!;
      both.drawImage(picture, 0, 0);
      both.drawImage(ink, 0, 0);
      sheet.convertToBlob().then((blob) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${name}.png`;
        link.click();
        URL.revokeObjectURL(link.href);
      });
    },
  };
}
