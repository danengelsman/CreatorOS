// Run via the local Firestore emulator with node --import tsx tests/renderBudget.integration.mjs
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import console from 'node:console';
import process from 'node:process';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { QuotaLedger } from '../src/server/quotaLedger.ts';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8787');
const app = initializeApp({ projectId: 'demo-brand-rules' });
const db = getFirestore(app);
try {
  const uid = 'test-' + randomUUID();
  let now = new Date(2026, 6, 1, 23, 59);
  const ledger = new QuotaLedger({ firestore: db, getDailyBudget: () => 60000, now: () => now });
  const gen = () => ledger.reserveVideo(uid, '/api/gemini/generate-video');
  const slots = await Promise.all([gen(), gen(), gen()]);
  assert.equal(slots.filter((r) => r.check.allowed).length, 1);
  assert.ok(slots.every((r) => r.check.usedToday === 60000));
  const accepted = slots.find((r) => r.check.allowed);
  await accepted.settle(40000);
  await accepted.settle(40000);
  assert.equal(await ledger.usedToday(uid), 40000);
  const stitch = await ledger.reserveVideo(uid, '/api/gemini/assemble-video');
  assert.equal(stitch.check.allowed, true);
  assert.equal(await ledger.usedToday(uid), 60000);
  now = new Date(2026, 6, 2, 0, 1);
  await stitch.settle(null, true);
  assert.equal(await ledger.usedToday(uid), 0);
  now = new Date(2026, 6, 1, 23, 59);
  assert.equal(await ledger.usedToday(uid), 40000);
  console.log('Passed concurrent last slot, settlement, assembly, rollback and midnight isolation');
} finally {
  await db.terminate();
  await deleteApp(app);
}
