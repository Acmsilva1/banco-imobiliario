import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileStore } from './file-store.js';

describe('FileStore versioning and deduplication', () => {
  let dataDir = '';
  let store: FileStore;

  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'banco-imob-test-'));
    store = new FileStore(dataDir);
    await store.initialize();
  });

  afterEach(async () => {
    if (dataDir) await rm(dataDir, { recursive: true, force: true });
  });

  it('incrementa version e ignora transação duplicada pelo mesmo clientTxId', async () => {
    const room = await store.createRoom('Sala Teste');
    const anaProfile = await store.createProfile('Ana');
    const brunoProfile = await store.createProfile('Bruno');
    const { player: ana } = await store.addPlayerFromProfile(room.id, anaProfile.id);
    const { player: bruno, state: initialState } = await store.addPlayerFromProfile(room.id, brunoProfile.id);

    expect(initialState.version).toBe(2);

    const txId = 'tx-salary-1';
    const afterFirst = await store.adjustBalance(
      { partidaId: room.id, playerId: ana.id, amount: 2000, label: 'Salário (Início)', clientTxId: txId },
      null
    );
    const afterDup = await store.adjustBalance(
      { partidaId: room.id, playerId: ana.id, amount: 2000, label: 'Salário (Início)', clientTxId: txId },
      null
    );

    expect(afterFirst.version).toBe(3);
    expect(afterDup.version).toBe(3);
    expect(afterDup.players.find((p) => p.id === ana.id)?.saldo).toBe(27000);
    expect(afterDup.logs).toHaveLength(1);

    const transferTx = 'tx-transfer-1';
    const t1 = await store.transfer(
      { partidaId: room.id, fromId: ana.id, toId: bruno.id, amount: 1500, clientTxId: transferTx },
      null
    );
    const t2 = await store.transfer(
      { partidaId: room.id, fromId: ana.id, toId: bruno.id, amount: 1500, clientTxId: transferTx },
      null
    );

    expect(t1.version).toBe(4);
    expect(t2.version).toBe(4);
    expect(t2.players.find((p) => p.id === ana.id)?.saldo).toBe(25500);
    expect(t2.players.find((p) => p.id === bruno.id)?.saldo).toBe(26500);

    const assetTx = 'tx-asset-1';
    const a1 = await store.adjustAssets(
      { partidaId: room.id, playerId: bruno.id, action: 'BUY_HOUSE', quantity: 2, amount: 1000, clientTxId: assetTx },
      null
    );
    const a2 = await store.adjustAssets(
      { partidaId: room.id, playerId: bruno.id, action: 'BUY_HOUSE', quantity: 2, amount: 1000, clientTxId: assetTx },
      null
    );
    expect(a1.version).toBe(5);
    expect(a2.version).toBe(5);
    expect(a2.players.find((p) => p.id === bruno.id)?.saldo).toBe(25500);
  });
});
