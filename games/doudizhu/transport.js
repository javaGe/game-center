/* ============================================================
   欢乐斗地主 — 对局传输通道抽象层
   V1 内置 LocalTransport（本地人机 + 残局求解），预留 WsTransport 联机扩展点
   ============================================================ */

(function (global) {
  "use strict";

  class LocalTransport {
    constructor() {
      this.mode = "local";
      this.handlers = new Map();
    }

    on(event, fn) {
      if (!this.handlers.has(event)) this.handlers.set(event, new Set());
      this.handlers.get(event).add(fn);
    }

    off(event, fn) {
      const set = this.handlers.get(event);
      if (set) set.delete(fn);
    }

    emit(event, payload) {
      const set = this.handlers.get(event);
      if (!set) return;
      for (const fn of set) {
        try {
          fn(payload);
        } catch (err) {
          console.error("[DDZ Transport]", err);
        }
      }
    }

    send(action, payload) {
      this.emit(`client:${action}`, payload);
    }
  }

  /**
   * 预留好友房 WebSocket 联机客户端骨架，方便二期无缝接入
   */
  class WsTransport extends LocalTransport {
    constructor(endpoint) {
      super();
      this.mode = "ws";
      this.endpoint = endpoint || "";
      this.socket = null;
    }

    connect(roomId, playerToken) {
      if (!this.endpoint || typeof WebSocket === "undefined") {
        return Promise.reject(new Error("WebSocket endpoint not configured"));
      }
      return new Promise((resolve, reject) => {
        const ws = new WebSocket(`${this.endpoint}?room=${encodeURIComponent(roomId)}&token=${encodeURIComponent(playerToken || "")}`);
        this.socket = ws;
        ws.onopen = () => resolve(ws);
        ws.onerror = (e) => reject(e);
        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if (msg && msg.type) this.emit(msg.type, msg.payload);
          } catch (_) {}
        };
      });
    }

    send(action, payload) {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify({ type: action, payload }));
      } else {
        super.send(action, payload);
      }
    }
  }

  global.DDZTransport = {
    LocalTransport,
    WsTransport,
    createDefault() {
      return new LocalTransport();
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
