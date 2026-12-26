import qrcode from 'qrcode-generator'
import { useMemo } from 'react'

qrcode.stringToBytes = (s) => [...new TextEncoder().encode(s)]

/** label се чете от екранните четци. За таен ключ не му подавай самия текст. */
export function Qr({ text, size, level = 'M', label = `QR код към ${text}` }: { text: string; size?: number; level?: 'L' | 'M'; label?: string }) {
  const d = useMemo(() => {
    const q = qrcode(0, level); q.addData(text); q.make()
    const k = q.getModuleCount(); let p = ''
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`
    return { p, k }
  }, [text, level])
  return <svg viewBox={`-1 -1 ${d.k + 2} ${d.k + 2}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges"><rect x="-1" y="-1" width={d.k + 2} height={d.k + 2} fill="#fff" /><path d={d.p} fill="#2b0e22" /></svg>
}
