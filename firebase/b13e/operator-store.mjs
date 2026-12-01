import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { GateError, requireCheck } from '../b13d/gate-a.mjs';

// The caller supplies an ignored local run directory. A stale lease requires explicit recovery.
export async function withOperatorJournal(directory, use) {
  await mkdir(directory, {recursive:true});
  const lock = join(directory, 'operator.lock');
  const file = join(directory, 'operator-journal.json');
  const lease = await open(lock, 'wx', 0o600).catch(error => {
    if (error.code === 'EEXIST') throw new GateError('OPERATOR_LEASE_ALREADY_HELD');
    throw error;
  });
  let pending = Promise.resolve();
  try {
    await lease.writeFile(JSON.stringify({pid:process.pid, atUtc:new Date().toISOString()}) + '\n');
    await lease.sync();
    const content = await readFile(file, 'utf8').catch(error => {
      if (error.code === 'ENOENT') return '{}';
      throw error;
    });
    const journal = JSON.parse(content);
    requireCheck(journal && typeof journal === 'object' && !Array.isArray(journal), 'OPERATOR_JOURNAL_INVALID');
    const persist = value => {
      requireCheck(value === journal, 'OPERATOR_JOURNAL_INSTANCE_MISMATCH');
      const checkpoint = JSON.stringify(journal, null, 2) + '\n';
      pending = pending.then(() => save(checkpoint));
      return pending;
    };
    async function save(checkpoint) {
      const destination = join(directory, `checkpoint-${randomUUID()}.tmp`);
      try {
        const handle = await open(destination, 'wx', 0o600);
        try {
          await handle.writeFile(checkpoint);
          await handle.sync();
        } finally { await handle.close(); }
        // Windows may briefly hold a scanner handle on either file. Keep the old checkpoint until replacement succeeds.
        for (let attempt = 0; ; attempt += 1) {
          try { await rename(destination, file); break; }
          catch (error) {
            if (process.platform !== 'win32' || attempt === 6 || !['EPERM','EBUSY','EACCES'].includes(error.code)) throw error;
            await delay(25 * (attempt + 1));
          }
        }
      } finally {
        await unlink(destination).catch(error => { if (error.code !== 'ENOENT') throw error; });
      }
    }
    return await use({journal, persist});
  } finally {
    try { await pending; }
    finally {
      await lease.close();
      await unlink(lock);
    }
  }
}
