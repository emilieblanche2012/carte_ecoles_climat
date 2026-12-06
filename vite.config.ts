import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  // Chemins relatifs : le site fonctionne quel que soit le nom du dépôt
  // (https://<utilisateur>.github.io/<depot>/) ou avec un domaine personnalisé.
  base: './',
  // Version « clé USB » (npm run build:usb) : le JavaScript, les styles, la police
  // et les contours de la carte sont intégrés dans index.html, pour que la page
  // s'ouvre d'un double-clic, sans serveur. Les images restent dans images/.
  plugins: mode === 'usb' ? [viteSingleFile()] : [],
  build: mode === 'usb' ? { outDir: 'dist-usb', assetsInlineLimit: Infinity } : {},
}))
