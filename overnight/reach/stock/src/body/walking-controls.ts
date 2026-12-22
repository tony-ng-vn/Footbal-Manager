import { cueTicks, type createWalker } from './browser-walking.ts'

const side = ['Left','Right']
const seconds = (t: number) => t.toFixed(3)+' s'
const metres = (x: number) => x.toFixed(3)+' m'
const label = {now:'Immediate',wait:'Load-gated',scheduled:'Scheduled'}

export function walkingControls(walker: ReturnType<typeof createWalker>, dt: number,
  restart: () => void, refresh: () => void) {
  const controls = document.querySelector<HTMLElement>('#stop-controls')!
  const stop = document.querySelector<HTMLButtonElement>('#stop-walking')!
  const compare = document.querySelector<HTMLButtonElement>('#compare-stop')!
  const response = document.querySelector<HTMLSelectElement>('#response')!
  const pauseAt = document.querySelector<HTMLSelectElement>('#pause-at')!
  const reading = document.querySelector<HTMLElement>('#stop-reading')!
  const tested = new Set<number>(cueTicks)
  const cueWindow = seconds(cueTicks[0]*dt)+' to '+seconds(cueTicks[cueTicks.length-1]*dt)
  const phases = ['Early swing','Early transfer','Mid swing','Late swing','Late transfer']
  cueTicks.forEach((tick,i)=>pauseAt.add(new Option(seconds(tick*dt)+' / '+phases[i],String(tick))))

  let previous: {tick:number, mode:'now'|'wait', dx:number, settled:number, clips:number} | undefined
  function reset(walking: boolean) {
    previous = undefined
    controls.hidden = reading.hidden = !walking
  }
  function request() {
    walker.requestStop(response.value==='wait' ? 'wait' : 'now')
  }
  stop.onclick = () => {
    request()
    refresh()
  }
  compare.onclick = () => {
    const {cue,clipTicks} = walker
    if (!cue || cue.mode==='scheduled' || cue.settled===null) return
    restart()
    // Run from reset. Only this UI knows the future cue tick.
    previous = {tick:cue.tick,mode:cue.mode,dx:cue.dx,settled:cue.settled,clips:clipTicks}
    response.value = cue.mode==='now' ? 'wait' : 'now'
    refresh()
  }
  function advance() {
    if (previous && walker.tick===previous.tick) request()
    walker.step()
    return !!walker.state || (!previous && !walker.cue && walker.tick===Number(pauseAt.value))
  }

  function display(disturbed: boolean, normalGrip: boolean) {
    const {tick,cue,state} = walker
    const done = !!state
    stop.disabled = !!previous || !walker.canStop()
    response.disabled = pauseAt.disabled = !!cue || !!previous || done
    compare.hidden = !done || disturbed || !cue || cue.mode==='scheduled' || cue.settled===null
    if (!cue) {
      reading.textContent = previous ? 'Repeating the cue at '+seconds(previous.tick*dt) :
        done ? 'Trial ended before a cue.' :
        'Stop window '+cueWindow+' | '+(walker.canStop() ?
          (tested.has(tick) ? 'Tested cue time' : 'Between tested times')+' | Pause freezes time. Stop walking sends a cue.' :
          tick<cueTicks[0] ? 'Choose a pause time to inspect a tested cue.' : 'Window closed.')
      return
    }
    const at = cue.loads.map((n,i)=>side[i]+' '+n.toFixed(0)+' N').join(' / ')
    const action = cue.delay===null ? (done ? 'No replan' : tick===cue.tick ? 'Play or step to continue' : 'Waiting for load') :
      'Replanned after '+seconds(cue.delay)+' ('+side[cue.foot!]+' '+cue.load!.toFixed(0)+' N)'
    const balance = cue.settled!==null ? 'Settled in '+seconds(cue.settled) :
      done ? 'Balance unconfirmed' : seconds((tick-cue.tick)*dt)+' since cue'
    const exploratory = disturbed || !normalGrip || (cue.mode!=='scheduled' && !tested.has(cue.tick))
    reading.textContent = (exploratory ? 'Exploratory | ' : '')+label[cue.mode]+' at '+seconds(cue.tick*dt)+' | '+at+' | '+action+
      ' | Travel '+metres(cue.dx)+' | '+balance
    if (previous && !disturbed) {
      const summary = label[previous.mode]+' traveled '+metres(previous.dx)+
        ' and settled in '+seconds(previous.settled)+' with '+previous.clips+' clipped ticks.'
      reading.append(document.createElement('br'),summary)
      if (cue.settled!==null) {
        const extra = (cue.dx-previous.dx)*(cue.mode==='wait' ? 1 : -1)
        reading.append(Math.abs(extra)<.0005 ? ' Travel differed by less than 0.5 mm.' :
          ' Load-gated traveled '+metres(Math.abs(extra))+(extra>0 ? ' farther.' : ' less.'))
      }
    }
  }
  return {reset,advance,display}
}
