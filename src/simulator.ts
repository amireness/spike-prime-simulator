export type Reading = { kind: 'yaw' } | { kind: 'number'; value: number };
export type Condition = { op: 'gt' | 'lt' | 'eq'; left: Reading; right: Reading };
export type Command = { id: string } & (
  | { kind: 'ports'; value: string }
  | { kind: 'speed' | 'calibrate' | 'drive' | 'wait'; value: number }
  | { kind: 'move'; steering: number; amount: number; unit: 'cm' | 'rot'; direction: number }
  | { kind: 'toolSpeed'; value: number }
  | { kind: 'toolMove'; direction: number; amount: number; unit: 'seconds' | 'degrees' }
  | { kind: 'beep'; note: number; seconds: number }
  | { kind: 'until'; condition: Condition }
  | { kind: 'unfinished'; message: string }
  | { kind: 'stop' | 'zero' | 'control' }
);
export type Pose = { x: number; z: number; angle: number };
export type Sample = Pose & { yaw: number; travel: number; time: number; left: number; right: number };
export type Record = { command: Command; before: Sample; after: Sample; sensor: boolean };
export const START: Pose = { x: 0, z: 25, angle: 0 };
export const TRACK = 14;
const RAD = 180 / Math.PI;
const EPS = 1e-7;

export class Simulator {
  upgrade = false;
  shaft = 0;
  toolSpeed = 50;
  arm = 0;
  crate = { x: 0, z: -2, y: 0 };
  carrying = false;
  get delivered() { return Math.abs(this.crate.x) < 6 && Math.abs(this.crate.z + 29) < 5; }
  pose = { ...START };
  origin = 0;
  speed = 50;
  ports = 'A+E';
  circumference = 27.63;
  travel = 0;
  left = 0;
  right = 0;
  wheelLeft = 0;
  wheelRight = 0;
  time = 0;
  state: 'idle' | 'running' | 'paused' | 'done' | 'error' | 'stopped' = 'idle';
  message = '';
  history: Record[] = [];
  program: Command[] = [];
  index = 0;
  private continuous: number | null = null;
  private entry: Sample | null = null;
  private remaining = 0;
  private stepping = false;
  private sensor = false;
  private stream?: Iterator<Command>;

  get yaw() {
    const degrees = (this.pose.angle - this.origin) * RAD;
    return ((degrees + 180) % 360 + 360) % 360 - 180;
  }
  get active() { return this.state === 'running' || this.state === 'paused' ? this.program[this.index] : undefined; }
  sample(): Sample { return { ...this.pose, yaw: this.yaw, travel: this.travel, time: this.time, left: this.wheelLeft, right: this.wheelRight }; }
  reset() { const upgrade = this.upgrade; this.stream = undefined; Object.assign(this, new Simulator()); this.upgrade = upgrade; }
  start(program: Command[]) {
    this.reset();
    this.execute(program);
  }
  execute(program: Command[]) {
    this.stream = undefined;
    this.program = program;
    this.index = 0;
    this.entry = null;
    this.stepping = false;
    this.message = '';
    this.state = 'running';
    if (!program.length) this.state = 'done';
  }
  executeStream(stream: Iterator<Command>) {
    this.execute([]);
    this.stream = stream;
    const first = stream.next();
    if (!first.done) {
      this.program.push(first.value);
      this.state = 'running';
    }
  }
  pause() {
    if (this.state === 'running') { this.state = 'paused'; this.left = this.right = 0; }
    else if (this.state === 'paused') { this.stepping = false; this.state = 'running'; }
  }
  step() {
    if (this.state === 'running' || this.state === 'paused') {
      this.stepping = true;
      this.state = 'running';
    }
  }
  stop() { this.state = 'stopped'; this.continuous = null; this.left = this.right = 0; }
  private fail(message: string) { this.stop(); this.state = 'error'; this.message = message; }
  private velocities(steering: number, direction = 1) {
    const speed = 2 * this.circumference * this.speed / 100 * direction;
    return [speed * (1 - 2 * Math.max(0, -steering) / 100), speed * (1 - 2 * Math.max(0, steering) / 100)];
  }
  private integrate(dt: number, steering: number | null, direction = 1) {
    [this.left, this.right] = steering === null ? [0, 0] : this.velocities(steering, direction);
    const distance = (this.left + this.right) * dt / 2;
    const turn = (this.left - this.right) * dt / TRACK;
    const next = this.pose.angle + turn;
    if (Math.abs(turn) > EPS) {
      this.pose.x += distance / turn * (Math.cos(this.pose.angle) - Math.cos(next));
      this.pose.z -= distance / turn * (Math.sin(next) - Math.sin(this.pose.angle));
    } else {
      this.pose.x += Math.sin(this.pose.angle) * distance;
      this.pose.z -= Math.cos(this.pose.angle) * distance;
    }
    this.pose.angle = next;
    if (this.upgrade) this.moveCrate(distance > 0);
    this.travel += Math.abs(distance);
    this.wheelLeft += this.left * dt / this.circumference;
    this.wheelRight += this.right * dt / this.circumference;
    this.time += dt;
  }
  private moveCrate(push = false) {
    const x = this.pose.x + Math.sin(this.pose.angle) * 10;
    const z = this.pose.z - Math.cos(this.pose.angle) * 10;
    if (this.carrying || (push && Math.hypot(this.crate.x - x, this.crate.z - z) < 4)) {
      this.crate.x = x;
      this.crate.z = z;
    }
    this.crate.y = this.carrying ? this.arm * 8 : 0;
  }
  private check(condition: Condition) {
    const read = (reading: Reading) => reading.kind === 'yaw' ? this.yaw : reading.value;
    const a = read(condition.left), b = read(condition.right);
    return condition.op === 'gt' ? a > b : condition.op === 'lt' ? a < b : Math.abs(a - b) <= EPS;
  }
  private finish(command: Command) {
    this.history.push({ command, before: this.entry!, after: this.sample(), sensor: this.sensor });
    this.entry = null;
    this.index++;
    const next = this.stream?.next();
    if (next && !next.done) this.program.push(next.value);
    else this.stream = undefined;
    if (this.index === this.program.length) {
      if (this.continuous !== null && this.speed > 0) {
        this.fail(this.continuous ? 'Your robot is still turning. How could you tell it when to stop?' : 'Your robot is still moving. How could you tell it when to stop?');
      } else {
        this.state = 'done';
        this.left = this.right = 0;
      }
    } else if (this.stepping) {
      this.stepping = false;
      this.pause();
    }
  }
  tick(dt: number) {
    if (this.state !== 'running' || !(dt > 0)) return;
    const command = this.program[this.index];
    if (!command) return;
    if (!this.entry) {
      this.entry = this.sample();
      this.sensor = false;
      switch (command.kind) {
        case 'unfinished': this.fail(command.message); return;
        case 'ports': this.ports = command.value; break;
        case 'speed': this.speed = command.value; break;
        case 'calibrate': this.circumference = command.value; break;
        case 'zero': this.origin = this.pose.angle; break;
        case 'drive': this.continuous = command.value; break;
        case 'stop': this.continuous = null; this.left = this.right = 0; break;
        case 'wait': this.remaining = command.value; break;
        case 'toolSpeed': this.toolSpeed = command.value; break;
        case 'beep': this.remaining = command.seconds; break;
        case 'toolMove': {
          if (!this.toolSpeed && command.amount) { this.fail('Set the tool motor speed above zero.'); return; }
          this.remaining = command.unit === 'seconds' ? command.amount * this.toolSpeed * 3.6 : command.amount;
          break;
        }
        case 'until': this.sensor = command.condition.left.kind === 'yaw' || command.condition.right.kind === 'yaw'; break;
        case 'move': {
          this.continuous = null;
          this.remaining = command.amount * (command.unit === 'rot' ? this.circumference : 1);
          if (this.remaining > 0 && this.speed === 0) { this.fail('The movement speed is 0%. Try a speed above zero.'); return; }
          break;
        }
      }
    }
    const driveRequested = command.kind === 'move' || this.continuous !== null;
    if (driveRequested && this.ports !== 'A+E') { this.fail('The selected ports do not match the connected drive motors. Inspect the robot.'); return; }
    if (this.time > 240) { this.fail('The run reached the four-minute safety limit. Check the distances and waits.'); return; }
    if (command.kind === 'move') {
      const rate = Math.max(...this.velocities(command.steering).map(Math.abs));
      if (this.remaining > EPS) {
        const used = Math.min(dt, this.remaining / rate);
        this.integrate(used, command.steering, command.direction);
        this.remaining -= used * rate;
      }
      if (this.remaining > EPS) return;
      this.left = this.right = 0;
    } else if (command.kind === 'toolMove') {
      const angle = Math.min(this.remaining, dt * this.toolSpeed * 3.6);
      if (angle > EPS) {
        this.shaft += angle * command.direction;
        const previous = this.arm;
        this.arm = Math.max(0, Math.min(1, this.arm - angle * command.direction / 360));
        const x = this.pose.x + Math.sin(this.pose.angle) * 10, z = this.pose.z - Math.cos(this.pose.angle) * 10;
        if (this.upgrade && !this.carrying && this.arm > previous && Math.hypot(this.crate.x - x, this.crate.z - z) < 4) this.carrying = true;
        if (this.arm === 0) this.carrying = false;
        this.moveCrate();
        this.time += angle / (this.toolSpeed * 3.6);
        this.remaining -= angle;
      }
      if (this.remaining > EPS) return;
    } else if (command.kind === 'wait' || command.kind === 'beep') {
      const used = Math.min(dt, this.remaining);
      this.integrate(used, this.continuous);
      this.remaining -= used;
      if (this.remaining > EPS) return;
    } else if (command.kind === 'until') {
      if (!this.check(command.condition)) {
        const { left, right, op } = command.condition;
        const yawFirst = left.kind === 'yaw' && right.kind === 'number';
        const target = yawFirst ? right.value : right.kind === 'yaw' && left.kind === 'number' ? left.value : undefined;
        const [l, r] = this.continuous === null ? [0, 0] : this.velocities(this.continuous);
        const rate = (l - r) * RAD / TRACK;
        if (target !== undefined && rate) {
          const higher = (op === 'gt') === yawFirst;
          const away = op !== 'eq' && (rate > 0) !== higher;
          const outsideRange = target < -180 || target >= 180 || (op !== 'eq' && !higher && target === -180);
          // A turn away from a strict threshold could appear to succeed when the sensor wraps.
          if (away || outsideRange) {
            this.fail('Your robot is turning away from the target angle. Check your steering direction and comparison.');
            return;
          }
          if (op === 'eq') {
            // Resolve the crossing within this physics tick so an exact target cannot be skipped.
            let delta = target - this.yaw;
            if (delta * rate < 0) delta += Math.sign(rate) * 360;
            if (delta / rate <= dt) {
              this.integrate(delta / rate, this.continuous);
              this.finish(command);
              return;
            }
          }
        }
        if (this.time - this.entry.time >= 15) {
          this.fail(rate && target !== undefined ? 'Your robot is turning away from the target angle. Check your steering direction and comparison.' : 'The condition never became true. What could change the sensor reading while the program waits?');
          return;
        }
        this.integrate(dt, this.continuous);
        if (!this.check(command.condition)) return;
      }
    }
    this.finish(command);
  }
}
