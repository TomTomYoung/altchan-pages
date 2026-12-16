// Generated from docs/charge-theory-v2.md by tools/build_charge_theory.mjs.
"use strict";

class ChargeLauncher {
  constructor({ fillSeconds = 2, minSpeed = 8, maxSpeed = 18 } = {}) {
    if (!Number.isFinite(fillSeconds) || fillSeconds <= 0 ||
        !Number.isFinite(minSpeed) || minSpeed < 0 ||
        !Number.isFinite(maxSpeed) || maxSpeed < minSpeed) {
      throw new RangeError("Invalid launcher parameters");
    }
    this.fillSeconds = fillSeconds;
    this.minSpeed = minSpeed;
    this.maxSpeed = maxSpeed;
    this.mode = "idle";
    this.charge = 0;
  }

  press() {
    if (this.mode === "charging") return false;
    this.mode = "charging";
    this.charge = 0;
    return true;
  }

  step(dt) {
    if (!Number.isFinite(dt) || dt < 0) {
      throw new RangeError("dt must be finite, nonnegative seconds");
    }
    if (this.mode === "charging") {
      this.charge = Math.min(1, this.charge + dt / this.fillSeconds);
    }
    return this.snapshot();
  }

  release() {
    if (this.mode !== "charging") return null;
    const charge = this.charge;
    const shot = {
      charge,
      speed: this.minSpeed + (this.maxSpeed - this.minSpeed) * charge
    };
    this.mode = "idle";
    this.charge = 0;
    return shot;
  }

  cancel() {
    this.mode = "idle";
    this.charge = 0;
  }

  snapshot() {
    return { mode: this.mode, charge: this.charge, gauge: this.charge };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ChargeLauncher };
}
