import type { PerspectiveCamera } from 'three';

const EYE = 1.62, HEIGHT = 1.8, RADIUS = 0.28, STEP = 1.05, SPEED = 4.6, RUN = 7.5, JUMP = 8, GRAVITY = 24;
const KEYS: Record<string, string> = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'jump', ShiftLeft: 'run', ShiftRight: 'run' };

/** Câmera em primeira pessoa com gravidade, colisão e subida automática de degraus. */
export class PlayerMode {
  active = false;
  onExit?: () => void;
  private x = 0; private y = 0; private z = 0; private vy = 0;
  private yaw = 0; private pitch = 0;
  private grounded = false;
  private keys = new Set<string>();
  private drag?: { id: number; x: number; y: number };
  private fov = 45;
  private locked = false;

  constructor(private camera: PerspectiveCamera, private canvas: HTMLCanvasElement, private top: (x: number, y: number, z: number) => number) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.code === 'Escape' && !document.pointerLockElement) { this.exit(); return; }
      const k = KEYS[e.code];
      if (k) { this.keys.add(k); e.preventDefault(); }
    });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) this.keys.delete(k); });
    // O primeiro Esc é consumido pelo navegador para soltar o mouse; tratamos como sair.
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) this.locked = true;
      else if (this.locked) { this.locked = false; this.exit(); }
    });
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.pointerType === 'mouse' && !document.pointerLockElement) this.lock();
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener('pointerup', (e) => { if (this.drag?.id === e.pointerId) this.drag = undefined; });
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      if (document.pointerLockElement === canvas) this.look(e.movementX, e.movementY);
      else if (this.drag?.id === e.pointerId) { this.look((e.clientX - this.drag.x) * 1.6, (e.clientY - this.drag.y) * 1.6); this.drag.x = e.clientX; this.drag.y = e.clientY; }
    });
  }

  private look(dx: number, dy: number): void {
    this.yaw -= dx * 0.0024;
    this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - dy * 0.0024));
  }

  /** Sem captura do mouse (navegador recusou), olhar continua funcionando arrastando. */
  private lock(): void {
    try { void Promise.resolve(this.canvas.requestPointerLock()).catch(() => {}); } catch { /* arrastar */ }
  }

  press(key: string, down: boolean): void { if (down) this.keys.add(key); else this.keys.delete(key); }

  enter(x: number, y: number, z: number): void {
    this.active = true;
    Object.assign(this, { x, y, z, vy: 0, yaw: 0, pitch: 0 });
    this.fov = this.camera.fov;
    this.camera.fov = 72;
    this.camera.near = 0.05;
    this.camera.updateProjectionMatrix();
    if (matchMedia('(pointer: fine)').matches) this.lock();
  }

  exit(): void {
    if (!this.active) return;
    this.active = false;
    this.keys.clear();
    this.locked = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.onExit?.();
  }

  get position(): [number, number, number] { return [this.x, this.y, this.z]; }

  /** Maior superfície sólida que intercepta o corpo nesta posição, ou -1. */
  private hit(x: number, y: number, z: number): number {
    let top = -1;
    for (const ox of [-RADIUS, 0, RADIUS]) for (const oz of [-RADIUS, 0, RADIUS]) for (let h = 0.001; h < HEIGHT; h += 0.24) top = Math.max(top, this.top(x + ox, y + h, z + oz));
    return top;
  }

  private slide(nx: number, nz: number): boolean {
    if (this.hit(nx, this.y, nz) < 0) { this.x = nx; this.z = nz; return true; }
    // Degrau: sobe se houver espaço livre logo acima.
    if (this.grounded) for (const up of [0.5, 1]) if (up <= STEP && this.hit(nx, this.y + up + 0.002, nz) < 0) { this.x = nx; this.z = nz; this.y += up + 0.002; return true; }
    return false;
  }

  update(dt: number): void {
    const k = this.keys, f = Number(k.has('f')) - Number(k.has('b')), s = Number(k.has('r')) - Number(k.has('l')), len = Math.hypot(f, s) || 1, v = ((k.has('run') ? RUN : SPEED) * dt) / len;
    const dx = (-Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) * v, dz = (-Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) * v;
    if ((dx || dz) && !this.slide(this.x + dx, this.z + dz)) { this.slide(this.x + dx, this.z); this.slide(this.x, this.z + dz); }
    if (k.has('jump') && this.grounded) { this.vy = JUMP; this.grounded = false; }
    this.vy = Math.max(-30, this.vy - GRAVITY * dt);
    const ny = this.y + this.vy * dt;
    if (this.vy <= 0) {
      const t = Math.max(this.hit(this.x, ny, this.z), ny < 0 ? 0 : -1);
      if (t >= 0 && t <= this.y + 0.02) { this.y = t; this.vy = 0; this.grounded = true; } else { this.y = ny; this.grounded = false; }
    } else if (this.hit(this.x, ny, this.z) >= 0) this.vy = 0; else this.y = ny;
    this.camera.position.set(this.x, this.y + EYE, this.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
