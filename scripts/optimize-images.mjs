// Convertit les images de images-originales/ en WebP optimisés dans public/images/.
// Formats acceptés : JPG, PNG, WebP, AVIF, GIF, TIFF (pas de PDF : l'exporter d'abord en image).
// Le nom du fichier est conservé : images-originales/gando.jpg -> public/images/gando.webp
// Lancer avec : npm run images
import { mkdirSync, readdirSync } from 'node:fs'
import { extname, basename, join } from 'node:path'
import sharp from 'sharp'

const SOURCE = 'images-originales'
const TARGET = 'public/images'
/** Taille maximale (px) : la fenêtre fait 360 px de large, on garde de la marge pour les écrans haute densité */
const MAX_SIZE = 1200
const FORMATS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.tif', '.tiff'])

mkdirSync(TARGET, { recursive: true })

for (const file of readdirSync(SOURCE)) {
  const ext = extname(file).toLowerCase()
  if (!FORMATS.has(ext)) {
    console.warn(`ignoré : ${file} (format non pris en charge)`)
    continue
  }
  const out = join(TARGET, `${basename(file, extname(file))}.webp`)
  const info = await sharp(join(SOURCE, file))
    .rotate() // respecte l'orientation des photos de téléphone
    .resize({ width: MAX_SIZE, height: MAX_SIZE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(out)
  console.log(`${file} -> ${out} (${info.width}×${info.height}, ${Math.round(info.size / 1024)} Ko)`)
}
