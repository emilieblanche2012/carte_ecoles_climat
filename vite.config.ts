import { defineConfig } from 'vite'

// Chemins relatifs : le site fonctionne quel que soit le nom du dépôt
// (https://<utilisateur>.github.io/<depot>/) ou avec un domaine personnalisé.
export default defineConfig({
  base: './',
})
