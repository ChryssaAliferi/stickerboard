const DISPLAY_NAME_KEY = 'stickerboard.displayName'

export function getStoredDisplayName(): string | null {
  return localStorage.getItem(DISPLAY_NAME_KEY)
}

export function setStoredDisplayName(name: string): void {
  localStorage.setItem(DISPLAY_NAME_KEY, name)
}

export function clearStoredDisplayName(): void {
  localStorage.removeItem(DISPLAY_NAME_KEY)
}
