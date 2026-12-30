'use client'
import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'

/** Abre la cámara trasera y entrega el texto de cada QR que ve. */
export function Camara({ alLeer }: { alLeer: (texto: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const leer = useRef(alLeer)
  leer.current = alLeer
  const [error, setError] = useState('')
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let flujo: MediaStream | undefined
    let reloj: ReturnType<typeof setInterval> | undefined
    let cerrada = false
    setError('')
    const lienzo = document.createElement('canvas')

    const mirar = () => {
      const v = video.current
      if (!v || v.readyState < 2) return
      const escala = Math.min(1, 640 / v.videoWidth)
      lienzo.width = v.videoWidth * escala
      lienzo.height = v.videoHeight * escala
      const ctx = lienzo.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(v, 0, 0, lienzo.width, lienzo.height)
      const qr = jsQR(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height)
      if (qr?.data) leer.current(qr.data)
    }

    const abrir = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setError('Este navegador no permite usar la cámara aquí. Abre la app con https o escribe el código.')
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (cerrada) return s.getTracks().forEach((t) => t.stop())
        flujo = s
        video.current!.srcObject = s
        await video.current!.play()
        reloj = setInterval(mirar, 200)
      } catch (e) {
        if (cerrada) return
        setError((e as Error).name === 'NotAllowedError'
          ? 'No diste permiso para usar la cámara. Actívalo en los ajustes del navegador y vuelve a intentar.'
          : 'No se pudo abrir la cámara.')
      }
    }
    abrir()
    return () => { cerrada = true; clearInterval(reloj); flujo?.getTracks().forEach((t) => t.stop()) }
  }, [intento])

  return (
    <>
      <video ref={video} muted playsInline aria-label="Imagen de la cámara" className="absolute inset-0 size-full rounded-3xl object-cover" />
      {error && (
        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl bg-[#2A1E2D] p-5 text-center text-sm">
          <p>{error}</p>
          <button type="button" onClick={() => setIntento((n) => n + 1)} className="h-11 rounded-xl bg-white px-4 font-bold text-[#3B0F3F]">Volver a intentar</button>
        </div>
      )}
    </>
  )
}
