export const COMMUNITY_IMAGE_BUCKET = 'comunidad-imagenes'
export const COMMUNITY_IMAGE_MAX_BYTES = 5 * 1024 * 1024

const imageExtensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function communityImageExtension(file) {
  const extension = imageExtensions[file?.type]
  if (!extension) throw new Error('La imagen debe ser JPG, PNG o WebP.')
  if (!Number.isFinite(file.size) || file.size <= 0) throw new Error('El archivo de imagen está vacío.')
  if (file.size > COMMUNITY_IMAGE_MAX_BYTES) throw new Error('La imagen no puede superar los 5 MB.')
  return extension
}
