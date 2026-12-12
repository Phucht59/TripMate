import { readFile } from 'node:fs/promises';

const limits = {
  firestoreReadsToday: 50000,
  firestoreWritesToday: 20000,
  firestoreDeletesToday: 20000,
  firestoreStorageBytes: 1024 ** 3,
  hostingTransferBytesThisMonth: 10 * 1000 ** 3,
  resendSentToday: 100,
  resendSentThisMonth: 3000,
};

const file = process.argv[2];
if (!file) throw new Error('Provide a JSON file with the current provider usage counters.');
const sample = JSON.parse(await readFile(file, 'utf8'));
let warn = false;
for (const [metric, limit] of Object.entries(limits)) {
  const usage = sample[metric];
  if (typeof usage !== 'number' || !Number.isFinite(usage) || usage < 0) {
    throw new Error(`Provide a non-negative counter for ${metric}.`);
  }
  if (usage / limit >= 0.7) {
    warn = true;
    console.warn(`${metric} is at ${(100 * usage / limit).toFixed(1)}% of the free quota.`);
  }
}
process.exitCode = warn ? 2 : 0;
