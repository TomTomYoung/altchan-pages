"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { ChargeLauncher } = require("../assets/charge-launcher-v2.js");

function near(actual, expected, label) {
  const tolerance = 1e-12 * Math.max(1, Math.abs(expected));
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected}, received ${actual}`
  );
}

function fireAfter(parts) {
  const launcher = new ChargeLauncher();
  launcher.press();
  for (const dt of parts) launcher.step(dt);
  return launcher.release();
}

test("同じ保持時間を異なる更新間隔に分けても、未満量・満量の出力が一致する", () => {
  const cases = [
    {
      expected: { charge: 0.5, speed: 13 },
      partitions: [[1], Array(10).fill(0.1), [0.07, 0.23, 0.11, 0.49, 0.1]]
    },
    {
      expected: { charge: 1, speed: 18 },
      partitions: [[2], Array(10).fill(0.2), [0.15, 0.5, 0.05, 1.3]]
    }
  ];
  for (const { expected, partitions } of cases) {
    for (const parts of partitions) {
      const shot = fireAfter(parts);
      assert.notEqual(shot, null);
      near(shot.charge, expected.charge, "charge");
      near(shot.speed, expected.speed, "speed");
    }
  }
});

test("保持中の重複押下は蓄積量とモードを初期化しない", () => {
  const launcher = new ChargeLauncher();
  assert.equal(launcher.press(), true);
  launcher.step(0.5);
  const beforeRepeat = launcher.snapshot();
  assert.equal(launcher.press(), false);
  assert.deepEqual(launcher.snapshot(), beforeRepeat);
  launcher.step(0.5);
  assert.deepEqual(launcher.release(), { charge: 0.5, speed: 13 });
});

test("解放は消費前の量で一度だけ発射し、次の溜めへ残量を持ち越さない", () => {
  const launcher = new ChargeLauncher();
  assert.equal(launcher.release(), null);
  launcher.press();
  launcher.step(1);
  assert.deepEqual(launcher.release(), { charge: 0.5, speed: 13 });
  assert.deepEqual(launcher.snapshot(), { mode: "idle", charge: 0, gauge: 0 });
  assert.equal(launcher.release(), null);
  launcher.press();
  launcher.step(0.5);
  assert.deepEqual(launcher.release(), { charge: 0.25, speed: 10.5 });
});

test("取消後に届く解放は発射せず、次の新しい押下はゼロから始まる", () => {
  const launcher = new ChargeLauncher();
  launcher.press();
  launcher.step(0.75);
  launcher.cancel();
  assert.deepEqual(launcher.snapshot(), { mode: "idle", charge: 0, gauge: 0 });
  assert.equal(launcher.release(), null);
  launcher.cancel();
  assert.equal(launcher.release(), null);
  assert.equal(launcher.press(), true);
  launcher.step(1);
  assert.deepEqual(launcher.release(), { charge: 0.5, speed: 13 });
});

test("待機中は時間を進めても蓄積せず、ゼロ時間の短押しには基礎出力を与える", () => {
  const launcher = new ChargeLauncher();
  const initial = launcher.snapshot();
  assert.deepEqual(launcher.step(100), initial);
  assert.deepEqual(launcher.step(0), initial);
  launcher.press();
  const beforeZeroStep = launcher.snapshot();
  assert.deepEqual(launcher.step(0), beforeZeroStep);
  assert.deepEqual(launcher.release(), { charge: 0, speed: 8 });
});

test("極端に長い有限時間でも満量を超えず、保持を続けても最大出力が変わらない", () => {
  const launcher = new ChargeLauncher();
  launcher.press();
  launcher.step(1);
  assert.deepEqual(launcher.step(Number.MAX_VALUE), {
    mode: "charging", charge: 1, gauge: 1
  });
  assert.deepEqual(launcher.step(1000), {
    mode: "charging", charge: 1, gauge: 1
  });
  assert.deepEqual(launcher.release(), { charge: 1, speed: 18 });
});

test("不正な時間幅は待機中・蓄積中とも状態を変更する前に拒否する", () => {
  const invalidTimes = [-0.01, NaN, Infinity, -Infinity, undefined, null, "0.5"];
  for (const charging of [false, true]) {
    const launcher = new ChargeLauncher();
    if (charging) {
      launcher.press();
      launcher.step(0.5);
    }
    const before = launcher.snapshot();
    for (const dt of invalidTimes) {
      assert.throws(() => launcher.step(dt), RangeError);
      assert.deepEqual(launcher.snapshot(), before);
    }
    if (charging) {
      launcher.step(0.5);
      assert.deepEqual(launcher.release(), { charge: 0.5, speed: 13 });
    }
  }
});

test("無効な設定値は構築時に拒否し、有効なゼロ速度設定は扱える", () => {
  const invalidOptions = [
    { fillSeconds: 0 },
    { fillSeconds: -1 },
    { fillSeconds: NaN },
    { fillSeconds: Infinity },
    { fillSeconds: "2" },
    { minSpeed: -1 },
    { minSpeed: NaN },
    { maxSpeed: NaN },
    { maxSpeed: Infinity },
    { minSpeed: 10, maxSpeed: 9 }
  ];
  for (const options of invalidOptions) {
    assert.throws(() => new ChargeLauncher(options), RangeError);
  }
  const launcher = new ChargeLauncher({ fillSeconds: 1, minSpeed: 0, maxSpeed: 0 });
  launcher.press();
  launcher.step(0.5);
  assert.deepEqual(launcher.release(), { charge: 0.5, speed: 0 });
});
