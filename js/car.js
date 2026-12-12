import { NeuralNetwork } from './neuralNet.js';
import { intersectSegments } from './track.js';

const SENSOR_ANGLES = [-1.05, -0.52, 0, 0.52, 1.05];
const SENSOR_LENGTH = 135;

export class EvoCar {
  constructor(spawn, brain = null, isHuman = false) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.angle = spawn.angle;
    this.speed = 0;
    this.maxSpeed = isHuman ? 4.6 : 4.2;
    this.accel = isHuman ? 0.26 : 0.22;
    this.friction = 0.04;

    this.width = 12;
    this.length = 22;

    this.isHuman = isHuman;
    this.damaged = false;
    this.nextCp = 1;
    this.passedCheckpoints = 0;
    this.laps = 0;
    this.score = 0;
    this.idleFrames = 0;

    this.brain = !isHuman ? (brain || new NeuralNetwork([5, 6, 4])) : null;
    this.readings = SENSOR_ANGLES.map(() => null);
    this.rays = [];
  }

  update(track, humanControls = null) {
    if (this.damaged) return;

    let goForward = false;
    let steerLeft = false;
    let steerRight = false;
    let brake = false;

    if (this.isHuman) {
      if (humanControls) {
        goForward = humanControls.forward;
        steerLeft = humanControls.left;
        steerRight = humanControls.right;
        brake = humanControls.brake;
      }
    } else {
      const sensorInputs = this.#sense(track.walls);
      const out = this.brain.feedForward(sensorInputs);
      goForward = out[0] > 0.05;
      steerLeft = out[1] > 0.1;
      steerRight = out[2] > 0.1;
      brake = out[3] > 0.25;
    }

    if (goForward) this.speed += this.accel;
    if (brake) this.speed -= this.accel * 0.9;

    this.speed = Math.max(-1.0, Math.min(this.maxSpeed, this.speed));
    if (Math.abs(this.speed) < this.friction) this.speed = 0;
    else this.speed -= Math.sign(this.speed) * this.friction;

    if (Math.abs(this.speed) > 0.1) {
      const flip = this.speed >= 0 ? 1 : -1;
      const turnRate = 0.058;
      if (steerLeft) this.angle -= turnRate * flip;
      if (steerRight) this.angle += turnRate * flip;
    }

    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;

    if (this.#checkWallCollision(track.walls)) {
      this.damaged = true;
      return;
    }

    this.idleFrames++;
    const cp = track.checkpoints[this.nextCp];
    const distToCp = Math.hypot(this.x - cp.cx, this.y - cp.cy);

    if (distToCp < 62) {
      this.passedCheckpoints++;
      this.idleFrames = 0;
      this.nextCp = (this.nextCp + 1) % track.checkpoints.length;
      if (this.nextCp === 0) this.laps++;
    } else if (!this.isHuman && this.idleFrames > 180) {
      this.damaged = true;
      return;
    }

    this.score = this.passedCheckpoints * 100 + Math.max(0, 80 - distToCp * 0.5);
  }

  #sense(walls) {
    this.rays = [];
    const inputs = new Float32Array(SENSOR_ANGLES.length);

    for (let i = 0; i < SENSOR_ANGLES.length; i++) {
      const rayAngle = this.angle + SENSOR_ANGLES[i];
      const endX = this.x + Math.cos(rayAngle) * SENSOR_LENGTH;
      const endY = this.y + Math.sin(rayAngle) * SENSOR_LENGTH;
      this.rays.push({ ax: this.x, ay: this.y, bx: endX, by: endY });

      let closest = null;
      for (let w = 0; w < walls.length; w++) {
        const wall = walls[w];
        const hit = intersectSegments(
          this.x, this.y, endX, endY,
          wall.a.x, wall.a.y, wall.b.x, wall.b.y
        );
        if (hit && (!closest || hit.offset < closest.offset)) {
          closest = hit;
        }
      }

      this.readings[i] = closest;
      inputs[i] = closest ? 1 - closest.offset : 0;
    }

    return inputs;
  }

  #getCorners() {
    const hw = this.width / 2;
    const hl = this.length / 2;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const rot = (lx, ly) => ({
      x: this.x + lx * cos - ly * sin,
      y: this.y + lx * sin + ly * cos
    });
    return [rot(hl, -hw), rot(hl, hw), rot(-hl, hw), rot(-hl, -hw)];
  }

  #checkWallCollision(walls) {
    const c = this.#getCorners();
    for (let i = 0; i < 4; i++) {
      const p1 = c[i];
      const p2 = c[(i + 1) % 4];
      for (let w = 0; w < walls.length; w++) {
        const wall = walls[w];
        if (intersectSegments(p1.x, p1.y, p2.x, p2.y, wall.a.x, wall.a.y, wall.b.x, wall.b.y)) {
          return true;
        }
      }
    }
    return false;
  }

  draw(ctx, isLeader = false) {
    if (isLeader && !this.isHuman) {
      for (let i = 0; i < this.rays.length; i++) {
        const r = this.rays[i];
        const hit = this.readings[i];
        const ex = hit ? hit.x : r.bx;
        const ey = hit ? hit.y : r.by;

        ctx.beginPath();
        ctx.moveTo(r.ax, r.ay);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = hit ? 'rgba(244, 63, 94, 0.8)' : 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (hit) {
          ctx.beginPath();
          ctx.arc(ex, ey, 3, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
        }
      }
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    if (this.isHuman) {
      ctx.fillStyle = this.damaged ? 'rgba(244, 63, 94, 0.45)' : '#10b981';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
    } else {
      ctx.fillStyle = this.damaged
        ? 'rgba(100, 116, 139, 0.3)'
        : isLeader
          ? '#facc15'
          : 'rgba(56, 189, 248, 0.42)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
    }

    ctx.beginPath();
    ctx.roundRect(-this.length / 2, -this.width / 2, this.length, this.width, 3);
    ctx.fill();

    if ((isLeader || this.isHuman) && !this.damaged) {
      ctx.stroke();
    }

    ctx.restore();
  }
}