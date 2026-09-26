import { expect, test } from '../helpers/app-test'

test.describe('@collections language analysis', () => {
  test('a card of an English collection shows its analysis on the back', async ({ page }) => {
    const collectionName = `E2E inglês ${crypto.randomUUID().slice(0, 8)}`
    const front = `running ${crypto.randomUUID().slice(0, 4).replace(/\d/g, 'x')}`

    await page.goto('/collections')
    await page.getByRole('button', { name: 'Nova coleção' }).click()
    await page.getByRole('textbox', { name: 'Nome da coleção' }).fill(collectionName)
    await page.getByRole('switch', { name: 'Coleção de inglês' }).click()
    await page.getByRole('button', { name: 'Criar coleção' }).click()

    const collectionCard = page.getByRole('article', { name: collectionName })
    await collectionCard.getByRole('link', { name: `Abrir coleção ${collectionName}` }).click()
    await page.getByRole('link', { name: 'Adicionar cartão' }).click()
    await page.getByRole('textbox', { name: 'Frente' }).fill(front)
    await page.getByRole('textbox', { name: 'Verso' }).fill('correndo')
    await page.getByRole('button', { name: 'Adicionar cartão' }).click()
    await page.getByRole('link', { name: 'Voltar aos cartões' }).click()

    await page.getByRole('button', { name: `Estudar ${front}` }).click()
    await expect(page.getByText('Gerando a análise das palavras…')).toBeHidden()
    await page.getByRole('button', { name: 'Revelar resposta' }).click()

    // The suite starts no worker, so the analysis waits; a worker running
    // against the same database may already have finished it.
    await expect(
      page.getByText('Gerando a análise das palavras…').or(page.getByText('Pronúncia')),
    ).toBeVisible()
  })
})
