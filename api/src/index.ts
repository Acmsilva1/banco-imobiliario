import fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { join } from 'node:path';
import { Server, type Socket } from 'socket.io';
import { FileStore, StoreError } from './core/file-store.js';
import type { AdjustmentPayload, AssetAdjustmentPayload, TransferPayload } from './features/bank/bank.types.js';

const start = async () => {
const app = fastify({ logger: { level: process.env.LOG_LEVEL || 'warn' } });
const buildId = process.env.APP_BUILD_ID || 'dev';
const store = new FileStore(process.env.DATA_DIR || '/data');
const connected = new Map<string, Set<string>>();
const playerRooms = new Map<string, { roomId: string; sessionToken: string }>();
const webRoot = join(process.cwd(), 'public');

await store.initialize();
const io = new Server(app.server, { cors: { origin: true, methods: ['GET', 'POST', 'DELETE'] } });
app.decorate('io', io);
app.addHook('onClose', (_instance, done) => { io.close(); done(); });
if (process.env.NODE_ENV === 'production') await app.register(fastifyStatic, { root: webRoot, prefix: '/' });

const sendError = (reply: { code: (status: number) => { send: (body: unknown) => unknown } }, error: unknown) => {
  if (error instanceof StoreError) return reply.code(error.statusCode).send({ error: error.message });
  app.log.error(error);
  return reply.code(500).send({ error: 'Erro interno do servidor' });
};
const bodyObject = (body: unknown): Record<string, unknown> => body && typeof body === 'object' ? body as Record<string, unknown> : {};
const isSessionId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const broadcastBankState = async (roomId: string) => {
  const bankerSessionId = await store.getBankerSessionId(roomId);
  for (const socketId of connected.get(roomId) ?? []) {
    const session = playerRooms.get(socketId);
    app.io.to(socketId).emit('bank_role', { isBanker: session?.sessionToken === bankerSessionId });
  }
  app.io.to(roomId).emit('bank_available', { available: bankerSessionId === null });
};

app.get('/healthz', async () => ({ status: 'ok', build: buildId }));
app.get('/api/profiles', async () => store.listProfiles());
app.post('/api/profiles', async (request, reply) => {
  try { const b = bodyObject(request.body); return reply.code(201).send(await store.createProfile(String(b.nickname || ''))); }
  catch (error) { return sendError(reply, error); }
});
app.delete<{ Params: { id: string } }>('/api/profiles/:id', async (request, reply) => {
  try { await store.deleteProfile(request.params.id); return reply.code(204).send(); } catch (error) { return sendError(reply, error); }
});
app.get('/api/rooms', async () => store.listRooms());
app.post('/api/rooms', async (request, reply) => {
  try { const b = bodyObject(request.body); return reply.code(201).send(await store.createRoom(String(b.name || ''))); }
  catch (error) { return sendError(reply, error); }
});
app.delete<{ Params: { id: string } }>('/api/rooms/:id', async (request, reply) => {
  try {
    await store.deleteRoom(request.params.id);
    app.io.to(request.params.id).emit('room_ended');
    app.io.emit('lobby_changed');
    return reply.code(204).send();
  } catch (error) { return sendError(reply, error); }
});
app.post<{ Params: { id: string } }>('/api/rooms/:id/sessions', async (request, reply) => {
  try {
    const sessionId = String(bodyObject(request.body).sessionId || '');
    if (!isSessionId(sessionId)) throw new StoreError('Identificador de sessão inválido', 400);
    await store.registerRoomSession(request.params.id, sessionId);
    return reply.code(200).send({ token: sessionId });
  } catch (error) { return sendError(reply, error); }
});
app.post<{ Params: { id: string } }>('/api/rooms/:id/players', async (request, reply) => {
  try {
    const token = request.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token || !await store.hasRoomSession(request.params.id, token)) throw new StoreError('Sessão da sala inválida', 403);
    const b = bodyObject(request.body);
    const player = await store.addPlayerFromProfile(request.params.id, String(b.profileId || ''));
    app.io.to(request.params.id).emit('sync_state', await store.getGameState(request.params.id));
    app.io.emit('lobby_changed');
    return reply.code(201).send(player);
  } catch (error) { return sendError(reply, error); }
});

app.ready((err) => {
  if (err) throw err;
  app.io.on('connection', (socket: Socket) => {
    socket.on('join_room', async (data: { roomId?: string; sessionToken?: string }, ack?: (result: unknown) => void) => {
      try {
        const roomId = String(data?.roomId || '');
        const sessionToken = String(data?.sessionToken || '');
        if (!sessionToken || !await store.hasRoomSession(roomId, sessionToken)) throw new StoreError('Sessão da sala inválida', 403);
        await store.getRoom(roomId);
        const old = playerRooms.get(socket.id);
        if (old) { socket.leave(old.roomId); connected.get(old.roomId)?.delete(socket.id); }
        await store.claimBank(roomId, sessionToken);
        socket.join(roomId); playerRooms.set(socket.id, { roomId, sessionToken });
        if (!connected.has(roomId)) connected.set(roomId, new Set());
        connected.get(roomId)!.add(socket.id);
        await broadcastBankState(roomId);
        socket.emit('sync_state', await store.getGameState(roomId));
        app.io.emit('lobby_changed'); ack?.({ ok: true });
      } catch (error) { ack?.({ error: error instanceof Error ? error.message : 'Falha ao entrar na sala' }); }
    });
    socket.on('claim_bank', async (ack?: (result: unknown) => void) => {
      const actor = playerRooms.get(socket.id);
      try {
        if (!actor || !await store.hasRoomSession(actor.roomId, actor.sessionToken)) { ack?.({ error: 'Sessão da sala inválida' }); return; }
        if (!await store.claimBank(actor.roomId, actor.sessionToken)) { ack?.({ error: 'Outra sessão já está controlando o banco' }); return; }
        await broadcastBankState(actor.roomId);
        ack?.({ ok: true });
      } catch (error) { ack?.({ error: error instanceof Error ? error.message : 'Falha ao assumir o banco' }); }
    });
    socket.on('release_bank', async (ack?: (result: unknown) => void) => {
      const actor = playerRooms.get(socket.id);
      try {
        if (!actor || !await store.releaseBank(actor.roomId, actor.sessionToken)) { ack?.({ error: 'Esta sessão não controla o banco' }); return; }
        await broadcastBankState(actor.roomId);
        ack?.({ ok: true });
      } catch (error) { ack?.({ error: error instanceof Error ? error.message : 'Falha ao liberar o banco' }); }
    });
    socket.on('exec_transfer', async (payload: Omit<TransferPayload, 'partidaId'>, ack?: (result: unknown) => void) => {
      try {
        const actor = playerRooms.get(socket.id); if (!actor || await store.getBankerSessionId(actor.roomId) !== actor.sessionToken) throw new StoreError('Somente quem controla o banco pode movimentar valores', 403);
        const state = await store.transfer({ ...payload, partidaId: actor.roomId }, null);
        app.io.to(actor.roomId).emit('sync_state', state); ack?.({ ok: true });
      } catch (error) { socket.emit('error_message', error instanceof Error ? error.message : 'Falha na transfer\u00eancia'); ack?.({ error: error instanceof Error ? error.message : 'Falha na transfer\u00eancia' }); }
    });
    socket.on('adjust_balance', async (payload: Omit<AdjustmentPayload, 'partidaId'>, ack?: (result: unknown) => void) => {
      try {
        const actor = playerRooms.get(socket.id); if (!actor || await store.getBankerSessionId(actor.roomId) !== actor.sessionToken) throw new StoreError('Somente quem controla o banco pode movimentar valores', 403);
        const state = await store.adjustBalance({ ...payload, partidaId: actor.roomId }, null);
        app.io.to(actor.roomId).emit('sync_state', state); ack?.({ ok: true });
      } catch (error) { socket.emit('error_message', error instanceof Error ? error.message : 'Falha no ajuste'); ack?.({ error: error instanceof Error ? error.message : 'Falha no ajuste' }); }
    });
    socket.on('adjust_assets', async (payload: Omit<AssetAdjustmentPayload, 'partidaId'>, ack?: (result: unknown) => void) => {
      try {
        const actor = playerRooms.get(socket.id);
        if (!actor || await store.getBankerSessionId(actor.roomId) !== actor.sessionToken) throw new StoreError('Somente quem controla o banco pode movimentar valores', 403);
        const state = await store.adjustAssets({ ...payload, partidaId: actor.roomId }, null);
        app.io.to(actor.roomId).emit('sync_state', state);
        ack?.({ ok: true });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Falha ao atualizar casas ou propriedades';
        socket.emit('error_message', message);
        ack?.({ error: message });
      }
    });
    socket.on('disconnect', () => {
      const room = playerRooms.get(socket.id); if (!room) return;
      connected.get(room.roomId)?.delete(socket.id); if (!connected.get(room.roomId)?.size) connected.delete(room.roomId);
      playerRooms.delete(socket.id); app.io.emit('lobby_changed');
    });
  });
});

app.setNotFoundHandler((request, reply) => {
  if (request.url.startsWith('/api/') || request.url.startsWith('/socket.io/')) return reply.code(404).send({ error: 'N\u00e3o encontrado' });
  if (process.env.NODE_ENV === 'production') return reply.sendFile('index.html');
  return reply.code(404).send({ error: 'Não encontrado' });
});
const port = Number(process.env.PORT) || 3000;
await app.listen({ port, host: '0.0.0.0' });
};

void start();
