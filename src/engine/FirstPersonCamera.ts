import * as THREE from 'three';
import { Vec3 } from '../types/factory';

export class FirstPersonCamera {
  public yaw = 0;
  public pitch = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private sensitivity = 1.0;

  private eyeOffset = 1.54;
  private bobPhase = 0;

  public setSensitivity(sens: number): void {
    this.sensitivity = Math.max(0.3, Math.min(2.4, sens));
  }

  public snapTo(yaw: number, pitch = 0): void {
    this.yaw = yaw;
    this.targetYaw = yaw;
    this.pitch = pitch;
    this.targetPitch = pitch;
  }

  public applyLookDelta(dx: number, dy: number): void {
    const scale = 0.0042 * this.sensitivity;
    this.targetYaw -= dx * scale;
    this.targetPitch = Math.max(-1.32, Math.min(1.32, this.targetPitch - dy * scale));
  }

  public update(
    camera: THREE.PerspectiveCamera,
    playerPos: Vec3,
    playerHeight: number,
    horizSpeed: number,
    grounded: boolean,
    dt: number
  ): void {
    const damp = 1 - Math.exp(-28 * dt);
    this.yaw += (this.targetYaw - this.yaw) * damp;
    this.pitch += (this.targetPitch - this.pitch) * damp;

    const targetEye = playerHeight - 0.14;
    this.eyeOffset += (targetEye - this.eyeOffset) * (1 - Math.exp(-14 * dt));

    let bobY = 0;
    if (grounded && horizSpeed > 0.6) {
      this.bobPhase += dt * (horizSpeed > 4.5 ? 11.5 : 8.2);
      bobY = Math.sin(this.bobPhase) * (horizSpeed > 4.5 ? 0.038 : 0.022);
    } else {
      this.bobPhase = 0;
    }

    camera.position.set(playerPos.x, playerPos.y + this.eyeOffset + bobY, playerPos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = this.yaw;
    camera.rotation.x = this.pitch;
    camera.rotation.z = 0;
  }
}
