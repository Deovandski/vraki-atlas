// Trade between the regions, without a screen. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import {
  carry,
  isSteady,
  priceIn,
  priceOf,
  steadyIn,
  updatesBetween,
  wrongWith,
  type Trade,
} from '../src/trade/trade.ts';

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')) as T;
const trade = read<Trade>('trade/trade.json'),
  trades = read<{ trades: { trade: string }[] }>('people/trades.json').trades.map((t) => t.trade);
const seasons = ['Spring', 'Summer', 'Fall', 'Winter'];

test('the trade file fits together, and a mistake is noticed', () => {
  assert.deepEqual(wrongWith(trade, trades, seasons), []);
  const spoilt = structuredClone(trade);
  spoilt.goods[0].holders = ['hifuna'];
  spoilt.goods[1].makers = ['Wizard'];
  spoilt.law[0].source = '';
  spoilt.routes.pop();
  spoilt.goods[2].prices = 'gold';
  spoilt.prices.services[0].price = 3;
  assert.equal(wrongWith(spoilt, trades, seasons).length, 6);
});
test('the regions are the ones the people live in', () => {
  assert.deepEqual(
    trade.regions.map((r) => r.id).sort(),
    fs
      .readdirSync(new URL('../people/made/', import.meta.url))
      .map((f) => f.split('.')[0])
      .sort(),
  );
});
test('a good is cheapest at home, and the nearest holder sends it', () => {
  const fish = trade.goods.find((g) => g.id === 'dried-fish')!,
    iron = trade.goods.find((g) => g.id === 'iron')!;
  assert.deepEqual(
    ['sanbi', 'tolerideme', 'freeish', 'gandew'].map((r) => priceIn(trade, fish, r)),
    [18, 30, 42, 54],
  );
  assert.equal(priceIn(trade, iron, 'tolerideme'), 32 + carry(trade, 2, 'tolerideme', 'sanbi'));
  for (const g of trade.goods)
    for (const r of trade.regions)
      assert.equal(priceIn(trade, g, r.id) === g.price, g.holders.includes(r.id), `${g.id} in ${r.id}`);
});
test('a steady price changes once in 100 years, by a tenth in whole Pearls', () => {
  const { prices } = trade,
    over = (price: number) => [700, 800, 900, 1000, 1100, 1200, 1300].map((y) => steadyIn(prices, price, y));
  assert.deepEqual(over(3), [2, 2, 3, 3, 3, 4, 4]);
  assert.deepEqual(over(20), [15, 17, 18, 20, 22, 24, 27]);
  assert.deepEqual(over(1), [1, 1, 1, 1, 1, 1, 1], 'nothing is ever free');
  assert.equal(steadyIn(prices, 20, 1039), 20, 'the novels are in the century of the prices');
  assert.deepEqual(
    [1099, 1100, 1199].map((y) => steadyIn(prices, 20, y)),
    [20, 22, 22],
  );
  assert.deepEqual(updatesBetween(prices, 680, 1390), [600, 700, 800, 900, 1000, 1100, 1200, 1300]);
});
test('a steady service finds its price in the travel rules', () => {
  const travel = {
    winga_mail: { price: 1 },
    fares: { main: 3, other: 5 },
    food: { per_day: 3 },
    nights: { tiers: [{ id: 'pearl', price: 10 }] },
    crossings: [
      { id: 'deltacross_ferry', person: 2, wagon: 15 },
      { id: 'waterfall_elevator', person: 20 },
    ],
  };
  const cost = Object.fromEntries(trade.prices.services.map((s) => [s.id, priceOf(s, travel)]));
  assert.deepEqual(
    [
      cost['seat-kingdom'],
      cost['seat-other'],
      cost['deltacross-wagon'],
      cost['waterfall-elevator'],
      cost['pearl-inn'],
      cost['winga-letter'],
    ],
    [3, 5, 15, 20, 10, 1],
  );
  assert.throws(
    () => priceOf({ id: 'x', name: 'X', unit: 'one', priced: 'fares.none', basis: 'proposed', source: '' }, travel),
    /no number at/,
  );
  assert.deepEqual(
    ['greenbread', 'iron'].map((id) => isSteady(trade.goods.find((g) => g.id === id)!)),
    [true, false],
  );
});
test('a spent Nari Stone sells for half of a fresh one, and Forway pays more', () => {
  const price = (id: string) =>
    priceOf(
      trade.prices.services.find((s) => s.id === id)!,
      {},
    );
  assert.equal(price('nari-stone-spent'), price('nari-stone') / 2);
  assert.equal(price('nari-stone-spent-forway'), 35);
  assert.equal(trade.prices.services.find((s) => s.id === 'nari-stone-spent-forway')!.place, 'forway');
});
