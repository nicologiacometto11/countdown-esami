// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PinGate } from '../components/PinGate'
import type { PinResult } from '../lib/store'

const member = { id: 'm1', name: 'Anna', emoji: '🦊', color: '#fff' }

function setup(has: boolean | null, remembered = false, result: PinResult = 'ok') {
  const onEnter = vi.fn()
  const enterPin = vi.fn(async () => result)
  render(
    <PinGate
      member={member}
      remembered={remembered}
      hasPin={async () => has}
      enterPin={enterPin}
      onEnter={onEnter}
      onCancel={() => {}}
    >
      <p>app aperta</p>
    </PinGate>,
  )
  return { onEnter, enterPin }
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Entra' }))

afterEach(cleanup)

describe('PinGate', () => {
  it('chiede il PIN a chi sceglie un profilo protetto', async () => {
    const { onEnter, enterPin } = setup(true)
    await screen.findByLabelText('PIN')
    expect(screen.queryByText('app aperta')).toBeNull()
    type('PIN', '1234')
    submit()
    await vi.waitFor(() => expect(onEnter).toHaveBeenCalled())
    expect(enterPin).toHaveBeenCalledWith('m1', '1234')
  })

  it('con il PIN sbagliato non entra', async () => {
    const { onEnter } = setup(true, false, 'wrong')
    await screen.findByLabelText('PIN')
    type('PIN', '0000')
    submit()
    await screen.findByText('PIN sbagliato')
    expect(onEnter).not.toHaveBeenCalled()
  })

  it('un PIN nuovo va scritto due volte uguale', async () => {
    const { enterPin } = setup(false)
    await screen.findByLabelText('Ripeti il PIN')
    type('PIN', '1234')
    type('Ripeti il PIN', '1235')
    submit()
    await screen.findByText('I due PIN non coincidono')
    expect(enterPin).not.toHaveBeenCalled()
  })

  it('chi è già dentro e ha il PIN non lo rivede', async () => {
    setup(true, true)
    await screen.findByText('app aperta')
    expect(screen.queryByLabelText('PIN')).toBeNull()
  })

  it('chi è già dentro ma senza PIN deve sceglierlo', async () => {
    setup(false, true)
    await screen.findByLabelText('Ripeti il PIN')
  })

  it('se il database non è ancora aggiornato fa entrare come prima', async () => {
    const { onEnter } = setup(null)
    await vi.waitFor(() => expect(onEnter).toHaveBeenCalled())
  })
})
