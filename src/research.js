// =====================================================================
//  恐龙研究院：自然界真实恐龙数据（身长 / 体重 / 食性）与恐龙大融合算法
//  · 身长（米）与体重（千克）采用古生物学界公认的成年个体代表值
//  · 融合支持 2 或 3 只恐龙：
//    - 各项数值、身长、体重均取融合恐龙中的最大值
//    - 攻击方式与食物取全部融合恐龙的并集
//    - 特征融合：若多只恐龙在同一部位特征重合，则按该部位对应的数值高低裁定，
//      数值高者保留该部位特征，另一只自动从其他部位表现自身特征
// =====================================================================
import { DINOS } from './data.js';
import { t, getLang } from './i18n.js';

/** 每个部位发生特征重合时用来比高低的指标 */
export const SLOT_STAT = {
  back:  'def',      // 背部（骨甲 / 背板 / 背帆 / 背棘）比防御
  tail:  'atk',      // 尾部（尾锤 / 尾刺 / 鞭尾）比攻击
  head:  'atk',      // 头部（头骨 / 巨角 / 头盾 / 鳄吻 / 圆顶）比攻击
  arms:  'atkRate',  // 前肢（巨爪 / 拇指刺 / 羽臂）比攻速
  legs:  'speed',    // 下肢（镰刀脚爪 / 疾跑长腿）比速度
  wings: 'speed',    // 双翼比速度
  neck:  'lengthM',  // 颈部（长颈 / 颈褶 / 颈板）比身长
  skin:  'hp',       // 体表（羽毛 / 条纹 / 斑点 / 侧刺）比生命
};

/** 全部 24 种恐龙的自然界真实身长（米）、体重（千克）、食物及可融合解剖特征 */
export const DINO_BIO = {
  trex: {
    lengthM: 12.3, weightKg: 8800,
    foods: ['largeDinoMeat', 'carrion'],
    traits: [
      { slot: 'head', feature: 'tyrantSkull', key: 'tyrantSkull' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
      { slot: 'skin', feature: 'stripes', key: 'stripes' },
    ],
  },
  triceratops: {
    lengthM: 8.5, weightKg: 8000,
    foods: ['lowPlants', 'ferns', 'cycads'],
    traits: [
      { slot: 'head', feature: 'threeHorns', extra: ['frill'], key: 'threeHorns' },
      { slot: 'neck', feature: 'frill', key: 'frill' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
    ],
  },
  raptor: {
    lengthM: 2.0, weightKg: 15,
    foods: ['smallLizards', 'smallMammals', 'eggs'],
    traits: [
      { slot: 'legs', feature: 'sickleClaw', key: 'sickleClaw' },
      { slot: 'skin', feature: 'feathers', key: 'feathers' },
      { slot: 'arms', feature: 'armFeathers', key: 'armFeathers' },
    ],
  },
  stegosaurus: {
    lengthM: 9.0, weightKg: 5000,
    foods: ['ferns', 'shrubs', 'cycads'],
    traits: [
      { slot: 'back', feature: 'plates', key: 'plates' },
      { slot: 'tail', feature: 'thagomizer', key: 'thagomizer' },
      { slot: 'neck', feature: 'neckPlates', key: 'neckPlates' },
    ],
  },
  brachiosaurus: {
    lengthM: 21.0, weightKg: 35000,
    foods: ['tallLeaves', 'conifers'],
    traits: [
      { slot: 'neck', feature: 'highNeck', key: 'highNeck' },
      { slot: 'skin', feature: 'spots', key: 'spots' },
      { slot: 'head', feature: 'brachioCrest', key: 'brachioCrest' },
    ],
  },
  spinosaurus: {
    lengthM: 14.0, weightKg: 7400,
    foods: ['largeFish', 'aquaticPrey'],
    traits: [
      { slot: 'back', feature: 'sail', key: 'sail' },
      { slot: 'head', feature: 'crocSnout', key: 'crocSnout' },
      { slot: 'arms', feature: 'thumbClaw', key: 'thumbClaw' },
    ],
  },
  ankylosaurus: {
    lengthM: 8.0, weightKg: 6000,
    foods: ['shrubs', 'ferns', 'berries'],
    traits: [
      { slot: 'back', feature: 'armor', key: 'armor' },
      { slot: 'tail', feature: 'tailClub', key: 'tailClub' },
      { slot: 'head', feature: 'ankyloHorns', key: 'ankyloHorns' },
      { slot: 'skin', feature: 'sideSpikes', key: 'sideSpikes' },
    ],
  },
  pteranodon: {
    lengthM: 6.0, weightKg: 25, wingspan: true,
    foods: ['oceanFish', 'squid'],
    traits: [
      { slot: 'wings', feature: 'wings', key: 'wings' },
      { slot: 'head', feature: 'headCrest', key: 'headCrest' },
      { slot: 'skin', feature: 'feathers', key: 'headCrest' },
    ],
  },
  parasaurolophus: {
    lengthM: 9.5, weightKg: 2500,
    foods: ['leaves', 'pineNeedles', 'waterPlants'],
    traits: [
      { slot: 'head', feature: 'tubeCrest', key: 'tubeCrest' },
      { slot: 'skin', feature: 'stripes', key: 'stripes' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
    ],
  },
  allosaurus: {
    lengthM: 9.7, weightKg: 2300,
    foods: ['largeDinoMeat', 'mediumDinoMeat'],
    traits: [
      { slot: 'head', feature: 'browHorns', key: 'browHorns' },
      { slot: 'arms', feature: 'thumbClaw', key: 'thumbClaw' },
      { slot: 'skin', feature: 'stripes', key: 'stripes' },
    ],
  },
  carnotaurus: {
    lengthM: 7.8, weightKg: 1500,
    foods: ['mediumDinoMeat', 'smallDinoMeat'],
    traits: [
      { slot: 'head', feature: 'bullHorns', key: 'bullHorns' },
      { slot: 'skin', feature: 'spots', key: 'spots' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
    ],
  },
  dilophosaurus: {
    lengthM: 6.0, weightKg: 400,
    foods: ['smallDinoMeat', 'largeFish'],
    traits: [
      { slot: 'head', feature: 'doubleCrest', key: 'doubleCrest' },
      { slot: 'neck', feature: 'neckFrill', key: 'neckFrill' },
      { slot: 'skin', feature: 'stripes', key: 'stripes' },
    ],
  },
  pachycephalosaurus: {
    lengthM: 4.5, weightKg: 450,
    foods: ['leaves', 'seeds', 'fruits', 'insects'],
    traits: [
      { slot: 'head', feature: 'dome', key: 'dome' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
      { slot: 'skin', feature: 'sideSpikes', key: 'sideSpikes' },
    ],
  },
  iguanodon: {
    lengthM: 10.0, weightKg: 3500,
    foods: ['ferns', 'horsetails', 'leaves'],
    traits: [
      { slot: 'arms', feature: 'thumbSpike', key: 'thumbSpike' },
      { slot: 'head', feature: 'beak', key: 'beak' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
    ],
  },
  giganotosaurus: {
    lengthM: 12.5, weightKg: 8000,
    foods: ['largeDinoMeat'],
    traits: [
      { slot: 'head', feature: 'tyrantSkull', key: 'gigaJaw' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
      { slot: 'skin', feature: 'stripes', key: 'stripes' },
    ],
  },
  therizinosaurus: {
    lengthM: 9.5, weightKg: 5000,
    foods: ['leaves', 'twigs', 'fruits'],
    traits: [
      { slot: 'arms', feature: 'longClaws', key: 'longClaws' },
      { slot: 'skin', feature: 'feathers', key: 'feathers' },
      { slot: 'neck', feature: 'longNeck', key: 'longNeck' },
    ],
  },
  baryonyx: {
    lengthM: 9.0, weightKg: 1700,
    foods: ['largeFish', 'smallDinoMeat'],
    traits: [
      { slot: 'arms', feature: 'thumbClaw', key: 'thumbClaw' },
      { slot: 'head', feature: 'crocSnout', key: 'crocSnout' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
    ],
  },
  diplodocus: {
    lengthM: 26.0, weightKg: 14000,
    foods: ['leaves', 'ferns', 'conifers'],
    traits: [
      { slot: 'tail', feature: 'whipTail', key: 'whipTail' },
      { slot: 'neck', feature: 'longNeck', key: 'longNeck' },
      { slot: 'skin', feature: 'stripes', key: 'stripes' },
    ],
  },
  styracosaurus: {
    lengthM: 5.5, weightKg: 2700,
    foods: ['lowPlants', 'cycads', 'palmLeaves'],
    traits: [
      { slot: 'head', feature: 'spikedFrill', extra: ['noseHorn'], key: 'spikedFrill' },
      { slot: 'neck', feature: 'spikedFrill', key: 'spikedFrill' },
      { slot: 'skin', feature: 'sideSpikes', key: 'sideSpikes' },
    ],
  },
  gallimimus: {
    lengthM: 6.0, weightKg: 440,
    foods: ['shoots', 'insects', 'smallAnimals', 'eggs'],
    traits: [
      { slot: 'legs', feature: 'runnerLegs', key: 'runnerLegs' },
      { slot: 'neck', feature: 'longNeck', key: 'longNeck' },
      { slot: 'skin', feature: 'feathers', key: 'feathers' },
    ],
  },
  carcharodontosaurus: {
    lengthM: 12.5, weightKg: 6500,
    foods: ['largeDinoMeat'],
    traits: [
      { slot: 'head', feature: 'tyrantSkull', key: 'sharkTeeth' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
      { slot: 'skin', feature: 'stripes', key: 'stripes' },
    ],
  },
  yutyrannus: {
    lengthM: 9.0, weightKg: 1400,
    foods: ['largeDinoMeat', 'mediumDinoMeat'],
    traits: [
      { slot: 'skin', feature: 'feathers', key: 'feathers' },
      { slot: 'head', feature: 'tyrantSkull', key: 'tyrantSkull' },
      { slot: 'arms', feature: 'armFeathers', key: 'armFeathers' },
    ],
  },
  gigantoraptor: {
    lengthM: 8.0, weightKg: 1400,
    foods: ['shoots', 'fruits', 'smallAnimals', 'eggs'],
    traits: [
      { slot: 'skin', feature: 'feathers', key: 'feathers' },
      { slot: 'head', feature: 'beak', key: 'beak' },
      { slot: 'arms', feature: 'armFeathers', key: 'armFeathers' },
    ],
  },
  ceratosaurus: {
    lengthM: 6.5, weightKg: 550,
    foods: ['mediumDinoMeat', 'largeFish', 'aquaticPrey'],
    traits: [
      { slot: 'head', feature: 'snoutHorn', key: 'snoutHorn' },
      { slot: 'back', feature: 'dorsalSpikes', key: 'dorsalSpikes' },
      { slot: 'skin', feature: 'stripes', key: 'stripes' },
    ],
  },
};

export function dinoBio(id) {
  return DINO_BIO[id] || { lengthM: 8, weightKg: 2000, foods: ['leaves'], traits: [] };
}

export function formatLength(lengthM, wingspan = false) {
  const num = Number.isInteger(lengthM) ? String(lengthM) : lengthM.toFixed(1).replace(/\.0$/, '');
  return wingspan ? t('research.wingspanVal', { n: num }) : t('research.lengthVal', { n: num });
}

export function formatWeight(weightKg) {
  if (weightKg >= 1000) {
    const tons = weightKg / 1000;
    const num = Number.isInteger(tons) ? String(tons) : tons.toFixed(1).replace(/\.0$/, '');
    return t('research.tonVal', { n: num });
  }
  return t('research.kgVal', { n: Math.round(weightKg) });
}

function statOf(dino, statKey) {
  if (statKey === 'lengthM') return dinoBio(dino.id).lengthM;
  if (statKey === 'weightKg') return dinoBio(dino.id).weightKg;
  return dino.stats[statKey] ?? 0;
}

export function formatStatVal(statKey, val) {
  if (statKey === 'def') return Math.round(val * 100) + '%';
  if (statKey === 'lengthM') return formatLength(val);
  if (statKey === 'weightKg') return formatWeight(val);
  if (statKey === 'atkRate') return String(+(+val).toFixed(2));
  if (statKey === 'reach') return val.toFixed(1);
  return String(Math.round(val * 10) / 10);
}

/** 融合名字：中文取每只恐龙的核心字拼成炫酷的融合名，其他语言用连字符拼合 */
export function buildFusionName(dinos) {
  if (getLang() === 'zh-CN') {
    const parts = dinos.map((d, i) => {
      let s = d.name;
      if (i < dinos.length - 1 && s.endsWith('龙') && s.length > 1) s = s.slice(0, -1);
      if (s.length > 3) s = s.slice(0, 2);
      return s;
    });
    const joined = parts.join('');
    return joined.endsWith('龙') ? joined : joined + '龙';
  }
  const parts = dinos.map((d) => d.name.split(/[\s-]+/)[0].slice(0, 6));
  return parts.join('-') + (getLang() === 'ja' ? '融合体' : ' Hybrid');
}

/**
 * 融合 2 或 3 只恐龙，返回可直接传给 createDinoModel() 的恐龙定义，并附带 fusion 报告：
 * - stats / lengthM / weightKg：全部取最大值
 * - attacks / foods：全部取并集
 * - 特征重合时按该部位对应数值高低决胜，落败的恐龙自动从其他空余部位表现自身特征
 */
export function fuseDinos(ids) {
  const dinos = ids.map((id) => DINOS.find((d) => d.id === id)).filter(Boolean);
  if (dinos.length < 2) return null;

  // 1. 各项数值、身长、体重均取最大值
  const statKeys = ['hp', 'atk', 'def', 'speed', 'atkRate', 'reach'];
  const stats = {};
  const statWinners = {};
  for (const k of statKeys) {
    let best = dinos[0];
    for (const d of dinos) if (d.stats[k] > best.stats[k]) best = d;
    stats[k] = best.stats[k];
    statWinners[k] = best.name;
  }
  let bestLen = dinos[0], bestWt = dinos[0];
  for (const d of dinos) {
    if (dinoBio(d.id).lengthM > dinoBio(bestLen.id).lengthM) bestLen = d;
    if (dinoBio(d.id).weightKg > dinoBio(bestWt.id).weightKg) bestWt = d;
  }
  const lengthM = dinoBio(bestLen.id).lengthM;
  const weightKg = dinoBio(bestWt.id).weightKg;
  const allWingspan = dinos.every((d) => dinoBio(d.id).wingspan);

  // 2. 攻击方式和食物：全部取并集
  const attacks = [...new Set(dinos.map((d) => d.attack))];
  const foods = [...new Set(dinos.flatMap((d) => dinoBio(d.id).foods))];

  // 3. 选择基础体型骨架（优先陆地恐龙中生命最高的，再比体重；翼龙若参与融合则直接长出双翼）
  const land = dinos.filter((d) => d.body !== 'pterosaur');
  const pool = land.length ? land : dinos;
  const chassis = pool.reduce((a, b) => (b.stats.hp > a.stats.hp || (b.stats.hp === a.stats.hp && dinoBio(b.id).weightKg > dinoBio(a.id).weightKg) ? b : a));

  // 4. 特征分配与重合裁定
  // 每只恐龙先申报自己的前两个核心特征（双槽竞争最直观，例如甲龙的背甲+尾锤 vs 剑龙的骨板+尾刺）
  const claimsBySlot = new Map();
  for (const d of dinos) {
    const list = dinoBio(d.id).traits;
    // 第一特征必定申报；第二特征在属于头部/背部/尾部/前肢/双翼时也申报，让双部位重合（如甲龙+剑龙）完整触发
    const primary = list.slice(0, Math.min(2, list.length));
    for (const tr of primary) {
      if (!claimsBySlot.has(tr.slot)) claimsBySlot.set(tr.slot, []);
      claimsBySlot.get(tr.slot).push({ dino: d, trait: tr });
    }
  }

  const slotWinner = new Map();   // slot -> { dino, trait, stat, contested, losers }
  const lostDinos = new Set();    // 在某个重合部位落败、需要从其他方面表现的恐龙
  const wonCount = new Map(dinos.map((d) => [d.id, 0]));
  const conflicts = [];

  for (const [slot, claims] of claimsBySlot.entries()) {
    const stat = SLOT_STAT[slot] || 'atk';
    // 同一只恐龙不会重复竞争同一部位
    const sorted = [...claims].sort((a, b) => {
      const va = statOf(a.dino, stat), vb = statOf(b.dino, stat);
      if (vb !== va) return vb - va;
      return b.dino.stats.hp - a.dino.stats.hp;
    });
    const win = sorted[0];
    const losers = sorted.slice(1);
    slotWinner.set(slot, { dino: win.dino, trait: win.trait, stat, contested: losers.length > 0, losers });
    wonCount.set(win.dino.id, (wonCount.get(win.dino.id) || 0) + 1);
    if (losers.length > 0) {
      for (const l of losers) lostDinos.add(l.dino.id);
      conflicts.push({
        slot,
        stat,
        winner: win.dino,
        winnerVal: statOf(win.dino, stat),
        winnerTrait: win.trait,
        losers: losers.map((l) => ({ dino: l.dino, val: statOf(l.dino, stat), trait: l.trait })),
      });
    }
  }

  // 5. 落败或尚未有专属表现的恐龙，自动从空余部位表现自己
  const altExpressions = [];
  for (const d of dinos) {
    if (!lostDinos.has(d.id) && (wonCount.get(d.id) || 0) > 0) continue;
    const list = dinoBio(d.id).traits;
    let picked = null;
    for (const tr of list) {
      if (!slotWinner.has(tr.slot)) {
        slotWinner.set(tr.slot, { dino: d, trait: tr, stat: SLOT_STAT[tr.slot] || 'hp', contested: false, losers: [], isAlt: true });
        wonCount.set(d.id, (wonCount.get(d.id) || 0) + 1);
        picked = tr;
        break;
      }
    }
    if (picked) {
      altExpressions.push({ dino: d, slot: picked.slot, trait: picked });
    } else {
      // 如果所有预设槽位都已被占满，用该恐龙的招牌花纹/羽饰或配色做叠加表现
      const fallback = list[list.length - 1] || { slot: 'skin', feature: 'stripes', key: 'stripes' };
      altExpressions.push({ dino: d, slot: 'color', trait: fallback, colorOnly: true });
    }
  }

  // 6. 汇总最终模型特征集合
  const features = new Set();
  const slotFeatures = {};
  for (const [slot, entry] of slotWinner.entries()) {
    features.add(entry.trait.feature);
    slotFeatures[slot] = entry.trait.feature;
    if (entry.trait.extra) for (const ex of entry.trait.extra) features.add(ex);
  }
  for (const alt of altExpressions) {
    if (!alt.colorOnly && alt.trait.feature) features.add(alt.trait.feature);
  }

  // 7. 混合颜色：骨架主色 + 第二只点缀色（用于背板/骨甲/条纹）+ 第三只（或第二只）高光特征色（用于双翼/角/羽）
  const others = dinos.filter((d) => d.id !== chassis.id);
  const c2 = others[0] || chassis;
  const c3 = others[1] || c2;
  const eyeOwner = dinos.reduce((a, b) => (b.stats.atk > a.stats.atk ? b : a));
  const colors = {
    main: chassis.colors.main,
    belly: chassis.colors.belly,
    accent: c2.colors.accent ?? c2.colors.main,
    extra: c3.colors.extra ?? c3.colors.accent ?? c2.colors.extra,
    eye: eyeOwner.colors.eye,
  };

  // 8. 构造可直接交给 createDinoModel() 的定义
  const headOwner = slotWinner.get('head')?.dino || chassis;
  const neckOwner = slotWinner.get('neck')?.dino || null;
  const tailOwner = slotWinner.get('tail')?.dino || null;
  const scale = Math.min(1.55, Math.max(0.95, Math.max(...dinos.map((d) => d.scale))));

  const traitList = [];
  for (const [slot, entry] of slotWinner.entries()) {
    traitList.push({
      slot,
      dino: entry.dino,
      trait: entry.trait,
      stat: entry.stat,
      contested: entry.contested,
      isAlt: !!entry.isAlt,
    });
  }

  return {
    id: 'fusion_' + dinos.map((d) => d.id).join('_'),
    modelId: chassis.id,
    name: buildFusionName(dinos),
    en: dinos.map((d) => d.en).join(' × '),
    era: [...new Set(dinos.map((d) => d.era))].join(' · '),
    body: chassis.body,
    scale,
    riderScale: chassis.riderScale || 1,
    noSaddle: true,
    features: [...features],
    colors,
    stats,
    attack: attacks[0],
    skill: chassis.skill,
    fusion: {
      parents: dinos,
      chassis,
      headOwnerId: headOwner.id,
      neckOwnerId: neckOwner ? neckOwner.id : null,
      tailOwnerId: tailOwner ? tailOwner.id : null,
      slotFeatures,
      traits: traitList,
      conflicts,
      altExpressions,
      attacks,
      foods,
      stats,
      lengthM,
      weightKg,
      allWingspan,
      statWinners,
      lengthWinner: bestLen.name,
      weightWinner: bestWt.name,
    },
  };
}
