import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as createClient } from 'socket.io-client';
import { createAppServer } from '../index.js';

function waitForEvent(socket, eventName, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout aguardando evento "${eventName}"`));
    }, timeoutMs);
    socket.once(eventName, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

describe('Integração Socket.io: erros de conexão e mensagens inválidas', () => {
  let serverBundle;
  let baseUrl;

  before(async () => {
    serverBundle = createAppServer();
    await new Promise((resolve) => {
      serverBundle.httpServer.listen(0, '127.0.0.1', () => {
        const { port } = serverBundle.httpServer.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    serverBundle.gameServer.stop();
    await new Promise((resolve) => serverBundle.io.close(() => resolve()));
    await new Promise((resolve) => serverBundle.httpServer.close(() => resolve()));
  });

  it('trata erro de conexão ao tentar conectar em porta indisponível', async () => {
    const badClient = createClient('http://127.0.0.1:1', {
      reconnection: false,
      timeout: 800
    });

    const err = await waitForEvent(badClient, 'connect_error', 2000);
    assert.ok(err instanceof Error);
    badClient.close();
  });

  it('rejeita mensagens inválidas (join corrompido, movimento antes de entrar, coleta falsa)', async () => {
    const client = createClient(baseUrl, { reconnection: false });
    await waitForEvent(client, 'connect');

    const notJoinedErrPromise = waitForEvent(client, 'server:error');
    client.emit('player:move', { x: 0, y: 0, z: 0, rotY: 0, anim: 'idle' });
    const notJoinedErr = await notJoinedErrPromise;
    assert.equal(notJoinedErr.code, 'NOT_JOINED');

    const invalidJoinPromise = waitForEvent(client, 'server:error');
    client.emit('player:join', null);
    const invalidJoin = await invalidJoinPromise;
    assert.equal(invalidJoin.code, 'INVALID_JOIN');

    const badCharPromise = waitForEvent(client, 'server:error');
    client.emit('player:join', { name: 'Explorador', characterId: 'dragao-inexistente' });
    const badChar = await badCharPromise;
    assert.equal(badChar.code, 'INVALID_JOIN');

    const initPromise = waitForEvent(client, 'world:init');
    client.emit('player:join', { name: 'Tester', characterId: 'scout-emerald' });
    const initData = await initPromise;
    assert.equal(initData.selfId, client.id);

    const badCollectPromise = waitForEvent(client, 'server:error');
    client.emit('world:collect', { itemId: 12345 });
    const badCollect = await badCollectPromise;
    assert.equal(badCollect.code, 'INVALID_COLLECT');

    const correctionPromise = waitForEvent(client, 'player:correction');
    client.emit('player:move', { x: 60, y: 0, z: 0, rotY: 0, anim: 'run' });
    const correction = await correctionPromise;
    assert.equal(correction.reason, 'speed_exceeded');

    client.close();
  });
});
