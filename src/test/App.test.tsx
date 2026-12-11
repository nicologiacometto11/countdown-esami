// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

afterEach(cleanup)

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('App in modalità demo', () => {
  it('nuovo profilo → sceglie il PIN → esce → rientra col PIN', async () => {
    render(<App />)
    fireEvent.change(await screen.findByPlaceholderText('Il tuo nome'), { target: { value: 'Anna' } })
    click('Entra')

    await screen.findByLabelText('Ripeti il PIN')
    type('PIN', '1234')
    type('Ripeti il PIN', '1234')
    click('Entra')
    await screen.findByRole('button', { name: /Inizia a studiare/ })

    fireEvent.click(screen.getByTitle('Cambia persona'))
    click(/Anna/) // si risceglie dall'elenco
    await screen.findByText('Inserisci il tuo PIN')
    expect(screen.queryByRole('button', { name: /Inizia a studiare/ })).toBeNull()
    type('PIN', '1234')
    click('Entra')
    await screen.findByRole('button', { name: /Inizia a studiare/ })
  })
})
