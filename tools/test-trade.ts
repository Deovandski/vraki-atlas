// Trade between the regions, without a screen. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { carry, priceIn, wrongWith, type Trade } from '../src/trade/trade.ts';

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')) as T;
const trade = read<Trade>('trade/trade.json'), trades = read<{ trades: { trade: string }[] }>('people/trades.json').trades.map((t) => t.trade);
const seasons = ['Spring', 'Summer', 'Fall', 'Winter'];

test('the trade file fits together, and a mistake is noticed', () => {
  assert.deepEqual(wrongWith(trade, trades, seasons), []);
  const spoilt = structuredClone(trade); spoilt.goods[0].holders = ['hifuna']; spoilt.goods[1].makers = ['Wizard']; spoilt.law[0].source = ''; spoilt.routes.pop();
  assert.equal(wrongWith(spoilt, trades, seasons).length, 4);
});
test('the regions are the ones the people live in', () => {
  assert.deepEqual(trade.regions.map((r) => r.id).sort(), fs.readdirSync(new URL('../people/made/', import.meta.url)).map((f) => f.split('.')[0]).sort());
});
test('a good is cheapest at home, and the nearest holder sends it', () => {
  const fish = trade.goods.find((g) => g.id === 'dried-fish')!, iron = trade.goods.find((g) => g.id === 'iron')!;
  assert.deepEqual(['sanbi', 'tolerideme', 'freeish', 'gandew'].map((r) => priceIn(trade, fish, r)), [18, 30, 42, 54]);
  assert.equal(priceIn(trade, iron, 'tolerideme'), 32 + carry(trade, 2, 'tolerideme', 'sanbi'));
  for (const g of trade.goods) for (const r of trade.regions) assert.equal(priceIn(trade, g, r.id) === g.price, g.holders.includes(r.id), `${g.id} in ${r.id}`);
});
