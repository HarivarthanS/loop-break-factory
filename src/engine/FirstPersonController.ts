import { Vec3 } from '../types/factory';
import { PhysicsWorld } from './PhysicsWorld';

export interface FirstPersonStepInput {
  moveX: number; // -1..1
  moveY: number; // -1..1
  yaw: number;
  sprint: boolean;
  crouch: boolean;
  jumpPressed: boolean;
}

export class FirstPersonController {
  public pos: Vec3 = { x: 0, y: 0, z: 0 };
  public vel: Vec3 = { x: 0, y: 0, z: 0 };
  public grounded = false;
  public crouching = false;
  public onLadder = false;
  public currentHeight = 1.68;

  public readonly halfWidth = 0.34;
  public readonly standHeight = 1.68;
  public readonly crouchHeight = 0.96;

  private standingOnId: string | null = null;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;

  private readonly walkSpeed = 4.2;
  private readonly runSpeed = 6.3;
  private readonly crouchSpeed = 2.6;
  private readonly gravity = -21.0;
  private readonly jumpVelocity = 7.2;

  public reset(spawn: Vec3): void {
    this.pos.x = spawn.x;
    this.pos.y = spawn.y;
    this.pos.z = spawn.z;
    this.vel.x = 0;
    this.vel.y = 0;
    this.vel.z = 0;
    this.grounded = false;
    this.crouching = false;
    this.onLadder = false;
    this.currentHeight = this.standHeight;
    this.standingOnId = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
  }

  public step(
    input: FirstPersonStepInput,
    physics: PhysicsWorld,
    dt: number
  ): { jumped: boolean; landed: boolean; speed: number; isRunning: boolean; onLadder: boolean } {
    const wasGrounded = this.grounded;
    let jumped = false;

    const ladder = physics.findNearbyLadder(this.pos);
    if (ladder && (Math.abs(input.moveY) > 0.15 || this.onLadder) && !input.crouch) {
      this.onLadder = true;
      this.grounded = false;
      this.standingOnId = null;
      this.vel.x = (ladder.pos.x - this.pos.x) * 4.0;
      this.vel.z = (ladder.pos.z - this.pos.z) * 4.0;
      this.vel.y = input.moveY * 3.8;
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      this.pos.y += this.vel.y * dt;

      if (this.pos.y >= ladder.topY + 0.05) {
        // Step onto upper catwalk cleanly
        this.pos.y = ladder.topY + 0.02;
        this.pos.x -= Math.sin(ladder.facingYaw) * 0.55;
        this.pos.z -= Math.cos(ladder.facingYaw) * 0.55;
        this.onLadder = false;
        this.vel.y = 0;
      } else if (this.pos.y <= ladder.pos.y && input.moveY < -0.1) {
        this.pos.y = ladder.pos.y;
        this.onLadder = false;
        this.vel.y = 0;
      } else if (input.jumpPressed) {
        this.onLadder = false;
        this.vel.y = this.jumpVelocity * 0.85;
        jumped = true;
      }
      return {
        jumped,
        landed: false,
        speed: Math.abs(this.vel.y),
        isRunning: false,
        onLadder: this.onLadder,
      };
    } else {
      this.onLadder = false;
    }

    // Handle crouch & vent headroom safety
    if (input.crouch) {
      this.crouching = true;
    } else if (this.crouching) {
      if (physics.canStandUp(this.pos, this.halfWidth, this.standHeight)) {
        this.crouching = false;
      }
    }
    const targetH = this.crouching ? this.crouchHeight : this.standHeight;
    this.currentHeight += (targetH - this.currentHeight) * Math.min(1, 14 * dt);

    if (input.jumpPressed) {
      this.jumpBufferTimer = 0.12;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Forward vector on XZ when looking at `yaw` (yaw=0 looks along -Z)
    const sinY = Math.sin(input.yaw);
    const cosY = Math.cos(input.yaw);
    const wishX = input.moveX * cosY - input.moveY * sinY;
    const wishZ = -input.moveX * sinY - input.moveY * cosY;

    const mag = Math.hypot(wishX, wishZ);
    const nx = mag > 1 ? wishX / mag : wishX;
    const nz = mag > 1 ? wishZ / mag : wishZ;

    const isRunning = !this.crouching && (input.sprint || mag > 0.88);
    const maxSpeed = this.crouching
      ? this.crouchSpeed
      : input.sprint
        ? this.runSpeed
        : this.walkSpeed;

    const accel = this.grounded ? 34 : 14;
    const blend = Math.min(1, accel * dt);
    this.vel.x += (nx * maxSpeed - this.vel.x) * blend;
    this.vel.z += (nz * maxSpeed - this.vel.z) * blend;

    if (this.grounded) this.coyoteTimer = 0.1;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.crouching) {
      this.vel.y = this.jumpVelocity;
      this.grounded = false;
      this.standingOnId = null;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      jumped = true;
    }

    this.vel.y = Math.max(-22, this.vel.y + this.gravity * dt);

    const res = physics.moveCharacter(
      this.pos,
      this.vel,
      dt,
      this.halfWidth,
      this.currentHeight,
      this.standingOnId
    );
    this.grounded = res.grounded;
    this.standingOnId = res.standingOnId;

    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    return {
      jumped,
      landed: !wasGrounded && this.grounded,
      speed: horizSpeed,
      isRunning: isRunning && horizSpeed > 4.4,
      onLadder: false,
    };
  }
}
