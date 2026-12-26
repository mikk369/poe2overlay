export function captureOnce(read: () => string): string | null {
  try {
    const text = read()
    return text.length <= 32768 ? text : null
  } catch {
    return null
  }
}
