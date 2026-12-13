import { useCallback, useEffect, useState } from 'react';
import type { BaseProfile, Room } from '../lobby.types';

const request = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...init?.headers } });
  if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || 'Falha na comunicação com o servidor'); }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
};

export const useLobbyData = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [baseProfiles, setBaseProfiles] = useState<BaseProfile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const handleError = (message: string) => { setError(message); window.setTimeout(() => setError(null), 3000); };
  const fetchBaseProfiles = useCallback(async () => {
    try { setBaseProfiles(await request<BaseProfile[]>('/api/profiles')); }
    catch (err) { handleError(err instanceof Error ? err.message : 'Falha ao carregar empresários'); }
  }, []);
  const fetchRooms = useCallback(async () => {
    try { setRooms(await request<Room[]>('/api/rooms')); }
    catch (err) { handleError(err instanceof Error ? err.message : 'Falha ao carregar salas'); }
  }, []);
  useEffect(() => {
    void Promise.all([fetchRooms(), fetchBaseProfiles()]).finally(() => setIsInitialLoading(false));
    const timer = window.setInterval(() => { void fetchRooms(); }, 3000);
    const onLobbyChanged = () => { void fetchRooms(); };
    window.addEventListener('lobby_changed', onLobbyChanged);
    return () => { window.clearInterval(timer); window.removeEventListener('lobby_changed', onLobbyChanged); };
  }, [fetchBaseProfiles, fetchRooms]);
  const createRoom = async (name: string) => {
    await request('/api/rooms', { method: 'POST', body: JSON.stringify({ name }) }); await fetchRooms();
  };
  const deleteRoom = async (roomId: string) => { await request(`/api/rooms/${roomId}`, { method: 'DELETE' }); await fetchRooms(); };
  const createBaseProfile = async (nickname: string) => {
    await request('/api/profiles', { method: 'POST', body: JSON.stringify({ nickname }) }); await fetchBaseProfiles();
  };
  const deleteBaseProfile = async (profileId: string) => { await request(`/api/profiles/${profileId}`, { method: 'DELETE' }); await fetchBaseProfiles(); };
  return { rooms, baseProfiles, error, isInitialLoading, fetchRooms, fetchBaseProfiles, createRoom, deleteRoom, createBaseProfile, deleteBaseProfile };
};
