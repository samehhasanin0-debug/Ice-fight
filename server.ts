import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientRecord {
  id: string;
  ws: WebSocket;
  name: string;
  gender: 'male' | 'female';
  outfitId: string;
  roomId: string;
  x: number;
  z: number;
  rotY: number;
  tool: string;
  hp: number;
  shelterStage: number;
}

const clients = new Map<string, ClientRecord>();
let idCounter = 1;
let inviteCounter = 1;

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getOnlineList() {
  const list: Array<{
    id: string;
    name: string;
    gender: string;
    outfitId: string;
    roomId: string;
  }> = [];
  clients.forEach((c) => {
    list.push({
      id: c.id,
      name: c.name,
      gender: c.gender,
      outfitId: c.outfitId,
      roomId: c.roomId,
    });
  });
  return list;
}

function broadcastOnlineList(): void {
  const list = getOnlineList();
  clients.forEach((c) => {
    sendJson(c.ws, { type: 'online_list', players: list });
  });
}

function broadcastRoomPeers(roomId: string): void {
  const peers: ClientRecord[] = [];
  clients.forEach((c) => {
    if (c.roomId === roomId) peers.push(c);
  });
  peers.forEach((target) => {
    const others = peers
      .filter((p) => p.id !== target.id)
      .map((p) => ({
        id: p.id,
        name: p.name,
        gender: p.gender,
        outfitId: p.outfitId,
        tool: p.tool,
        x: p.x,
        z: p.z,
        rotY: p.rotY,
        hp: p.hp,
        shelterStage: p.shelterStage,
      }));
    sendJson(target.ws, { type: 'room_peers', roomId, peers: others });
  });
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost';
      const url = new URL(request.url || '/', `http://${host}`);
      if (url.pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const id = `p_${idCounter++}_${Date.now().toString(36).slice(-4)}`;
    const soloRoom = `solo_${id}`;
    const record: ClientRecord = {
      id,
      ws,
      name: `لاعب-${idCounter}`,
      gender: 'male',
      outfitId: 'default',
      roomId: soloRoom,
      x: 0,
      z: 6,
      rotY: 0,
      tool: 'axe',
      hp: 100,
      shelterStage: 0,
    };
    clients.set(id, record);
    sendJson(ws, { type: 'welcome', id, roomId: soloRoom });
    broadcastOnlineList();

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || '');

      if (type === 'register') {
        const cleanName = String(msg.name || '').trim().slice(0, 20);
        if (cleanName) record.name = cleanName;
        record.gender = msg.gender === 'female' ? 'female' : 'male';
        if (typeof msg.outfitId === 'string') record.outfitId = msg.outfitId.slice(0, 24);
        broadcastOnlineList();
        broadcastRoomPeers(record.roomId);
      } else if (type === 'invite_by_name') {
        const query = String(msg.targetName || '').trim().toLowerCase();
        if (!query) {
          sendJson(ws, { type: 'invite_result', ok: false, message: 'اكتب اسم الصديق أولاً' });
          return;
        }
        let target: ClientRecord | null = null;
        clients.forEach((c) => {
          if (c.id === record.id) return;
          if (!target && c.name.trim().toLowerCase() === query) {
            target = c;
          }
        });
        if (!target) {
          clients.forEach((c) => {
            if (c.id === record.id) return;
            if (!target && c.name.trim().toLowerCase().includes(query)) {
              target = c;
            }
          });
        }
        if (!target) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            message: `اللاعب "${String(msg.targetName).trim()}" غير متصل حالياً`,
          });
          return;
        }
        const t = target as ClientRecord;
        // Host invites friend into shared room
        const sharedRoom = record.roomId.startsWith('team_')
          ? record.roomId
          : `team_${record.id}_${inviteCounter++}`;
        record.roomId = sharedRoom;
        const inviteId = `inv_${inviteCounter++}`;
        sendJson(t.ws, {
          type: 'invite_received',
          inviteId,
          fromId: record.id,
          fromName: record.name,
          roomId: sharedRoom,
        });
        sendJson(ws, {
          type: 'invite_result',
          ok: true,
          message: `تم إرسال دعوة إلى ${t.name}`,
          roomId: sharedRoom,
        });
        broadcastOnlineList();
      } else if (type === 'accept_invite') {
        const oldRoom = record.roomId;
        const nextRoom = String(msg.roomId || '').trim();
        if (!nextRoom) return;
        record.roomId = nextRoom;
        sendJson(ws, { type: 'room_joined', roomId: nextRoom });
        broadcastOnlineList();
        broadcastRoomPeers(oldRoom);
        broadcastRoomPeers(nextRoom);
      } else if (type === 'leave_room') {
        const oldRoom = record.roomId;
        record.roomId = `solo_${record.id}`;
        sendJson(ws, { type: 'room_joined', roomId: record.roomId });
        broadcastOnlineList();
        broadcastRoomPeers(oldRoom);
      } else if (type === 'state_update') {
        record.x = Number(msg.x) || 0;
        record.z = Number(msg.z) || 0;
        record.rotY = Number(msg.rotY) || 0;
        record.hp = Number(msg.hp) || 100;
        record.shelterStage = Number(msg.shelterStage) || 0;
        if (typeof msg.tool === 'string') record.tool = msg.tool;
        if (typeof msg.outfitId === 'string') record.outfitId = msg.outfitId;
        if (typeof msg.gender === 'string') {
          record.gender = msg.gender === 'female' ? 'female' : 'male';
        }
        // Broadcast only to peers in the same room
        clients.forEach((c) => {
          if (c.id !== record.id && c.roomId === record.roomId) {
            sendJson(c.ws, {
              type: 'peer_state',
              peer: {
                id: record.id,
                name: record.name,
                gender: record.gender,
                outfitId: record.outfitId,
                tool: record.tool,
                x: record.x,
                z: record.z,
                rotY: record.rotY,
                hp: record.hp,
                shelterStage: record.shelterStage,
              },
            });
          }
        });
      } else if (type === 'fire_shot') {
        clients.forEach((c) => {
          if (c.id !== record.id && c.roomId === record.roomId) {
            sendJson(c.ws, {
              type: 'peer_shot',
              fromId: record.id,
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 1.3,
              z: Number(msg.z) || 0,
              dirX: Number(msg.dirX) || 0,
              dirZ: Number(msg.dirZ) || 1,
              colorHex: Number(msg.colorHex) || 0xfde047,
            });
          }
        });
      }
    });

    ws.on('close', () => {
      const oldRoom = record.roomId;
      clients.delete(id);
      broadcastOnlineList();
      broadcastRoomPeers(oldRoom);
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, online: clients.size });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(
        `const sheetsMap = new Map();
export class ErrorOverlay extends HTMLElement {}
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
`
      );
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
