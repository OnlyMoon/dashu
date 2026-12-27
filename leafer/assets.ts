import paths from './paths.json'
export async function load(create: () => HTMLImageElement) {
  const images: Record<string, HTMLImageElement> = {}
  await Promise.all(
    Object.entries(paths).map(
      ([key, url]) =>
        new Promise<void>((resolve, reject) => {
          const img = (images[key] = create())
          img.onload = () => resolve()
          img.onerror = () => reject(new Error('图片加载失败 ' + url))
          img.src = url
        }),
    ),
  )
  return images
}
