import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Ack, RoomSnapshot } from '../shared/protocol';
import { session } from './ui';

let sock: Socket | null = null;
export function socket(): Socket {
  // Gleiche Origin wie die Seite → funktioniert lokal, im WLAN, hinter Preview-Proxys und auf einem Server.
  if (!sock) sock = io({ transports: ['websocket', 'polling'], reconnectionDelayMax: 3000 });
  return sock;
}

export function emit<T = {}>(event: string, payload?: unknown, timeoutMs = 8000): Promise<Ack<T>> {
  const s = socket();
  return new Promise((resolve) => {
    s.timeout(timeoutMs).emit(event, payload ?? {}, (err: unknown, res: Ack<T>) => {
      if (err) resolve({ ok: false, error: 'Keine Antwort vom Server. Prüfe deine Verbindung.', code: 'TIMEOUT' });
      else resolve(res);
    });
  });
}

export const tokenKey = (code: string) => `token.${code}`;

export type ConnState = 'connecting' | 'connected' | 'reconnecting';

export function useRoom(code: string) {
  const [snap, setSnap] = useState<RoomSnapshot | null>(null);
  const [conn, setConn] = useState<ConnState>('connecting');
  const [fatal, setFatal] = useState<string | null>(null);
  const [needsName, setNeedsName] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const snapRef = useRef<RoomSnapshot | null>(null);
  snapRef.current = snap;

  const rejoin = useCallback(async () => {
    const token = session.get(tokenKey(code));
    if (!token) { setNeedsName(true); return; }
    const res = await emit<{ token: string }>('join', { code, token });
    if (!res.ok) {
      if (res.code === 'NOT_FOUND') { setFatal(res.error); session.del(tokenKey(code)); }
      else { setNeedsName(true); session.del(tokenKey(code)); }
    } else setNeedsName(false);
  }, [code]);

  useEffect(() => {
    const s = socket();
    const onRoom = (r: RoomSnapshot) => { if (r.code === code) setSnap(r); };
    const onConnect = () => { setConn('connected'); rejoin(); };
    const onDisconnect = () => setConn('reconnecting');
    const onKicked = (msg: string) => setFatal(msg);
    s.on('room', onRoom);
    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('kicked', onKicked);
    if (s.connected) onConnect();
    return () => { s.off('room', onRoom); s.off('connect', onConnect); s.off('disconnect', onDisconnect); s.off('kicked', onKicked); };
  }, [code, rejoin]);

  const join = useCallback(async (name: string) => {
    const res = await emit<{ token: string }>('join', { code, name });
    if (res.ok) { session.set(tokenKey(code), res.token); setNeedsName(false); }
    else if (res.code === 'NOT_FOUND') setFatal(res.error);
    return res;
  }, [code]);

  /** Sendet eine Aktion; blockiert weitere, bis der Server geantwortet hat (kein Doppelklick-Zug). */
  const call = useCallback(async (event: string, payload?: unknown): Promise<Ack> => {
    if (busyRef.current) return { ok: false, error: 'Einen Moment …', code: 'BUSY' };
    busyRef.current = true; setBusy(true);
    try { return await emit(event, payload); } finally { busyRef.current = false; setBusy(false); }
  }, []);
  const act = useCallback((action: unknown) => call('action', { action, version: snapRef.current?.version }), [call]);

  return { snap, conn, fatal, needsName, busy, join, call, act };
}
