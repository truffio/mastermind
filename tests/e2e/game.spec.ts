import { expect, test, type Page } from '@playwright/test';

const SECRET = 'AABCD';

async function guess(page: Page, symbols: string) {
  const palette = page.getByRole('group', { name: 'Symbols' });
  for (const s of symbols) await palette.getByRole('button', { name: new RegExp(`^${s} `) }).click();
  await page.getByRole('button', { name: 'Check guess' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto(`/?testSecret=${SECRET}`);
});

test('solves a puzzle and plays again', async ({ page }) => {
  await guess(page, 'ABACE');
  const row = page.getByRole('listitem').first();
  await expect(row).toContainText('2 Exact');
  await expect(row).toContainText('2 Elsewhere');
  await expect(page.locator('[data-live]')).toHaveText(
    'Guess 1: 2 exact, 2 elsewhere. 10 attempts left.',
  );
  await expect(page.getByRole('button', { name: 'Slot 1, empty' })).toBeFocused();

  await guess(page, SECRET);
  await expect(page.getByRole('heading', { name: 'You cracked it in 2 attempts' })).toBeFocused();
  await expect(page.getByRole('img', { name: /^The code was A circle, A circle/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check guess' })).toBeHidden();

  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await expect(page.getByText('11 attempts left')).toBeVisible();
});

test('loses after the last attempt and only then reveals the code', async ({ page }) => {
  for (let i = 0; i < 11; i++) {
    await expect(page.getByRole('img', { name: 'Hidden code, 5 symbols' })).toBeVisible();
    await expect(page.locator('.secret svg')).toHaveCount(0);
    await guess(page, 'EEEEE');
  }
  await expect(page.getByRole('heading', { name: 'Out of attempts' })).toBeVisible();
  await expect(page.locator('.secret svg')).toHaveCount(5);
});

test('plays by keyboard alone', async ({ page }) => {
  await page.keyboard.type('ab3');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await page.keyboard.press('Backspace');
  await page.keyboard.type('ade');
  await expect(page.getByRole('button', { name: 'Slot 3, A circle' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Slot 2, empty' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('a');
  await expect(page.getByRole('button', { name: 'Slot 2, empty' })).toBeFocused();
  await page.keyboard.type(SECRET.slice(1));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /cracked it in 2/ })).toBeVisible();
});

test('cancelling a new game changes nothing; confirming switches level', async ({ page }) => {
  await guess(page, 'EEEEE');
  await page.keyboard.type('ab');
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByText('Your current game will end.')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Slot 2, B triangle' })).toBeVisible();

  await page.getByRole('button', { name: 'New game' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listitem')).toHaveCount(1);

  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('radio', { name: /Elementary/ }).check();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByText('Elementary: 3 symbols, no repeats.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Slot 1, empty' })).toBeFocused();
  await page.keyboard.type('aa');
  await expect(page.getByText('A circle is already in your guess.')).toBeVisible();
});

for (const level of ['Elementary', 'Secondary', 'College', 'University']) {
  test(`${level} fits the screen`, async ({ page }) => {
    await page.getByRole('button', { name: 'New game' }).click();
    await page.getByRole('radio', { name: new RegExp(level) }).check();
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page.getByText(`${level}: `)).toBeVisible();
    const slots = await page.locator('.slots .cell').count();
    await guess(page, 'ABCDEF'.slice(0, slots));
    await expect(page.getByRole('listitem').or(page.locator('.result:visible')).first()).toBeVisible();
    const fits = await page.evaluate(() => {
      const row = document.querySelector('.attempt')!;
      return (
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight &&
        row.scrollWidth <= row.clientWidth
      );
    });
    expect(fits).toBe(true);
    for (const box of await page.locator('.composer button:visible').all()) {
      const size = await box.boundingBox();
      expect(size!.height).toBeGreaterThanOrEqual(44);
      expect(size!.width).toBeGreaterThanOrEqual(44);
    }
  });
}
