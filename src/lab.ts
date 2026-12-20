// One page and one active playback loop. Keep training code out of the match.
const query = new URLSearchParams(location.search)
const mode = query.has('experiment') || query.has('layout') ? 'drill' : 'match'
for (const slot of document.querySelectorAll<HTMLTemplateElement>('template[data-mode]')) {
  if (slot.dataset.mode === mode) slot.replaceWith(slot.content)
  else slot.remove()
}

if (mode === 'drill') await import('./main.ts')
else {
  const { mount } = await import('./match-view/view.ts')
  await mount()
}

export {}
