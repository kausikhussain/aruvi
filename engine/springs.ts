export interface SpringState {
  value: number;
  velocity: number;
}

export function stepSpring(
  state: SpringState,
  target: number,
  stiffness = 140,
  damping = 16,
  dt = 1 / 60
): SpringState {
  const clampedDt = Math.min(dt, 0.05);
  const force = (target - state.value) * stiffness;
  const accel = force - state.velocity * damping;
  const velocity = state.velocity + accel * clampedDt;
  const value = state.value + velocity * clampedDt;
  return { value, velocity };
}

export interface VerletNode {
  x: number;
  y: number;
  z: number;
  oldX: number;
  oldY: number;
  oldZ: number;
  pinned: boolean;
}

/**
 * Lightweight Verlet chain used for hanging rail clothes, curtain edge lag,
 * and the bottom jelly ticker ribbon.
 */
export class VerletChain {
  public readonly nodes: VerletNode[];
  public readonly restLength: number;
  private readonly gravity: number;
  private readonly damping: number;

  constructor(count: number, restLength: number, gravity = -0.32, damping = 0.965) {
    this.restLength = restLength;
    this.gravity = gravity;
    this.damping = damping;
    this.nodes = Array.from({ length: count }, (_, i) => ({
      x: 0,
      y: i === 0 ? 0 : -i * restLength,
      z: 0,
      oldX: 0,
      oldY: i === 0 ? 0 : -i * restLength,
      oldZ: 0,
      pinned: i === 0,
    }));
  }

  public applyImpulse(nodeIndex: number, fx: number, fy = 0, fz = 0): void {
    const node = this.nodes[nodeIndex];
    if (!node || node.pinned) return;
    node.oldX -= fx;
    node.oldY -= fy;
    node.oldZ -= fz;
  }

  public step(dt: number, windX = 0, windZ = 0, iterations = 3): void {
    const clampedDt = Math.min(dt, 0.033);
    const dtSq = clampedDt * clampedDt;

    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i]!;
      if (n.pinned) continue;
      const vx = (n.x - n.oldX) * this.damping;
      const vy = (n.y - n.oldY) * this.damping;
      const vz = (n.z - n.oldZ) * this.damping;
      n.oldX = n.x;
      n.oldY = n.y;
      n.oldZ = n.z;
      n.x += vx + windX * dtSq;
      n.y += vy + this.gravity * dtSq;
      n.z += vz + windZ * dtSq;
    }

    for (let iter = 0; iter < iterations; iter++) {
      for (let i = 0; i < this.nodes.length - 1; i++) {
        const a = this.nodes[i]!;
        const b = this.nodes[i + 1]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dy, dz) || 0.0001;
        const diff = (this.restLength - dist) / dist;
        if (a.pinned) {
          b.x += dx * diff;
          b.y += dy * diff;
          b.z += dz * diff;
        } else {
          const half = diff * 0.5;
          a.x -= dx * half;
          a.y -= dy * half;
          a.z -= dz * half;
          b.x += dx * half;
          b.y += dy * half;
          b.z += dz * half;
        }
      }
    }
  }
}
