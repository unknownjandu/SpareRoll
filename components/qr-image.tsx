import QRCode from "qrcode"

export function QrImage({ value, className, alt }: { value: string; className?: string; alt: string }) {
  if (!value) return <div className={`bg-secondary ${className ?? ""}`} aria-hidden />
  const symbol = QRCode.create(value, { errorCorrectionLevel: "M" })
  const quiet = 2
  const size = symbol.modules.size
  const span = size + quiet * 2
  const cells: string[] = []
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (symbol.modules.get(row, col)) {
        cells.push(`<rect x="${col + quiet}" y="${row + quiet}" width="1" height="1"/>`)
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${span} ${span}" shape-rendering="crispEdges" fill="#1c1712">${cells.join("")}</svg>`
  return <img src={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt={alt} className={className} />
}
