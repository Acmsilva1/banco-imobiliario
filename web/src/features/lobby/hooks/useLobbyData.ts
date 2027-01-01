import { useCallback, useEffect, useState } from 'react';
import type { BaseProfile, Room } from '../lobby.types';

const request = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...init?.headers } });
  if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || 'Falha na comunicação com o servidor'); }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
};

export const useLobbyData = (isPollingEnabled = true) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [baseProfiles, setBaseProfiles] = useState<BaseProfile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  const handleError = useCallback((message: string) => {
    setError(message);
    window.setTimeout(() => setError(null), 3000);
  }, []);

  const fetchBaseProfiles = useCallback(async () => {
    try { setBaseProfiles(await request<BaseProfile[]>('/api/profiles')); }
    catch (err) { handleError(err instanceof Error ? err.message : 'Falha ao carregar empresários'); }
  }, [handleError]);

  const fetchRooms = useCallback(async () => {
    try { setRooms(await request<Room[]>('/api/rooms')); }
    catch (err) { handleError(err instanceof Error ? err.message : 'Falha ao carregar salas'); }
  }, [handleError]);

  useEffect(() => {
    void Promise.all([fetchRooms(), fetchBaseProfiles()]).finally(() => setIsInitialLoading(false));
  }, [fetchBaseProfiles, fetchRooms]);

  useEffect(() => {
    if (!isPollingEnabled) return;

    const pollIfVisible = () => {
      if (!document.hidden) void fetchRooms();
    };

    const timer = window.setInterval(pollIfVisible, 3000);
    const onVisibilityChange = () => {
      if (!document.hidden) void fetchRooms();
    };
    const onLobbyChanged = () => {
      if (!document.hidden) void fetchRooms();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('lobby_changed', onLobbyChanged);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('lobby_changed', onLobbyChanged);
    };
  }, [isPollingEnabled, fetchRooms]);

  const createRoom = useCallback(async (name: string) => {
    await request('/api/rooms', { method: 'POST', body: JSON.stringify({ name }) });
    await fetchRooms();
  }, [fetchRooms]);

  const deleteRoom = useCallback(async (roomId: string) => {
    await request(`/api/rooms/${roomId}`, { method: 'DELETE' });
    await fetchRooms();
  }, [fetchRooms]);

  const createBaseProfile = useCallback(async (nickname: string) => {
    await request('/api/profiles', { method: 'POST', body: JSON.stringify({ nickname }) });
    await fetchBaseProfiles();
  }, [fetchBaseProfiles]);

  const deleteBaseProfile = useCallback(async (profileId: string) => {
    await request(`/api/profiles/${profileId}`, { method: 'DELETE' });
    await fetchBaseProfiles();
  }, [fetchBaseProfiles]);

  return { rooms, baseProfiles, error, isInitialLoading, fetchRooms, fetchBaseProfiles, createRoom, deleteRoom, createBaseProfile, deleteBaseProfile };
};
