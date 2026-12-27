// Development reads the Blender export directly. Vite replaces this module at build time.
export default new URL('./athlete.bin', import.meta.url)
