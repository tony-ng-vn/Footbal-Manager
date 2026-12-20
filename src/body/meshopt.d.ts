// The Three.js addon bundles meshoptimizer. @types/three currently only
// re-exports its decoder declarations.
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export * from 'meshoptimizer/simplifier'
}
