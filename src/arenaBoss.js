// =====================================================================
//  斗兽场里大首领的招式
//  · 用的是跑道里对玩家放的同一套招数（伤害系数和 enemy.js 里一样，按首领基础伤害 def.dmg 算）
//  · 区别：没有红圈预警 / 警报音，前摇缩短一半，招式之间的间隔也更短
//  · Hazards：斗兽场用的小型弹幕 / 落物 / 地面区域系统，只伤害放招一方的敌人
// =====================================================================
import * as THREE from 'three';
import { ENEMIES } from './data.js';
import { clamp } from './util.js';

const FAST = 0.5;                          // 前摇倍率（跑道里是 1）
const POUNCE_BITE = 45, POUNCE_ORB = 15;   // 剧毒蛛后「毒牙扑杀」：三口 45 + 一颗毒球 15 = 150
const WEB_DMG = 37;                        // 剧毒蛛后「蛛网陷阱」：斗兽场里每个目标这一招吃 37（三团蛛网只算一次）
const SCYTHE_DMG = 135;                    // 螳螂王「十字斩」：斗兽场专属伤害 135
export const BOSS_REST = [2.0, 3.2];       // 两招之间的间隔（秒）
const _v = new THREE.Vector3();
const orbGeo = new THREE.SphereGeometry(1, 10, 8);
const wallGeo = new THREE.BoxGeometry(1, 1, 1);
const zoneGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------------
//  弹幕 / 落物 / 地面区域
// ---------------------------------------------------------------------
export class Hazards {
  constructor(arena) {
    this.A = arena;
    this.scene = arena.scene;
    this.shots = [];
    this.drops = [];
    this.zones = [];
  }

  foesOf(owner) { return this.A.teams[owner.team === 'A' ? 'B' : 'A']; }

  /**
   * 直线飞行的弹丸；wall > 0 时是一整排横推的墙（半宽 = wall），穿透、每个目标只打一次。
   * group：同一波弹丸共用的命中表，同一个目标这一波最多只吃一颗（扎堆生成的环形弹幕不会全打在同一个人身上）
   */
  shot(owner, { x, z, y = 1.4, angle, speed = 16, dmg, r = 0.7, life = 3, color = 0xffffff, o = {}, wall = 0, group = null }) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: wall ? 0.7 : 0.95 });
    const m = new THREE.Mesh(wall ? wallGeo : orbGeo, mat);
    if (wall) { m.scale.set(wall * 2, 1.8, 0.9); m.rotation.y = angle; } else m.scale.setScalar(r);
    m.position.set(x, y, z);
    this.scene.add(m);
    this.shots.push({ owner, m, dx: Math.sin(angle), dz: Math.cos(angle), speed, dmg, r, life, o, wall, hit: group || new Set() });
  }

  /** 从天上砸下来的东西（陨石 / 冰锥 / 蛛网团），落地时调用 fn */
  drop(x, z, delay, color, size, fn) {
    const m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    m.scale.setScalar(size);
    m.position.set(x, 24, z);
    m.visible = false;
    this.scene.add(m);
    this.drops.push({ m, x, z, t: 0, delay, fall: Math.min(0.7, delay), fn });
  }

  /** 延时触发（不画东西） */
  later(delay, fn) { this.drops.push({ m: null, t: 0, delay, fall: 0, fn }); }

  /** 持续地面区域：dps = 每秒伤害；pull 往中心吸；core 只有中心这么大一圈掉血 */
  zone(owner, { x, z, r, life, dps = 0, poison = 0, burn = 0, slow = 0, pull = 0, core = 0, color }) {
    const m = new THREE.Mesh(zoneGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false }));
    m.position.set(x, 0.36, z);
    m.scale.setScalar(r);
    this.scene.add(m);
    this.zones.push({ owner, m, x, z, r, life, t: 0, dps, poison, burn, slow, pull, core, tick: 0.25 });
  }

  update(dt) {
    const A = this.A;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.life -= dt;
      s.m.position.x += s.dx * s.speed * dt;
      s.m.position.z += s.dz * s.speed * dt;
      const px = s.m.position.x, pz = s.m.position.z;
      let gone = s.life <= 0 || Math.hypot(px, pz) > A.R - 1.5;
      if (!gone) {
        for (const f of this.foesOf(s.owner)) {
          if (f.dead || f.hidden || s.hit.has(f)) continue;
          const rx = f.pos.x - px, rz = f.pos.z - pz;
          let hit;
          if (s.wall) {
            const along = Math.abs(rx * s.dx + rz * s.dz), side = Math.abs(rx * s.dz - rz * s.dx);
            hit = along < 0.8 + f.radius * 0.5 && side < s.wall;
          } else hit = Math.hypot(rx, rz) < s.r + f.radius * 0.7;
          if (!hit) continue;
          s.hit.add(f);
          f.takeHit(s.dmg, s.owner.dead ? null : s.owner, { knock: 3, ...s.o, from2: { x: px, z: pz } });
          A.fx.burst({ x: px, y: 1.2, z: pz }, { n: 6, speed: 4, up: 3, life: 0.35, color: s.m.material.color.getHex() });
          if (!s.wall) { gone = true; break; }
        }
      }
      if (gone) { this.scene.remove(s.m); s.m.material.dispose(); this.shots.splice(i, 1); }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.t += dt;
      if (d.m) {
        const k = (d.t - (d.delay - d.fall)) / Math.max(0.01, d.fall);
        d.m.visible = k > 0;
        if (k > 0) d.m.position.y = 0.4 + 24 * (1 - clamp(k, 0, 1)) ** 1.6;
      }
      if (d.t >= d.delay) {
        if (d.m) { this.scene.remove(d.m); d.m.material.dispose(); }
        this.drops.splice(i, 1);
        d.fn();
      }
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t += dt;
      const fade = Math.min(1, z.t * 4) * Math.min(1, (z.life - z.t) * 2);
      z.m.material.opacity = 0.34 * fade;
      z.m.rotation.y += dt * (z.pull ? 1.6 : 0.2);
      z.tick -= dt;
      const tick = z.tick <= 0;
      if (tick) z.tick = 0.5;
      for (const f of this.foesOf(z.owner)) {
        if (f.dead || f.hidden) continue;
        const dx = z.x - f.pos.x, dz = z.z - f.pos.z, d = Math.hypot(dx, dz);
        if (d > z.r + f.radius * 0.4) continue;
        if (z.pull && d > 0.3) { f.pos.x += (dx / d) * z.pull * dt; f.pos.z += (dz / d) * z.pull * dt; }
        if (z.slow) f.slow = Math.max(f.slow, 0.6);
        if (tick && z.dps && (!z.core || d < z.core + f.radius * 0.4)) {
          f.takeHit(z.dps * 0.5, z.owner.dead ? null : z.owner, { poison: z.poison, burn: z.burn, quiet: true });
        }
      }
      if (z.t >= z.life) { this.scene.remove(z.m); z.m.material.dispose(); this.zones.splice(i, 1); }
    }
  }

  dispose() {
    for (const s of this.shots) { this.scene.remove(s.m); s.m.material.dispose(); }
    for (const d of this.drops) if (d.m) { this.scene.remove(d.m); d.m.material.dispose(); }
    for (const z of this.zones) { this.scene.remove(z.m); z.m.material.dispose(); }
    this.shots.length = this.drops.length = this.zones.length = 0;
  }
}

// ---------------------------------------------------------------------
//  每一招的「每秒伤害」（斗兽场首领卡片上显示）
//  = 一个目标吃满这一招的伤害 ÷ 这些伤害打出来花的时间（不到 1 秒按 1 秒算）
//  数字和下面 runMove 里的系数一一对应；召唤按一整批小怪的每秒伤害合计
// ---------------------------------------------------------------------
function summonWave(def) {
  return Array.from({ length: def.summonCount ?? 2 }, (_, i) => def.summon[i % def.summon.length]);
}
function summonDps(B, def) {
  return summonWave(def).reduce((sum, id) => sum + ENEMIES[id].dmg / (ENEMIES[id].atkCd || 1.5), 0);
}
const MOVE_DPS = {
  brood: summonDps,
  summon: summonDps,
  slam: (B) => B * 1.2,
  frostSlam: (B) => B * (1.25 + 0.4),             // 震地 + 一根冰刺
  volley: (B) => B * 0.5 * 3,                     // 三波扇形弹幕，每波最多中一颗
  barrage: (B) => B * 0.45 * 9,                   // 9 发连射，0.8 秒打完
  burrow: (B) => B * 1.4,
  quicksand: (B) => B * 0.3,                      // 流沙中心每秒
  chargeBite: () => 20,
  tripleBreath: (B) => B * 0.2 / 0.06,            // 吐息每 0.06 秒一发
  bog: (B) => B * (0.5 + 0.14),                   // 落地一下 + 毒沼每秒
  mistOrbs: (B) => (B * 0.4 * 10) / 1.08,         // 10 颗毒弹，1.08 秒打完
  meteor: (B) => B * (1.0 + 0.14),                // 陨石砸中 + 灼地每秒
  lavaCharge: (B) => B * 1.3,
  eruption: (B) => B * 1.1,
  spiral: (B) => B * 0.4 * 1.5,                   // 螺旋弹幕大约每秒扫中 1.5 发
  voidLance: (B) => B * 1.15,
  scythe: () => SCYTHE_DMG,
  sweep: (B, def) => B * 1.1 + def.arenaBonus,
  blink: (B, def) => B * 1.4 + def.arenaBonus,
  web: () => WEB_DMG,
  pounce: () => POUNCE_BITE * 3 + POUNCE_ORB,     // 三口 + 一颗毒球，不到 1 秒全部打完
  claw: (B, def) => B / def.clawCd,               // 泰坦之王的普通攻击：45 × 每秒 0.9 下
  tailSwipe: (B, def) => def.tailDmg,
  gatling: (B) => (B * 0.5 * 8) / 1.05,           // 密室机甲：8 发炮弹，每发 10，1.05 秒打完
  mechPunch: (B) => B * 1.0,
  mechBolt: (B) => B * 1.0,
};
export function moveDps(def, name) {
  const fn = MOVE_DPS[name];
  return fn ? Math.round(fn(def.dmg, def)) : null;
}

// ---------------------------------------------------------------------
//  招式
// ---------------------------------------------------------------------
function aimAt(f) {
  const tg = f.target && !f.target.dead ? f.target : null;
  const p = tg ? { x: tg.pos.x, z: tg.pos.z } : { x: f.pos.x + Math.sin(f.heading) * 8, z: f.pos.z + Math.cos(f.heading) * 8 };
  return { tg, p, ang: Math.atan2(p.x - f.pos.x, p.z - f.pos.z) };
}

function near(p, r) {
  const a = Math.random() * Math.PI * 2, d = rand(r * 0.4, r);
  return { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d };
}

/** 招式开始：返回招式状态 M（M.t / M.dur 驱动模型的出招动画） */
export function startMove(f, name) {
  const def = f.info.def;
  const { tg, p, ang } = aimAt(f);
  f.heading = ang;
  const M = { name, anim: (def.anim && def.anim[name]) || name, t: 0, dur: 1.2, B: def.dmg, tg, p, ang, n: 0, acc: 0, done: {} };
  switch (name) {
    case 'frostSlam':
    case 'slam': M.windup = 1.15 * FAST; M.dur = M.windup + 0.5; M.spots = [p, near(p, 7)]; break;
    case 'volley': M.dur = 1.3; M.shots = 3; break;
    case 'barrage': M.shots = 9; M.dur = 0.3 + M.shots * 0.1 + 0.3; break;
    case 'summon':
    case 'brood': M.dur = 1.2; break;
    case 'lavaCharge':
    case 'charge':
      M.aim = 0.55 * FAST; M.dur = M.aim + 1.4; M.speed = 32; M.dist = 0;
      M.max = tg ? Math.hypot(p.x - f.pos.x, p.z - f.pos.z) + 6 : 14;
      break;
    case 'burrow': M.dur = 2.2; break;
    case 'tripleBreath':
    case 'breath': M.windup = 0.8 * FAST; M.dur = M.windup + 1.5; break;
    case 'meteor': {
      M.list = [];
      for (let i = 0; i < 7; i++) M.list.push({ ...(i === 0 ? p : near(p, 9)), t: 0.2 + i * 0.1 });
      M.dur = 0.2 + 7 * 0.1 + 0.9;
      break;
    }
    case 'scythe': M.windup = 0.95 * FAST; M.dur = M.windup + 0.5; break;
    case 'sweep': M.windup = 0.75 * FAST; M.dur = M.windup + 0.6; break;
    case 'blink': M.vanish = 0.3; M.windup = M.vanish + 0.75 * FAST; M.dur = M.windup + 0.6; break;
    case 'web':
    case 'bog': M.dur = 1.3; break;
    case 'pounce': M.windup = 0.75 * FAST; M.dur = M.windup + 0.7; M.sx = f.pos.x; M.sz = f.pos.z; M.group = new Set(); break;
    case 'quicksand': M.dur = 1.0; break;
    case 'tailSwipe': M.windup = 0.95 * FAST; M.dur = M.windup + 0.9; M.hitT = 0.6 * M.dur + 0.05; break;
    case 'chargeBite': M.windup = 1.3 * FAST; M.lunge = 0.25; M.dur = M.windup + M.lunge + 0.5; M.sx = f.pos.x; M.sz = f.pos.z; break;
    case 'icicles': M.dur = 1.15 * FAST + 0.6; break;
    case 'voidLance': M.dur = 1.0 * FAST + 1.0 + 0.6; break;
    case 'iceWall': M.dur = 0.4 + 2 * 0.6 + 0.4; break;
    case 'mistOrbs': M.shots = 10; M.dur = 0.3 + M.shots * 0.12 + 0.3; break;
    case 'eruption': M.dur = 0.3 + 5 * 0.15 + 0.6; break;
    case 'spiral': M.dur = 2.3; M.rot = rand(0, Math.PI * 2); break;
    case 'gatling': M.shots = 8; M.gap = 0.15; M.start = 0.55 * FAST; M.dur = M.start + M.shots * M.gap + 0.3; break;
    case 'mechPunch': M.windup = 0.95 * FAST; M.dur = M.windup + 0.6; break;
    case 'mechBolt': M.windup = 1.0 * FAST; M.dur = M.windup + 0.5; M.spots = [p, near(p, 6), near(p, 6)]; M.zapped = new Set(); break;
    default: M.name = 'slam'; M.anim = 'slam'; M.windup = 1.15 * FAST; M.dur = M.windup + 0.5; M.spots = [p];
  }
  return M;
}

/** 推进招式；返回 true = 结束 */
export function runMove(f, M, dt) {
  const A = f.arena, H = A.haz, B = M.B;
  const col = f.info.def.projColor || 0xffc04a;
  const once = (k) => (M.done[k] ? false : (M.done[k] = true));
  M.t += dt;
  const t = M.t;
  // 跟踪目标（目标还活着就跟着它转）
  const live = M.tg && !M.tg.dead && !M.tg.hidden ? M.tg : null;
  const mouth = () => ({ x: f.pos.x + Math.sin(f.heading) * f.radius * 0.9, z: f.pos.z + Math.cos(f.heading) * f.radius * 0.9 });
  const faceTg = () => { if (live) f.heading = Math.atan2(live.pos.x - f.pos.x, live.pos.z - f.pos.z); };
  const hitRing = (p, r, dmg, o, c = col) => {
    A.fx.ring(p, r, 0.5, c);
    A.fx.burst({ x: p.x, y: 0.6, z: p.z }, { n: 22, speed: 8, up: 5, color: c });
    A.aoe(f, p, r, dmg, { big: true, ...o }, null);
  };

  switch (M.name) {
    case 'frostSlam':
    case 'slam': {
      faceTg();
      if (t >= M.windup && once('hit')) {
        const frost = M.name === 'frostSlam';
        for (const s of M.spots) {
          hitRing(s, 4.3, B * (frost ? 1.25 : 1.2), { knock: 10, slow: frost ? 2.5 : 0 }, frost ? 0x9ae0ff : 0xffd0a0);
          const grp = new Set();
          if (frost) for (let i = 0; i < 8; i++) H.shot(f, { x: s.x, z: s.z, y: 1.3, angle: (i / 8) * Math.PI * 2, speed: 12, dmg: B * 0.4, life: 1.6, color: 0xbfeaff, o: { slow: 1.5 }, group: grp });
        }
        A.shake(0.5);
      }
      break;
    }
    case 'volley': {
      faceTg();
      while (M.n < M.shots && t >= 0.25 + M.n * 0.3) {
        const n = 12, base = f.heading, spread = THREE.MathUtils.degToRad(120), off = (M.n % 2) * 0.5;
        const m = mouth();
        for (let i = 0; i < n; i++) H.shot(f, { x: m.x, z: m.z, y: 1.5, angle: base + ((i + off) / n - 0.5) * spread, speed: 15.5, dmg: B * 0.5, life: 3, color: col });
        A.fx.ring(f.pos, f.radius + 4, 0.3, col);
        M.n++;
      }
      break;
    }
    case 'barrage':
    case 'mistOrbs': {
      faceTg();
      const mist = M.name === 'mistOrbs';
      const gap = mist ? 0.12 : 0.1;
      while (M.n < M.shots && t >= 0.3 + M.n * gap) {
        const m = mouth();
        const tp = live ? { x: live.pos.x + live.vel.x * 0.15, z: live.pos.z + live.vel.z * 0.15 } : M.p;
        const a = Math.atan2(tp.x - m.x, tp.z - m.z) + rand(-0.05, 0.05);
        H.shot(f, mist
          ? { x: m.x, z: m.z, angle: a, speed: 18, dmg: B * 0.4, r: 0.75, life: 3, color: 0x9aff7a, o: { poison: 2.5, dps: B * 0.15 } }
          : { x: m.x, z: m.z, angle: a, speed: 26, dmg: B * 0.45, r: 0.6, life: 2.5, color: col });
        M.n++;
      }
      break;
    }
    case 'summon':
    case 'brood': {
      if (t >= 0.45 && once('sum')) {
        const list = summonWave(f.info.def);
        A.fx.pillar(f.pos, f.radius, 14, 1.2, col);
        const n = list.length;
        const step = n > 4 ? (Math.PI * 1.5) / (n - 1) : 0.9;
        for (let i = 0; i < n; i++) {
          const a = f.heading + (i - (n - 1) / 2) * step;
          A.summon(f, list[i], f.pos.x + Math.sin(a) * (f.radius + 2.5), f.pos.z + Math.cos(a) * (f.radius + 2.5));
        }
      }
      break;
    }
    case 'lavaCharge':
    case 'charge': {
      if (t < M.aim) { faceTg(); break; }
      if (M.dist < M.max) {
        const step = M.speed * dt;
        M.dist += step;
        f.pos.x += Math.sin(f.heading) * step; f.pos.z += Math.cos(f.heading) * step;
        if (Math.hypot(f.pos.x, f.pos.z) > A.R - 4) M.dist = M.max;
        for (const g of H.foesOf(f)) {
          if (g.dead || g.hidden || M.done[g.uid]) continue;
          if (Math.hypot(g.pos.x - f.pos.x, g.pos.z - f.pos.z) < f.radius + g.radius * 0.8 + 0.6) {
            M.done[g.uid] = true;
            g.takeHit(B * 1.3, f, { knock: 16, big: true, burn: M.name === 'lavaCharge' ? 2 : 0, dps: B * 0.3 });
            A.shake(0.3);
          }
        }
        M.acc -= dt;
        if (M.acc <= 0) {
          M.acc = 0.06;
          A.fx.burst({ x: f.pos.x, y: 0.4, z: f.pos.z }, { n: 4, speed: 3, up: 2, life: 0.5, color: M.name === 'lavaCharge' ? 0xff6a1a : 0xd8c090 });
          if (M.name === 'lavaCharge' && (M.fire = (M.fire || 0) + 1) % 4 === 0) H.zone(f, { x: f.pos.x, z: f.pos.z, r: 2.6, life: 2.5, dps: B * 0.14, burn: 1, color: 0xff6a1a });
        }
      } else if (once('stop')) M.dur = Math.min(M.dur, t + 0.35);
      break;
    }
    case 'burrow': {
      // 钻地 → 地下追到目标脚下 → 破土而出
      if (t < 0.4) { f.burrowK = t / 0.4; if (t > 0.25) f.hidden = true; }
      else if (t < 1.4) {
        f.burrowK = 1; f.hidden = true;
        if (live) { f.pos.x += (live.pos.x - f.pos.x) * Math.min(1, dt * 4); f.pos.z += (live.pos.z - f.pos.z) * Math.min(1, dt * 4); }
        if (Math.random() < 0.6) A.fx.burst({ x: f.pos.x, y: 0.3, z: f.pos.z }, { n: 3, speed: 3, up: 3, life: 0.5, color: 0xd8b070 });
      } else {
        if (once('up')) { f.hidden = false; hitRing(f.pos, 5.5, B * 1.4, { knock: 12 }, 0xffd080); A.shake(0.5); }
        f.burrowK = Math.max(0, 1 - (t - 1.4) / 0.3);
      }
      break;
    }
    case 'tripleBreath':
    case 'breath': {
      if (t < M.windup) { faceTg(); break; }
      // 喷射时慢慢跟着目标扫
      if (live) {
        const want = Math.atan2(live.pos.x - f.pos.x, live.pos.z - f.pos.z);
        let d = ((want - f.heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        f.heading += clamp(d, -1.2 * dt, 1.2 * dt);
      }
      M.acc -= dt;
      if (M.acc <= 0 && t < M.dur - 0.2) {
        M.acc = 0.06;
        const m = mouth();
        const triple = M.name === 'tripleBreath';
        const angs = triple ? [-0.5, 0, 0.5] : [0];
        for (const o of angs) {
          H.shot(f, { x: m.x, z: m.z, y: 1.6, angle: f.heading + o + rand(-0.12, 0.12), speed: 28, dmg: B * (triple ? 0.2 : 0.22), r: 0.85, life: 0.7, color: triple ? 0x7aff4a : col,
            o: { knock: 1, poison: triple || f.info.id === 'hydra' ? 2 : 0, dps: B * 0.1 } });
        }
      }
      break;
    }
    case 'meteor': {
      for (const m of M.list) {
        if (m.go || t < m.t - 0.6) continue;
        m.go = true;
        H.drop(m.x, m.z, 0.6, 0xff6020, 1.2, () => {
          hitRing(m, 3.6, B * 1.0, { knock: 8 }, 0xff7a20);
          A.fx.pillar(m, 2, 8, 0.6, 0xff6a1a);
          H.zone(f, { x: m.x, z: m.z, r: 2.6, life: 2.5, dps: B * 0.14, burn: 1, color: 0xff6a1a });
        });
      }
      break;
    }
    case 'scythe': {
      if (t < M.windup) { faceTg(); if (live) M.p = { x: live.pos.x, z: live.pos.z }; break; }
      if (once('cut')) {
        const L = 17, W = 2.8;
        for (const a of [Math.PI / 4, -Math.PI / 4]) {
          const dx = Math.sin(a + M.ang), dz = Math.cos(a + M.ang);
          for (let i = -6; i <= 6; i++) A.fx.burst({ x: M.p.x + dx * i * 1.4, y: 1, z: M.p.z + dz * i * 1.4 }, { n: 2, speed: 2, up: 3, life: 0.45, color: 0xc8ff80 });
          for (const g of H.foesOf(f)) {
            if (g.dead || g.hidden || M.done[g.uid]) continue;
            const rx = g.pos.x - M.p.x, rz = g.pos.z - M.p.z;
            if (Math.abs(rx * dx + rz * dz) < L / 2 && Math.abs(rx * dz - rz * dx) < W / 2 + g.radius * 0.6) {
              M.done[g.uid] = true;
              g.takeHit(MOVE_DPS.scythe(B, f.info.def), f, { knock: 12, big: true });
            }
          }
        }
        A.shake(0.35);
      }
      break;
    }
    case 'sweep':
    case 'iceWall': {
      faceTg();
      const ice = M.name === 'iceWall';
      const waves = ice ? 2 : 1, first = ice ? 0.4 : M.windup, gap = 0.6;
      while (M.n < waves && t >= first + M.n * gap) {
        const m = mouth();
        H.shot(f, { x: m.x, z: m.z, y: 0.9, angle: f.heading, speed: ice ? 17 : 24, dmg: ice ? B : MOVE_DPS.sweep(B, f.info.def), life: 2.6, color: ice ? 0xbfeaff : col, wall: ice ? 9 : 13, o: { knock: 10, big: true } });
        M.n++;
      }
      break;
    }
    case 'blink': {
      if (t < M.vanish) { f.vanish = true; f.hidden = true; break; }
      if (once('appear')) {
        f.vanish = false; f.hidden = false;
        if (live) {
          // 出现在目标身侧（相对首领原来的方向转 90°）
          const side = Math.random() < 0.5 ? -1 : 1, a = Math.atan2(f.pos.x - live.pos.x, f.pos.z - live.pos.z) + side * Math.PI / 2;
          const d = f.radius + live.radius + 1.2;
          f.pos.x = live.pos.x + Math.sin(a) * d;
          f.pos.z = live.pos.z + Math.cos(a) * d;
        }
        A.fx.burst({ x: f.pos.x, y: 1.5, z: f.pos.z }, { n: 30, speed: 7, up: 4, life: 0.5, color: 0xc8ff80 });
      }
      faceTg();
      if (t >= M.windup && once('hit')) {
        const p = mouth();
        hitRing({ x: p.x + Math.sin(f.heading) * 1.5, z: p.z + Math.cos(f.heading) * 1.5 }, 4.2, MOVE_DPS.blink(B, f.info.def), { knock: 14 }, 0xc8ff80);
      }
      break;
    }
    case 'web':
    case 'bog': {
      if (once('lob')) {
        const web = M.name === 'web';
        const spots = [M.p, near(M.p, 6), near(M.p, 6)];
        const caught = new Set();          // 蛛网陷阱：同一个目标这一招只吃一次 37
        for (const s of spots) {
          H.drop(s.x, s.z, 0.35 + 1.0 * FAST, web ? 0xf0f8e8 : 0x6aa83a, 0.9, () => {
            if (web) {
              A.fx.ring(s, 3.2, 0.5, 0xe8f0e0);
              A.fx.burst({ x: s.x, y: 0.6, z: s.z }, { n: 22, speed: 8, up: 5, color: 0xe8f0e0 });
              for (const g of H.foesOf(f)) {
                if (g.dead || g.hidden || caught.has(g) || Math.hypot(g.pos.x - s.x, g.pos.z - s.z) > 3.2 + g.radius * 0.6) continue;
                caught.add(g);
                g.takeHit(WEB_DMG, f, { knock: 3, slow: 2, big: true });
              }
            } else hitRing(s, 3.4, B * 0.5, { knock: 3, poison: 3, dps: B * 0.15 }, 0x7aff4a);
            // 蛛网留在地上只减速、不再掉血；毒沼照旧持续掉血
            H.zone(f, { x: s.x, z: s.z, r: web ? 3.2 : 3.4, life: 4, dps: web ? 0 : B * 0.14, poison: web ? 0 : 2, slow: web, color: web ? 0xe8f0e0 : 0x5a8a2a });
          });
        }
      }
      break;
    }
    case 'pounce': {
      if (t < M.windup) {
        if (live && t < M.windup * 0.4) M.p = { x: live.pos.x, z: live.pos.z };
        const k = t / M.windup, e = k * k * (3 - 2 * k);
        f.pos.x = M.sx + (M.p.x - M.sx) * e; f.pos.z = M.sz + (M.p.z - M.sz) * e;
        f.lift = Math.sin(Math.PI * k) * 7;
        faceTg();
        // 扑在半空时朝目标吐毒球（这一招里同一个目标最多吃一颗）
        while (M.n < 5 && k >= 0.15 + M.n * 0.15) {
          const tp = live ? live.pos : M.p;
          const a = Math.atan2(tp.x - f.pos.x, tp.z - f.pos.z) + (M.n - 2) * 0.12;
          H.shot(f, { x: f.pos.x, z: f.pos.z, y: 1.5 + f.lift, angle: a, speed: 34, dmg: POUNCE_ORB, r: 0.75, life: 1.6, color: 0x9cff3a, group: M.group });
          M.n++;
        }
        break;
      }
      f.lift = 0;
      // 落地连咬三口，每口 45（斗兽场专属数值）；加上扑的时候吐的毒球（一个目标最多吃一颗 15），总共 150
      for (let i = 0; i < 3; i++) {
        if (t >= M.windup + i * 0.2 && once('bite' + i)) {
          hitRing(M.p, 6.8, POUNCE_BITE, { knock: i === 2 ? 12 : 2 }, 0x9cff3a);
          if (i === 0) A.shake(0.45);
        }
      }
      break;
    }
    case 'quicksand': {
      if (t >= 0.3 && once('zone')) {
        const p = live ? { x: live.pos.x, z: live.pos.z } : M.p;
        H.zone(f, { x: p.x, z: p.z, r: 7.5, life: 4.5, pull: 6, core: 2.6, dps: B * 0.3, color: 0xe0b060 });
        A.fx.ring(p, 7.5, 0.6, 0xe0b060);
      }
      break;
    }
    case 'tailSwipe': {
      // 泰坦之王甩尾：没有预警圈，整个身子转一圈，尾巴扫过身边一大圈；50 伤害，被扫中的速度 −0.1
      if (t < M.windup) { faceTg(); break; }
      if (t >= M.hitT && once('swipe')) {
        const def = f.info.def, r = f.radius + 6.5;
        A.fx.ring(f.pos, r, 0.5, 0xb04aff);
        A.fx.burst({ x: f.pos.x, y: 0.6, z: f.pos.z }, { n: 36, speed: 11, up: 3, color: 0xd8c090 });
        A.shake(0.45);
        for (const g of H.foesOf(f)) {
          if (g.dead || g.hidden) continue;
          if (Math.hypot(g.pos.x - f.pos.x, g.pos.z - f.pos.z) - g.radius * 0.6 > r) continue;
          if (g.takeHit(def.tailDmg, f, { knock: 14, big: true }) > 0) g.loseSpeed(def.tailSlow);
        }
      }
      break;
    }
    case 'chargeBite': {
      // 蓄力咬：没有预警圈，张嘴攒劲一下就扑过去咬，固定 20 伤害
      if (t < M.windup) {
        faceTg();
        if (live) M.p = { x: live.pos.x, z: live.pos.z };
        M.sx = f.pos.x; M.sz = f.pos.z;
        break;
      }
      const k = Math.min(1, (t - M.windup) / M.lunge);
      const stop = f.radius * 0.6 + (live ? live.radius * 0.5 : 0);
      const dx = M.p.x - M.sx, dz = M.p.z - M.sz, d = Math.max(0.01, Math.hypot(dx, dz));
      const go = Math.max(0, d - stop) * k * k;
      f.pos.x = M.sx + (dx / d) * go; f.pos.z = M.sz + (dz / d) * go;
      if (k >= 1 && once('bite')) {
        hitRing(M.p, 4.6, 20, { knock: 12 }, 0xffd080);
        A.shake(0.4);
      }
      break;
    }
    case 'icicles':
    case 'voidLance': {
      // 整列砸下：沿首领朝向的长条，一条压在目标身上，两侧再各一条
      const ice = M.name === 'icicles';
      const waves = ice ? [{ t: 1.15 * FAST, offs: [0, -6.4, 6.4] }] : [{ t: 1.0 * FAST, offs: [0, 6.8, -6.8] }, { t: 1.0 * FAST + 1.0, offs: [3.4, -3.4, 10.2, -10.2] }];
      if (once('aim')) { faceTg(); M.ang = f.heading; M.c = live ? { x: live.pos.x, z: live.pos.z } : M.p; }
      waves.forEach((W, wi) => {
        if (t < W.t - 0.5 || M.done['w' + wi]) return;
        M.done['w' + wi] = true;
        const dx = Math.sin(M.ang), dz = Math.cos(M.ang);
        for (const o of W.offs) {
          const cx = M.c.x + dz * o, cz = M.c.z - dx * o;
          for (let i = -3; i <= 3; i++) {
            const px = cx + dx * i * 4, pz = cz + dz * i * 4;
            H.drop(px, pz, 0.5, ice ? 0xbfeaff : 0xb04aff, 0.7, () => A.fx.burst({ x: px, y: 0.6, z: pz }, { n: 6, speed: 5, up: 4, life: 0.5, color: ice ? 0xe0f6ff : 0xd090ff }));
          }
          H.later(0.5, () => {
            for (const g of H.foesOf(f)) {
              if (g.dead || g.hidden) continue;
              const rx = g.pos.x - cx, rz = g.pos.z - cz;
              if (Math.abs(rx * dz - rz * dx) < 1.6 + g.radius * 0.6 && Math.abs(rx * dx + rz * dz) < 15) {
                g.takeHit(B * (ice ? 1.1 : 1.15), f, { knock: 6, slow: ice ? 2.5 : 0, big: true });
              }
            }
          });
        }
      });
      break;
    }
    case 'eruption': {
      // 从脚下朝目标一排一排喷出岩浆柱
      if (once('aim')) { faceTg(); M.ang = f.heading; M.d0 = f.radius + 2; M.d1 = live ? Math.max(M.d0 + 6, Math.hypot(live.pos.x - f.pos.x, live.pos.z - f.pos.z) + 4) : 18; }
      for (let i = 0; i < 5; i++) {
        if (t < 0.3 + i * 0.15 || M.done['r' + i]) continue;
        M.done['r' + i] = true;
        const dd = M.d0 + (M.d1 - M.d0) * (i / 4);
        const dx = Math.sin(M.ang), dz = Math.cos(M.ang);
        for (const o of i % 2 ? [-2.9, 2.9] : [-5.8, 0, 5.8]) {
          const p = { x: f.pos.x + dx * dd + dz * o, z: f.pos.z + dz * dd - dx * o };
          A.fx.pillar(p, 1.6, 7, 0.7, 0xff6a1a);
          hitRing(p, 2.9, B * 1.1, { knock: 8 }, 0xff7a20);
        }
      }
      break;
    }
    case 'gatling': {
      // 密室机甲的机枪：每 0.15 秒一发炮弹，每发 10（基础伤害 20 × 0.5）
      faceTg();
      while (M.n < M.shots && t >= M.start + M.n * M.gap) {
        const m = f.model.muzzle ? f.model.muzzle.getWorldPosition(_v) : null;
        const o = m ? { x: m.x, z: m.z } : mouth();
        const tp = live ? { x: live.pos.x + live.vel.x * 0.12, z: live.pos.z + live.vel.z * 0.12 } : M.p;
        const a = Math.atan2(tp.x - o.x, tp.z - o.z) + rand(-0.04, 0.04);
        H.shot(f, { x: o.x, z: o.z, y: m ? Math.max(1.2, m.y) : 1.6, angle: a, speed: 30, dmg: B * 0.5, r: 0.55, life: 2.2, color: 0xffa040 });
        A.fx.burst({ x: o.x, y: 1.8, z: o.z }, { n: 4, speed: 5, up: 1, life: 0.2, color: 0xffe0a0 });
        M.n++;
      }
      break;
    }
    case 'mechPunch': {
      // 机械重拳：蓄力后火箭拳直线轰出去（一道窄墙，穿透，每个目标吃一次 20）
      if (t < M.windup) { faceTg(); break; }
      if (once('punch')) {
        const m = mouth();
        H.shot(f, { x: m.x, z: m.z, y: 1.4, angle: f.heading, speed: 30, dmg: B * 1.0, life: 1.4, color: 0xffa040, wall: 2.2, o: { knock: 12, big: true } });
        A.fx.ring(m, 3, 0.3, 0xffa040);
        A.shake(0.3);
      }
      break;
    }
    case 'mechBolt': {
      // 机械闪电：三道闪电劈下，同一个目标这一招只挨一道（20）
      faceTg();
      if (t >= M.windup && once('zap')) {
        for (const sp of M.spots) {
          A.fx.pillar(sp, 1.2, 22, 0.4, 0x9ad8ff);
          A.fx.ring(sp, 3.4, 0.4, 0x6ac8ff);
          A.fx.burst({ x: sp.x, y: 1, z: sp.z }, { n: 20, speed: 9, up: 6, life: 0.45, color: 0xbfe8ff });
          for (const g of H.foesOf(f)) {
            if (g.dead || g.hidden || M.zapped.has(g) || Math.hypot(g.pos.x - sp.x, g.pos.z - sp.z) > 3.2 + g.radius * 0.6) continue;
            M.zapped.add(g);
            g.takeHit(B * 1.0, f, { stun: 0.3, big: true });
          }
        }
        A.shake(0.3);
      }
      break;
    }
    case 'spiral': {
      M.acc -= dt;
      if (M.acc <= 0 && t > 0.3 && t < M.dur - 0.3) {
        M.acc = 0.09;
        M.rot += 0.42;
        for (let k = 0; k < 2; k++) H.shot(f, { x: f.pos.x, z: f.pos.z, y: 1.5, angle: M.rot + k * Math.PI, speed: 13, dmg: B * 0.4, life: 3, color: col });
      }
      break;
    }
  }
  return M.t >= M.dur;
}
