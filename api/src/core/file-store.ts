import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from './doc-fs.js';
import { join } from 'node:path';
import { isBusinessAvatar, pickBusinessAvatar } from './business-avatars.js';
import { computeAdjustedBalance, computeTransferBalances } from '../features/bank/bank.rules.js';
import type { AdjustmentPayload, AssetAdjustmentPayload, GameStatePayload, Player, Room, Transaction, TransferPayload } from '../features/bank/bank.types.js';

export interface BaseProfile {
  id: string;
  nickname: string;
  avatar: string;
}

interface MatchState {
  room: Room;
  players: Player[];
  logs: Transaction[];
  sessionIds?: string[];
  bankerSessionId?: string | null;
  version?: number;
  processedTxIds?: string[];
}

export class StoreError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'StoreError';
  }
}

const MAX_PROCESSED_TX_IDS = 64;

export class FileStore {
  private readonly matchesDirectory: string;
  private readonly profilesFile: string;
  private readonly locks = new Map<string, Promise<void>>();

  constructor(private readonly dataDirectory: string) {
    this.matchesDirectory = join(dataDirectory, 'matches');
    this.profilesFile = join(dataDirectory, 'profiles.json');
  }

  async initialize(): Promise<void> {
    await mkdir(this.matchesDirectory, { recursive: true, mode: 0o700 });
    await this.writeIfMissing(this.profilesFile, []);
    const entries = await readdir(this.matchesDirectory, { withFileTypes: true });
    await Promise.all(
      entries
        .filter((entry) => entry.isDirectory() && entry.name.startsWith('.deleting-'))
        .map((entry) => rm(join(this.matchesDirectory, entry.name), { recursive: true, force: true }))
    );
    await this.migrateBusinessAvatars();
  }

  async listProfiles(): Promise<BaseProfile[]> {
    const profiles = await this.readJson<BaseProfile[]>(this.profilesFile);
    return profiles.sort((left, right) => left.nickname.localeCompare(right.nickname));
  }

  async createProfile(nickname: string, _legacyAvatar?: string): Promise<BaseProfile> {
    const cleanName = nickname.trim();
    if (!cleanName) throw new StoreError('Informe o nome do empresário', 400);
    return this.serial('profiles', async () => {
      const profiles = await this.readJson<BaseProfile[]>(this.profilesFile);
      if (profiles.some((profile) => profile.nickname.toLocaleLowerCase() === cleanName.toLocaleLowerCase())) {
        throw new StoreError('Já existe um empresário com esse nome', 409);
      }
      const profile = { id: randomUUID(), nickname: cleanName, avatar: pickBusinessAvatar() };
      profiles.push(profile);
      await this.writeJson(this.profilesFile, profiles);
      return profile;
    });
  }

  async deleteProfile(profileId: string): Promise<void> {
    await this.serial('profiles', async () => {
      const profiles = await this.readJson<BaseProfile[]>(this.profilesFile);
      const next = profiles.filter((profile) => profile.id !== profileId);
      if (next.length === profiles.length) throw new StoreError('Empresário não encontrado', 404);
      await this.writeJson(this.profilesFile, next);
    });
  }

  async listRooms(): Promise<Room[]> {
    const entries = await readdir(this.matchesDirectory, { withFileTypes: true });
    const rooms: Room[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.deleting-')) continue;
      try {
        const state = await this.readState(entry.name);
        if (state.room.status === 'LOBBY') {
          rooms.push({ ...state.room, players_count: state.players.length });
        }
      } catch (error) {
        if (!this.isMissingFile(error)) throw error;
      }
    }
    return rooms.sort((left, right) => left.nome.localeCompare(right.nome));
  }

  async getRoom(roomId: string): Promise<Room> {
    return (await this.readState(roomId)).room;
  }

  async createRoom(name: string): Promise<Room> {
    const cleanName = name.trim();
    if (!cleanName) throw new StoreError('Informe o nome da sala', 400);
    const id = randomUUID();
    const room: Room = {
      id,
      nome: cleanName,
      codigo_sala: await this.uniqueRoomCode(),
      status: 'LOBBY',
      capital_inicial: 25000,
      players_count: 0
    };
    await mkdir(this.roomDirectory(id), { recursive: true, mode: 0o700 });
    await this.writeJson(this.stateFile(id), {
      room,
      players: [],
      logs: [],
      sessionIds: [],
      bankerSessionId: null,
      version: 0,
      processedTxIds: []
    } satisfies MatchState);
    return room;
  }

  async registerRoomSession(roomId: string, sessionId: string): Promise<void> {
    await this.serial('room:' + roomId, async () => {
      const state = await this.readState(roomId);
      state.sessionIds ??= [];
      if (!state.sessionIds.includes(sessionId)) {
        state.sessionIds.push(sessionId);
        await this.writeJson(this.stateFile(roomId), state);
      }
    });
  }

  async hasRoomSession(roomId: string, sessionId: string): Promise<boolean> {
    const state = await this.readState(roomId);
    return state.sessionIds?.includes(sessionId) ?? false;
  }

  async getBankerSessionId(roomId: string): Promise<string | null> {
    return (await this.readState(roomId)).bankerSessionId ?? null;
  }

  async claimBank(roomId: string, sessionId: string): Promise<boolean> {
    return this.serial('room:' + roomId, async () => {
      const state = await this.readState(roomId);
      if (!state.sessionIds?.includes(sessionId)) throw new StoreError('Sessão da sala inválida', 403);
      if (state.bankerSessionId && state.bankerSessionId !== sessionId) return false;
      if (state.bankerSessionId !== sessionId) {
        state.bankerSessionId = sessionId;
        await this.writeJson(this.stateFile(roomId), state);
      }
      return true;
    });
  }

  async releaseBank(roomId: string, sessionId: string): Promise<boolean> {
    return this.serial('room:' + roomId, async () => {
      const state = await this.readState(roomId);
      if (state.bankerSessionId !== sessionId) return false;
      state.bankerSessionId = null;
      await this.writeJson(this.stateFile(roomId), state);
      return true;
    });
  }

  async addPlayerFromProfile(roomId: string, profileId: string): Promise<{ player: Player; state: GameStatePayload }> {
    return this.serial('room:' + roomId, async () => {
      const state = await this.readState(roomId);
      const profile = (await this.listProfiles()).find((candidate) => candidate.id === profileId);
      if (!profile) throw new StoreError('Empresário salvo não encontrado', 404);
      if (state.players.some((player) => player.perfil_base_id === profileId)) {
        throw new StoreError('Esse empresário já está nesta partida', 409);
      }
      if (state.players.length >= 8) throw new StoreError('A sala já atingiu o limite de 8 empresários', 409);
      const player: Player = {
        id: randomUUID(),
        partida_id: roomId,
        nickname: profile.nickname,
        avatar: profile.avatar,
        saldo: state.room.capital_inicial,
        is_admin: false,
        perfil_base_id: profile.id
      };
      state.players.push(player);
      state.version = (state.version ?? 0) + 1;
      await this.writeJson(this.stateFile(roomId), state);
      return { player, state: this.buildGameState(state) };
    });
  }

  async getPlayer(roomId: string, playerId: string): Promise<Player> {
    const state = await this.readState(roomId);
    const player = state.players.find((candidate) => candidate.id === playerId);
    if (!player) throw new StoreError('Jogador não encontrado nesta sala', 404);
    return player;
  }

  async getGameState(roomId: string): Promise<GameStatePayload> {
    const state = await this.readState(roomId);
    return this.buildGameState(state);
  }

  async transfer(payload: TransferPayload, actorId: string | null): Promise<GameStatePayload> {
    return this.serial('room:' + payload.partidaId, async () => {
      if (payload.fromId === payload.toId) throw new StoreError('Escolha dois jogadores diferentes', 400);
      const state = await this.readState(payload.partidaId);
      if (this.hasProcessedTx(state, payload.clientTxId)) {
        return this.buildGameState(state);
      }
      const fromPlayer = state.players.find((player) => player.id === payload.fromId);
      const toPlayer = state.players.find((player) => player.id === payload.toId);
      if (!fromPlayer || !toPlayer) throw new StoreError('Os dois jogadores precisam pertencer à partida', 404);
      let balances: ReturnType<typeof computeTransferBalances>;
      try {
        balances = computeTransferBalances({
          fromBalance: fromPlayer.saldo,
          toBalance: toPlayer.saldo,
          amount: payload.amount
        });
      } catch (error) {
        throw new StoreError(error instanceof Error ? error.message : 'Transferência inválida', 400);
      }
      fromPlayer.saldo = balances.fromBalance;
      toPlayer.saldo = balances.toBalance;
      state.logs.unshift({
        id: randomUUID(),
        partida_id: payload.partidaId,
        mensagem: fromPlayer.nickname + ' ➔ ' + toPlayer.nickname + ': R$ ' + payload.amount.toLocaleString('pt-BR'),
        criada_em: new Date().toISOString(),
        ator_id: actorId
      });
      state.logs = state.logs.slice(0, 50);
      state.version = (state.version ?? 0) + 1;
      this.recordProcessedTx(state, payload.clientTxId);
      await this.writeJson(this.stateFile(payload.partidaId), state);
      return this.buildGameState(state);
    });
  }

  async adjustBalance(payload: AdjustmentPayload, actorId: string | null): Promise<GameStatePayload> {
    return this.serial('room:' + payload.partidaId, async () => {
      const state = await this.readState(payload.partidaId);
      if (this.hasProcessedTx(state, payload.clientTxId)) {
        return this.buildGameState(state);
      }
      const player = state.players.find((candidate) => candidate.id === payload.playerId);
      if (!player) throw new StoreError('Jogador não encontrado nesta partida', 404);
      let nextBalance: number;
      try {
        nextBalance = computeAdjustedBalance(player.saldo, payload.amount);
      } catch (error) {
        throw new StoreError(error instanceof Error ? error.message : 'Ajuste inválido', 400);
      }
      player.saldo = nextBalance;
      const label = payload.label.trim().slice(0, 80) || 'Ajuste do banco';
      state.logs.unshift({
        id: randomUUID(),
        partida_id: payload.partidaId,
        mensagem: label + ': ' + player.nickname + ' (' + (payload.amount > 0 ? '+' : '') + payload.amount.toLocaleString('pt-BR') + ')',
        criada_em: new Date().toISOString(),
        ator_id: actorId
      });
      state.logs = state.logs.slice(0, 50);
      state.version = (state.version ?? 0) + 1;
      this.recordProcessedTx(state, payload.clientTxId);
      await this.writeJson(this.stateFile(payload.partidaId), state);
      return this.buildGameState(state);
    });
  }

  async adjustAssets(payload: AssetAdjustmentPayload, actorId: string | null): Promise<GameStatePayload> {
    return this.serial('room:' + payload.partidaId, async () => {
      const validActions = ['BUY_HOUSE', 'SELL_HOUSE', 'BUY_PROPERTY', 'SELL_PROPERTY'];
      if (!validActions.includes(payload.action)) throw new StoreError('Ação de propriedade inválida', 400);
      if (!Number.isSafeInteger(payload.quantity) || payload.quantity < 1) throw new StoreError('Informe uma quantidade inteira maior que zero', 400);
      const isPurchase = payload.action.startsWith('BUY_');
      if (!Number.isFinite(payload.amount) || payload.amount === 0) {
        throw new StoreError('Informe um valor total maior que zero', 400);
      }

      const state = await this.readState(payload.partidaId);
      if (this.hasProcessedTx(state, payload.clientTxId)) {
        return this.buildGameState(state);
      }
      const player = state.players.find((candidate) => candidate.id === payload.playerId);
      if (!player) throw new StoreError('Jogador não encontrado nesta partida', 404);
      const isHouse = payload.action.endsWith('HOUSE');
      const signedAmount = Math.abs(payload.amount) * (isPurchase ? -1 : 1);

      try {
        player.saldo = computeAdjustedBalance(player.saldo, signedAmount);
      } catch (error) {
        throw new StoreError(error instanceof Error ? error.message : 'Valor inválido', 400);
      }
      const assetLabel = isHouse ? (payload.quantity === 1 ? 'casa' : 'casas') : (payload.quantity === 1 ? 'propriedade' : 'propriedades');
      const actionLabel = isPurchase ? 'Compra' : 'Venda';
      state.logs.unshift({
        id: randomUUID(),
        partida_id: payload.partidaId,
        mensagem: `${actionLabel} de ${payload.quantity} ${assetLabel}: ${player.nickname} (${signedAmount > 0 ? '+' : ''}${signedAmount.toLocaleString('pt-BR')})`,
        criada_em: new Date().toISOString(),
        ator_id: actorId
      });
      state.logs = state.logs.slice(0, 50);
      state.version = (state.version ?? 0) + 1;
      this.recordProcessedTx(state, payload.clientTxId);
      await this.writeJson(this.stateFile(payload.partidaId), state);
      return this.buildGameState(state);
    });
  }

  async deleteRoom(roomId: string): Promise<void> {
    await this.serial('room:' + roomId, async () => {
      const directory = this.roomDirectory(roomId);
      if (!(await this.pathExists(directory))) throw new StoreError('Sala não encontrada', 404);
      const tombstone = join(this.matchesDirectory, '.deleting-' + roomId + '-' + randomUUID());
      await rename(directory, tombstone);
      await rm(tombstone, { recursive: true, force: true });
    });
  }

  private buildGameState(state: MatchState): GameStatePayload {
    return {
      players: [...state.players].sort((left, right) => left.nickname.localeCompare(right.nickname)),
      logs: [...state.logs].sort((left, right) => right.criada_em.localeCompare(left.criada_em)).slice(0, 50),
      version: state.version ?? 0
    };
  }

  private hasProcessedTx(state: MatchState, clientTxId?: string): boolean {
    if (!clientTxId) return false;
    return Boolean(state.processedTxIds?.includes(clientTxId));
  }

  private recordProcessedTx(state: MatchState, clientTxId?: string): void {
    if (!clientTxId) return;
    state.processedTxIds ??= [];
    state.processedTxIds.push(clientTxId);
    if (state.processedTxIds.length > MAX_PROCESSED_TX_IDS) {
      state.processedTxIds = state.processedTxIds.slice(-MAX_PROCESSED_TX_IDS);
    }
  }

  private async uniqueRoomCode(): Promise<string> {
    const rooms = await this.listRooms();
    const codes = new Set(rooms.map((room) => room.codigo_sala));
    let code = '';
    do {
      code = randomBytes(5).toString('hex').slice(0, 7).toUpperCase();
    } while (codes.has(code));
    return code;
  }

  private async migrateBusinessAvatars(): Promise<void> {
    const profiles = await this.readJson<BaseProfile[]>(this.profilesFile);
    const avatarByProfileId = new Map<string, string>();
    let profilesChanged = false;

    for (const profile of profiles) {
      if (typeof profile.avatar !== 'string' || !isBusinessAvatar(profile.avatar)) {
        profile.avatar = pickBusinessAvatar();
        profilesChanged = true;
      }
      avatarByProfileId.set(profile.id, profile.avatar);
    }

    if (profilesChanged) await this.writeJson(this.profilesFile, profiles);

    const entries = await readdir(this.matchesDirectory, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.deleting-')) continue;
      const state = await this.readState(entry.name);
      let stateChanged = false;

      for (const player of state.players) {
        const profileAvatar = player.perfil_base_id ? avatarByProfileId.get(player.perfil_base_id) : undefined;
        const nextAvatar = profileAvatar ?? (isBusinessAvatar(player.avatar) ? player.avatar : pickBusinessAvatar());
        if (player.avatar !== nextAvatar) {
          player.avatar = nextAvatar;
          stateChanged = true;
        }
      }

      if (stateChanged) await this.writeJson(this.stateFile(entry.name), state);
    }
  }

  private roomDirectory(roomId: string): string {
    if (!/^[0-9a-f-]{36}$/i.test(roomId)) throw new StoreError('Identificador de sala inválido', 400);
    return join(this.matchesDirectory, roomId);
  }

  private stateFile(roomId: string): string {
    return join(this.roomDirectory(roomId), 'state.json');
  }

  private async readState(roomId: string): Promise<MatchState> {
    try {
      const state = await this.readJson<MatchState>(this.stateFile(roomId));
      state.sessionIds ??= [];
      state.bankerSessionId ??= null;
      state.version ??= 0;
      state.processedTxIds ??= [];
      for (const player of state.players) {
        const legacyPlayer = player as Player & { casas?: number; propriedades?: number };
        delete legacyPlayer.casas;
        delete legacyPlayer.propriedades;
      }
      delete (state.room as Room & { lider_nickname?: string | null }).lider_nickname;
      return state;
    } catch (error) {
      if (this.isMissingFile(error)) throw new StoreError('Sala não encontrada', 404);
      throw error;
    }
  }

  private async readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, 'utf8')) as T;
  }

  private async writeIfMissing(path: string, value: unknown): Promise<void> {
    try {
      await readFile(path);
    } catch (error) {
      if (!this.isMissingFile(error)) throw error;
      await this.writeJson(path, value);
    }
  }

  private async writeJson(path: string, value: unknown): Promise<void> {
    const tempPath = path + '.' + randomUUID() + '.tmp';
    await writeFile(tempPath, JSON.stringify(value), { encoding: 'utf8', mode: 0o600 });
    await rename(tempPath, path);
  }

  private async pathExists(path: string): Promise<boolean> {
    try { await stat(path); return true; }
    catch (error) { if (this.isMissingFile(error)) return false; throw error; }
  }

  private isMissingFile(error: unknown): boolean {
    return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT');
  }

  private async serial<T>(key: string, work: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(key) ?? Promise.resolve();
    let release: () => void = () => {};
    const current = new Promise<void>((resolve) => { release = resolve; });
    this.locks.set(key, current);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.locks.get(key) === current) this.locks.delete(key);
    }
  }
}
