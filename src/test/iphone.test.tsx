// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InstallHint } from '../components/InstallHint'
import { PinGate } from '../components/PinGate'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'

function device(userAgent: string, standalone = false) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  Object.defineProperty(navigator, 'standalone', { value: standalone, configurable: true })
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('avviso "mettila sulla schermata Home"', () => {
  const hint = () => screen.queryByText(/Aggiungi alla schermata Home/)

  it('compare su iPhone dal browser', () => {
    device(IPHONE)
    render(<InstallHint />)
    expect(hint()).toBeTruthy()
  })
  it('non compare se l’app è già installata', () => {
    device(IPHONE, true)
    render(<InstallHint />)
    expect(hint()).toBeNull()
  })
  it('non compare sul computer', () => {
    device(MAC)
    render(<InstallHint />)
    expect(hint()).toBeNull()
  })
  it('una volta chiuso non torna più', () => {
    device(IPHONE)
    const { unmount } = render(<InstallHint />)
    fireEvent.click(screen.getByRole('button', { name: 'Ho capito' }))
    expect(hint()).toBeNull()
    unmount()
    render(<InstallHint />)
    expect(hint()).toBeNull()
  })
})

describe('iPhone', () => {
  it('il PIN apre il tastierino numerico senza far intervenire il portachiavi', async () => {
    render(
      <PinGate member={{ id: 'm', name: 'Anna', emoji: '🦊', color: '#fff' }} remembered={false} hasPin={async () => false}
        enterPin={async () => 'ok'} onEnter={() => {}} onCancel={() => {}}>
        <p />
      </PinGate>,
    )
    for (const label of ['PIN', 'Ripeti il PIN']) {
      const input = (await screen.findByLabelText(label)) as HTMLInputElement
      expect(input.type).toBe('text') // con type=password iOS propone "password sicura"
      expect(input.className).toContain('pin')
      expect(input.getAttribute('pattern')).toBe('[0-9]*')
    }
  })
  it('la pagina usa tutto lo schermo e le cifre del PIN restano nascoste', () => {
    expect(readFileSync('index.html', 'utf8')).toContain('viewport-fit=cover')
    expect(readFileSync('src/styles.css', 'utf8')).toContain('-webkit-text-security: disc')
  })
})
