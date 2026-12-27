// The status row (src/components/reusable/StatusBar.astro): what it counts, what it says, and when it is ready again.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { parseHTML } from 'linkedom';

const { document } = parseHTML('<div><span role="progressbar" hidden></span><b>Ready</b></div>'),
  row = document.querySelector('div') as unknown as HTMLElement,
  bar = row.querySelector('span')!,
  says = () => row.querySelector('b')!.textContent,
  far = () => Number(bar.getAttribute('aria-valuenow'));
Object.assign(globalThis, { document, IntersectionObserver: class {} });
const { shortGpu } = await import('../src/components/reusable/status-stats.ts');
const { loading, showLoading } = await import('../src/components/reusable/loading.ts');
showLoading(row, { wait: 20 });

/** Something on its way, and how to let it come in or fail. */
const coming = () => Promise.withResolvers<string>();

test('it says what is on its way, how much of it is there, and then it is ready', async () => {
  const [a, b, c] = [coming(), coming(), coming()];
  loading('the towns', a.promise);
  loading('the seasons', b.promise);
  assert.equal(says(), 'Ready', 'not at once');
  await wait(40);
  assert.equal(says(), 'Loading the towns · 0 of 2');
  a.resolve('');
  await wait(5);
  assert.equal(says(), 'Loading the seasons · 1 of 2');
  assert.equal(far(), 50);
  assert.equal(bar.textContent, '[██████░░░░░░]');
  loading('the regions', c.promise);
  assert.equal(far(), 33, 'it goes by the words, also when more joins');
  b.resolve('');
  c.resolve('');
  await wait(5);
  assert.equal(far(), 100);
  await wait(400);
  assert.equal(says(), 'Ready');
});

test('what is quick is never mentioned', async () => {
  const shown: boolean[] = [];
  void loading('something quick', Promise.resolve());
  for (let i = 0; i < 10; i++) {
    await wait(5);
    shown.push(!bar.hidden);
  }
  assert.ok(!shown.includes(true));
  await wait(400);
});

test('what fails is over too, and whoever asked still hears about it', async () => {
  const it = coming(),
    back = loading('the danger', it.promise);
  assert.equal(back, it.promise);
  it.reject(new Error('no network'));
  await assert.rejects(back, /no network/);
  await wait(400);
  assert.equal(says(), 'Ready');
});

test('with a name it counts until it has come in once', async () => {
  const lost = coming();
  loading('a town', lost.promise, 'town.webp').catch(() => {});
  lost.reject(new Error());
  await wait(400);
  const again = coming();
  loading('a town', again.promise, 'town.webp');
  await wait(40);
  assert.equal(says(), 'Loading a town', 'one that failed counts again');
  again.resolve('');
  await wait(400);
  loading('a town', coming().promise, 'town.webp');
  await wait(40);
  assert.equal(says(), 'Ready', 'the browser has it by now');
});

test('a graphics card goes by its own name', () => {
  for (const [name, short] of [
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'Apple M2'],
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 (0x00002484) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'NVIDIA GeForce RTX 3070'],
    ['ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'AMD Radeon RX 6600'],
    ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)', 'Intel(R) UHD Graphics 620 (KBL GT2)'],
    ['Adreno (TM) 750', 'Adreno (TM) 750'],
    ['Mali-G715-Immortalis MC10', 'Mali-G715-Immortalis MC10'],
    ['', ''],
  ])
    assert.equal(shortGpu(name), short);
});
