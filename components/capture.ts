const MAX_EDGE = 2048

export async function captureJpeg(
  source: CanvasImageSource,
  width: number,
  height: number,
  filmLook: boolean,
  mirror: boolean,
): Promise<{ blob: Blob; preview: string }> {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height))
  const targetWidth = Math.max(1, Math.round(width * scale))
  const targetHeight = Math.max(1, Math.round(height * scale))
  const canvas = document.createElement("canvas")
  canvas.width = targetWidth
  canvas.height = targetHeight
  const context = canvas.getContext("2d")
  if (!context) throw new Error("This browser could not prepare the photo.")
  if (filmLook) context.filter = "sepia(0.28) contrast(1.04) saturate(0.85)"
  if (mirror) {
    context.translate(targetWidth, 0)
    context.scale(-1, 1)
  }
  context.drawImage(source, 0, 0, targetWidth, targetHeight)
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error("This browser could not prepare the photo."))),
      "image/jpeg",
      0.88,
    )
  })
  const previewCanvas = document.createElement("canvas")
  previewCanvas.width = 32
  previewCanvas.height = 32
  previewCanvas.getContext("2d")?.drawImage(canvas, 0, 0, 32, 32)
  const preview = previewCanvas.toDataURL("image/jpeg", 0.55)
  return { blob, preview: preview.length <= 12_000 ? preview : "" }
}
