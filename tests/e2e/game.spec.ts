import { expect, test, type Page } from '@playwright/test';

const COLORS = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'White', 'Black'];
// Digits are positions in COLORS, matching the keyboard shortcuts.
const SECRET = '1123';

async function guess(page: Page, digits: string) {
  const palette = page.getByRole('group', { name: 'Colors' });
  for (const d of digits) {
    await palette.getByRole('button', { name: COLORS[Number(d) - 1]! }).click();
  }
  await page.getByRole('button', { name: 'Check guess' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto(`/?testSecret=${SECRET}`);
});

test('solves a puzzle and plays again', async ({ page }) => {
  await guess(page, '1214');
  const row = page.getByRole('listitem').first();
  await expect(row.getByRole('img', { name: '1 black, 2 white' })).toBeVisible();
  await expect(row.locator('.dot.black')).toHaveCount(1);
  await expect(row.locator('.dot.white')).toHaveCount(2);
  await expect(page.getByText(/exact|elsewhere/i)).toHaveCount(0);
  await expect(page.locator('[data-live]')).toHaveText(
    'Guess 1: 1 black, 2 white. 9 attempts left.',
  );
  await expect(page.getByRole('button', { name: 'Slot 1, empty' })).toBeFocused();

  await guess(page, SECRET);
  await expect(page.getByRole('heading', { name: 'You cracked it in 2 attempts' })).toBeFocused();
  await expect(page.locator('.answer')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Check guess' })).toBeHidden();

  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await expect(page.getByText('10 attempts left')).toBeVisible();
});

test('loses after the last attempt and only then reveals the code', async ({ page }) => {
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('.secret .peg')).toHaveCount(0);
    await guess(page, '8888');
  }
  await expect(page.getByRole('heading', { name: 'Out of attempts' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'red, red, orange, yellow' })).toBeVisible();
  await expect(page.locator('.secret .peg')).toHaveCount(4);
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('.secret .peg')).toHaveCount(0);
});

test('plays by keyboard alone', async ({ page }) => {
  await page.keyboard.type('123');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await page.keyboard.press('Backspace');
  await page.keyboard.type('18');
  await expect(page.getByRole('button', { name: 'Slot 3, red' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Slot 2, empty' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('1');
  await expect(page.getByRole('button', { name: 'Slot 2, empty' })).toBeFocused();
  await page.keyboard.type(SECRET.slice(1));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /cracked it in 2/ })).toBeVisible();
});

test('Enter checks the guess after using Clear or Undo', async ({ page }) => {
  for (const [i, name] of ['Clear', 'Undo'].entries()) {
    await page.keyboard.type('5');
    await page.getByRole('button', { name }).click();
    await page.keyboard.type('5678');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('listitem')).toHaveCount(i + 1);
  }
});

test('repeats are the only option, and cancelling changes nothing', async ({ page }) => {
  await expect(page.getByText('Repeats allowed')).toBeVisible();
  await guess(page, '8888');
  await page.keyboard.type('12');
  for (const cancel of [
    () => page.getByRole('button', { name: 'Cancel' }).click(),
    () => page.keyboard.press('Escape'),
  ]) {
    await page.getByRole('button', { name: 'New game' }).click();
    await expect(page.getByText('Your current game will end.')).toBeVisible();
    await expect(page.locator('dialog[open] input')).toHaveCount(1);
    await cancel();
    await expect(page.getByRole('listitem')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Slot 2, orange' })).toBeVisible();
  }

  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('checkbox', { name: /Allow repeats/ }).uncheck();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByText('No repeats')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Slot 1, empty' })).toBeFocused();
  await page.keyboard.type('11');
  await expect(page.getByText('Red is already in your guess.')).toBeVisible();
});

test('a refresh keeps the game, and later the result', async ({ page }) => {
  await guess(page, '1214');
  await page.keyboard.type('56');
  await page.reload();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('img', { name: '1 black, 2 white' })).toBeVisible();
  await expect(page.getByText('9 attempts left', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Slot 2, purple' })).toBeVisible();
  await expect(page.locator('.secret .peg')).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear' }).click();
  await guess(page, SECRET);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'You cracked it in 2 attempts' })).toBeVisible();
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.reload();
  await expect(page.getByText('10 attempts left')).toBeVisible();
});

test('damaged or blocked storage still gives a playable game', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mastermind:game', '{"version":1,"secret":');
  });
  await page.reload();
  await expect(page.getByText('10 attempts left')).toBeVisible();
  await guess(page, '8888');
  await expect(page.getByRole('listitem')).toHaveCount(1);

  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.reload();
  await guess(page, '8888');
  await expect(page.getByText('9 attempts left', { exact: true })).toBeVisible();
});

test('fits the screen with round pegs and no letters', async ({ page }) => {
  await guess(page, '5678');
  await page.keyboard.type('12');
  const layout = await page.evaluate(() => {
    const row = document.querySelector('.attempt')!;
    const pegs = [...document.querySelectorAll<HTMLElement>('.peg, .hole, .clue .dot')];
    return {
      fits:
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight &&
        row.scrollWidth <= row.clientWidth,
      round: pegs.every(
        (p) => p.offsetWidth === p.offsetHeight && getComputedStyle(p).borderRadius === '50%',
      ),
      sizes: new Set(
        [...document.querySelectorAll<HTMLElement>('.peg, .hole')].map((p) => p.offsetWidth),
      ).size,
      text: pegs.map((p) => p.textContent).join(''),
    };
  });
  expect(layout).toEqual({ fits: true, round: true, sizes: 1, text: '' });
  for (const button of await page.locator('.composer button:visible').all()) {
    const size = await button.boundingBox();
    expect(size!.height).toBeGreaterThanOrEqual(44);
    // Eight colors share one row, so they are narrower on the smallest phones.
    expect(size!.width).toBeGreaterThanOrEqual(36);
  }
});
