import type {
  FriendInvite,
  Gender,
  OnlinePlayerInfo,
  RemotePlayerState,
  ToolId,
} from './types';

export interface InviteFeedback {
  ok: boolean;
  code?: string;
  targetName?: string;
  message: string;
}

export interface MultiplayerCallbacks {
  onStatus: (connected: boolean, selfId: string, selfCode: string, roomId: string) => void;
  onOnlineList: (players: OnlinePlayerInfo[]) => void;
  onInviteReceived: (invite: FriendInvite) => void;
  onInviteResult: (feedback: InviteFeedback) => void;
  onRoomPeers: (peers: RemotePlayerState[]) => void;
  onPeerState: (peer: RemotePlayerState) => void;
  onPeerShot: (shot: {
    fromId: string;
    x: number;
    y: number;
    z: number;
    dirX: number;
    dirZ: number;
    colorHex: number;
  }) => void;
}

const SERVER_URL_KEY = 'siraa_ws_server_url';

function normalizeWsUrl(raw: string): string | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  if (/^wss?:\/\//i.test(cleaned)) {
    return cleaned.endsWith('/ws') ? cleaned : `${cleaned.replace(/\/+$/, '')}/ws`;
  }
  if (/^https?:\/\//i.test(cleaned)) {
    const wsProto = cleaned.toLowerCase().startsWith('https://') ? 'wss://' : 'ws://';
    const rest = cleaned.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return rest.endsWith('/ws') ? `${wsProto}${rest}` : `${wsProto}${rest}/ws`;
  }
  return `wss://${cleaned.replace(/\/+$/, '')}/ws`;
}

export function getSavedServerUrl(): string {
  try {
    return localStorage.getItem(SERVER_URL_KEY) || '';
  } catch {
    return '';
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private cb: MultiplayerCallbacks;
  private closedByUser = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private lastReg: { name: string; gender: Gender; outfitId: string } | null = null;

  public selfId = '';
  public selfCode = '';
  public roomId = '';
  public connected = false;
  public currentServerUrl = '';

  constructor(callbacks: MultiplayerCallbacks) {
    this.cb = callbacks;
    this.connect();
  }

  private resolveWsUrl(): string | null {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    const isNativeApk = Boolean(cap?.isNativePlatform?.());
    const globalOverride = (window as unknown as { __GAME_WS_URL__?: string }).__GAME_WS_URL__;
    const savedOverride = getSavedServerUrl();

    if (globalOverride) return normalizeWsUrl(globalOverride);
    if (savedOverride) return normalizeWsUrl(savedOverride);
    if (isNativeApk || window.location.protocol === 'file:') {
      return null;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private stopTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public setServerUrl(url: string): void {
    try {
      const cleaned = url.trim();
      if (cleaned) localStorage.setItem(SERVER_URL_KEY, cleaned);
      else localStorage.removeItem(SERVER_URL_KEY);
    } catch {
      // Ignore storage failures
    }
    this.retryConnect();
  }

  public retryConnect(): void {
    if (this.closedByUser) return;
    this.stopTimers();
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.connected = false;
    this.cb.onStatus(false, this.selfId, this.selfCode, this.roomId);
    this.connect();
  }

  private connect(): void {
    if (this.closedByUser) return;
    const wsUrl = this.resolveWsUrl();
    this.currentServerUrl = wsUrl || '';
    if (!wsUrl) {
      this.connected = false;
      this.cb.onStatus(false, '', '', '');
      return;
    }

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.connected = true;
        if (this.lastReg) {
          this.register(this.lastReg.name, this.lastReg.gender, this.lastReg.outfitId);
        }
        if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
        // Keep Cloud Run / reverse-proxy WebSocket alive
        this.pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: 'ping' }));
            } catch {
              // Ignore
            }
          }
        }, 20000);
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'pong') return;
        if (type === 'welcome') {
          this.selfId = String(msg.id || '');
          this.selfCode = String(msg.code || '');
          this.roomId = String(msg.roomId || '');
          this.cb.onStatus(true, this.selfId, this.selfCode, this.roomId);
        } else if (type === 'online_list' && Array.isArray(msg.players)) {
          this.cb.onOnlineList(msg.players as OnlinePlayerInfo[]);
        } else if (type === 'invite_received') {
          this.cb.onInviteReceived({
            inviteId: String(msg.inviteId || ''),
            fromId: String(msg.fromId || ''),
            fromName: String(msg.fromName || ''),
            fromCode: msg.fromCode ? String(msg.fromCode) : undefined,
            roomId: String(msg.roomId || ''),
          });
        } else if (type === 'invite_result') {
          if (typeof msg.roomId === 'string' && msg.roomId) {
            this.roomId = msg.roomId;
            this.cb.onStatus(true, this.selfId, this.selfCode, this.roomId);
          }
          this.cb.onInviteResult({
            ok: Boolean(msg.ok),
            code: msg.code ? String(msg.code) : undefined,
            targetName: msg.targetName ? String(msg.targetName) : undefined,
            message: String(msg.message || ''),
          });
        } else if (type === 'room_joined') {
          this.roomId = String(msg.roomId || '');
          this.cb.onStatus(true, this.selfId, this.selfCode, this.roomId);
        } else if (type === 'room_peers' && Array.isArray(msg.peers)) {
          this.cb.onRoomPeers(msg.peers as RemotePlayerState[]);
        } else if (type === 'peer_state' && msg.peer) {
          this.cb.onPeerState(msg.peer as RemotePlayerState);
        } else if (type === 'peer_shot') {
          this.cb.onPeerShot({
            fromId: String(msg.fromId || ''),
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 1.3,
            z: Number(msg.z) || 0,
            dirX: Number(msg.dirX) || 0,
            dirZ: Number(msg.dirZ) || 1,
            colorHex: Number(msg.colorHex) || 0xfde047,
          });
        }
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.connected = false;
        if (this.pingTimer !== null) {
          window.clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        this.cb.onStatus(false, this.selfId, this.selfCode, this.roomId);
        if (!this.closedByUser) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2800);
        }
      };

      ws.onerror = () => {
        // Close handler manages reconnect cleanly
      };
    } catch {
      this.connected = false;
      this.cb.onStatus(false, '', '', '');
    }
  }

  private send(data: Record<string, unknown>): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(data));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public register(name: string, gender: Gender, outfitId: string): void {
    this.lastReg = { name, gender, outfitId };
    this.send({ type: 'register', name, gender, outfitId });
  }

  public inviteByName(targetName: string): void {
    if (!this.send({ type: 'invite_by_name', targetName })) {
      this.cb.onInviteResult({
        ok: false,
        code: 'disconnected',
        message: 'غير متصل بالخادم — اضغط إعادة الاتصال',
      });
    }
  }

  public inviteById(targetId: string): void {
    if (!this.send({ type: 'invite_by_id', targetId })) {
      this.cb.onInviteResult({
        ok: false,
        code: 'disconnected',
        message: 'غير متصل بالخادم — اضغط إعادة الاتصال',
      });
    }
  }

  public joinByCode(code: string): void {
    if (!this.send({ type: 'join_by_code', code })) {
      this.cb.onInviteResult({
        ok: false,
        code: 'disconnected',
        message: 'غير متصل بالخادم — اضغط إعادة الاتصال',
      });
    }
  }

  public acceptInvite(roomId: string): void {
    this.send({ type: 'accept_invite', roomId });
  }

  public declineInvite(fromId: string, roomId: string): void {
    this.send({ type: 'decline_invite', fromId, roomId });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
    this.cb.onRoomPeers([]);
  }

  public sendState(state: {
    x: number;
    z: number;
    rotY: number;
    tool: ToolId;
    outfitId: string;
    gender: Gender;
    hp: number;
    shelterStage: number;
  }): void {
    this.send({ type: 'state_update', ...state });
  }

  public sendShot(shot: {
    x: number;
    y: number;
    z: number;
    dirX: number;
    dirZ: number;
    colorHex: number;
  }): void {
    this.send({ type: 'fire_shot', ...shot });
  }

  public dispose(): void {
    this.closedByUser = true;
    this.stopTimers();
    this.ws?.close();
    this.ws = null;
  }
}
