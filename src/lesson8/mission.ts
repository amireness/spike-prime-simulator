import { Simulator } from '../simulator.ts';
import type { Command } from '../simulator.ts';

export const field = {
  gate: 15,
  markers: [
    { x: -12, z: 6 },
    { x: 12, z: -3 },
  ],
  crates: [-16, -3, 3, 16].map((x) => ({ x, z: -12 })),
  zone: { z: -29, depth: 5, width: 10 },
};

/** Track contact at the simulated blade tip, ten cm ahead of the axle.
 * The center pair fits the blade. Crates slide only while pushed forward.
 */
export class RescueRun {
  sim = new Simulator();
  crates = field.crates.map((p) => ({ ...p, moved: false }));
  markers = field.markers.map(() => ({ hit: false, passed: false }));
  open = false;
  collision = false;
  ticks = 0;

  /** Start a fresh field for a compiled program. Omit it for the briefing. */
  constructor(program?: Iterator<Command>) {
    this.sim.upgrade = true;
    if (program) this.sim.executeStream(program);
  }

  /** Advance to an absolute playback tick so a late viewer can catch up. */
  advance(target: number) {
    const s = this.sim;
    while (this.ticks < target && s.state === 'running') {
      const before = s.pose.z,
        arm = s.arm;
      s.tick(1 / 60);
      this.ticks++;
      const { x, z, angle } = s.pose;
      const tip = { x: x + 10 * Math.sin(angle), z: z - 10 * Math.cos(angle) };
      // A quarter turn can land a few floating-point units below 0.25.
      if (
        !this.open &&
        Math.abs(tip.x) <= 4 &&
        Math.abs(tip.z - field.gate) <= 1 &&
        arm < 0.25 - 1e-8 &&
        s.arm >= 0.25 - 1e-8
      )
        this.open = true;
      // A closed barrier ends the attempt. Driving through it cannot earn crate credit.
      if (!this.open && tip.z < field.gate - 1) {
        this.collision = true;
        s.stop();
      }
      field.markers.forEach((p, i) => {
        const marker = this.markers[i];
        if (Math.hypot(x - p.x, z - p.z) <= 9 || Math.hypot(tip.x - p.x, tip.z - p.z) <= 7)
          marker.hit = true;
        if (this.open && before >= p.z && z < p.z && Math.abs(x - p.x) <= 22) marker.passed = true;
      });
      for (const crate of this.crates) {
        if (
          this.open &&
          tip.z < crate.z &&
          crate.z - tip.z <= 2 &&
          Math.abs(crate.x - tip.x) <= 5 &&
          z < before
        ) {
          crate.z = tip.z;
          crate.moved = true;
        }
      }
      if (this.ticks >= 15000 && s.state === 'running') s.stop();
    }
  }

  /** Return measured facts only. A crate must still be in the zone at the end. */
  observations() {
    const zone = field.zone;
    return {
      open: this.open,
      collision: this.collision,
      markers: this.markers,
      collected: this.crates.filter((c) => c.moved).length,
      delivered: this.crates.filter(
        (c) => c.moved && Math.abs(c.z - zone.z) <= zone.depth && Math.abs(c.x) <= zone.width,
      ).length,
      finished: this.sim.state === 'done',
      seconds: this.sim.time,
      error: this.sim.message,
    };
  }
}

/** Score observations without access to the program, room or display. */
export function evaluate(o: ReturnType<RescueRun['observations']>) {
  const clean = o.markers.some((m) => m.passed && !m.hit);
  const goals = [o.open, clean, o.collected >= 2, o.delivered >= 2 && o.finished];
  const success = goals.every(Boolean);
  const feedback =
    o.error ||
    (o.collision
      ? 'The blade hit the locked gate. Lift the latch before moving.'
      : !o.open
        ? 'At the start, raise motor D counterclockwise by 90°.'
        : !clean
          ? 'Drive down the middle past a marker. Leave room for the wheels.'
          : o.collected < 2
            ? 'Keep the blade centered. Reach crates 2 and 3.'
            : !o.finished
              ? 'Finish the program with a safe stop.'
              : !success
                ? 'Stop with the blade inside Delivery. Aim for 44 cm total from start.'
                : 'Rescue complete! Can one speed change save time?');
  return { goals, success, feedback, seconds: o.seconds };
}

/** Keep only the comparison times and most recent result for reconnecting clients. */
export function summarize(run: RescueRun, prior?: { seconds: number; best?: number }) {
  const result = evaluate(run.observations());
  const record = result.success && (prior?.best === undefined || result.seconds < prior.best);
  return { ...result, previous: prior?.seconds, best: record ? result.seconds : prior?.best, record };
}
