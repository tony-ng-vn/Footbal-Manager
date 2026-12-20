import * as THREE from 'three'
import { Sky } from 'three/addons/objects/Sky.js'
import type { Bowl } from './bowl.ts'

type Conditions = {
  elevation: number, azimuth: number, sun: number, strength: number
  sky: number, bounce: number, ambient: number, fill: number
}

export const afternoon: Conditions = {
  elevation:23.5, azimuth:35, sun:0xffc576, strength:10.8,
  sky:0xe5eeff, bounce:0xbfc5c2, ambient:2.18, fill:1.6,
}

// Angles in degrees. The origin is pitch centre, azimuth runs from the
// left-hand goal towards the far touchline. The camera never steers the sun.
export function lighting(bowl: Bowl, conditions = afternoon) {
  const { elevation, azimuth, sun, strength, sky, bounce, ambient } = conditions
  const az = THREE.MathUtils.degToRad(azimuth)
  const el = THREE.MathUtils.degToRad(elevation)
  const direction = new THREE.Vector3(-Math.cos(az)*Math.cos(el), Math.sin(el), -Math.sin(az)*Math.cos(el))
  const light = new THREE.DirectionalLight(sun, strength)
  const extent = Math.hypot(bowl.halfX+bowl.depth,bowl.halfZ+bowl.depth,bowl.roof?.height(1) ?? bowl.parapet)+2
  light.position.copy(direction).multiplyScalar(extent)
  light.castShadow = true

  // Fit the directional projection to the playing surface plus the run-off.
  // The depth range also includes casters behind the last seating row.
  const across = Math.abs(Math.sin(az))*bowl.halfX + Math.abs(Math.cos(az))*bowl.halfZ + 1
  const along = Math.abs(Math.cos(az))*bowl.halfX + Math.abs(Math.sin(az))*bowl.halfZ
  const rise = along*Math.sin(el)
  const { shadow } = light
  Object.assign(shadow.camera, {
    left:-across, right:across, bottom:-rise-1, top:rise+5,
    near:.1, far:extent+along+2,
  })
  shadow.camera.updateProjectionMatrix()
  const width = across > 36 ? 2048 : 1536
  const { top, bottom, left, right } = shadow.camera
  shadow.mapSize.set(width,Math.ceil(width*(top-bottom)/(right-left)/128)*128)
  shadow.bias = -.006 / shadow.camera.far
  shadow.normalBias = .012
  shadow.radius = 1.45
  // A cool cross-light from the open sky gives faces and leather some
  // definition under the roof. Only the sun needs a shadow pass.
  const fill = new THREE.DirectionalLight(sky,conditions.fill)
  fill.position.set(-Math.sin(az),.35,Math.cos(az))
  const {mask,sunAt} = aperture(bowl,light)
  return {sun:light, sky:new THREE.HemisphereLight(sky,bounce,ambient), fill, shade:receivers(mask), dome:atmosphere(direction), sunAt}
}

// Use the same sun above the skylights. Draw the sky after opaque geometry so
// the pitch and stands reject its fragment shader in the normal match views.
function atmosphere(direction: THREE.Vector3) {
  const dome = new Sky()
  dome.scale.setScalar(10000)
  dome.renderOrder = 100
  const { material } = dome
  const u = material.uniforms
  u.sunPosition.value.copy(direction)
  u.turbidity.value = 4
  u.rayleigh.value = 1.5
  u.mieCoefficient.value = .003
  u.mieDirectionalG.value = .82
  u.cloudCoverage.value = .34
  u.cloudDensity.value = .38
  u.cloudScale.value = .00052
  material.fragmentShader = material.fragmentShader.replace('#include <tonemapping_fragment>', `
    gl_FragColor.rgb *= .28;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(luminance(gl_FragColor.rgb)), .22);
    #ifdef TONE_MAPPING
      #include <tonemapping_fragment>
    #else
      ${highlights}
    #endif
  `)
  return dome
}

// The distant shell softens sunlight over metres. Render its silhouette once
// in the sun's own orthographic projection. Moving objects can then sample
// the same aperture at their actual height, with much sharper local PCF.
function aperture({bays,depth,parapet,roof}: Bowl, sun: THREE.DirectionalLight) {
  const { shadow } = sun
  sun.updateMatrixWorld()
  shadow.updateMatrices(sun)
  const canvas = document.createElement('canvas')
  const w = canvas.width = 768
  const { top, bottom, left, right } = shadow.camera
  const h = canvas.height = Math.round(w*(top-bottom)/(right-left))
  const context = canvas.getContext('2d', {willReadFrequently:true})!
  context.fillStyle = 'white'
  context.fillRect(0,0,w,h)
  context.fillStyle = 'black'
  for (const bay of bays) {
    function strip(d:number, y:number, rear:number, high:number, span=1) {
      const segments = Math.ceil(bay.steps*span)
      for (let i=0; i<segments; i++) {
        const a = i*span/segments, b = (i+1)*span/segments
        context.beginPath()
        for (const p of [bay.point(a,d,y),bay.point(b,d,y),bay.point(b,rear,high),bay.point(a,rear,high)]) {
          p.applyMatrix4(shadow.matrix)
          context.lineTo(p.x*w,p.y*h)
        }
        context.closePath()
        context.fill()
        context.stroke()
      }
    }
    strip(depth,0,depth,roof?.sill ?? parapet)
    if (roof) {
      // Open clerestory between piers and a glazed leading edge between ribs.
      strip(depth,roof.sill,depth,roof.base,roof.pier/bay.length(depth))
      const { depth:offset, height, glazedFrom } = roof
      for (let i=0; i<8; i++) {
        const a = glazedFrom*(i/8)**2, b = glazedFrom*((i+1)/8)**2
        strip(offset(a),height(a),offset(b),height(b))
      }
      context.globalAlpha = .3
      strip(offset(glazedFrom),height(glazedFrom),offset(1),height(1))
      context.globalAlpha = 1
      strip(offset(glazedFrom),height(glazedFrom),offset(1),height(1),roof.rib/bay.length(offset(1)))
    }
  }

  context.filter = 'blur(4px)'
  context.drawImage(canvas,0,0)
  const rgba = context.getImageData(0,0,w,h).data
  const values = new Uint8Array(w*h)
  for (let i=0; i<values.length; i++) values[i] = rgba[4*i]
  const mask = new THREE.DataTexture(values,w,h,THREE.RedFormat)
  mask.magFilter = mask.minFilter = THREE.LinearFilter
  mask.needsUpdate = true
  // Keep contact tints aligned with the same bilinear texels as the sun.
  const projected = new THREE.Vector3()
  function sunAt(x: number, z: number) {
    const { clamp, lerp } = THREE.MathUtils
    projected.set(x,0,z).applyMatrix4(shadow.matrix)
    const u = clamp(projected.x*w-.5,0,w-1), v = clamp(projected.y*h-.5,0,h-1)
    const row = Math.floor(v), a = row*w, b = Math.ceil(v)*w
    const i = Math.floor(u), j = Math.ceil(u), t = u-i
    const lower = lerp(values[a+i],values[a+j],t)
    const upper = lerp(values[b+i],values[b+j],t)
    return lerp(lower,upper,v-row)/255
  }
  return {mask,sunAt}
}

// Use the highlight roll-off from Three's Neutral operator without its
// black-level subtraction, which crushes boots and dark skin in open shade.
// Work in linear RGB before Three's single output colour conversion.
const highlights = `
  float peak = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
  const float start = 0.62;
  if (peak > start) {
    float d = 1.0 - start;
    float white = 1.0 - d * d / (peak + d - start);
    // Roll pale highlights towards white, preserving saturated kit colours.
    float neutral = min(gl_FragColor.r, min(gl_FragColor.g, gl_FragColor.b)) / peak;
    float desaturate = 1.0 - 1.0 / (1.0 + neutral * (peak - white));
    gl_FragColor.rgb = mix(gl_FragColor.rgb * (white / peak), vec3(white), desaturate);
  }
`

// Preserve per-material work such as the independent turf paint mask.
function receivers(mask: THREE.DataTexture) {
  const configured = new WeakSet<THREE.Material>()
  const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
    'directionalLightShadow = directionalLightShadows[ i ];',
    '$&\n directLight.color *= texture2D(aperture, vDirectionalShadowCoord[ i ].xy).r;')
  function install(material: THREE.Material) {
    if (configured.has(material)) return
    configured.add(material)
    const compile = material.onBeforeCompile.bind(material)
    const key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => key + '/aperture'
    material.onBeforeCompile = (shader,renderer) => {
      compile(shader,renderer)
      shader.uniforms.aperture = {value:mask}
      shader.fragmentShader = 'uniform sampler2D aperture;\n' +
        shader.fragmentShader.replace('#include <lights_fragment_begin>',lights)
      if (material.toneMapped && renderer.toneMapping === THREE.NoToneMapping)
        shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>',highlights)
    }
  }
  return (object: THREE.Object3D) => {
    if (!(object instanceof THREE.Mesh) || !object.receiveShadow) return
    if (Array.isArray(object.material)) object.material.forEach(install)
    else install(object.material)
  }
}
