// =====================================================================
//  斗兽场：古罗马竞技场里 A 组对 B 组的对战（单挑 / 团战）
//  · 独立的小型战斗模拟，不用跑道玩法（Game / Player / Boss）的代码，只借用模型工厂
//  · 所有生物统一成 Fighter：普通恐龙、变异恐龙（宠物）、三大泰坦、大首领、黑化蜥蜴怪 / 飞龙
//  · A 组伤害数字红色，B 组绿色
//  · 普通恐龙 / 变异恐龙只有在「恐龙加强框」里打开了大招 / 远古觉醒，才能放出来
// =====================================================================
import * as THREE from 'three';
import { DINOS, PETS, ENEMIES, BOSSES, TITANS, GEM, PET_RULES, DARK_TIERS, cardHpBonus } from './data.js';
import { cardCount } from './save.js';
import { Hazards, startMove, runMove, BOSS_REST, moveDps } from './arenaBoss.js';
import { createWorld, COLOSSEUM_R } from './world.js';
import { createDinoModel } from './models/dinos.js';
import { createEnemyModel, createBossModel } from './models/enemies.js';
import { FloatingText } from './effects.js';
import { input } from './input.js';
import { prepareModel, damp, clamp } from './util.js';
import { t } from './i18n.js';
import { updateBend } from './bend.js';

// ---------------------------------------------------------------------
//  名册
// ---------------------------------------------------------------------
export const BOSS_KEYS = ['chamberMech', 'spider', 'sandworm', 'frostGiant', 'hydra', 'magmaGolem', 'overlord', 'mantis'];
/** 泰坦之王归在「泰坦」一栏，但打起来还是首领（有自己的招式） */
export const TITAN_BOSSES = ['titanKing'];
/** 黑化小怪：宠物模式里出现的全部黑化怪（三档 + 捕蝇草） */
export const DARK_KEYS = [...DARK_TIERS[1], ...DARK_TIERS[2], ...DARK_TIERS[3], 'darkFlytrap'];
/** 普通小怪：跑道里的小兵（排除丛林陷阱和蛛后专属召唤物） */
export const MINION_KEYS = Object.keys(ENEMIES).filter((k) => !DARK_KEYS.includes(k) && !TITANS.includes(k) && k !== 'spiderling' && k !== 'venomHatchling');
export const KINDS = ['dino', 'pet', 'titan', 'boss', 'dark', 'minion'];
export const KIND_ICON = { dino: '🦖', pet: '🧬', titan: '🗿', boss: '👑', dark: '🕷️', minion: '👹' };
/** 恐龙加强框里的数值：战力宝石 +800 血，黑心宝石 +2000 血（同宠物首领的黑化宝石） */
export const BOOST = { powerHp: 800, blackHp: PET_RULES.bossGemHp, gemMax: GEM.max };
export const TEAM_MAX = 5;
export const emptyBoost = () => ({ gem: 0, power: false, black: false, ult: false, awaken: false });

export function creatureIds(kind) {
  if (kind === 'dino') return DINOS.map((d) => d.id);
  if (kind === 'pet') return PETS.map((d) => d.id);
  if (kind === 'titan') return [...TITANS, ...TITAN_BOSSES];
  if (kind === 'boss') return [...BOSS_KEYS];
  if (kind === 'minion') return [...MINION_KEYS];
  return [...DARK_KEYS];
}

/** 把各种来源的数值统一成：hp / atk（每下）/ def / speed / reach / atkCd（秒） */
export function creatureInfo(id) {
  const d = DINOS.find((x) => x.id === id) || PETS.find((x) => x.id === id);
  if (d) {
    const s = d.stats;
    const kind = PETS.includes(d) ? 'pet' : 'dino';
    return { id, kind, def: d, name: d.name, hp: s.hp, atk: s.atk, dfn: s.def, speed: s.speed, reach: s.reach, atkCd: 1 / s.atkRate, canBoost: true, skill: d.skill };
  }
  if (BOSS_KEYS.includes(id) || TITAN_BOSSES.includes(id)) {
    const b = BOSSES[id];
    // 泰坦之王：普通攻击就是它的巨爪（45，每秒 0.9 下），甩尾按固定 5 秒一次
    if (b.king) return { id, kind: 'titan', boss: true, def: b, name: b.name, hp: b.hp, atk: b.dmg, dfn: 0, speed: b.speed, reach: b.radius + 2.6, atkCd: b.clawCd, canBoost: false };
    const summon = b.patterns.find((name) => name === 'summon' || name === 'brood');
    const atk = (b.arenaBaseAtk ?? b.dmg * 2) + (b.arenaBonus || 0) + (summon ? moveDps(b, summon) : 0);
    return { id, kind: 'boss', boss: true, def: b, name: b.name, hp: b.hp, atk, dfn: 0, speed: b.speed, reach: b.radius + 1.2, atkCd: 1.5, canBoost: false };
  }
  const e = ENEMIES[id];
  if (e) {
    const kind = TITANS.includes(id) ? 'titan' : DARK_KEYS.includes(id) ? 'dark' : 'minion';
    // 远程小怪（弓手 / 法师 / 小鬼…）站远一点射弹丸
    const reach = e.ranged ? e.ranged.range * 0.45 : (e.atkRange || 2.5) * 0.6;
    return { id, kind, def: e, name: e.name, hp: e.hp, atk: e.dmg, dfn: 0, speed: e.speed, reach, atkCd: e.atkCd || 1.5, canBoost: false };
  }
  return null;
}

/** 恐龙卡牌给普通恐龙加的血（每张 +4%） */
export const cardHp = (info) => (info.kind === 'dino' ? cardHpBonus(info.hp, cardCount(info.id)) : 0);

/** 选战士的弹窗（选择界面和战斗中「更换」共用） */
export function pickerHtml(title, kind, thumbs) {
  const portrait = (info) => {
    const img = thumbs && thumbs.dino[info.id];
    return img ? `<img src="${img}" alt="">` : `<div class="emo">${KIND_ICON[info.kind]}</div>`;
  };
  return `<div class="ar-pick-box panel">
    <div class="ph"><h3>${title}</h3><button class="btn ghost small" data-close>✕</button></div>
    <div class="tabs">${KINDS.map((k) => `<div class="tab ${kind === k ? 'active' : ''}" data-kind="${k}">${KIND_ICON[k]} ${t('arena.kind.' + k)}</div>`).join('')}</div>
    <div class="card-grid">${creatureIds(kind).map((id) => {
      const info = creatureInfo(id);
      return `<div class="card" data-id="${id}">${portrait(info)}<div class="nm">${info.name}</div></div>`;
    }).join('')}</div>
  </div>`;
}

/** 把选人弹窗挂到 el 上；onPick(id) 选中，onClose() 关闭 */
export function mountPicker(el, { title, kind, thumbs, onPick, onClose }) {
  const draw = () => {
    el.classList.remove('hidden');
    el.innerHTML = pickerHtml(title, kind, thumbs);
    el.querySelector('[data-close]').addEventListener('click', onClose);
    el.querySelectorAll('[data-kind]').forEach((tb) => tb.addEventListener('click', () => { kind = tb.dataset.kind; draw(); }));
    el.querySelectorAll('[data-id]').forEach((c) => c.addEventListener('click', () => onPick(c.dataset.id)));
  };
  draw();
}

// ---------------------------------------------------------------------
//  特效：扩散圈 / 光柱 / 火花
// ---------------------------------------------------------------------
const ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);
const pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, 0.5, 0);

class Fx {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    const N = 700;
    this.N = N;
    this.pos = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.max = new Float32Array(N);
    this.alive = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setDrawRange(0, 0);
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.7, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.head = 0;
  }

  ring(p, r1, life, color, r0 = 0.6, y = 0.42) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(p.x, y, p.z);
    m.scale.setScalar(r0);
    this.scene.add(m);
    this.items.push({ m, t: 0, life, r0, r1, kind: 'ring' });
  }

  pillar(p, r, h, life, color) {
    const m = new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(p.x, 0.3, p.z);
    m.scale.set(r, 0.1, r);
    this.scene.add(m);
    this.items.push({ m, t: 0, life, h, r, kind: 'pillar' });
  }

  burst(p, { n = 20, speed = 6, up = 4, life = 0.7, color = 0xffffff, y = 1 } = {}) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const k = this.head = (this.head + 1) % this.N;
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y !== undefined && p.y > 0 ? p.y : y; this.pos[k * 3 + 2] = p.z;
      this.vel[k * 3] = Math.cos(a) * s; this.vel[k * 3 + 1] = Math.random() * up; this.vel[k * 3 + 2] = Math.sin(a) * s;
      this.col[k * 3] = c.r; this.col[k * 3 + 1] = c.g; this.col[k * 3 + 2] = c.b;
      this.life[k] = this.max[k] = life * (0.6 + Math.random() * 0.6);
    }
    this.alive = this.N;
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const k = it.t / it.life;
      if (k >= 1) { this.scene.remove(it.m); it.m.material.dispose(); this.items.splice(i, 1); continue; }
      if (it.kind === 'ring') {
        it.m.scale.setScalar(it.r0 + (it.r1 - it.r0) * (1 - (1 - k) * (1 - k)));
        it.m.material.opacity = 0.85 * (1 - k);
      } else {
        it.m.scale.set(it.r * (1 + 0.3 * k), it.h * Math.min(1, k * 4), it.r * (1 + 0.3 * k));
        it.m.material.opacity = 0.55 * (1 - k);
      }
    }
    let any = false;
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.life[i] -= dt;
      any = true;
      this.vel[i * 3 + 1] -= 9 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.05) { this.pos[i * 3 + 1] = 0.05; this.vel[i * 3 + 1] *= -0.3; }
      const f = Math.max(0, this.life[i] / this.max[i]);
      this.col[i * 3] *= 0.97 + 0.03 * f; this.col[i * 3 + 1] *= 0.97 + 0.03 * f; this.col[i * 3 + 2] *= 0.97 + 0.03 * f;
    }
    if (any || this.alive) {
      this.points.geometry.setDrawRange(0, this.N);
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
      if (!any) this.alive = 0;
    }
  }

  dispose() {
    for (const it of this.items) { this.scene.remove(it.m); it.m.material.dispose(); }
    this.items.length = 0;
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}

// ---------------------------------------------------------------------
//  战士
// ---------------------------------------------------------------------
const S = 0.55;                      // 技能距离缩放（跑道里的距离比竞技场大）
const TEAM_COL = { A: 0xff4a4a, B: 0x4dff6a };
const AWAKE_COL = { A: 0xffb020, B: 0xb04aff };   // 远古觉醒：A 组金色，B 组紫色（和对手一眼区分）
const R = COLOSSEUM_R;
const FLOOR = 0.3;                   // 沙地高度
const _a = new THREE.Vector3();
const _col = new THREE.Color();
let UID = 0;
/** 单挑保底：开场这么多秒内被打死算「刚上场就被秒杀」，不保底 */
const OPENING_KILL = 2;

class Fighter {
  constructor(arena, slot, team, index, count) {
    this.arena = arena;
    this.team = team;
    this.uid = ++UID;
    this.slot = slot;
    this.info = creatureInfo(slot.id);
    const info = this.info;
    const b = { ...emptyBoost(), ...(slot.boost || {}) };
    this.boost = info.canBoost ? b : { ...emptyBoost(), gem: Math.min(b.gem, BOOST.gemMax), power: b.power, black: b.black };
    this.name = info.name;
    this.kind = info.boss ? 'boss' : info.kind;   // 泰坦之王：名册里是泰坦，打起来按首领
    // 模型
    if (info.kind === 'dino' || info.kind === 'pet') this.model = createDinoModel(info.def);
    else if (info.boss) this.model = createBossModel(info.id, info.def);
    else this.model = createEnemyModel(info.id, info.def);
    this.root = this.model.root;
    this.baseScale = this.root.scale.x || 1;
    this.flash = prepareModel(this.root, { cast: true });
    this.radius = Math.max(0.9, (this.model.size.radius || 1.2) * (info.kind === 'dino' || info.kind === 'pet' ? 0.8 : 1));
    // 数值（加强框）
    const gem = this.boost.gem;
    this.maxHp = info.hp + gem * GEM.hp + (this.boost.power ? BOOST.powerHp : 0) + (this.boost.black ? BOOST.blackHp : 0) + cardHp(info);
    this.hp = this.maxHp;
    this.atk = info.atk + gem * GEM.atk;
    this.dfn = info.dfn;
    this.speed = clamp(info.speed * 0.62, 3.2, 10.5);
    this.reach = info.reach;
    this.atkCd0 = info.atkCd;
    this.hasSkill = !!info.skill;
    // 位置：A 在西、B 在东，纵向排开
    const sx = team === 'A' ? -1 : 1;
    this.pos = new THREE.Vector3(sx * (R * 0.62), 0, (index - (count - 1) / 2) * 7.5);
    this.heading = team === 'A' ? Math.PI / 2 : -Math.PI / 2;
    this.vel = new THREE.Vector3();
    this.t = Math.random() * 10;
    this.dead = false; this.deadT = 0;
    this.atkT = -1; this.atkHit = false; this.atkCd = 0.4 + Math.random() * 0.6;
    this.skillCd = 2 + Math.random() * 3;
    this.sk = null;                  // 正在释放的技能
    this.stun = 0; this.hurtT = 0; this.flashT = 0;
    this.buffs = {};                 // frenzy / sprint / fortress
    this.dot = null;                 // { t, dps, kind }
    this.inferno = null;             // 烈火燃烧：脚下的火 { t, tick, dmg, every, from }
    this.dotTick = 0.5;
    this.awakeT = 0; this.awakeWas = false; this.awakeWave = 0; this.awakeScale = 1;
    this.fever = 0;
    this.slow = 0;
    this.target = null; this.retarget = 0;
    this.bossCd = info.def.king ? info.def.tailEvery : 1.2 + Math.random() * 1.2; this.bossK = Math.floor(Math.random() * 3);
    this.bm = null;                  // 首领正在放的招式（arenaBoss.js）
    this.lift = 0; this.burrowK = 0; this.hidden = false; this.vanish = false;
    this.castOnce = false;           // 单挑保底：这只是不是已经放过一次技能 / 首领招式
    this.guard = false; this.guardT = 0;
    this.summoned = false; this.owner = null;
    this.controlled = false;
    this.anim = { t: 0, move: 0, air: false, attack: -1, skill: -1, hurt: 0, dead: 0, pattern: null, phase: 1, burrow: 0 };
    this.moveAmt = 0;
    this.root.position.set(this.pos.x, FLOOR, this.pos.z);
    this.root.rotation.y = this.heading;
    arena.scene.add(this.root);
  }

  get alive() { return !this.dead; }
  get canAwaken() { return this.info.canBoost && this.boost.awaken; }
  get canUlt() { return this.info.canBoost && this.boost.ult; }

  /** 受到伤害：def + 觉醒减伤 + 堡垒减伤；返回实际伤害 */
  takeHit(raw, from, o = {}) {
    if (this.dead || raw <= 0 || this.hidden) return 0;
    const A = this.arena;
    if (this.guard) { if (!o.quiet) A.floatText(this, t('arena.guard'), 'heal'); return 0; }
    if (this.sk && this.sk.type === 'hateStomp') return 0;   // 仇恨重踏：起跳到落地后半秒打不到
    let red = clamp(this.dfn + (this.awakeT > 0 ? 0.3 : 0) + (this.buffs.fortress ? this.buffs.fortress.v : 0), 0, 0.92);
    if (this.awakeT > 0 && this.awakeInvuln > 0) red = 1;
    const dmg = Math.max(1, Math.round(raw * (1 - red)));
    if (red >= 1) return 0;
    const fullHit = this.hp >= this.maxHp && dmg >= this.maxHp;
    this.hp -= dmg;
    this.hurtT = 1; this.flashT = 0.12;
    this.fever = Math.min(100, this.fever + 3);
    if (from) {
      from.fever = Math.min(100, from.fever + 6);
      if (from.buffs.frenzy && from.buffs.frenzy.ls) from.hp = Math.min(from.maxHp, from.hp + dmg * from.buffs.frenzy.ls);
      if (this.buffs.fortress && this.buffs.fortress.thorns && !o.thorn) from.takeHit(dmg * this.buffs.fortress.thorns, this, { thorn: true });
    }
    A.floatDmg(this, dmg, from ? from.team : this.team === 'A' ? 'B' : 'A', o.big);
    if (o.big) A.world.cheer(0.18);
    if (o.stun) this.stun = Math.max(this.stun, o.stun);
    if (o.knock && from) {
      _a.subVectors(this.pos, from.pos).setY(0).normalize();
      this.vel.addScaledVector(_a, o.knock);
    }
    if (o.poison) this.dot = { t: o.poison, dps: Math.max(1, o.dps || dmg * 0.4), kind: 'poison', from };
    if (o.burn) this.dot = { t: o.burn, dps: Math.max(1, o.dps || dmg * 0.3), kind: 'burn', from };
    if (o.slow) this.slow = Math.max(this.slow, o.slow);
    if (this.hp <= 0 && !this.lastStand(fullHit)) this.die(from);
    return dmg;
  }

  /**
   * 单挑保底：两边都至少能放一次技能。还没放过技能就要被打死时，留 1 滴血、清掉眩晕，
   * 立刻放出技能，技能放完之前不吃伤害。开场 2 秒内被打死、或者满血被一下打死（秒杀）不保底。
   */
  lastStand(oneShot) {
    const A = this.arena;
    if (A.cfg.mode !== 'duel' || this.castOnce || this.summoned || this.dead) return false;
    if (!(this.hasSkill || this.kind === 'boss')) return false;
    if (oneShot || A.time < OPENING_KILL) return false;
    this.hp = 1; this.stun = 0; this.atkT = -1;
    this.guard = true; this.guardT = 0.4;
    if (this.kind === 'boss') { if (!this.bm) this.startBossMove(); }
    else {
      const foes = A.teams[this.team === 'A' ? 'B' : 'A'];
      if (!this.target || this.target.dead) this.pickTarget(foes);
      this.sk = null; this.skillCd = 0;
      this.tryCastSkill(foes, false);
    }
    this.castOnce = true;
    A.banner(this, t('arena.lastStand', { name: this.name }));
    return true;
  }

  die() {
    // 复活雕像：第一次倒下时原地拼回来，带一半血继续打（只复活一次）
    const rv = this.info.def && this.info.def.revive;
    if (rv && !this.revived && !this.dead) {
      this.revived = true;
      this.hp = Math.max(1, Math.round(this.maxHp * rv));
      this.dot = null; this.inferno = null; this.stun = 1.2; this.atkT = -1;
      this.arena.fx.pillar(this.pos, this.radius * 1.2, 8, 1, 0x7affff);
      this.arena.fx.ring(this.pos, this.radius + 3, 0.6, 0x7affff);
      this.arena.floatText(this, t('float.revive'), 'heal');
      return;
    }
    if (this.bm) this.endBossMove();
    this.hp = 0; this.dead = true; this.deadT = 0; this.sk = null; this.atkT = -1; this.guard = false; this.lift = 0;
    for (const s of this.arena.fighters) if (s.owner === this && !s.dead) s.die();
    this.root.scale.setScalar(this.baseScale);
    this.arena.fx.burst(this.pos, { n: 26, speed: 7, up: 6, color: 0xffe0a0, life: 0.9 });
    this.arena.onDeath(this);
  }

  /** 泰坦之王甩尾：速度 −v（这一局一直有效，可叠加） */
  loseSpeed(v) {
    if (this.dead || v <= 0) return;
    this.speedLoss = (this.speedLoss || 0) + v;
    this.speed = Math.max(1, this.speed - v * 0.62);
    this.arena.floatText(this, t('float.speedDown', { n: v }), 'info');
  }

  heal(v) { if (!this.dead) { this.hp = Math.min(this.maxHp, this.hp + v); this.arena.floatText(this, '+' + Math.round(v), 'heal'); } }

  // ------------------------------------------------------------------
  rate() { return (this.buffs.frenzy ? this.buffs.frenzy.rate : 1) * (this.awakeT > 0 ? 1.4 : 1); }
  spd() {
    return this.speed * (this.buffs.sprint ? this.buffs.sprint.v : 1) * (this.awakeT > 0 ? 1.2 : 1) * (this.slow > 0 ? 0.5 : 1);
  }
  atkPower() { return this.atk * (this.awakeT > 0 ? 1.5 : 1); }
  range(tg) { return this.radius * 0.7 + tg.radius * 0.7 + this.reach * 0.6; }

  pickTarget(foes) {
    let best = null, bd = 1e9;
    for (const f of foes) {
      if (f.dead || f.hidden) continue;
      const d = this.pos.distanceTo(f.pos) - f.radius;
      if (d < bd) { bd = d; best = f; }
    }
    this.target = best;
  }

  update(dt, foes, mates) {
    const A = this.arena;
    this.t += dt;
    this.anim.t = this.t;
    if (this.dead) {
      this.deadT = Math.min(1, this.deadT + dt / 1.6);
      this.anim.dead = this.deadT; this.anim.attack = -1; this.anim.skill = -1; this.anim.move = 0; this.anim.pattern = null;
      this.root.position.set(this.pos.x, FLOOR, this.pos.z);
      this.model.update(dt, this.anim);
      this.flash.setFlash(Math.min(0.5, this.deadT * 0.5), _col.set(0x300000));
      return;
    }
    // 保底无敌：技能 / 招式放完就结束
    if (this.guard) { this.guardT -= dt; if (this.guardT <= 0 && !this.sk && !this.bm) this.guard = false; }
    // 计时
    this.atkCd -= dt * this.rate(); this.skillCd -= dt; this.stun -= dt; this.slow -= dt;
    this.hurtT = Math.max(0, this.hurtT - dt * 4);
    this.flashT = Math.max(0, this.flashT - dt);
    for (const k of Object.keys(this.buffs)) { this.buffs[k].t -= dt; if (this.buffs[k].t <= 0) delete this.buffs[k]; }
    if (this.dot) {
      this.dot.t -= dt; this.dotTick -= dt;
      if (this.dotTick <= 0) {
        this.dotTick = 0.5;
        const d = this.dot;
        if (!this.guard && !(this.sk && this.sk.type === 'hateStomp')) {
          this.hp -= d.dps * 0.5;
          A.floatDmg(this, Math.round(d.dps * 0.5), d.from ? d.from.team : 'A', false, d.kind);
          if (this.hp <= 0 && !this.lastStand(false)) { this.die(d.from); return; }
        }
      }
      if (this.dot && this.dot.t <= 0) this.dot = null;
    }
    // 烈火燃烧：脚下的火每 0.5 秒烧一下，固定伤害（不吃减伤），和中毒 / 灼烧分开算
    if (this.inferno) {
      const f = this.inferno;
      f.t -= dt; f.tick -= dt;
      if (f.t <= 0) this.inferno = null;
      else {
        if (Math.random() < 0.6) A.fx.burst({ x: this.pos.x + (Math.random() - 0.5) * this.radius * 1.6, y: 0.3, z: this.pos.z + (Math.random() - 0.5) * this.radius * 1.6 }, { n: 1, speed: 1, up: 4, life: 0.6, color: Math.random() < 0.5 ? 0xff6a1a : 0xffc040 });
        if (f.tick <= 0) {
          f.tick += f.every;
          if (!this.guard && !this.hidden && !(this.sk && this.sk.type === 'hateStomp')) {
            this.hp -= f.dmg;
            this.hurtT = 1;
            A.floatDmg(this, f.dmg, f.from ? f.from.team : 'A', false, 'burn');
            if (this.hp <= 0 && !this.lastStand(false)) { this.die(f.from); return; }
          }
        }
      }
    }
    // 觉醒
    if (this.awakeT > 0) {
      this.awakeT -= dt;
      this.awakeInvuln = Math.max(0, (this.awakeInvuln || 0) - dt);
      this.awakeWave -= dt;
      if (this.awakeWave <= 0 && this.awakeT > 0) {
        this.awakeWave = 1.5;
        A.aoe(this, this.pos, 7.5, this.atk * 1.2, { stun: 0.4, knock: 6 }, 'wave');
      }
      if (Math.random() < 0.6) A.fx.burst({ x: this.pos.x + (Math.random() - 0.5) * this.radius * 2, y: 0.5, z: this.pos.z + (Math.random() - 0.5) * this.radius * 2 }, { n: 1, speed: 1, up: 5, life: 0.8, color: AWAKE_COL[this.team] });
    }
    const tgtScale = this.awakeT > 0 ? 1.35 : 1;
    this.awakeScale = damp(this.awakeScale, tgtScale, tgtScale > 1 ? 6 : 3, dt);
    this.root.scale.setScalar(this.baseScale * this.awakeScale);

    // 目标
    this.retarget -= dt;
    if (!this.target || this.target.dead || this.target.hidden || this.retarget <= 0) { this.pickTarget(foes); this.retarget = 0.5; }
    const tg = this.target;

    let moveDir = null, moving = 0;
    const stunned = this.stun > 0;
    const busy = !!this.sk || !!this.bm || this.atkT >= 0;

    if (!stunned) {
      if (this.controlled) {
        const mv = input.move();
        // 屏幕上方 = -z，右 = +x（镜头固定从 +z 方向看）
        if (Math.hypot(mv.x, mv.y) > 0.1) moveDir = _a.set(mv.x, 0, -mv.y).normalize().clone();
        if (!busy && input.pressed('skill')) this.tryCastSkill(foes, true);
        if (input.pressed('ult')) this.tryAwaken();                    // 觉醒变身不受技能动画限制
        if (!busy && (input.keyPressed('KeyF') || input.keyPressed('Space') || input.keyPressed('T_jump'))) this.tryUlt(foes);
      } else if (tg && !this.sk && !this.bm) {
        const d = this.pos.distanceTo(tg.pos);
        const rng = this.range(tg);
        if (d > rng * 0.9) moveDir = _a.subVectors(tg.pos, this.pos).setY(0).normalize().clone();
        if (!busy) this.ai(foes, tg, d, rng);
      }
      // 自动攻击
      if (tg && this.atkT < 0 && !this.sk && !this.bm && this.atkCd <= 0) {
        const d = this.pos.distanceTo(tg.pos);
        if (d <= this.range(tg)) { this.atkT = 0; this.atkHit = false; this.atkCd = this.atkCd0; this.atkDur = clamp(this.atkCd0 * 0.55, 0.35, 0.75); }
      }
    }

    // 技能 / 攻击推进
    if (this.sk) this.updateSkill(dt, foes);
    if (this.atkT >= 0) {
      this.atkT += dt / (this.atkDur || 0.5);
      if (!this.atkHit && this.atkT >= 0.45) { this.atkHit = true; this.meleeHit(foes); }
      if (this.atkT >= 1) this.atkT = -1;
    }

    // 移动
    const dashing = this.sk && this.sk.dash;
    if (moveDir && !stunned && !this.sk && !this.bm && this.atkT < 0.3) {
      const sp = this.spd();
      this.pos.x += moveDir.x * sp * dt; this.pos.z += moveDir.z * sp * dt;
      moving = sp / 8;
      this.heading = turnTo(this.heading, Math.atan2(moveDir.x, moveDir.z), 9 * dt);
    } else if (tg && !dashing && !this.bm) {
      this.heading = turnTo(this.heading, Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z), 7 * dt);
    }
    // 击退速度衰减
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const kd = Math.exp(-5 * dt); this.vel.x *= kd; this.vel.z *= kd;
    // 互相挤开
    for (const o of A.fighters) {
      if (o === this || o.dead || o.hidden || this.hidden) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z;
      const d = Math.hypot(dx, dz), min = (this.radius + o.radius) * 0.85;
      if (d < min && d > 1e-4) {
        const push = (min - d) * 0.5 * (o.radius / (this.radius + o.radius)) * 2;
        this.pos.x += (dx / d) * push * Math.min(1, dt * 10); this.pos.z += (dz / d) * push * Math.min(1, dt * 10);
      }
    }
    const lim = R - 3 - this.radius * 0.4, rr = Math.hypot(this.pos.x, this.pos.z);
    if (rr > lim) { this.pos.x *= lim / rr; this.pos.z *= lim / rr; }

    // 模型
    this.moveAmt = damp(this.moveAmt, clamp(moving, 0, 1.6), 8, dt);
    this.root.position.set(this.pos.x, FLOOR + this.lift, this.pos.z);
    this.root.rotation.y = this.heading;
    this.root.visible = !this.vanish;
    const a = this.anim;
    a.move = this.moveAmt; a.hurt = this.hurtT; a.dead = 0; a.air = !!(this.sk && this.sk.air && this.sk.t > 0.1 && this.sk.t < 0.9);
    a.attack = this.atkT; a.skill = -1; a.pattern = null;
    if (this.sk) a.skill = clamp(this.sk.t / this.sk.dur, 0, 1);
    if (this.kind === 'boss') {
      const pats = this.info.def.patterns || [];
      const animMap = this.info.def.anim || {};
      a.pattern = animMap[pats[0]] || pats[0] || null;       // 普通挥击借用第一个招式的动作
      if (this.bm) { a.attack = clamp(this.bm.t / this.bm.dur, 0, 1); a.pattern = this.bm.anim; }
      a.burrow = this.burrowK;
    }
    if (this.kind === 'dino' || this.kind === 'pet') { if (this.sk) a.attack = -1; }
    this.model.update(dt, a);
    // 发光：受击白闪 > 觉醒 > 大招中
    if (this.flashT > 0) this.flash.setFlash(0.55 * this.flashT / 0.12, _col.set(0xffffff));
    else if (this.guard) this.flash.setFlash(0.35 + 0.15 * Math.sin(this.t * 18), _col.set(0xffffff));
    else if (this.awakeT > 0) this.flash.setFlash(0.3 + 0.12 * Math.sin(this.t * 10), _col.set(AWAKE_COL[this.team]));
    else if (this.stun > 0) this.flash.setFlash(0.25, _col.set(0xffee60));
    else if (this.dot) this.flash.setFlash(0.2, _col.set(this.dot.kind === 'poison' ? 0x6aff3a : 0xff7a20));
    else this.flash.setFlash(0);
  }

  // ------------------------------------------------------------------
  //  AI：该放技能 / 觉醒 / 大招时放
  // ------------------------------------------------------------------
  ai(foes, tg, d) {
    const A = this.arena;
    if (this.kind === 'boss') return;           // 首领的招式在 bossThink 里
    if (this.fever >= 100 && (this.canAwaken || this.canUlt)) {
      // 两个都开了：交替释放（觉醒 → 大招 → 觉醒 …）；觉醒还没结束时直接放大招
      const both = this.canAwaken && this.canUlt;
      let want = both ? (this.nextBig || 'awaken') : this.canAwaken ? 'awaken' : 'ult';
      if (want === 'awaken' && this.awakeT > 0) want = both ? 'ult' : null;
      if (want === 'awaken' && this.tryAwaken()) this.nextBig = 'ult';
      else if (want === 'ult' && this.tryUlt(foes)) this.nextBig = 'awaken';
      return;
    }
    if (this.hasSkill && this.skillCd <= 0) {
      const sk = this.info.skill;
      const ty = sk.type;
      let ok = false;
      if (['roar', 'stomp', 'spin', 'spikes'].includes(ty)) ok = d < (sk.radius || 9) * S * 0.9;
      else if (ty === 'inferno') ok = d < (sk.radius || 14) * S * 1.4;
      else if (['pounce', 'dive', 'charge'].includes(ty)) ok = d > 5 && d < (sk.dist || 20) * S;
      else if (['venom', 'sonic', 'wave'].includes(ty)) ok = d > 3 && d < (sk.range || 22) * S;
      else if (ty === 'hateStomp') ok = d < (sk.radius || 7) * S + 1;
      else ok = d < 10;
      if (ok) this.tryCastSkill(foes, false);
    }
    void A;
  }

  tryAwaken() {
    if (!this.canAwaken || this.fever < 100 || this.awakeT > 0 || this.dead) return false;
    this.fever = 0;
    this.awakeT = 10; this.awakeInvuln = 1.2; this.awakeWave = 0.4;
    const A = this.arena, c = AWAKE_COL[this.team];
    A.fx.ring(this.pos, 14, 0.9, c);
    A.fx.pillar(this.pos, this.radius * 1.4, 16, 1.2, c);
    A.fx.burst({ x: this.pos.x, y: 1.5, z: this.pos.z }, { n: 60, speed: 11, up: 8, life: 1, color: c });
    A.banner(this, t('arena.awakenCast', { name: this.name }));
    A.world.cheer(0.7);
    return true;
  }

  tryUlt(foes) {
    if (!this.canUlt || this.fever < 100 || this.dead || this.sk) return false;
    this.fever = 0;
    const A = this.arena;
    // 终极大招：场上每个敌人都吃一次大伤害并被点燃（烈火四溅）
    this.sk = { type: 'ult', t: 0, dur: 0.9, hit: false };
    A.banner(this, t('arena.ultCast', { name: this.name }));
    A.world.cheer(0.7);
    return true;
  }

  tryCastSkill(foes, manual) {
    const sk = this.info.skill;
    if (!sk || this.skillCd > 0 || this.sk || this.dead) return false;
    this.skillCd = sk.cd;
    const tg = this.target;
    const o = { type: sk.type, t: 0, dur: 0.9, hit: false, spec: sk, from: this.pos.clone(), to: null, air: false, dash: false };
    if (['pounce', 'dive', 'charge'].includes(sk.type)) {
      const dist = Math.min((sk.dist || 20) * S, tg ? Math.max(0, this.pos.distanceTo(tg.pos) - this.radius - tg.radius * 0.5) : 8);
      const dir = tg ? _a.subVectors(tg.pos, this.pos).setY(0).normalize() : _a.set(Math.sin(this.heading), 0, Math.cos(this.heading));
      o.to = this.pos.clone().addScaledVector(dir, dist);
      o.dash = true; o.air = sk.type !== 'charge'; o.dur = 0.8;
      this.heading = Math.atan2(dir.x, dir.z);
    }
    if (['frenzy', 'sprint', 'fortress'].includes(sk.type)) o.dur = 0.6;
    if (sk.type === 'hateStomp') { o.land = 0.8; o.dur = o.land + (sk.safe ?? 0.5); o.air = true; }
    this.sk = o;
    this.castOnce = true;
    void foes; void manual;
    return true;
  }

  updateSkill(dt, foes) {
    const A = this.arena, k = this.sk;
    k.t += dt;
    const sk = k.spec;
    const p = k.t / k.dur;
    if (k.type === 'ult') {
      if (!k.hit && p >= 0.5) {
        k.hit = true;
        A.fx.ring(this.pos, 22, 1, 0xff7a1a);
        for (const f of foes) {
          if (f.dead) continue;
          A.fx.pillar(f.pos, 3.2, 14, 1.1, 0xff6a1a);
          A.fx.ring(f.pos, 7, 0.7, 0xffd060);
          A.fx.burst(f.pos, { n: 22, speed: 6, up: 8, life: 0.9, color: 0xff8a20 });
          f.takeHit(160 + this.atk * 1.5, this, { burn: 3, dps: 12, big: true, stun: 0.4 });
        }
      }
      if (k.t >= k.dur) this.sk = null;
      return;
    }
    if (k.type === 'hateStomp') {
      // 仇恨重踏：原地高高跳起，落地踩出固定 35 伤害；整个技能期间（落地后再半秒）不吃伤害
      if (k.t < k.land) this.lift = Math.sin(Math.PI * k.t / k.land) * 5;
      else {
        this.lift = 0;
        if (!k.hit) {
          k.hit = true;
          const r = (sk.radius || 7) * S + 1.5;
          A.fx.ring(this.pos, r, 0.5, 0xff5a3a);
          A.fx.burst(this.pos, { n: 26, speed: 8, up: 5, color: 0xd8c090 });
          A.shake(0.4);
          A.aoe(this, this.pos, r, sk.dmg || 35, { stun: 0.5, knock: 8, big: true }, null);
        }
      }
      if (k.t >= k.dur) { this.sk = null; this.lift = 0; }
      return;
    }
    if (k.dash) {
      // 前 55%：飞扑 / 冲撞；到了就落地结算
      const m = Math.min(1, k.t / (k.dur * 0.55));
      const e = 1 - (1 - m) * (1 - m);
      this.pos.lerpVectors(k.from, k.to, e);
      if (!k.hit && m >= 1) {
        k.hit = true;
        const r = (sk.radius || 6) * S + 1.5;
        A.fx.ring(this.pos, r, 0.5, TEAM_COL[this.team]);
        A.fx.burst(this.pos, { n: 18, speed: 6, up: 4, color: 0xd8c090 });
        A.aoe(this, this.pos, r, this.atkPower() * sk.power, { stun: sk.stun || 0.5, knock: sk.type === 'charge' ? 10 : 6, big: true }, null);
      }
    } else if (!k.hit && p >= 0.45) {
      k.hit = true;
      this.skillEffect(foes);
    }
    // 持续型技能（stomp 多波 / spin 多段）
    if (k.waves && k.t >= k.nextWave && k.wavesLeft > 0) {
      k.wavesLeft--; k.nextWave += 0.3;
      const r = (sk.radius || 8) * S;
      A.fx.ring(this.pos, r, 0.45, 0xffe080);
      A.aoe(this, this.pos, r, this.atkPower() * sk.power * (k.type === 'spin' ? 0.55 : 0.8), { knock: 3, stun: k.type === 'stomp' ? 0.4 : 0 }, null);
    }
    if (k.t >= k.dur) this.sk = null;
  }

  skillEffect(foes) {
    const A = this.arena, k = this.sk, sk = k.spec, ty = k.type;
    const pw = this.atkPower() * sk.power;
    const fwd = _a.set(Math.sin(this.heading), 0, Math.cos(this.heading)).clone();
    switch (ty) {
      case 'roar': {
        const r = (sk.radius || 12) * S;
        A.fx.ring(this.pos, r, 0.7, 0xffd060); A.fx.ring(this.pos, r * 0.6, 0.5, 0xffffff);
        A.aoe(this, this.pos, r, pw, { stun: (sk.stun || 2) * 0.7, knock: 7, big: true }, null);
        break;
      }
      case 'inferno': {
        // 烈火燃烧：范围里每个敌人脚下都燃起烈火（15 一下，每秒 2 下，5 秒）
        const r = (sk.radius || 14) * S * 1.6;
        A.fx.ring(this.pos, r, 0.6, 0xff6a1a);
        for (const f of foes) {
          if (f.dead || f.hidden || f.pos.distanceTo(this.pos) - f.radius > r) continue;
          f.inferno = { t: sk.duration || 5, tick: 0, dmg: sk.dmg || 15, every: 1 / (sk.perSec || 2), from: this };
          A.fx.ring(f.pos, f.radius + 1.6, 0.5, 0xffc040);
          A.fx.burst(f.pos, { n: 14, speed: 4, up: 5, life: 0.7, color: 0xff6a1a });
        }
        break;
      }
      case 'stomp':
      case 'spin': {
        k.waves = true; k.wavesLeft = (sk.waves || sk.hits || 3); k.nextWave = k.t; k.dur = Math.max(k.dur, k.t + k.wavesLeft * 0.3 + 0.2);
        break;
      }
      case 'spikes': {
        const r = 8;
        A.fx.ring(this.pos, r, 0.6, 0xe0e8ff); A.fx.burst(this.pos, { n: 30, speed: 9, up: 3, color: 0xe0e8ff });
        A.aoe(this, this.pos, r, pw * 2.2, { knock: 5 }, null);
        break;
      }
      case 'frenzy': this.buffs.frenzy = { t: sk.duration || 6, rate: sk.rateMul || 2, ls: sk.lifesteal || 0 }; A.fx.ring(this.pos, 5, 0.5, 0xff5030); break;
      case 'sprint': this.buffs.sprint = { t: sk.duration || 4, v: sk.speedMul || 1.7 }; A.fx.ring(this.pos, 5, 0.5, 0x80d0ff); break;
      case 'fortress': this.buffs.fortress = { t: sk.duration || 5, v: sk.reduce || 0.7, thorns: sk.thorns || 0.5 }; A.fx.ring(this.pos, 5, 0.5, 0xb0b8c8); break;
      case 'venom':
      case 'sonic':
      case 'wave': {
        const len = (ty === 'wave' ? (sk.range || 30) : (sk.range || 24)) * S;
        const half = ty === 'wave' ? 3.2 : Math.tan(((sk.angle || sk.spread || 55) * Math.PI / 180) / 2) * len * 0.5 + 1.5;
        const col = ty === 'venom' ? 0x8aff3a : ty === 'sonic' ? 0x7ad4ff : 0xffd0a0;
        for (let i = 0; i < 16; i++) A.fx.burst({ x: this.pos.x + fwd.x * (i * len / 16 + 1), y: 1.2, z: this.pos.z + fwd.z * (i * len / 16 + 1) }, { n: 3, speed: 2, up: 2, life: 0.6, color: col });
        A.fx.ring({ x: this.pos.x + fwd.x * len * 0.6, z: this.pos.z + fwd.z * len * 0.6 }, half * 1.2, 0.5, col);
        for (const f of foes) {
          if (f.dead) continue;
          _a.subVectors(f.pos, this.pos).setY(0);
          const along = _a.dot(fwd), side = Math.abs(_a.x * fwd.z - _a.z * fwd.x);
          if (along > -f.radius && along < len + f.radius && side < half + f.radius) {
            f.takeHit(pw * (ty === 'venom' ? 1.6 : 1.1), this, ty === 'venom' ? { poison: (sk.poison || 3) + 1, dps: this.atk * 0.5, big: true } : { knock: 5, big: true });
            if (ty === 'sonic') this.heal(this.maxHp * 0.04);
          }
        }
        break;
      }
      default: {
        A.aoe(this, this.pos, 8, pw, { knock: 4 }, 'ring');
      }
    }
  }

  meleeHit(foes) {
    const A = this.arena;
    const tg = this.target;
    if (!tg || tg.dead) return;
    if (this.pos.distanceTo(tg.pos) > this.range(tg) * 1.35) return;
    const dmg = this.atkPower() * (this.info.def.king ? 1 : 0.9 + Math.random() * 0.2);   // 泰坦之王的巨爪固定 45
    const rg = this.info.def.ranged;
    if (rg && this.kind !== 'boss') {
      // 远程小怪：朝目标射一发（弓箭 / 孢子 / 魔法球 / 火球）
      const ang = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
      A.haz.shot(this, { x: this.pos.x + Math.sin(ang) * this.radius, z: this.pos.z + Math.cos(ang) * this.radius, y: 1.3, angle: ang, speed: Math.min(rg.speed || 24, 30), dmg, r: 0.45, life: 2.5, color: rg.color || 0xffffff,
        o: { knock: 1.5, poison: rg.poison || 0, dps: dmg * 0.3 } });
      return;
    }
    tg.takeHit(dmg, this, { knock: this.kind === 'boss' ? 3 : 1.5 });
    A.fx.burst({ x: tg.pos.x, y: 1.4, z: tg.pos.z }, { n: 8, speed: 4, up: 3, life: 0.4, color: 0xffd8a0 });
    if (this.kind === 'boss') {
      // 大首领的挥击带溅射
      for (const f of foes) if (f !== tg && !f.dead && f.pos.distanceTo(tg.pos) < 4) f.takeHit(dmg * 0.6, this, { knock: 3 });
    }
  }

  /** 首领专属：用跑道里对玩家放的那几招（没有预警、出招更快，伤害系数不变），见 arenaBoss.js */
  bossThink(dt, foes) {
    if (this.kind !== 'boss' || this.dead) return;
    this.bossCd -= dt;                // 泰坦之王的甩尾是固定 5 秒一次：放招期间也照样计时
    if (this.bm) { if (runMove(this, this.bm, dt)) this.endBossMove(); if (!this.info.def.king) this.bossCd += dt; return; }
    if (this.bossCd <= 0 && this.stun <= 0 && foes.some((f) => !f.dead && !f.hidden)) this.startBossMove();
  }

  startBossMove() {
    const def = this.info.def;
    const pats = def.patterns || ['slam'];
    const name = def.king ? 'tailSwipe' : pats[this.bossK++ % pats.length];
    if (!this.target || this.target.dead) this.pickTarget(this.arena.teams[this.team === 'A' ? 'B' : 'A']);
    this.bm = startMove(this, name);
    this.atkT = -1;
    this.castOnce = true;
    const sk = def.skills && def.skills[name];
    if (sk) this.arena.floatText(this, sk, 'info');
    this.bossCd = def.king ? def.tailEvery : BOSS_REST[0] + Math.random() * (BOSS_REST[1] - BOSS_REST[0]);
  }

  endBossMove() {
    this.bm = null;
    this.lift = 0; this.burrowK = 0; this.hidden = false; this.vanish = false;
  }

  dispose() {
    this.arena.scene.remove(this.root);
    this.root.traverse((o) => {
      if (o.geometry && o.geometry.userData && o.geometry.userData.mergedGeo) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose && m.dispose());
      if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    });
  }
}

function turnTo(cur, target, step) {
  let d = ((target - cur + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return cur + clamp(d, -Math.abs(step), Math.abs(step));
}

// ---------------------------------------------------------------------
//  竞技场
// ---------------------------------------------------------------------
export class Arena {
  /** cfg = { mode: 'duel'|'team'|'relay', control: null|'A'|'B', A: [{id, boost}], B: [...] } */
  constructor(app, cfg) {
    this.app = app;
    this.cfg = cfg;
    this.relay = cfg.mode === 'relay';
    this.scene = app.scene;
    this.camera = app.camera;
    // 弯道着色器的全局参数默认不是 0（Vector4 的 w 默认 1），竞技场很宽，必须显式关掉弯曲，否则整个场景会被扭歪
    updateBend(0, 0);
    this.world = createWorld('colosseum', this.scene, { quality: app.quality });
    this.oldClipping = app.renderer.localClippingEnabled;
    app.renderer.localClippingEnabled = true;
    this.overhead = false;
    this.R = R;
    this.fx = new Fx(this.scene);
    this.haz = new Hazards(this);
    this.floats = new FloatingText(app.fxLayer);
    this.fighters = [];
    this.teams = { A: [], B: [] };
    if (this.relay) {
      this.roster = { A: cfg.A.slice(0, TEAM_MAX), B: cfg.B.slice(0, TEAM_MAX) };
      this.relayIdx = { A: 0, B: 0 };
      this.active = { A: null, B: null };
      this.relayPending = false;
      this.relayWait = 0;
      for (const team of ['A', 'B']) {
        const f = new Fighter(this, this.roster[team][0], team, 0, 1);
        f.rosterIdx = 0;
        this.fighters.push(f);
        this.teams[team].push(f);
        this.active[team] = f;
      }
      if (cfg.control && this.active[cfg.control]) this.active[cfg.control].controlled = true;
    } else {
      for (const team of ['A', 'B']) {
        const list = cfg[team].slice(0, cfg.mode === 'duel' ? 1 : TEAM_MAX);
        list.forEach((slot, i) => {
          const f = new Fighter(this, slot, team, i, list.length);
          this.fighters.push(f);
          this.teams[team].push(f);
        });
      }
      if (cfg.mode === 'duel' && cfg.control) this.teams[cfg.control][0].controlled = true;
    }
    this.t = 0;
    this.time = 0;
    this.over = false; this.overT = 0;
    this.paused = false;
    this.stopped = false;            // 「停止」：战斗冻结，所有生物停在原来的姿势
    this.changing = false;           // 「更换」：点一张血条卡换掉那只
    this.shakeT = 0;
    this.camPos = new THREE.Vector3(0, 30, 44);
    this.camLook = new THREE.Vector3(0, 1.5, 0);
    this.oldFov = this.camera.fov;
    this.oldNear = this.camera.near; this.oldFar = this.camera.far;
    this.camera.fov = 50; this.camera.near = 0.5; this.camera.far = 700; this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.camPos);
    this.buildHud();
    input.releaseAll();
    this.touchLabels(true);
    this.banner(null, t('arena.fight'), 1400);
  }

  // ------------------------------------------------------------------
  buildHud() {
    const hud = document.createElement('div');
    hud.id = 'arena-hud';
    const card = (f) => `<div class="ar-card" data-f="${f.team}${this.fighters.indexOf(f)}">${this.cardInner(f)}</div>`;
    const teamCards = (team) => {
      if (!this.relay) return this.teams[team].map(card).join('');
      return this.roster[team].map((slot, i) => {
        const f = i === this.relayIdx[team] ? this.active[team] : null;
        const cls = f ? 'fighting' : i > this.relayIdx[team] ? 'waiting' : 'dead';
        return `<div class="ar-card ${cls}" data-f="${team}${i}">${f ? this.cardInner(f, i) : this.benchCardInner(slot, i)}</div>`;
      }).join('');
    };
    const isCtl = (this.cfg.mode === 'duel' || this.relay) && this.cfg.control;
    hud.innerHTML = `
      <div class="ar-top">
        <div class="ar-team a"><b>${t('arena.teamA')}${this.relay ? ` <small class="ar-sub">${t('arena.relay')}</small>` : ''}</b><div class="ar-cards">${teamCards('A')}</div></div>
        <div class="ar-mid"><div class="ar-time">0:00</div>
          <div class="ar-ctl">
            <button class="btn small ar-stop">⏸ ${t('arena.stop')}</button>
            <button class="btn small ghost ar-swap">🔄 ${t('arena.change')}</button>
            <button class="btn small ghost ar-view" aria-pressed="false">🎥 ${t('arena.view')}</button>
            <button class="btn small ghost ar-exit">☰ ${t('arena.menu')}</button>
          </div>
          <div class="ar-stopped hidden"></div>
        </div>
        <div class="ar-team b"><b>${this.relay ? `<small class="ar-sub">${t('arena.relay')}</small> ` : ''}${t('arena.teamB')}</b><div class="ar-cards">${teamCards('B')}</div></div>
      </div>
      <div class="ar-msg"></div>
      ${input.isTouch ? '' : `<div class="ar-help">${isCtl ? t('arena.help') : t('arena.helpAi')}</div>`}
      <div class="ar-overlay"></div>
      <div class="ar-pick hidden"></div>`;
    document.body.appendChild(hud);
    document.body.classList.add('arena-on');          // 触屏的暂停键会压住 B 组血条，斗兽场用自己的暂停按钮
    this.hud = hud;
    this.elCards = {};
    hud.querySelectorAll('.ar-card').forEach((c) => {
      this.bindCard(c);
      c.addEventListener('click', () => this.onCardClick(c.dataset.f));
    });
    this.elTime = hud.querySelector('.ar-time');
    this.elMsg = hud.querySelector('.ar-msg');
    this.elOver = hud.querySelector('.ar-overlay');
    this.elPick = hud.querySelector('.ar-pick');
    this.elStop = hud.querySelector('.ar-stop');
    this.elSwap = hud.querySelector('.ar-swap');
    this.elStopped = hud.querySelector('.ar-stopped');
    hud.querySelector('.ar-exit').addEventListener('click', () => this.togglePause(true));
    const view = hud.querySelector('.ar-view');
    view.addEventListener('click', () => {
      this.overhead = !this.overhead;
      view.classList.toggle('on', this.overhead);
      view.setAttribute('aria-pressed', String(this.overhead));
    });
    this.elStop.addEventListener('click', () => this.setStopped(!this.stopped));
    this.elSwap.addEventListener('click', () => this.setChanging(!this.changing));
  }

  cardInner(f, orderIdx = null) {
    const rate = (1 / f.atkCd0).toFixed(2).replace(/\.?0+$/, '');
    const ord = orderIdx != null ? `<span class="ord">#${orderIdx + 1}</span>` : '';
    const hpNum = this.relay ? `<span class="hpn">${Math.max(0, Math.ceil(f.hp))}/${f.maxHp}</span>` : '';
    return `<div class="nm">${ord}${f.controlled ? '🎮 ' : ''}${f.name}<span class="rt">${hpNum || `⚔️ ${t('stat.atkRate')} ${rate}${t('stat.perSec')}`}</span></div>
        ${f.kind === 'boss' ? this.movesHtml(f.info.def) : ''}
        <div class="hp"><i></i></div>
        ${f.canAwaken || f.canUlt ? '<div class="fv"><i></i></div>' : ''}`;
  }

  benchCardInner(slot, orderIdx) {
    const info = creatureInfo(slot.id);
    return `<div class="nm"><span class="ord">#${orderIdx + 1}</span>${info ? info.name : slot.id}<span class="rt">${t('arena.waiting')}</span></div>
        <div class="hp"><i style="width:100%"></i></div>`;
  }

  /** 首领卡片：每一招每秒能打出的伤害（召唤按整批计算） */
  movesHtml(def) {
    const list = (def.patterns || []).map((name) => {
      const n = moveDps(def, name);
      const label = (def.skills && def.skills[name]) || name;
      return `<span>${label} <b>${n == null ? t('arena.moveSummon') : t('arena.movePerSec', { n })}</b></span>`;
    });
    return list.length ? `<div class="mv">${list.join('')}</div>` : '';
  }

  bindCard(c) { this.elCards[c.dataset.f] = { hp: c.querySelector('.hp i'), fv: c.querySelector('.fv i'), hpn: c.querySelector('.hpn'), root: c }; }

  // ------------------------------------------------------------------
  //  停止 / 更换
  // ------------------------------------------------------------------
  setStopped(on) {
    if (this.over && on) return;
    this.stopped = on;
    if (!on) this.setChanging(false, true);
    this.elStop.innerHTML = on ? `▶ ${t('arena.resume')}` : `⏸ ${t('arena.stop')}`;
    this.elStop.classList.toggle('on', on);
    this.refreshStopped();
  }

  setChanging(on, quiet) {
    if (on && this.over) return;
    this.changing = on;
    if (on && !this.stopped) this.setStopped(true);
    this.elSwap.classList.toggle('on', on);
    this.hud.classList.toggle('changing', on);
    if (!on) { this.elPick.classList.add('hidden'); this.elPick.innerHTML = ''; }
    if (!quiet) this.refreshStopped();
  }

  refreshStopped() {
    this.elStopped.classList.toggle('hidden', !this.stopped);
    this.elStopped.textContent = this.changing ? t('arena.changeHint') : t('arena.stopped');
  }

  onCardClick(key) {
    if (!this.changing || this.over) return;
    if (this.relay) {
      const team = key[0], ri = +key.slice(1);
      if (ri < this.relayIdx[team]) return; // 已经退场的不能换
      const slot = this.roster[team][ri];
      if (!slot) return;
      const curInfo = creatureInfo(slot.id);
      mountPicker(this.elPick, {
        title: t('arena.changeTitle', { name: curInfo ? curInfo.name : slot.id }),
        kind: curInfo ? (curInfo.boss ? 'boss' : curInfo.kind) : 'dino',
        thumbs: this.app.thumbs,
        onClose: () => { this.elPick.classList.add('hidden'); this.elPick.innerHTML = ''; },
        onPick: (id) => { this.swapRelay(team, ri, id); this.setChanging(false); },
      });
      return;
    }
    const idx = +key.slice(1), f = this.fighters[idx];
    if (!f) return;
    mountPicker(this.elPick, {
      title: t('arena.changeTitle', { name: f.name }),
      kind: f.kind,
      thumbs: this.app.thumbs,
      onClose: () => { this.elPick.classList.add('hidden'); this.elPick.innerHTML = ''; },
      onPick: (id) => { this.swap(idx, id); this.setChanging(false); },
    });
  }

  /** 车轮战更换：当前上场中的原地换人，候战区的直接改队列 */
  swapRelay(team, ri, id) {
    const info = creatureInfo(id);
    if (!info) return;
    const oldSlot = this.roster[team][ri];
    const b = (oldSlot && oldSlot.boost) || emptyBoost();
    const slot = { id, boost: { ...emptyBoost(), ...b, ult: info.canBoost && b.ult, awaken: info.canBoost && b.awaken } };
    this.roster[team][ri] = slot;
    if (this.cfg[team][ri]) this.cfg[team][ri] = slot;
    const e = this.elCards[team + ri];
    if (ri === this.relayIdx[team] && this.active[team] && !this.active[team].dead) {
      const old = this.active[team];
      const fi = this.fighters.indexOf(old), ti = this.teams[team].indexOf(old);
      for (const s of this.fighters) if (s.owner === old && !s.dead) s.die();
      const nf = new Fighter(this, slot, team, 0, 1);
      nf.rosterIdx = ri;
      nf.pos.copy(old.pos); nf.heading = old.heading;
      nf.root.position.set(nf.pos.x, FLOOR, nf.pos.z); nf.root.rotation.y = nf.heading;
      nf.controlled = old.controlled;
      nf.model.update(0, nf.anim);
      old.dispose();
      if (fi >= 0) this.fighters[fi] = nf;
      if (ti >= 0) this.teams[team][ti] = nf;
      this.active[team] = nf;
      for (const f of this.fighters) if (f.target === old) f.target = null;
      if (e) { e.root.innerHTML = this.cardInner(nf, ri); this.bindCard(e.root); }
      this.fx.pillar(nf.pos, nf.radius * 1.3, 12, 1, TEAM_COL[team]);
      this.fx.ring(nf.pos, 8, 0.6, TEAM_COL[team]);
    } else if (e) {
      e.root.innerHTML = this.benchCardInner(slot, ri);
      this.bindCard(e.root);
    }
    this.updateHud();
  }

  /** 战斗中把第 idx 只换成 id：站在原来的位置、朝原来的方向，满血上场 */
  swap(idx, id) {
    const old = this.fighters[idx];
    if (!old || !creatureInfo(id)) return;
    const team = old.team, ti = this.teams[team].indexOf(old);
    const info = creatureInfo(id);
    const b = old.slot.boost || emptyBoost();
    const slot = { id, boost: { ...emptyBoost(), ...b, ult: info.canBoost && b.ult, awaken: info.canBoost && b.awaken } };
    for (const s of this.fighters) if (s.owner === old && !s.dead) s.die();
    const nf = new Fighter(this, slot, team, 0, 1);
    nf.pos.copy(old.pos); nf.heading = old.heading;
    nf.root.position.set(nf.pos.x, FLOOR, nf.pos.z); nf.root.rotation.y = nf.heading;
    nf.controlled = old.controlled;
    // 停止状态下也摆好姿势
    nf.model.update(0, nf.anim);
    old.dispose();
    this.fighters[idx] = nf;
    this.teams[team][ti] = nf;
    for (const f of this.fighters) if (f.target === old) f.target = null;
    // 选人配置也跟着换，「再来一局」用新阵容
    if (this.cfg[team][ti]) this.cfg[team][ti] = slot;
    const key = team + idx, e = this.elCards[key];
    if (e) { e.root.innerHTML = this.cardInner(nf); this.bindCard(e.root); }
    this.fx.pillar(nf.pos, nf.radius * 1.3, 12, 1, TEAM_COL[team]);
    this.fx.ring(nf.pos, 8, 0.6, TEAM_COL[team]);
    this.updateHud();
  }

  /** 首领召唤小兵：算在首领那一组，但不算胜负（首领死了它们一起倒下） */
  summon(owner, id, x, z) {
    if (!creatureInfo(id)) return null;
    const mine = this.fighters.filter((f) => f.owner === owner && !f.dead);
    // 最多保留两批，满员时依次替换最早召唤的存活小怪。
    if (mine.length >= 2 * (owner.info.def.summonCount ?? 2)) mine[0].die();
    const f = new Fighter(this, { id }, owner.team, 0, 1);
    f.summoned = true; f.owner = owner; f.castOnce = true;
    const r = Math.hypot(x, z), lim = R - 4;
    if (r > lim) { x *= lim / r; z *= lim / r; }
    f.pos.set(x, 0, z); f.heading = owner.heading;
    f.root.position.set(x, FLOOR, z); f.root.rotation.y = f.heading;
    f.atkCd = 0.6;
    this.fighters.push(f);
    this.teams[owner.team].push(f);
    this.fx.pillar(f.pos, 1.2, 8, 0.8, owner.info.def.projColor || 0xb04aff);
    this.fx.burst(f.pos, { n: 16, speed: 5, up: 5, life: 0.6, color: owner.info.def.projColor || 0xb04aff });
    return f;
  }

  touchLabels(on) {
    const root = document.getElementById('touch');
    if (!root) return;
    const set = (sel, text) => { const b = root.querySelector(sel + ' b'); if (b) b.textContent = text; };
    if (on) { set('.jump', t('arena.ultBtn')); set('.ult', t('arena.awakenBtn')); }
    else { set('.jump', t('touch.jump')); set('.ult', t('touch.ult')); }
  }

  togglePause(force) {
    if (this.over) return;
    if (this.changing) this.setChanging(false);
    this.paused = force === undefined ? !this.paused : force;
    this.elOver.innerHTML = this.paused ? `<div class="ar-box"><h2>${t('arena.paused')}</h2>
      <button class="btn" data-a="resume">${t('arena.resume')}</button>
      <button class="btn ghost" data-a="again">${t('arena.again')}</button>
      <button class="btn ghost" data-a="exit">${t('arena.back')}</button></div>` : '';
    this.bindOverlay();
  }

  bindOverlay() {
    this.elOver.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.a;
      if (a === 'resume') this.togglePause(false);
      else if (a === 'again') this.app.startArena(this.cfg);
      else this.app.exitArena();
    }));
  }

  banner(f, text, ms = 1600) {
    this.elMsg.textContent = text;
    this.elMsg.className = 'ar-msg show' + (f ? ' ' + f.team.toLowerCase() : '');
    clearTimeout(this._bt);
    this._bt = setTimeout(() => { this.elMsg.className = 'ar-msg'; }, ms);
  }

  shake(v) { this.shakeT = Math.max(this.shakeT, v); }

  // ------------------------------------------------------------------
  floatDmg(target, n, attackerTeam, big, kind) {
    const cls = (attackerTeam === 'A' ? 'arenaA' : 'arenaB') + (big ? ' big' : '') + (kind ? ' ' + kind : '');
    this.floats.add({ x: target.pos.x + (Math.random() - 0.5) * 1.2, y: (target.model.size.height || 2) * 0.9 * target.awakeScale, z: target.pos.z }, String(n), cls, big ? 1.1 : 0.85);
  }
  floatText(target, text, cls) {
    this.floats.add({ x: target.pos.x, y: (target.model.size.height || 2) + 0.5, z: target.pos.z }, text, cls, 1);
  }

  /** 圆形范围伤害：伤害 = 攻击方的敌人；返回命中数 */
  aoe(from, center, r, dmg, o = {}, ringKind) {
    let n = 0;
    const foes = this.teams[from.team === 'A' ? 'B' : 'A'];
    for (const f of foes) {
      if (f.dead || f.hidden) continue;
      const d = Math.hypot(f.pos.x - center.x, f.pos.z - center.z) - f.radius * 0.6;
      if (d <= r) { f.takeHit(dmg, from, o); n++; }
    }
    if (ringKind) this.fx.ring(center, r, 0.5, AWAKE_COL[from.team]);
    return n;
  }

  onDeath(f) {
    if (!f.summoned) this.world.cheer(1);
    this.shake(0.4);
    if (f.summoned || this.over) return;
    if (this.relay) {
      // 车轮战：检查双方是否还有未上场的候补；只要双方各自仍有存活或候补，就准备下一位上场
      const rem = (team) => {
        const curAlive = this.active[team] && !this.active[team].dead ? 1 : 0;
        const bench = Math.max(0, this.roster[team].length - this.relayIdx[team] - 1);
        return curAlive + bench;
      };
      const ra = rem('A'), rb = rem('B');
      if (ra === 0 || rb === 0) {
        this.over = true;
        this.winner = ra > 0 ? 'A' : rb > 0 ? 'B' : null;
        this.overT = 0;
        return;
      }
      // 还有后续队员：清掉残留弹幕与地面陷阱，等待倒地动画后让下一位满血上场，胜者保持剩余血量
      this.haz.dispose();
      this.relayPending = true;
      this.relayWait = 1.4;
      for (const team of ['A', 'B']) {
        const s = this.active[team];
        if (s && !s.dead) { s.dot = null; s.inferno = null; }
      }
      return;
    }
    const alive = (team) => this.teams[team].some((x) => !x.dead && !x.summoned);
    if (!alive('A') || !alive('B')) {
      this.over = true;
      this.winner = alive('A') ? 'A' : alive('B') ? 'B' : null;
      this.overT = 0;
    }
  }

  /** 车轮战下一位上场：败者离场、下一位满血入场，上一轮胜者保留当前剩余血量继续打 */
  advanceRelay() {
    this.relayPending = false;
    this.haz.dispose();
    const entered = [];
    for (const team of ['A', 'B']) {
      const cur = this.active[team];
      if (!cur || !cur.dead) continue;
      // 清除已倒下的主体及其召唤物
      for (let i = this.fighters.length - 1; i >= 0; i--) {
        const x = this.fighters[i];
        if (x === cur || x.owner === cur) {
          x.dispose();
          this.fighters.splice(i, 1);
          const tl = this.teams[x.team];
          const ti = tl.indexOf(x);
          if (ti >= 0) tl.splice(ti, 1);
        }
      }
      const oldCard = this.elCards[team + this.relayIdx[team]];
      if (oldCard) {
        oldCard.root.classList.remove('fighting', 'waiting');
        oldCard.root.classList.add('dead');
        oldCard.hp.style.width = '0%';
        if (oldCard.hpn) oldCard.hpn.textContent = `0/${cur.maxHp}`;
      }
      this.relayIdx[team]++;
      const ri = this.relayIdx[team];
      if (ri < this.roster[team].length) {
        const nf = new Fighter(this, this.roster[team][ri], team, 0, 1);
        nf.rosterIdx = ri;
        if (this.cfg.control === team) nf.controlled = true;
        this.fighters.push(nf);
        this.teams[team].push(nf);
        this.active[team] = nf;
        this.fx.pillar(nf.pos, nf.radius * 1.3, 14, 1.1, TEAM_COL[team]);
        this.fx.ring(nf.pos, 9, 0.7, TEAM_COL[team]);
        this.fx.burst(nf.pos, { n: 24, speed: 7, up: 6, life: 0.7, color: TEAM_COL[team] });
        const ec = this.elCards[team + ri];
        if (ec) {
          ec.root.classList.remove('waiting', 'dead');
          ec.root.classList.add('fighting');
          ec.root.innerHTML = this.cardInner(nf, ri);
          this.bindCard(ec.root);
        }
        entered.push({ team, f: nf, num: ri + 1 });
      } else {
        this.active[team] = null;
      }
    }
    // 胜者保持上一次剩余的血量继续战斗，仅重置招式/异常状态并避免与新上场对手重叠
    for (const team of ['A', 'B']) {
      const s = this.active[team];
      const foe = this.active[team === 'A' ? 'B' : 'A'];
      if (!s || s.dead) continue;
      if (!entered.some((e) => e.f === s)) {
        s.target = foe || null;
        s.sk = null;
        if (s.bm) s.endBossMove();
        s.atkT = -1; s.stun = 0; s.slow = 0; s.dot = null; s.inferno = null; s.vel.set(0, 0, 0);
        if (foe && s.pos.distanceTo(foe.pos) < s.radius + foe.radius + 6) {
          const sx = team === 'A' ? -1 : 1;
          s.pos.set(sx * (R * 0.36), 0, 0);
          s.root.position.set(s.pos.x, FLOOR, s.pos.z);
        }
        if (foe) s.heading = Math.atan2(foe.pos.x - s.pos.x, foe.pos.z - s.pos.z);
      }
    }
    if (entered.length === 1) {
      const e = entered[0];
      this.banner(e.f, t('arena.relayEnter', { team: t('arena.team' + e.team), n: e.num, name: e.f.name }), 1800);
    } else if (entered.length === 2) {
      this.banner(null, t('arena.relayBoth', { a: entered[0].f.name, b: entered[1].f.name }), 1800);
    }
    if (!this.active.A || !this.active.B) {
      this.over = true;
      this.winner = this.active.A ? 'A' : this.active.B ? 'B' : null;
      this.overT = 0;
    }
  }

  finish() {
    const w = this.winner;
    this.elOver.innerHTML = `<div class="ar-box ${w ? w.toLowerCase() : ''}">
      <h2>${w ? t('arena.win', { team: t('arena.team' + w) }) : t('arena.draw')}</h2>
      <button class="btn" data-a="again">${t('arena.again')}</button>
      <button class="btn ghost" data-a="exit">${t('arena.back')}</button></div>`;
    this.bindOverlay();
    for (const f of this.fighters) if (!f.dead) f.root.rotation.y += 0;
  }

  // ------------------------------------------------------------------
  update(dt) {
    if (input.pressed('pause') && !this.over) this.togglePause();
    const frozen = this.paused || this.stopped;
    this.floats.update(frozen ? 0 : dt, this.camera, window.innerWidth, window.innerHeight);
    if (!frozen) {
      this.t += dt;
      if (!this.over) this.time += dt;
      if (this.relayPending && !this.over) {
        this.relayWait -= dt;
        // 过渡期间只播倒地动画和特效，胜者保持原样与剩余血量
        for (const f of this.fighters) {
          if (f.dead) f.update(dt, [], []);
          else { f.anim.t += dt; f.anim.move = 0; f.anim.attack = -1; f.anim.skill = -1; f.model.update(dt, f.anim); }
        }
        this.fx.update(dt);
        if (this.relayWait <= 0) this.advanceRelay();
      } else {
        for (const f of this.fighters) {
          const foes = this.teams[f.team === 'A' ? 'B' : 'A'];
          f.bossThink(dt, foes);
          f.update(dt, foes, this.teams[f.team]);
        }
        this.haz.update(dt);
        this.fx.update(dt);
      }
      // 倒下的召唤物过一会儿清掉
      for (let i = this.fighters.length - 1; i >= 0; i--) {
        const f = this.fighters[i];
        if (f.summoned && f.dead && f.deadT >= 1 && (f.goneT = (f.goneT || 0) + dt) > 2) {
          f.dispose();
          this.fighters.splice(i, 1);
          const tl = this.teams[f.team];
          tl.splice(tl.indexOf(f), 1);
        }
      }
      // 时间到：按剩余血量比例判胜负
      const maxTime = this.relay ? 600 : 240;
      if (!this.over && this.time > maxTime) {
        let a, b;
        if (this.relay) {
          const ratioR = (team) => {
            let cur = 0, tot = 0;
            this.roster[team].forEach((slot, i) => {
              const info = creatureInfo(slot.id);
              const bl = { ...emptyBoost(), ...(slot.boost || {}) };
              const mh = info.hp + bl.gem * GEM.hp + (bl.power ? BOOST.powerHp : 0) + (bl.black ? BOOST.blackHp : 0) + cardHp(info);
              tot += mh;
              if (i === this.relayIdx[team] && this.active[team]) cur += Math.max(0, this.active[team].hp);
              else if (i > this.relayIdx[team]) cur += mh;
            });
            return tot ? cur / tot : 0;
          };
          a = ratioR('A'); b = ratioR('B');
        } else {
          const main = (team) => this.teams[team].filter((x) => !x.summoned);
          const ratio = (team) => main(team).reduce((s, x) => s + x.hp, 0) / main(team).reduce((s, x) => s + x.maxHp, 0);
          a = ratio('A'); b = ratio('B');
        }
        this.over = true; this.winner = Math.abs(a - b) < 0.01 ? null : a > b ? 'A' : 'B';
      }
      if (this.over) { this.overT += dt; if (this.overT > 1.6 && !this.finished) { this.finished = true; this.setChanging(false); this.finish(); } }
    }
    this.world.update(dt, this.t, this.camLook);
    this.updateCamera(dt);
    this.updateHud();
  }

  updateCamera(dt) {
    // 以所有活着的战士为中心，镜头固定从 +z 方向看向竞技场（A 在左、B 在右）
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, n = 0;
    const ctl = this.fighters.find((f) => f.controlled && !f.dead);
    for (const f of this.fighters) {
      if (f.dead || f.summoned) continue;
      minX = Math.min(minX, f.pos.x - f.radius); maxX = Math.max(maxX, f.pos.x + f.radius);
      minZ = Math.min(minZ, f.pos.z - f.radius); maxZ = Math.max(maxZ, f.pos.z + f.radius); n++;
    }
    if (!n) { minX = maxX = minZ = maxZ = 0; }
    let cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    if (ctl) { cx = cx * 0.5 + ctl.pos.x * 0.5; cz = cz * 0.5 + ctl.pos.z * 0.5; }
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const ext = Math.max((maxX - minX) / Math.max(0.7, aspect * 0.9), (maxZ - minZ) * 1.3);
    const dist = clamp(ext * 0.95 + 21, 28, 64) * (aspect < 1 ? 1.35 : 1);
    const want = this.overhead
      ? _a.set(cx, dist * 1.12, cz + dist * 0.16)
      : _a.set(cx * 0.7, dist * 0.62, cz + dist * 0.92);
    this.camPos.x = damp(this.camPos.x, want.x, 2.2, dt);
    this.camPos.y = damp(this.camPos.y, want.y, 2.2, dt);
    this.camPos.z = damp(this.camPos.z, want.z, 2.2, dt);
    this.camLook.x = damp(this.camLook.x, cx, 3, dt);
    this.camLook.z = damp(this.camLook.z, cz, 3, dt);
    this.camLook.y = 1.5;
    this.camera.position.copy(this.camPos);
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt * 2);
      this.camera.position.x += (Math.random() - 0.5) * this.shakeT * 1.2;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeT * 1.2;
    }
    this.camera.lookAt(this.camLook);
    // 在圆场切线内侧剖开近处的看台，给凸出的门框、旗帜也留出余量。
    const { x, z } = this.camera.position;
    const radius = Math.max(1, Math.hypot(x, z));
    this.world.standClip.setComponents(-x / radius, 0, -z / radius, (R - 3) ** 2 / radius);
  }

  updateHud() {
    this.elTime.textContent = `${Math.floor(this.time / 60)}:${String(Math.floor(this.time % 60)).padStart(2, '0')}`;
    if (this.relay) {
      for (const team of ['A', 'B']) {
        const f = this.active[team];
        const e = this.elCards[team + this.relayIdx[team]];
        if (!f || !e) continue;
        const r = Math.max(0, f.hp / f.maxHp);
        e.hp.style.width = (r * 100).toFixed(1) + '%';
        if (e.hpn) e.hpn.textContent = `${Math.max(0, Math.ceil(f.hp))}/${f.maxHp}`;
        if (e.fv) { e.fv.style.width = f.fever.toFixed(0) + '%'; e.fv.parentElement.classList.toggle('full', f.fever >= 100); }
        e.root.classList.toggle('dead', f.dead);
      }
      return;
    }
    this.fighters.forEach((f, i) => {
      if (f.summoned) return;
      const e = this.elCards[f.team + i];
      if (!e) return;
      const r = Math.max(0, f.hp / f.maxHp);
      e.hp.style.width = (r * 100).toFixed(1) + '%';
      if (e.fv) { e.fv.style.width = f.fever.toFixed(0) + '%'; e.fv.parentElement.classList.toggle('full', f.fever >= 100); }
      e.root.classList.toggle('dead', f.dead);
    });
  }

  dispose() {
    clearTimeout(this._bt);
    this.touchLabels(false);
    for (const f of this.fighters) f.dispose();
    this.fighters.length = 0;
    this.floats.clear();
    this.haz.dispose();
    this.fx.dispose();
    this.app.renderer.localClippingEnabled = this.oldClipping;
    this.world.dispose();
    this.hud.remove();
    document.body.classList.remove('arena-on');
    this.camera.fov = this.oldFov || 60; this.camera.near = this.oldNear || 0.1; this.camera.far = this.oldFar || 1500; this.camera.updateProjectionMatrix();
    input.releaseAll();
  }
}
