/** 将公开图转成小尺寸 JPEG，避免传出原文件或附带元数据。 */
export async function encodeSceneImage(source: string): Promise<string> {
  const image = new Image()
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法准备公开场景图片')
  for (const edge of [1200, 900, 640, 420]) {
    const ratio = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    context.fillStyle = '#faf8f3'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const imageData = canvas.toDataURL('image/jpeg', 0.78)
    if (imageData.startsWith('data:image/jpeg;base64,') && imageData.length <= 240000) return imageData
  }
  throw new Error('无法准备公开场景图片')
}
