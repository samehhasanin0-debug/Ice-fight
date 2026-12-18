import type {
  FriendInvite,
  Gender,
  OnlinePlayerInfo,
  RemotePlayerState,
  ToolId,
} from './types';

export interface MultiplayerCallbacks {
  onStatus: (connected: boolean, selfId: string, roomId: string) => void;
  onOnlineList: (players: OnlinePlayerInfo[]) => void;
  onInviteReceived: (invite: FriendInvite) => void;
  onInviteResult: (ok: boolean, message: string) => void;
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

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private cb: MultiplayerCallbacks;
  private closedByUser = false;
  private reconnectTimer: number | null = null;
  private lastReg: { name: string; gender: Gender; outfitId: string } | null = null;

  public selfId = '';
  public roomId = '';
  public connected = false;

  constructor(callbacks: MultiplayerCallbacks) {
    this.cb = callbacks;
    this.connect();
  }

  private connect(): void {
    if (this.closedByUser) return;
    try {
      const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
      const isNativeApk = Boolean(cap?.isNativePlatform?.());
      const customServer = (window as unknown as { __GAME_WS_URL__?: string }).__GAME_WS_URL__;
      if (isNativeApk && !customServer) {
        // Offline / standalone APK mode — multiplayer server is not bundled locally
        this.connected = false;
        this.cb.onStatus(false, '', '');
        return;
      }
      if (window.location.protocol === 'file:') return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = customServer || `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        if (this.lastReg) {
          this.register(this.lastReg.name, this.lastReg.gender, this.lastReg.outfitId);
        }
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'welcome') {
          this.selfId = String(msg.id || '');
          this.roomId = String(msg.roomId || '');
          this.cb.onStatus(true, this.selfId, this.roomId);
        } else if (type === 'online_list' && Array.isArray(msg.players)) {
          this.cb.onOnlineList(msg.players as OnlinePlayerInfo[]);
        } else if (type === 'invite_received') {
          this.cb.onInviteReceived({
            inviteId: String(msg.inviteId || ''),
            fromId: String(msg.fromId || ''),
            fromName: String(msg.fromName || ''),
            roomId: String(msg.roomId || ''),
          });
        } else if (type === 'invite_result') {
          this.cb.onInviteResult(Boolean(msg.ok), String(msg.message || ''));
        } else if (type === 'room_joined') {
          this.roomId = String(msg.roomId || '');
          this.cb.onStatus(true, this.selfId, this.roomId);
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
        this.connected = false;
        this.cb.onStatus(false, this.selfId, this.roomId);
        if (!this.closedByUser) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 3000);
        }
      };

      ws.onerror = () => {
        // Closed handler triggers reconnect gracefully
      };
    } catch {
      // Offline / restricted environment fallback
    }
  }

  private send(data: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  public register(name: string, gender: Gender, outfitId: string): void {
    this.lastReg = { name, gender, outfitId };
    this.send({ type: 'register', name, gender, outfitId });
  }

  public inviteByName(targetName: string): void {
    this.send({ type: 'invite_by_name', targetName });
  }

  public acceptInvite(roomId: string): void {
    this.send({ type: 'accept_invite', roomId });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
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
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
    }
    this.ws?.close();
    this.ws = null;
  }
}
