export function group<T extends string>(id: string, options: readonly T[], activate: (value: T) => void) {
  const container = document.getElementById(id)!
  const buttons = options.map(value => {
    const button = document.createElement('button')
    button.textContent = value
    button.onclick = () => activate(value)
    container.append(button)
    return button
  })
  return (active?: string) => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.textContent === active))
  }
}
