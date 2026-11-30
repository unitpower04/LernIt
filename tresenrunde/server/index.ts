import express from 'express';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import { APP_NAME } from '../shared/brand';
import type { Ack } from '../shared/protocol';
import { RoomManager, type Room } from './rooms';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const prod = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 5173;
const host = process.env.HOST || '0.0.0.0';

const app = express();
const http = createServer(app);
// Echtzeitverbindung auf derselben Origin wie die Webapp (Pfad /socket.io).
const io = new Server(http, { cors: { origin: false }, pingInterval: 10_000, pingTimeout: 8_000 });
const rooms = new RoomManager();

app.get('/healthz', (_req, res) => { res.json({ ok: true, rooms: rooms.rooms.size }); });

interface SockData { code?: string; playerId?: string }

function broadcast(room: Room) {
  for (const s of io.sockets.sockets.values()) {
    const d = s.data as SockData;
    if (d.code === room.code && d.playerId) {
      if (!room.players.some((p) => p.id === d.playerId)) { s.emit('kicked', 'Du bist nicht mehr in dieser Lobby.'); d.code = undefined; continue; }
      s.emit('room', rooms.snapshot(room, d.playerId));
    }
  }
}

function attach(socket: Socket, code: string, playerId: string) {
  const d = socket.data as SockData;
  if (d.code) detach(socket);
  const room = rooms.get(code)!;
  d.code = room.code;
  d.playerId = playerId;
  rooms.connect(room, playerId);
  broadcast(room);
}
function detach(socket: Socket) {
  const d = socket.data as SockData;
  const room = d.code ? rooms.get(d.code) : undefined;
  if (room && d.playerId) { rooms.disconnect(room, d.playerId); broadcast(room); }
  d.code = undefined;
}

io.on('connection', (socket) => {
  const reply = (cb: unknown, v: Ack<any>) => { if (typeof cb === 'function') cb(v); };
  const withRoom = (cb: unknown, fn: (room: Room, playerId: string) => Ack<any>) => {
    const d = socket.data as SockData;
    const room = d.code ? rooms.get(d.code) : undefined;
    if (!room || !d.playerId) return reply(cb, { ok: false, error: 'Diese Lobby gibt es nicht mehr.', code: 'NOT_FOUND' });
    const res = fn(room, d.playerId);
    reply(cb, res);
    if (res.ok) broadcast(room);
  };

  socket.on('create', (p: any, cb) => {
    const res = rooms.create(p?.gameId, p?.name);
    reply(cb, res);
    if (res.ok) attach(socket, res.code, res.playerId);
  });
  socket.on('join', (p: any, cb) => {
    const res = rooms.join(p?.code, p?.name, p?.token);
    reply(cb, res);
    if (res.ok) attach(socket, res.code, res.playerId);
  });
  socket.on('leave', (_p, cb) => {
    const d = socket.data as SockData;
    const room = d.code ? rooms.get(d.code) : undefined;
    if (room && d.playerId) { rooms.leave(room, d.playerId); d.code = undefined; if (rooms.get(room.code)) broadcast(room); }
    reply(cb, { ok: true });
  });
  socket.on('setGame', (p: any, cb) => withRoom(cb, (r, id) => rooms.setGame(r, id, p?.gameId)));
  socket.on('setConfig', (p: any, cb) => withRoom(cb, (r, id) => rooms.setConfig(r, id, p?.config)));
  socket.on('start', (_p, cb) => withRoom(cb, (r, id) => rooms.start(r, id)));
  socket.on('toLobby', (_p, cb) => withRoom(cb, (r, id) => rooms.toLobby(r, id)));
  socket.on('action', (p: any, cb) => withRoom(cb, (r, id) => rooms.action(r, id, p?.action, p?.version)));
  socket.on('disconnect', () => detach(socket));
});

setInterval(() => { for (const r of rooms.sweep()) broadcast(r); }, 5_000).unref();

async function main() {
  if (prod) {
    const dist = path.join(root, 'dist/client');
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const { createServer: createVite } = await import('vite');
    const vite = await createVite({
      root,
      server: { middlewareMode: true, hmr: { server: http }, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }
  http.listen(port, host, () => {
    const lan = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i!.address}:${port}`);
    console.log(`\n  ${APP_NAME} läuft (${prod ? 'Produktion' : 'Entwicklung'}):`);
    console.log(`  → http://localhost:${port}`);
    for (const u of lan) console.log(`  → ${u}  (im selben WLAN)`);
    console.log('');
  });
}
main();
