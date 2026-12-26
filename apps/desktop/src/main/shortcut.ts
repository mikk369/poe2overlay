export function validKey(value: unknown): value is string {
  return typeof value === 'string' && /^(Control\+Shift|Control\+Alt|Alt\+Shift)\+[A-Z]$/.test(value)
}

export function shortcuts(register: (key: string) => boolean, release: (key: string) => void,
                          persist: (key: string) => void) {
  let key = 'Control+Shift+I'
  let active = false
  const settings = () => ({ key, active })
  function change(next: unknown, save = true) {
    if (!validKey(next)) return { ...settings(), error: 'Choose a supported shortcut.' }
    if (active && next === key) return settings()
    try {
      if (!register(next)) return { ...settings(), error: 'Shortcut unavailable. Try another.' }
    } catch {
      return { ...settings(), error: 'Registration failed.' }
    }
    try {
      if (save) persist(next)
    } catch {
      release(next)
      return { ...settings(), error: 'Could not save shortcut.' }
    }
    if (active) release(key)
    key = next
    active = true
    return settings()
  }
  return { settings, change }
}
