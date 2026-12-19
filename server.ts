import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientRecord {
  id: string;
  code: string;
  ws: WebSocket;
  isAlive: boolean;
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
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let idCounter = 1;
let inviteCounter = 1;

function generateUniqueCode(): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    let exists = false;
    clients.forEach((c) => {
      if (c.code === code) exists = true;
    });
    if (!exists) return code;
  }
  return `P${String(idCounter).padStart(4, '0')}`.slice(-5);
}

/**
 * Normalize Arabic and Latin names so small spelling/diacritic differences
 * never break friend search (e.g. أحمد/احمد, ة/ه, ى/ي, extra spaces).
 */
function normalizeName(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Arabic tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Socket closed mid-send; heartbeat/close handler cleans up
    }
  }
}

function getOnlineList() {
  const list: Array<{
    id: string;
    code: string;
    name: string;
    gender: string;
    outfitId: string;
    roomId: string;
  }> = [];
  clients.forEach((c) => {
    if (c.ws.readyState !== WebSocket.OPEN) return;
    list.push({
      id: c.id,
      code: c.code,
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
  if (!roomId) return;
  const peers: ClientRecord[] = [];
  clients.forEach((c) => {
    if (c.roomId === roomId && c.ws.readyState === WebSocket.OPEN) peers.push(c);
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

function ensureTeamRoom(host: ClientRecord): string {
  if (host.roomId.startsWith('team_')) return host.roomId;
  const oldRoom = host.roomId;
  const sharedRoom = `team_${host.code}_${inviteCounter++}`;
  host.roomId = sharedRoom;
  sendJson(host.ws, { type: 'room_joined', roomId: sharedRoom });
  broadcastRoomPeers(oldRoom);
  broadcastRoomPeers(sharedRoom);
  return sharedRoom;
}

function dispatchInvite(host: ClientRecord, target: ClientRecord): void {
  const sharedRoom = ensureTeamRoom(host);
  const inviteId = `inv_${inviteCounter++}`;
  sendJson(target.ws, {
    type: 'invite_received',
    inviteId,
    fromId: host.id,
    fromName: host.name,
    fromCode: host.code,
    roomId: sharedRoom,
  });
  sendJson(host.ws, {
    type: 'invite_result',
    ok: true,
    code: 'sent',
    targetName: target.name,
    message: `تم إرسال دعوة إلى ${target.name}`,
    roomId: sharedRoom,
  });
  broadcastOnlineList();
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  // Allow health check from exported APK / cross-origin test clients
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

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

  // Periodic heartbeat cleans up stale mobile/tab sockets and keeps Cloud Run WS alive
  const heartbeat = setInterval(() => {
    let removedAny = false;
    clients.forEach((c, id) => {
      if (!c.isAlive || c.ws.readyState !== WebSocket.OPEN) {
        const oldRoom = c.roomId;
        clients.delete(id);
        removedAny = true;
        try {
          c.ws.terminate();
        } catch {
          // Ignore
        }
        broadcastRoomPeers(oldRoom);
        return;
      }
      c.isAlive = false;
      try {
        c.ws.ping();
      } catch {
        // Ignore
      }
    });
    if (removedAny) broadcastOnlineList();
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  wss.on('connection', (ws) => {
    const id = `p_${idCounter++}_${Date.now().toString(36).slice(-4)}`;
    const code = generateUniqueCode();
    const soloRoom = `solo_${id}`;
    const record: ClientRecord = {
      id,
      code,
      ws,
      isAlive: true,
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
    sendJson(ws, { type: 'welcome', id, code, roomId: soloRoom });
    broadcastOnlineList();

    ws.on('pong', () => {
      record.isAlive = true;
    });

    ws.on('message', (raw) => {
      record.isAlive = true;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || '');

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      if (type === 'register') {
        const cleanName = String(msg.name || '').trim().slice(0, 24);
        if (cleanName) record.name = cleanName;
        record.gender = msg.gender === 'female' ? 'female' : 'male';
        if (typeof msg.outfitId === 'string') record.outfitId = msg.outfitId.slice(0, 24);
        broadcastOnlineList();
        broadcastRoomPeers(record.roomId);
      } else if (type === 'invite_by_id') {
        const targetId = String(msg.targetId || '').trim();
        if (!targetId || targetId === record.id) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            code: 'not_found',
            message: 'تعذّر العثور على اللاعب',
          });
          return;
        }
        const target = clients.get(targetId);
        if (!target || target.ws.readyState !== WebSocket.OPEN) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            code: 'offline',
            message: 'هذا اللاعب غير متصل حالياً',
          });
          return;
        }
        dispatchInvite(record, target);
      } else if (type === 'invite_by_name') {
        const rawQuery = String(msg.targetName || '').trim();
        if (!rawQuery) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            code: 'empty',
            message: 'اكتب اسم الصديق أو الكود أولاً',
          });
          return;
        }
        const normQuery = normalizeName(rawQuery);
        const upperCode = rawQuery.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

        if (upperCode === record.code) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            code: 'self',
            message: 'لا يمكنك دعوة نفسك',
          });
          return;
        }

        let target: ClientRecord | null = null;
        // 1) Exact Player Code match (highest priority — avoids duplicate names!)
        clients.forEach((c) => {
          if (c.id === record.id || c.ws.readyState !== WebSocket.OPEN) return;
          if (!target && c.code === upperCode) target = c;
        });
        // 2) Exact normalized name match
        if (!target) {
          clients.forEach((c) => {
            if (c.id === record.id || c.ws.readyState !== WebSocket.OPEN) return;
            if (!target && normalizeName(c.name) === normQuery) target = c;
          });
        }
        // 3) Partial normalized name match
        if (!target) {
          clients.forEach((c) => {
            if (c.id === record.id || c.ws.readyState !== WebSocket.OPEN) return;
            if (!target && normalizeName(c.name).includes(normQuery)) target = c;
          });
        }

        if (!target) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            code: 'not_found',
            targetName: rawQuery,
            message: `اللاعب "${rawQuery}" غير متصل حالياً`,
          });
          return;
        }
        dispatchInvite(record, target as ClientRecord);
      } else if (type === 'join_by_code') {
        const cleanCode = String(msg.code || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if (!cleanCode) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            code: 'empty',
            message: 'اكتب كود الصديق أولاً',
          });
          return;
        }
        if (cleanCode === record.code) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            code: 'self',
            message: 'هذا الكود الخاص بك!',
          });
          return;
        }
        let host: ClientRecord | null = null;
        clients.forEach((c) => {
          if (c.id === record.id || c.ws.readyState !== WebSocket.OPEN) return;
          if (!host && c.code === cleanCode) host = c;
        });
        if (!host) {
          sendJson(ws, {
            type: 'invite_result',
            ok: false,
            code: 'code_not_found',
            targetName: cleanCode,
            message: `لم يتم العثور على لاعب متصل بالكود ${cleanCode}`,
          });
          return;
        }
        const h = host as ClientRecord;
        const oldRoom = record.roomId;
        const sharedRoom = ensureTeamRoom(h);
        record.roomId = sharedRoom;
        sendJson(ws, { type: 'room_joined', roomId: sharedRoom });
        sendJson(ws, {
          type: 'invite_result',
          ok: true,
          code: 'joined',
          targetName: h.name,
          message: `انضممت إلى فريق ${h.name}!`,
          roomId: sharedRoom,
        });
        sendJson(h.ws, {
          type: 'invite_result',
          ok: true,
          code: 'peer_joined',
          targetName: record.name,
          message: `انضم ${record.name} إلى فريقك!`,
          roomId: sharedRoom,
        });
        broadcastOnlineList();
        broadcastRoomPeers(oldRoom);
        broadcastRoomPeers(sharedRoom);
      } else if (type === 'accept_invite') {
        const oldRoom = record.roomId;
        const nextRoom = String(msg.roomId || '').trim();
        if (!nextRoom) return;
        record.roomId = nextRoom;
        sendJson(ws, { type: 'room_joined', roomId: nextRoom });
        // Notify existing teammates that this player joined
        clients.forEach((c) => {
          if (c.id !== record.id && c.roomId === nextRoom) {
            sendJson(c.ws, {
              type: 'invite_result',
              ok: true,
              code: 'peer_joined',
              targetName: record.name,
              message: `قبل ${record.name} دعوتك وانضم إلى الفريق!`,
              roomId: nextRoom,
            });
          }
        });
        broadcastOnlineList();
        broadcastRoomPeers(oldRoom);
        broadcastRoomPeers(nextRoom);
      } else if (type === 'decline_invite') {
        const fromId = String(msg.fromId || '').trim();
        if (fromId) {
          const inviter = clients.get(fromId);
          if (inviter && inviter.ws.readyState === WebSocket.OPEN) {
            sendJson(inviter.ws, {
              type: 'invite_result',
              ok: false,
              code: 'declined',
              targetName: record.name,
              message: `رفض ${record.name} الدعوة`,
            });
          }
        }
      } else if (type === 'leave_room') {
        const oldRoom = record.roomId;
        record.roomId = `solo_${record.id}`;
        sendJson(ws, { type: 'room_joined', roomId: record.roomId });
        sendJson(ws, { type: 'room_peers', roomId: record.roomId, peers: [] });
        broadcastOnlineList();
        broadcastRoomPeers(oldRoom);
      } else if (type === 'state_update') {
        const nx = Number(msg.x);
        const nz = Number(msg.z);
        const nr = Number(msg.rotY);
        const nhp = Number(msg.hp);
        const ns = Number(msg.shelterStage);
        if (Number.isFinite(nx)) record.x = nx;
        if (Number.isFinite(nz)) record.z = nz;
        if (Number.isFinite(nr)) record.rotY = nr;
        if (Number.isFinite(nhp)) record.hp = nhp;
        if (Number.isFinite(ns)) record.shelterStage = ns;
        if (typeof msg.tool === 'string') record.tool = msg.tool;
        if (typeof msg.outfitId === 'string') record.outfitId = msg.outfitId;
        if (typeof msg.gender === 'string') {
          record.gender = msg.gender === 'female' ? 'female' : 'male';
        }
        // Broadcast only to peers in the same room
        clients.forEach((c) => {
          if (c.id !== record.id && c.roomId === record.roomId && c.ws.readyState === WebSocket.OPEN) {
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
          if (c.id !== record.id && c.roomId === record.roomId && c.ws.readyState === WebSocket.OPEN) {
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
