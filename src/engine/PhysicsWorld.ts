import { LadderDef, Vec3 } from '../types/factory';

export interface ColliderBox {
  id: string;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  enabled: boolean;
  deltaX: number;
  deltaY: number;
  deltaZ: number;
  tag: 'static' | 'door' | 'platform';
}

export interface MoveResult {
  grounded: boolean;
  hitCeiling: boolean;
  standingOnId: string | null;
}

export class PhysicsWorld {
  public colliders: ColliderBox[] = [];
  public ladders: LadderDef[] = [];

  public clear(): void {
    this.colliders.length = 0;
    this.ladders.length = 0;
  }

  public addLadder(ladder: LadderDef): void {
    this.ladders.push(ladder);
  }

  public findNearbyLadder(pos: Vec3): LadderDef | null {
    for (let i = 0; i < this.ladders.length; i++) {
      const l = this.ladders[i];
      const dist = Math.hypot(pos.x - l.pos.x, pos.z - l.pos.z);
      if (dist <= 0.95 && pos.y >= l.pos.y - 0.5 && pos.y <= l.topY + 0.4) {
        return l;
      }
    }
    return null;
  }

  public addBox(
    id: string,
    center: Vec3,
    size: Vec3,
    tag: ColliderBox['tag'] = 'static',
    enabled = true
  ): ColliderBox {
    const hx = size.x * 0.5;
    const hy = size.y * 0.5;
    const hz = size.z * 0.5;
    const box: ColliderBox = {
      id,
      minX: center.x - hx,
      minY: center.y - hy,
      minZ: center.z - hz,
      maxX: center.x + hx,
      maxY: center.y + hy,
      maxZ: center.z + hz,
      enabled,
      deltaX: 0,
      deltaY: 0,
      deltaZ: 0,
      tag,
    };
    this.colliders.push(box);
    return box;
  }

  public updateBoxCenter(box: ColliderBox, center: Vec3, size: Vec3): void {
    const prevCx = (box.minX + box.maxX) * 0.5;
    const prevCy = (box.minY + box.maxY) * 0.5;
    const prevCz = (box.minZ + box.maxZ) * 0.5;
    box.deltaX = center.x - prevCx;
    box.deltaY = center.y - prevCy;
    box.deltaZ = center.z - prevCz;
    const hx = size.x * 0.5;
    const hy = size.y * 0.5;
    const hz = size.z * 0.5;
    box.minX = center.x - hx;
    box.minY = center.y - hy;
    box.minZ = center.z - hz;
    box.maxX = center.x + hx;
    box.maxY = center.y + hy;
    box.maxZ = center.z + hz;
  }

  public canStandUp(pos: Vec3, halfWidth: number, standingHeight: number): boolean {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.enabled) continue;
      if (
        pos.x - halfWidth + 0.02 < c.maxX &&
        pos.x + halfWidth - 0.02 > c.minX &&
        pos.z - halfWidth + 0.02 < c.maxZ &&
        pos.z + halfWidth - 0.02 > c.minZ &&
        pos.y + 0.1 < c.maxY &&
        pos.y + standingHeight > c.minY
      ) {
        return false;
      }
    }
    return true;
  }

  public moveCharacter(
    pos: Vec3,
    vel: Vec3,
    dt: number,
    halfWidth: number,
    height: number,
    prevStandingOnId: string | null
  ): MoveResult {
    if (prevStandingOnId) {
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (c.enabled && c.id === prevStandingOnId) {
          pos.x += c.deltaX;
          pos.y += c.deltaY;
          pos.z += c.deltaZ;
          break;
        }
      }
    }

    const eps = 0.0005;
    const stepUpMax = 0.34; // smoothly climbs industrial stairs & catwalk curbs

    // X axis
    pos.x += vel.x * dt;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.enabled) continue;
      if (
        pos.y + 0.05 < c.maxY &&
        pos.y + height - 0.02 > c.minY &&
        pos.z - halfWidth < c.maxZ &&
        pos.z + halfWidth > c.minZ &&
        pos.x - halfWidth < c.maxX &&
        pos.x + halfWidth > c.minX
      ) {
        if (c.maxY - pos.y <= stepUpMax && vel.y <= 0.15) {
          pos.y = c.maxY;
        } else if (vel.x > 0) {
          pos.x = c.minX - halfWidth - eps;
          vel.x = 0;
        } else if (vel.x < 0) {
          pos.x = c.maxX + halfWidth + eps;
          vel.x = 0;
        } else {
          const pushL = Math.abs(pos.x + halfWidth - c.minX);
          const pushR = Math.abs(c.maxX - (pos.x - halfWidth));
          pos.x = pushL < pushR ? c.minX - halfWidth - eps : c.maxX + halfWidth + eps;
        }
      }
    }

    // Z axis
    pos.z += vel.z * dt;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.enabled) continue;
      if (
        pos.y + 0.05 < c.maxY &&
        pos.y + height - 0.02 > c.minY &&
        pos.x - halfWidth < c.maxX &&
        pos.x + halfWidth > c.minX &&
        pos.z - halfWidth < c.maxZ &&
        pos.z + halfWidth > c.minZ
      ) {
        if (c.maxY - pos.y <= stepUpMax && vel.y <= 0.15) {
          pos.y = c.maxY;
        } else if (vel.z > 0) {
          pos.z = c.minZ - halfWidth - eps;
          vel.z = 0;
        } else if (vel.z < 0) {
          pos.z = c.maxZ + halfWidth + eps;
          vel.z = 0;
        } else {
          const pushB = Math.abs(pos.z + halfWidth - c.minZ);
          const pushF = Math.abs(c.maxZ - (pos.z - halfWidth));
          pos.z = pushB < pushF ? c.minZ - halfWidth - eps : c.maxZ + halfWidth + eps;
        }
      }
    }

    // Y axis
    pos.y += vel.y * dt;
    let grounded = false;
    let hitCeiling = false;
    let standingOnId: string | null = null;

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.enabled) continue;
      if (
        pos.x - halfWidth + 0.01 < c.maxX &&
        pos.x + halfWidth - 0.01 > c.minX &&
        pos.z - halfWidth + 0.01 < c.maxZ &&
        pos.z + halfWidth - 0.01 > c.minZ &&
        pos.y < c.maxY &&
        pos.y + height > c.minY
      ) {
        if (vel.y <= 0 && pos.y >= c.minY) {
          if (pos.y - vel.y * dt >= c.maxY - 0.42) {
            pos.y = c.maxY;
            vel.y = 0;
            grounded = true;
            standingOnId = c.id;
          }
        } else if (vel.y > 0) {
          pos.y = c.minY - height - eps;
          vel.y = 0;
          hitCeiling = true;
        }
      }
    }

    if (!grounded && vel.y <= 0) {
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (!c.enabled) continue;
        if (
          pos.x - halfWidth + 0.01 < c.maxX &&
          pos.x + halfWidth - 0.01 > c.minX &&
          pos.z - halfWidth + 0.01 < c.maxZ &&
          pos.z + halfWidth - 0.01 > c.minZ &&
          pos.y >= c.maxY - 0.05 &&
          pos.y <= c.maxY + 0.06
        ) {
          pos.y = c.maxY;
          vel.y = 0;
          grounded = true;
          standingOnId = c.id;
          break;
        }
      }
    }

    return { grounded, hitCeiling, standingOnId };
  }
}
