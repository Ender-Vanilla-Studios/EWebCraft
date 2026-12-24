import React, { useEffect, useRef } from 'react'
import * as THREE from 'three'

const urls = [
  'background/panorama_3.webp',
  'background/panorama_1.webp',
  'background/panorama_4.webp',
  'background/panorama_5.webp',
  'background/panorama_0.webp',
  'background/panorama_2.webp',
]

const CACHE_NAME = 'ewebcraft-panorama-v1'

async function getCachedBlobUrl (url: string): Promise<string> {
  if (!('caches' in window)) return url
  try {
    const cache = await caches.open(CACHE_NAME)
    let response = await cache.match(url)
    if (!response) {
      response = await fetch(url)
      if (response.ok) {
        await cache.put(url, response.clone())
      }
    }
    const blob = await response.blob()
    return URL.createObjectURL(blob)
  } catch {
    return url
  }
}

export default function MenuPanorama () {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(85, container.clientWidth / container.clientHeight, 0.1, 2000)
    camera.rotation.order = 'YXZ'

    // const loader = new THREE.TextureLoader()
    //
    // const textures: THREE.Texture[] = []
    // const materials: THREE.MeshBasicMaterial[] = []
    //
    // const geometry = new THREE.BoxGeometry(1000, 1000, 1000)
    //
    // urls.forEach((url) => {
    //   const texture = loader.load(url)
    //   texture.colorSpace = THREE.NoColorSpace
    //   texture.repeat.x = -1
    //   texture.offset.x = 1
    //   textures.push(texture)
    //
    //   const material = new THREE.MeshBasicMaterial({
    //     map: texture,
    //     side: THREE.BackSide,
    //   })
    //   materials.push(material)
    // })
    //
    // const mesh = new THREE.Mesh(geometry, materials)
    // scene.add(mesh)

    const loader = new THREE.TextureLoader()

    const textures: THREE.Texture[] = []
    const materials: THREE.MeshBasicMaterial[] = []
    const blobUrls: string[] = []
    let isDisposed = false

    const geometry = new THREE.BoxGeometry(1000, 1000, 1000)

    Promise.all(urls.map(url => getCachedBlobUrl(url))).then((resolvedUrls) => {
      if (isDisposed) {
        resolvedUrls.forEach(u => { if (u.startsWith('blob:')) URL.revokeObjectURL(u) })
        return
      }

      resolvedUrls.forEach((resolvedUrl) => {
        if (resolvedUrl.startsWith('blob:')) blobUrls.push(resolvedUrl)

        const texture = loader.load(resolvedUrl)
        texture.colorSpace = THREE.NoColorSpace
        texture.repeat.x = -1
        texture.offset.x = 1
        textures.push(texture)

        const material = new THREE.MeshBasicMaterial({
          map: texture,
          side: THREE.BackSide,
        })
        materials.push(material)
      })

      const mesh = new THREE.Mesh(geometry, materials)
      scene.add(mesh)
    })


    let animationFrameId: number
    let spin = 0
    let lastTime = performance.now()

    const animate = (time: number) => {
      const delta = Math.min((time - lastTime) / 1000, 0.1)
      lastTime = time

      // Slower, smooth vanilla-like rotation speed
      spin += delta * 0.015
      camera.rotation.y = -spin
      camera.rotation.x = Math.sin(spin * 0.3) * 0.05

      ;(window as any).renderer?.render(scene, camera)
      animationFrameId = requestAnimationFrame(animate)
    }

    animationFrameId = requestAnimationFrame(animate)

    const handleResize = () => {
      if (!container) return
      const width = container.clientWidth
      const height = container.clientHeight
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }

    window.addEventListener('resize', handleResize)

    // return () => {
    //   cancelAnimationFrame(animationFrameId)
    //   window.removeEventListener('resize', handleResize)
    //
    //   geometry.dispose()
    //   materials.forEach(m => m.dispose())
    //   textures.forEach(t => t.dispose())
    // }

    return () => {
      isDisposed = true
      cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', handleResize)

      geometry.dispose()
      materials.forEach(m => m.dispose())
      textures.forEach(t => t.dispose())
      blobUrls.forEach(u => URL.revokeObjectURL(u))
    }


  }, [])

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: -1,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
    </div>
  )
}
