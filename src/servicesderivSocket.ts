import { WS_URL } from '../config';

type Msg = any;
interface Sub { cb: (m: Msg) => void; subId?: string }

/** Minimal Deriv WebSocket client: request/response by req_id plus streaming subscriptions. */
export class DerivSocket {
  private ws?: WebSocket;
  private id = 1;
  private pending = new Map<number, { res: (m: Msg) => void; rej: (e: Error) => void }>();
  private subs = new Map<number, Sub>();
  private ping?: number;
  onClose?: () => void;

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(WS_URL);
      this.ws = ws;
      ws.onopen = () => { this.ping = window.setInterval(() => this.raw({ ping: 1 }), 30000); resolve(); };
      ws.onerror = () => reject(new Error('Could not reach Deriv'));
      ws.onclose = () => {
        window.clearInterval(this.ping);
        this.pending.forEach((p) => p.rej(new Error('Connection closed')));
        this.pending.clear(); this.subs.clear();
        this.onClose?.();
      };
      ws.onmessage = (e) => this.dispatch(JSON.parse(e.data));
    });
  }
  close() { this.ws?.close(); }
  private raw(o: object) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(o)); }

  private dispatch(m: Msg) {
    const sub = this.subs.get(m.req_id);
    if (sub) { if (m.subscription?.id) sub.subId = m.subscription.id; sub.cb(m); }
    const p = this.pending.get(m.req_id);
    if (p) { this.pending.delete(m.req_id); p.res(m); }
  }

  /** Resolves with the full response (check `.error`). */
  send(req: Record<string, unknown>): Promise<Msg> {
    return new Promise((res, rej) => { const id = this.id++; this.pending.set(id, { res, rej }); this.raw({ ...req, req_id: id }); });
  }

  /** Streams updates to `cb`; resolves with an unsubscribe function after the first message. */
  subscribe(req: Record<string, unknown>, cb: (m: Msg) => void): Promise<() => void> {
    return new Promise((resolve, reject) => {
      const id = this.id++, sub: Sub = { cb };
      this.subs.set(id, sub);
      this.pending.set(id, {
        rej: reject,
        res: (m) => {
          if (m.error) { this.subs.delete(id); reject(new Error(m.error.message)); return; }
          resolve(() => { this.subs.delete(id); if (sub.subId) this.raw({ forget: sub.subId }); });
        },
      });
      this.raw({ ...req, subscribe: 1, req_id: id });
    });
  }
}
