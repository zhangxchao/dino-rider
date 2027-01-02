// =====================================================================
//  游戏数据：恐龙 / 骑手 / 怪物 / 首领 / 关卡 / 升级
//  所有模块共享这份数据（模型构建、玩法逻辑、界面）。
// =====================================================================

// 近战攻击动作风格（模型动画 & 玩法判定共用）
//   bite 撕咬 | horn 角顶 | claw 爪击 | tail 尾击 | stomp 踩踏 | peck 啄击 | headbutt 头槌 | kick 踢击
// 技能类型（玩法逻辑实现 / 模型可按类型做专属动画）
//   roar 咆哮 | charge 冲锋 | pounce 飞扑 | spin 旋风 | stomp 震地 | frenzy 狂暴
//   fortress 堡垒 | dive 俯冲 | sonic 音波 | venom 毒液 | wave 音爆 | spikes 尖刺 | sprint 疾跑 | hateStomp 仇恨重踏

export const DINOS = [
  {
    id: 'trex', name: '霸王龙', en: 'Tyrannosaurus Rex', era: '白垩纪晚期',
    desc: '史上最著名的掠食者，巨大的头颅与恐怖咬合力，一口就能撕碎强敌。',
    body: 'theropod', scale: 1.3, riderScale: 1.0,
    features: ['bigHead', 'tinyArms', 'stripes', 'tyrantSkull'],
    colors: { main: 0x5f7a3a, belly: 0xd8c79a, accent: 0x34431f, extra: 0x8a5a2a, eye: 0xffc400 },
    stats: { hp: 320, atk: 38, def: 0.2, speed: 9.5, reach: 2.6, atkRate: 0.85 },
    ult: 'blaze',   // 终极技能（狂热槽满按 R）：烈火四溅，替代默认的远古觉醒
    attack: 'bite',
    skill: { type: 'roar', name: '霸王咆哮', desc: '震耳欲聋的咆哮，伤害前方整条道路上的敌人并眩晕 2.5 秒。', cd: 12, power: 1.5, radius: 14, stun: 2.5 },
  },
  {
    id: 'triceratops', name: '三角龙', en: 'Triceratops', era: '白垩纪晚期',
    desc: '三根巨角与坚固颈盾，防御与冲撞兼备的重装战士。',
    body: 'ceratopsian', scale: 1.15, riderScale: 1.0,
    features: ['threeHorns', 'frill'],
    colors: { main: 0x6d7f8f, belly: 0xc9c2a8, accent: 0xc0533a, extra: 0xf1e3c0, eye: 0xffd24a },
    stats: { hp: 290, atk: 24, def: 0.3, speed: 9, reach: 2.2, atkRate: 0.9 },
    attack: 'horn',
    skill: { type: 'charge', name: '三角冲锋', desc: '低头无敌冲锋 1.5 秒，撞飞沿途所有怪物；首领战时射出冲击波。', cd: 8, power: 2.5, dist: 24, speedMul: 2.6 },
  },
  {
    id: 'raptor', name: '迅猛龙', en: 'Velociraptor', era: '白垩纪晚期',
    desc: '聪明敏捷的羽毛猎手，脚上的镰刀爪让猎物闻风丧胆。',
    body: 'theropod', scale: 0.72, riderScale: 0.8,
    features: ['feathers', 'sickleClaw', 'stripes'],
    colors: { main: 0xb5763a, belly: 0xead2a8, accent: 0x5b2e14, extra: 0x2f6f8f, eye: 0xffe14a },
    stats: { hp: 170, atk: 16, def: 0.05, speed: 15.5, reach: 1.8, atkRate: 1.8 },
    attack: 'claw',
    skill: { type: 'pounce', name: '迅猛飞扑', desc: '高高跃起（空中无敌），落地造成范围伤害并释放冲击波。', cd: 6, power: 1.85, radius: 6, dist: 20 },
  },
  {
    id: 'stegosaurus', name: '剑龙', en: 'Stegosaurus', era: '侏罗纪晚期',
    desc: '背负双排骨板，尾端四根尖刺是它最致命的武器。',
    body: 'stegosaur', scale: 1.1, riderScale: 1.0,
    features: ['plates', 'thagomizer'],
    colors: { main: 0x7a8a4a, belly: 0xd6cfa0, accent: 0xc4553a, extra: 0xe8b04a, eye: 0xffd24a },
    stats: { hp: 290, atk: 26, def: 0.25, speed: 8.5, reach: 2.8, atkRate: 0.85 },
    attack: 'tail',
    skill: { type: 'spin', name: '骨刺旋风', desc: '原地旋转甩尾，三连击周围敌人，还能打散飞来的子弹。', cd: 9, power: 1.7, radius: 8, hits: 3 },
  },
  {
    id: 'brachiosaurus', name: '腕龙', en: 'Brachiosaurus', era: '侏罗纪晚期',
    desc: '高耸入云的巨型植食者，一脚踏下地动山摇。',
    body: 'sauropod', scale: 1.55, riderScale: 1.0,
    features: ['highNeck', 'spots'],
    colors: { main: 0x7d8f9a, belly: 0xd8d2bf, accent: 0x55636e, extra: 0xa3b86a, eye: 0x222222 },
    stats: { hp: 410, atk: 26, def: 0.25, speed: 7.5, reach: 2.6, atkRate: 0.6 },
    attack: 'stomp',
    skill: { type: 'stomp', name: '大地震踏', desc: '人立而起重重踏地，冲击波沿道路向前连续推进。', cd: 12, power: 1.4, radius: 18, waves: 3 },
  },
  {
    id: 'spinosaurus', name: '棘龙', en: 'Spinosaurus', era: '白垩纪中期',
    desc: '背生巨帆的河流霸主，最大的肉食恐龙之一。',
    body: 'theropod', scale: 1.5, riderScale: 1.0,
    features: ['sail', 'crocSnout'],
    colors: { main: 0x4f5f6a, belly: 0xc8bfa8, accent: 0xd46a2a, extra: 0x2a3a44, eye: 0xffb000 },
    stats: { hp: 330, atk: 28, def: 0.15, speed: 10, reach: 2.6, atkRate: 0.95 },
    attack: 'bite',
    skill: { type: 'frenzy', name: '狂暴撕咬', desc: '6 秒内射速翻倍、撕咬加速，并且撕咬可以吸血。', cd: 14, duration: 6, rateMul: 2.2, lifesteal: 0.25 },
  },
  {
    id: 'ankylosaurus', name: '甲龙', en: 'Ankylosaurus', era: '白垩纪晚期',
    desc: '全身披挂骨甲的活体坦克，尾锤能敲碎骨头。',
    body: 'ankylosaur', scale: 1.05, riderScale: 1.0,
    features: ['armor', 'tailClub'],
    colors: { main: 0x8a7a5a, belly: 0xcfc2a0, accent: 0x5a4a3a, extra: 0xb09a6a, eye: 0xffd24a },
    stats: { hp: 260, atk: 22, def: 0.45, speed: 7.5, reach: 2.4, atkRate: 0.8 },
    attack: 'tail',
    skill: { type: 'fortress', name: '铁甲堡垒', desc: '5 秒内减免 80% 伤害，并反弹部分伤害。', cd: 14, duration: 5, reduce: 0.8, thorns: 0.6 },
  },
  {
    id: 'pteranodon', name: '无齿翼龙', en: 'Pteranodon', era: '白垩纪晚期',
    desc: '翱翔天际的翼龙，从高空俯冲轰炸敌人。',
    body: 'pterosaur', scale: 1.0, riderScale: 0.85,
    features: ['wings', 'headCrest'],
    colors: { main: 0x9aa6b8, belly: 0xe8e2d4, accent: 0xd9532b, extra: 0x5a6a84, eye: 0xffd24a },
    stats: { hp: 180, atk: 18, def: 0.05, speed: 14.5, reach: 2.0, atkRate: 1.3 },
    attack: 'peck',
    skill: { type: 'dive', name: '俯冲轰炸', desc: '冲上更高的天空，向前方敌人投下炸弹，落地再造成爆炸（空中仍会受到攻击）。', cd: 9, power: 1.5, radius: 9, dist: 24 },
  },
  {
    id: 'parasaurolophus', name: '副栉龙', en: 'Parasaurolophus', era: '白垩纪晚期',
    desc: '头顶长管状冠饰，能吹出响彻山谷的号角声。',
    body: 'ornithopod', scale: 1.05, riderScale: 1.0,
    features: ['tubeCrest', 'stripes'],
    colors: { main: 0x5d8a5a, belly: 0xe0d8b0, accent: 0xd9772b, extra: 0x2f5a3a, eye: 0xffd24a },
    stats: { hp: 230, atk: 18, def: 0.15, speed: 11, reach: 2.2, atkRate: 1.1 },
    attack: 'tail',
    skill: { type: 'sonic', name: '共鸣号角', desc: '向前方释放音波伤害敌人，并回复 30% 生命。', cd: 11, power: 2.3, range: 18, angle: 70, heal: 0.3 },
  },
  {
    id: 'allosaurus', name: '异特龙', en: 'Allosaurus', era: '侏罗纪晚期',
    desc: '侏罗纪的顶级猎手，眼上的小角是它的标志。',
    body: 'theropod', scale: 1.3, riderScale: 1.0,
    features: ['browHorns', 'stripes'],
    colors: { main: 0xa0663a, belly: 0xe6c9a0, accent: 0x5a2e1a, extra: 0xd24a2a, eye: 0xffc400 },
    stats: { hp: 300, atk: 29, def: 0.16, speed: 14, reach: 2.3, atkRate: 1.1 },
    attack: 'bite',
    skill: { type: 'hateStomp', name: '仇恨重踏', desc: '原地高高跳起，重重踩向地面，周围敌人受到 35 点伤害；起跳到落地后半秒内敌人打不到它。', cd: 7, dmg: 35, radius: 7, safe: 0.5 },
  },
  {
    id: 'carnotaurus', name: '食肉牛龙', en: 'Carnotaurus', era: '白垩纪晚期',
    desc: '头顶一对牛角的短跑冠军，冲撞力惊人。',
    body: 'theropod', scale: 1.05, riderScale: 1.0,
    features: ['bullHorns', 'tinyArms', 'spots'],
    colors: { main: 0xa3432f, belly: 0xe0b98a, accent: 0x5a1e14, extra: 0xf0d080, eye: 0xffe14a },
    stats: { hp: 240, atk: 25, def: 0.12, speed: 14, reach: 2.2, atkRate: 1.1 },
    attack: 'headbutt',
    skill: { type: 'charge', name: '公牛冲撞', desc: '超高速无敌冲撞，撞飞一路上的怪物。', cd: 7, power: 2.5, dist: 28, speedMul: 3 },
  },
  {
    id: 'dilophosaurus', name: '双冠龙', en: 'Dilophosaurus', era: '侏罗纪早期',
    desc: '头顶双冠、颈部张开伞状皮褶，喷射致命毒液。',
    body: 'theropod', scale: 0.9, riderScale: 0.9,
    features: ['doubleCrest', 'neckFrill', 'stripes'],
    colors: { main: 0x6aa04a, belly: 0xefe2a0, accent: 0xe6c43a, extra: 0x8a3ab0, eye: 0xff4a4a },
    stats: { hp: 190, atk: 18, def: 0.08, speed: 13, reach: 2.0, atkRate: 1.3 },
    attack: 'bite',
    skill: { type: 'venom', name: '毒液喷射', desc: '扇形喷出 7 团毒液，命中敌人持续中毒。', cd: 7, power: 1.4, count: 7, spread: 50, poison: 3 },
  },
  {
    id: 'pachycephalosaurus', name: '肿头龙', en: 'Pachycephalosaurus', era: '白垩纪晚期',
    desc: '头顶厚达 25 厘米的骨质圆顶，铁头功天下第一。',
    body: 'ornithopod', scale: 0.95, riderScale: 0.9,
    features: ['dome'],
    colors: { main: 0x7c8a5a, belly: 0xe2d6b0, accent: 0xd9c8a0, extra: 0x4a5a3a, eye: 0xffd24a },
    stats: { hp: 200, atk: 22, def: 0.22, speed: 11, reach: 1.9, atkRate: 1.2 },
    attack: 'headbutt',
    skill: { type: 'charge', name: '铁头猛撞', desc: '低头无敌猛撞，撞飞并眩晕沿途的怪物。', cd: 7, power: 3.0, dist: 20, speedMul: 2.8, stun: 1.5 },
  },
  {
    id: 'iguanodon', name: '禽龙', en: 'Iguanodon', era: '白垩纪早期',
    desc: '最早被命名的恐龙之一，拇指上长着锋利尖刺。',
    body: 'ornithopod', scale: 1.15, riderScale: 1.0,
    features: ['thumbSpike'],
    colors: { main: 0x5f7a8a, belly: 0xd6d0b8, accent: 0x3a4a5a, extra: 0xe0c070, eye: 0xffd24a },
    stats: { hp: 280, atk: 22, def: 0.22, speed: 10, reach: 2.2, atkRate: 1.0 },
    attack: 'claw',
    skill: { type: 'stomp', name: '震地重踏', desc: '重踏地面，冲击波沿道路向前推进，震飞敌人。', cd: 10, power: 1.5, radius: 12, waves: 2 },
  },
  {
    id: 'giganotosaurus', name: '南方巨兽龙', en: 'Giganotosaurus', era: '白垩纪晚期',
    desc: '比霸王龙还要庞大的南美巨兽，怒吼震碎山岳。',
    body: 'theropod', scale: 1.42, riderScale: 1.0,
    features: ['bigHead', 'stripes'],
    colors: { main: 0x7a5a4a, belly: 0xd8c0a0, accent: 0x3a2a2a, extra: 0xa04a3a, eye: 0xff9a00 },
    stats: { hp: 325, atk: 36, def: 0.18, speed: 9.5, reach: 2.8, atkRate: 0.8 },
    attack: 'bite',
    skill: { type: 'roar', name: '巨兽怒吼', desc: '毁天灭地的怒吼，伤害前方所有敌人并眩晕。', cd: 12, power: 1.45, radius: 16, stun: 2 },
  },
  {
    id: 'therizinosaurus', name: '镰刀龙', en: 'Therizinosaurus', era: '白垩纪晚期',
    desc: '拥有近一米长的镰刀巨爪，外表憨厚实则凶猛。',
    body: 'theropod', scale: 1.15, riderScale: 1.0,
    features: ['longClaws', 'feathers', 'potBelly', 'longNeck'],
    colors: { main: 0x8a7a5a, belly: 0xe8dcc0, accent: 0x5a4a3a, extra: 0xe0d0b0, eye: 0xffd24a },
    stats: { hp: 260, atk: 30, def: 0.12, speed: 9.5, reach: 2.4, atkRate: 1.0 },
    attack: 'claw',
    skill: { type: 'frenzy', name: '镰刃乱舞', desc: '6 秒内射速与撕咬速度大增，撕咬吸取生命。', cd: 13, duration: 6, rateMul: 2.4, lifesteal: 0.2 },
  },
  {
    id: 'baryonyx', name: '重爪龙', en: 'Baryonyx', era: '白垩纪早期',
    desc: '长着鳄鱼般的吻部与巨大拇指爪的捕鱼能手。',
    body: 'theropod', scale: 1.1, riderScale: 1.0,
    features: ['crocSnout', 'thumbClaw'],
    colors: { main: 0x5a7a6a, belly: 0xd8d0b0, accent: 0x2a4a5a, extra: 0xb0c080, eye: 0xffc400 },
    stats: { hp: 250, atk: 26, def: 0.14, speed: 10.5, reach: 2.3, atkRate: 1.1 },
    attack: 'claw',
    skill: { type: 'spin', name: '利爪旋风', desc: '挥舞巨爪原地旋转，四连击周围敌人并打散子弹。', cd: 9, power: 1.8, radius: 7, hits: 4 },
  },
  {
    id: 'diplodocus', name: '梁龙', en: 'Diplodocus', era: '侏罗纪晚期',
    desc: '身长三十米的巨龙，鞭子般的长尾能甩出音爆。',
    body: 'sauropod', scale: 1.45, riderScale: 1.0,
    features: ['longNeck', 'whipTail', 'stripes'],
    colors: { main: 0x8a7a6a, belly: 0xe0d6c0, accent: 0x5a4a44, extra: 0x6a8a5a, eye: 0x222222 },
    stats: { hp: 390, atk: 24, def: 0.22, speed: 8, reach: 3.2, atkRate: 0.7 },
    attack: 'tail',
    skill: { type: 'wave', name: '音爆长鞭', desc: '甩尾产生音爆冲击波，贯穿前方所有敌人。', cd: 9, power: 3.4, range: 40, width: 7 },
  },
  {
    id: 'styracosaurus', name: '戟龙', en: 'Styracosaurus', era: '白垩纪晚期',
    desc: '颈盾边缘长满长刺，宛如一顶尖刺王冠。',
    body: 'ceratopsian', scale: 1.05, riderScale: 1.0,
    features: ['noseHorn', 'spikedFrill'],
    colors: { main: 0x9a7a4a, belly: 0xe0d0a8, accent: 0x3a6ab0, extra: 0xf0e0c0, eye: 0xffd24a },
    stats: { hp: 275, atk: 23, def: 0.3, speed: 9.5, reach: 2.2, atkRate: 0.95 },
    attack: 'horn',
    skill: { type: 'spikes', name: '尖刺爆发', desc: '向前方扇形射出 16 根骨刺，贯穿敌人。', cd: 9, power: 0.95, count: 16 },
  },
  {
    id: 'gallimimus', name: '似鸡龙', en: 'Gallimimus', era: '白垩纪晚期',
    desc: '恐龙界的短跑健将，速度快到只剩残影。',
    body: 'theropod', scale: 0.85, riderScale: 0.85,
    features: ['beak', 'feathers', 'longNeck'],
    colors: { main: 0xc9a05a, belly: 0xf2e6c8, accent: 0x7a5a2a, extra: 0x3a8ab0, eye: 0x222222 },
    stats: { hp: 180, atk: 15, def: 0.05, speed: 16.8, reach: 1.8, atkRate: 1.6 },
    attack: 'kick',
    skill: { type: 'sprint', name: '疾风冲刺', desc: '3 秒内速度激增且无敌，残影灼伤触碰的敌人。', cd: 10, duration: 3, speedMul: 1.8, power: 0.6 },
  },
  {
    id: 'carcharodontosaurus', name: '鲨齿龙', en: 'Carcharodontosaurus', era: '白垩纪中期',
    desc: '北非的巨型猎手，满口锯齿般的“鲨鱼牙”，一口撕下大块血肉。',
    body: 'theropod', scale: 1.38, riderScale: 1.0,
    features: ['bigHead', 'stripes'],
    colors: { main: 0x9a7a5a, belly: 0xe2cfae, accent: 0x5a3a26, extra: 0xb84a3a, eye: 0xffb000 },
    stats: { hp: 320, atk: 30, def: 0.17, speed: 10, reach: 2.7, atkRate: 0.85 },
    attack: 'bite',
    skill: { type: 'frenzy', name: '鲨齿狂噬', desc: '6 秒内射速大增、撕咬加速，锯齿牙咬中还能吸血。', cd: 13, duration: 6, rateMul: 2.2, lifesteal: 0.25 },
  },
  {
    id: 'yutyrannus', name: '羽王龙', en: 'Yutyrannus', era: '白垩纪早期',
    desc: '中国辽宁发现的“羽毛暴君”，浑身长羽，在寒冷的森林里称王。',
    body: 'theropod', scale: 1.2, riderScale: 1.0,
    features: ['bigHead', 'feathers', 'stripes'],
    colors: { main: 0xd8d2c4, belly: 0xf4efe4, accent: 0x6a5a4a, extra: 0xc8503a, eye: 0xffc400 },
    stats: { hp: 270, atk: 24, def: 0.2, speed: 10, reach: 2.4, atkRate: 0.9 },
    attack: 'bite',
    skill: { type: 'pounce', name: '羽王扑击', desc: '张开羽翼高高跃起（空中无敌），落地撕裂一片区域并释放冲击波。', cd: 8, power: 1.5, radius: 6.5, dist: 20 },
  },
  {
    id: 'gigantoraptor', name: '巨盗龙', en: 'Gigantoraptor', era: '白垩纪晚期',
    desc: '内蒙古发现的巨型窃蛋龙类，长着鸟一样的喙，个子大还跑得飞快。',
    body: 'theropod', scale: 1.05, riderScale: 0.95,
    features: ['feathers', 'longNeck'],
    colors: { main: 0x4a6a8a, belly: 0xe6dcc8, accent: 0x2a3a4a, extra: 0xe0603a, eye: 0xffd24a },
    stats: { hp: 270, atk: 20, def: 0.1, speed: 16.5, reach: 2.2, atkRate: 1.1 },
    attack: 'peck',
    skill: { type: 'sprint', name: '巨盗疾奔', desc: '3 秒内速度激增且无敌，残影灼伤触碰的敌人。', cd: 10, duration: 3, speedMul: 1.7, power: 0.7 },
  },
  {
    id: 'ceratosaurus', name: '角鼻龙', en: 'Ceratosaurus', era: '侏罗纪晚期',
    desc: '鼻子上长着一只醒目的尖角，背上一排骨质鳞甲，是侏罗纪的凶猛猎手。',
    body: 'theropod', scale: 1.0, riderScale: 0.95,
    features: ['snoutHorn', 'stripes'],
    colors: { main: 0x7a5a3a, belly: 0xd8c4a0, accent: 0x3a2a1a, extra: 0xd8b040, eye: 0xffd24a },
    stats: { hp: 250, atk: 22, def: 0.14, speed: 11.5, reach: 2.3, atkRate: 1.15 },
    attack: 'horn',
    skill: { type: 'charge', name: '角鼻冲顶', desc: '低头用鼻角无敌冲锋，撞飞沿途所有怪物；首领战时射出冲击波。', cd: 8, power: 2.6, dist: 24, speedMul: 2.8 },
  },
];

// ---------------------------------------------------------------------
//  骑手：提供远程武器 + 被动加成
//  weapon.type: spear arrow fireball laser bullet shuriken missile ice rock cannon heart slash
//  bonus: hp(比例) atk(比例) def(减伤) speed(比例) cdr(比例) crit(暴击率) regen(每秒回血) coins(金币比例)
// ---------------------------------------------------------------------
export const RIDERS = [
  {
    id: 'knight', name: '圣光骑士', en: 'Knight',
    desc: '身披银甲的骑士，投出贯穿敌阵的圣光长枪。',
    colors: { main: 0xc8ccd6, accent: 0x2a4ab0, skin: 0xf2c9a0, extra: 0xffd24a },
    weapon: { type: 'spear', name: '圣光投枪', dmg: 19, cd: 0.75, speed: 44, count: 1, spread: 0, pierce: 3, color: 0xffe27a },
    bonus: { def: 0.08 }, bonusText: '减伤 +8%',
  },
  {
    id: 'elf', name: '精灵弓手', en: 'Elf Archer',
    desc: '森林中的神射手，一次射出三支精灵之箭。',
    colors: { main: 0x3f8a4a, accent: 0x8a5a2a, skin: 0xf6d8b8, extra: 0xf0e070 },
    weapon: { type: 'arrow', name: '三重精灵箭', dmg: 7.5, cd: 0.55, speed: 58, count: 3, spread: 14, color: 0x9cff7a },
    bonus: { crit: 0.15 }, bonusText: '暴击率 +15%',
  },
  {
    id: 'wizard', name: '烈焰法师', en: 'Fire Wizard',
    desc: '掌控火焰的大法师，火球落地爆炸灼烧敌人。',
    colors: { main: 0x6a2ab0, accent: 0xffc400, skin: 0xf2c9a0, extra: 0xeeeeee },
    weapon: { type: 'fireball', name: '爆裂火球', dmg: 17, cd: 0.9, speed: 28, count: 1, aoe: 4, burn: 3, color: 0xff7a2a },
    bonus: { cdr: 0.15 }, bonusText: '技能冷却 -15%',
  },
  {
    id: 'astronaut', name: '太空宇航员', en: 'Astronaut',
    desc: '穿越时空而来的宇航员，激光枪射速惊人。',
    colors: { main: 0xf0f0f0, accent: 0xff7a1a, skin: 0xf2c9a0, extra: 0x46a0ff },
    weapon: { type: 'laser', name: '脉冲激光', dmg: 4.5, cd: 0.16, speed: 85, count: 1, color: 0x46e0ff },
    bonus: { speed: 0.1 }, bonusText: '移动速度 +10%',
  },
  {
    id: 'cowboy', name: '西部牛仔', en: 'Cowboy',
    desc: '荒野快枪手，左轮子弹又快又准。',
    colors: { main: 0x8a5a2a, accent: 0x3a6aa0, skin: 0xe8b890, extra: 0xd0a050 },
    weapon: { type: 'bullet', name: '快枪连射', dmg: 9.5, cd: 0.33, speed: 75, count: 1, color: 0xffd070 },
    bonus: { crit: 0.2 }, bonusText: '暴击率 +20%',
  },
  {
    id: 'ninja', name: '暗影忍者', en: 'Ninja',
    desc: '来无影去无踪的忍者，手里剑能在敌人间弹射。',
    colors: { main: 0x22242e, accent: 0xd02a3a, skin: 0xf2c9a0, extra: 0xc0c8ff },
    weapon: { type: 'shuriken', name: '弹射手里剑', dmg: 8, cd: 0.4, speed: 42, count: 1, bounce: 2, color: 0xc0c8ff },
    bonus: { speed: 0.15 }, bonusText: '移动速度 +15%',
  },
  {
    id: 'mecha', name: '机甲战士', en: 'Mecha Pilot',
    desc: '驾驶小型机甲的少年，发射自动追踪导弹。',
    colors: { main: 0xe04a3a, accent: 0xf0f0f0, skin: 0xf2c9a0, extra: 0x46e0ff },
    weapon: { type: 'missile', name: '追踪导弹', dmg: 13, cd: 1.0, speed: 30, count: 2, spread: 30, homing: 5, aoe: 3, color: 0xff5a3a },
    bonus: { hp: 0.1 }, bonusText: '最大生命 +10%',
  },
  {
    id: 'princess', name: '冰雪公主', en: 'Ice Princess',
    desc: '来自北境的公主，冰晶魔法能冻结敌人。',
    colors: { main: 0x8ad0ff, accent: 0xffffff, skin: 0xf8dcc8, extra: 0xc0a0ff },
    weapon: { type: 'ice', name: '冰晶之刺', dmg: 14.6, cd: 0.6, speed: 40, count: 1, slow: 0.5, slowTime: 2.5, color: 0xaaddff },
    bonus: { regen: 1.5 }, bonusText: '每秒回复 1.5 生命',
  },
  {
    id: 'caveman', name: '原始人阿猛', en: 'Caveman',
    desc: '力大无穷的原始部落勇士，投掷巨石砸扁敌人。',
    colors: { main: 0xa06a3a, accent: 0xe0c080, skin: 0xd8a070, extra: 0x5a3a1a },
    weapon: { type: 'rock', name: '投石重击', dmg: 27, cd: 1.1, speed: 26, count: 1, aoe: 3, arc: true, color: 0x9a8a7a },
    bonus: { atk: 0.12 }, bonusText: '近战伤害 +12%',
  },
  {
    id: 'pirate', name: '海盗船长', en: 'Pirate Captain',
    desc: '纵横七海的海盗船长，手持炮弹爆破一切。',
    colors: { main: 0x8a1a2a, accent: 0x1a1a1a, skin: 0xe8b890, extra: 0xffd24a },
    weapon: { type: 'cannon', name: '爆破炮弹', dmg: 34, cd: 1.4, speed: 34, count: 1, aoe: 5, knock: 8, color: 0x333333 },
    bonus: { coins: 0.25 }, bonusText: '金币收益 +25%',
  },
  {
    id: 'bubu', name: '淘气精灵布布', en: 'Bubu the Imp',
    desc: '毛茸茸的森林小精灵，长耳朵、尖牙坏笑，丢出会追人、还会弹跳的爱心。',
    colors: { main: 0xf4c6cf, accent: 0xfff2e6, skin: 0xffe8dc, extra: 0xff5a8a },
    weapon: { type: 'heart', name: '淘气爱心', dmg: 5.88, cd: 0.48, speed: 36, count: 2, spread: 18, homing: 3, bounce: 1, color: 0xff6aa0 },
    bonus: { crit: 0.08, coins: 0.12 }, bonusText: '暴击率 +8%，金币 +12%',
  },
  {
    id: 'samurai', name: '武士剑豪', en: 'Samurai',
    desc: '身披赤甲的日本武士，挥刀斩出月牙剑气，一刀劈穿整排敌人。',
    colors: { main: 0xb8242c, accent: 0x1e1e26, skin: 0xf2c9a0, extra: 0xe8c040 },
    weapon: { type: 'slash', name: '月牙剑气', dmg: 23, cd: 0.95, speed: 38, count: 1, pierce: 3, color: 0xbfe6ff },
    bonus: { atk: 0.1, def: 0.05 }, bonusText: '近战伤害 +10%，减伤 +5%',
  },
];

// ---------------------------------------------------------------------
//  普通怪物
//  ranged: 远程攻击配置（kind: arrow | spore | orb | fireball | ice）
// ---------------------------------------------------------------------
export const ENEMIES = {
  slime:      { name: '史莱姆',   hp: 36,  dmg: 3,  speed: 4.2, radius: 0.9, atkRange: 1.4, atkCd: 1.3, score: 10, coins: 1, color: 0x5ad06a },
  goblin:     { name: '哥布林',   hp: 50,  dmg: 4,  speed: 5.5, radius: 0.7, atkRange: 1.6, atkCd: 1.1, score: 15, coins: 2, color: 0x7ab03a },
  bat:        { name: '吸血蝙蝠', hp: 28,  dmg: 3,  speed: 7.5, radius: 0.7, atkRange: 1.8, atkCd: 1.0, score: 12, coins: 1, flying: true, hover: 3.2, color: 0x4a3a5a },
  scorpion:   { name: '沙漠巨蝎', hp: 80,  dmg: 6, speed: 5.0, radius: 1.3, atkRange: 2.2, atkCd: 1.4, score: 20, coins: 3, poison: 2, color: 0xb0702a },
  skeleton:   { name: '骷髅战士', hp: 70,  dmg: 5, speed: 4.8, radius: 0.7, atkRange: 1.9, atkCd: 1.2, score: 18, coins: 2, color: 0xe8e2d0 },
  archer:     { name: '骷髅弓手', hp: 45,  dmg: 4,  speed: 4.0, radius: 0.7, atkCd: 2.0, score: 20, coins: 3, color: 0xd8d2c0,
                ranged: { range: 24, speed: 32, kind: 'arrow', color: 0xeeeeee } },
  wolf:       { name: '冰原狼',   hp: 60,  dmg: 5, speed: 8.5, radius: 1.0, atkRange: 1.8, atkCd: 1.0, score: 18, coins: 2, color: 0xc8d8e8 },
  yeti:       { name: '雪怪',     hp: 180, dmg: 9, speed: 4.0, radius: 1.6, atkRange: 2.6, atkCd: 1.8, score: 40, coins: 6, color: 0xf0f4f8 },
  mushroom:   { name: '毒孢菇',   hp: 55,  dmg: 4,  speed: 3.0, radius: 0.9, atkCd: 2.2, score: 18, coins: 2, color: 0xb04ad0,
                ranged: { range: 18, speed: 18, kind: 'spore', color: 0xb070ff, poison: 2 } },
  wisp:       { name: '幽魂鬼火', hp: 40,  dmg: 4,  speed: 6.0, radius: 0.7, atkCd: 2.0, score: 22, coins: 3, flying: true, hover: 2.8, color: 0x7affd0,
                ranged: { range: 20, speed: 22, kind: 'orb', color: 0x7affd0 } },
  imp:        { name: '火焰小鬼', hp: 55,  dmg: 5, speed: 6.5, radius: 0.7, atkCd: 1.8, score: 22, coins: 3, color: 0xe04a1a,
                ranged: { range: 20, speed: 26, kind: 'fireball', color: 0xff6a1a } },
  golem:      { name: '岩石傀儡', hp: 260, dmg: 11, speed: 3.5, radius: 1.8, atkRange: 3.0, atkCd: 2.2, score: 60, coins: 8, color: 0x6a5a50 },
  mage:       { name: '暗影法师', hp: 90,  dmg: 7, speed: 4.5, radius: 0.8, atkCd: 2.4, score: 35, coins: 5, teleport: true, color: 0x6a2ab0,
                ranged: { range: 26, speed: 24, kind: 'orb', color: 0xb04aff, homing: 1.5 } },
  venomHatchling: { name: '剧毒幼蛛', hp: 300, dmg: 5, speed: 7, radius: 1.2, atkRange: 2, atkCd: 1, score: 14, coins: 2, color: 0x9956ab },
  // 剧毒小蛛：从树上垂丝落下，落地后原地蓄力喷毒雾——伤害按天灾算（15，同落石），不是普通小兵
  spiderling: { name: '剧毒小蛛', hp: 45, dmg: 30, speed: 0, radius: 0.6, atkCd: 2.6, score: 14, coins: 2, color: 0x3a3a2a,
                drop: 14, mist: { radius: 4.2, windup: 0.8, poison: 3 } },
  // 密室城堡的特殊小怪：复活雕像第一次被打倒会碎成一地石块，1.5 秒后拼回来、带一半血再站起来（只复活一次）；
  // 密室小鬼个头小、跑得快、左右乱窜
  reviveStatue: { name: '复活雕像', hp: 90, dmg: 4, speed: 3.6, radius: 1.0, atkRange: 2.0, atkCd: 1.5, score: 22, coins: 3, color: 0x9a968c, revive: 0.5 },
  chamberImp: { name: '密室小鬼', hp: 40, dmg: 3, speed: 7.5, radius: 0.6, atkRange: 1.5, atkCd: 0.9, score: 14, coins: 2, color: 0x6a5a8a },
  darkKnight: { name: '暗影骑士', hp: 220, dmg: 10, speed: 5.5, radius: 1.1, atkRange: 2.6, atkCd: 1.5, score: 50, coins: 7, color: 0x2a2a3a },
};

// ---------------------------------------------------------------------
//  首领  patterns: slam 重砸 | volley 环形弹幕 | barrage 连续瞄准射击 | summon 召唤
//                  charge 冲撞 | burrow 遁地突袭 | breath 吐息 | meteor 陨石雨
// ---------------------------------------------------------------------
export const BOSSES = {
  // patterns：三个招式；skills：招式名（出招时在侧边提示）；anim：新招式借用模型已有的动作
  spider:     { name: '剧毒蛛后', title: '丛林之主',   hp: 10000, bossHpScale: 1, dmg: 16, speed: 6.5, radius: 3.2, height: 4,
                patterns: ['web', 'pounce', 'brood'], summon: ['venomHatchling'], summonCount: 5, arenaBaseAtk: 45,
                skills: { web: '蛛网陷阱', pounce: '毒牙扑杀', brood: '召唤剧毒幼蛛' },
                anim: { web: 'volley', pounce: 'slam', brood: 'summon' }, projColor: 0x9cff3a, color: 0x3a2a4a },
  sandworm:   { name: '沙海巨蠕', title: '沙漠吞噬者', hp: 4875, dmg: 22, speed: 7, radius: 3.0, height: 6,
                patterns: ['burrow', 'quicksand', 'chargeBite'], summon: ['scorpion'],
                skills: { burrow: '钻地突袭', quicksand: '流沙漩涡', chargeBite: '蓄力咬' },
                anim: { quicksand: 'barrage', chargeBite: 'slam' }, projColor: 0xffc04a, color: 0xc09060 },
  frostGiant: { name: '冰霜巨人', title: '永冻之王',   hp: 5625, dmg: 26, speed: 5, radius: 3.2, height: 8,
                patterns: ['frostSlam', 'icicles', 'iceWall'], summon: ['wolf'],
                skills: { frostSlam: '冰川震地', icicles: '冰锥坠落', iceWall: '冰墙推进' },
                anim: { frostSlam: 'slam', icicles: 'barrage', iceWall: 'volley' }, projColor: 0x9ae0ff, color: 0x8ab8e0 },
  hydra:      { name: '沼泽三头蛇', title: '迷雾梦魇', hp: 6000, dmg: 22, speed: 4.5, radius: 3.5, height: 7,
                patterns: ['tripleBreath', 'bog', 'mistOrbs'], summon: ['mushroom', 'wisp'],
                skills: { tripleBreath: '三首吐息', bog: '毒沼泥潭', mistOrbs: '迷雾毒弹' },
                anim: { tripleBreath: 'breath', bog: 'volley', mistOrbs: 'barrage' }, projColor: 0x7aff4a, color: 0x3a6a4a },
  magmaGolem: { name: '熔岩巨魔', title: '火山之心',   hp: 7875, dmg: 26, speed: 5, radius: 3.6, height: 8,
                patterns: ['meteor', 'lavaCharge', 'eruption'], summon: ['imp'],
                skills: { meteor: '陨石雨', lavaCharge: '熔岩冲撞', eruption: '火山喷发' },
                anim: { lavaCharge: 'charge', eruption: 'slam' }, projColor: 0xff6a1a, color: 0x3a2a2a },
  overlord:   { name: '暗影魔王', title: '远古终焉',   hp: 9375, dmg: 32, speed: 6, radius: 3.0, height: 7,
                patterns: ['spiral', 'summon', 'voidLance'], summon: ['skeleton', 'mage', 'darkKnight'], summonCount: 6,
                skills: { spiral: '暗影螺旋', summon: '亡灵召唤', voidLance: '虚空裂隙' },
                anim: { spiral: 'barrage', voidLance: 'meteor' }, projColor: 0xb04aff, color: 0x1a1024, phases: 3 },
  mantis:     { name: '螳螂王', title: '虫巢之主', hp: 11250, arenaBonus: 20, dmg: 34, speed: 7.5, radius: 3.2, height: 7.5,
                patterns: ['scythe', 'sweep', 'blink'], summon: ['scorpion', 'bat'],
                skills: { scythe: '十字斩', sweep: '镰刃波', blink: '瞬移突袭' },
                projColor: 0x9cff3a, color: 0x5a9a3a, phases: 3 },
};

// 密室机甲（密室城堡的首领，最简单的一个）：右臂是带枪口的机枪，发射炮弹每颗 10；机械重拳、机械闪电各 20
// 伤害按基础伤害 20 算：炮弹 ×0.5，重拳 / 闪电 ×1.0
BOSSES.chamberMech = {
  name: '密室机甲', title: '城堡守卫', hp: 6000, dmg: 20, speed: 5, radius: 3.0, height: 6.5,
  patterns: ['gatling', 'mechPunch', 'mechBolt'], summon: [],
  skills: { gatling: '机枪炮弹', mechPunch: '机械重拳', mechBolt: '机械闪电' },
  projColor: 0xffa040, color: 0x5a6070, phases: 2,
};

// ---------------------------------------------------------------------
//  关卡 / 地形
// ---------------------------------------------------------------------
// 无尽模式首领出场顺序：按实测纯攻击（玩家每秒掉血）由弱到强，循环出场
// 泰坦之王：宠物模式打败黑心博士和他的恐龙之后出场，守着宝藏，打败它才能拿到宝藏（关卡奖励）。
// 体型是普通泰坦的两倍；固定数值，不吃难度倍率。普通攻击 45（每秒 0.9 下），每 5 秒甩尾一次 50 伤害并让宠物速度 −0.1
BOSSES.titanKing = {
  name: '泰坦之王', title: '宝藏守护者', hp: 500, dmg: 45, speed: 5, radius: 3.4, height: 7.8,
  king: true, tailDmg: 50, tailEvery: 5, tailSlow: 0.1, clawCd: 1 / 0.9,
  patterns: ['claw', 'tailSwipe'], summon: [],
  skills: { claw: '巨爪横扫', tailSwipe: '甩尾重击' },
  projColor: 0x9a4aff, color: 0x2c2c33, phases: 1,
};

export const ENDLESS_BOSSES = ['sandworm', 'hydra', 'frostGiant', 'magmaGolem', 'overlord', 'spider', 'mantis'];

// id 是译文的键（不按顺序）；关卡顺序 = 数组顺序，由易到难。密室城堡最简单，排在第一个
export const LEVELS = [
  { id: 7, name: '密室城堡', biome: 'castle',  boss: 'chamberMech', length: 1100,
    desc: '闯进古老城堡的地下密室：小心头顶砸下的机关锯锤，打碎会复活的雕像，抓住乱窜的密室小鬼，最后打倒密室机甲！',
    pool: { chamberImp: 4, reviveStatue: 3, slime: 2, goblin: 1 }, elite: 'reviveStatue', reward: 150, mul: 1.0 },
  { id: 0, name: '炽热沙海', biome: 'desert',  boss: 'sandworm',   length: 1250,
    desc: '烈日下的古道，骷髅与巨蝎挡路，沙虫在沙丘下游走。',
    pool: { scorpion: 3, skeleton: 3, archer: 2, goblin: 2 }, elite: 'scorpion', reward: 180, mul: 1.25 },
  { id: 1, name: '冰封雪原', biome: 'frost',   boss: 'frostGiant', length: 1350,
    desc: '暴风雪中狼群成群扑来，冰霜巨人守在雪道尽头。',
    pool: { wolf: 6, bat: 2 }, elite: 'yeti', reward: 240, mul: 1.5 },
  { id: 2, name: '迷雾沼泽', biome: 'swamp',   boss: 'hydra',      length: 1400,
    desc: '踏过沼泽栈道，毒孢菇与鬼火潜伏在迷雾中。',
    pool: { slime: 3, mushroom: 3, wisp: 2, goblin: 2 }, elite: 'golem', reward: 300, mul: 1.8 },
  { id: 3, name: '熔岩火山', biome: 'volcano', boss: 'magmaGolem', length: 1450,
    desc: '岩浆奔涌的火山大道，火焰小鬼漫天飞舞。',
    pool: { imp: 4, bat: 3, goblin: 2 }, elite: 'golem', reward: 380, mul: 2.1 },
  { id: 4, name: '暗影要塞', biome: 'shadow',  boss: 'overlord',   length: 1550,
    desc: '穿过暗影要塞的符文大道，骷髅与暗影法师守在两旁，打倒盘踞于此的暗影魔王！',
    pool: { skeleton: 4, archer: 2, mage: 2, wisp: 2 }, elite: 'darkKnight', reward: 500, mul: 2.5 },
  { id: 5, name: '翠绿丛林', biome: 'jungle',  boss: 'spider',     length: 1150,
    desc: '丛林深处危机四伏：剧毒小蛛从树上垂丝落下喷吐毒雾，怪物大军更凶更多，冲过去击败剧毒蛛后！',
    pool: { goblin: 4, slime: 3, bat: 3 }, elite: 'golem', reward: 560, mul: 2.6, spiders: true },
  { id: 6, name: '螳螂巢穴', biome: 'hive',    boss: 'mantis',     length: 1650,
    desc: '最终之战：大地深处传来镰刃的摩擦声——闯进暗红色的虫巢，斩落螳螂王！',
    pool: { scorpion: 3, bat: 3, mushroom: 2, skeleton: 2 }, elite: 'darkKnight', reward: 650, mul: 2.9 },
];

// 跑道参数
export const RUN_SPEED = 17;      // 前进速度（米/秒）

// ---------------------------------------------------------------------
//  难度：中等 = 原始数值
//  hp / dmg：小怪、路障、天灾的血量与伤害；boss / bossDmg：首领
//  count：每波怪物数量；rest：首领出招间隔、远程怪射击间隔；coins：通关奖励倍率
// ---------------------------------------------------------------------
export const DIFFICULTIES = {
  easy:   { hp: 0.7, dmg: 0.55, count: 0.8, boss: 0.7, bossDmg: 0.6,  rest: 1.35, coins: 1 },
  medium: { hp: 1,   dmg: 1,    count: 1,   boss: 1,   bossDmg: 1,    rest: 1,    coins: 1 },
  hard:   { hp: 1.4, dmg: 1.5,  count: 1.2, boss: 1.4, bossDmg: 1.45, rest: 0.8,  coins: 1.5 },
};
export const DIFFICULTY_IDS = ['easy', 'medium', 'hard'];

// ---------------------------------------------------------------------
//  整体平衡（所有难度共用，难度倍率再乘在上面）—— 数值来自机器人实测
// ---------------------------------------------------------------------
export const BALANCE = {
  riderDmg: 0.9,   // 骑手武器伤害总倍率
  riderUpg: 0.08,   // 升级工坊「骑手特训」每级加成
  gateDmg: 0.2,     // 伤害门
  gateRate: 0.15,   // 射速门
  bossHp: 1.8,      // 首领血量
  bossDmg: 1.0,     // 首领伤害
  bossRest: 0.9,   // 首领出招间隔
  enemyDmg: 1.0,    // 小怪 / 路障 / 天灾伤害
  pathCount: 0.5,   // 路上的怪物数量（阵型 / 怪物潮 / 伏击 / 毒蛛）
  // 怪物少了，每只的经验、金币、狂热和掉落按比例加回来，武器升级节奏和首领战难度保持不变
  killReward: 2,
};

// ---------------------------------------------------------------------
//  武器成长：击败怪物获得经验，逐级强化骑手武器（每关重新开始）
// ---------------------------------------------------------------------
export const WEAPON_LEVELS = [
  null,
  { dmg: 1.0,  rate: 1.0,  count: 0, pierce: 0, name: '初始武器' },
  { dmg: 1.2,  rate: 1.0,  count: 0, pierce: 0, name: '伤害提升' },
  { dmg: 1.2,  rate: 1.0,  count: 1, pierce: 0, name: '双重弹道' },
  { dmg: 1.2,  rate: 1.15, count: 1, pierce: 0, name: '射速提升' },
  { dmg: 1.3,  rate: 1.15, count: 1, pierce: 1, name: '穿透强化' },
  { dmg: 1.4,  rate: 1.15, count: 2, pierce: 1, name: '三重弹道' },
  { dmg: 1.4,  rate: 1.3,  count: 2, pierce: 1, name: '狂热射击' },
  { dmg: 1.55, rate: 1.3,  count: 2, pierce: 2, name: '破甲之力' },
  { dmg: 1.55, rate: 1.4,  count: 3, pierce: 2, name: '四重弹道' },
  { dmg: 1.75, rate: 1.5,  count: 3, pierce: 3, homing: 2.5, name: '究极武装' },
];
export const WEAPON_MAX = WEAPON_LEVELS.length - 1;
// XP_NEED[lv] = 从 lv 升到 lv+1 所需经验
export const XP_NEED = [0, 16, 26, 36, 48, 60, 72, 86, 100, 118, Infinity].map((v) => Math.round(v * 1.1));

// 强化门（路上二选一）
export const GATES = {
  count:  { icon: '➕', name: '弹道 +1',    color: 0x3ab8ff },
  rate:   { icon: '⚡', name: '射速 +15%',  color: 0xffc830 },
  dmg:    { icon: '💥', name: '伤害 +20%',  color: 0xff5a3a },
  pierce: { icon: '🗡️', name: '穿透 +1',    color: 0xb070ff },
  heal:   { icon: '❤️', name: '回复 40% 生命', color: 0x50e070 },
  shield: { icon: '🛡️', name: '护盾 8 秒',  color: 0xffe070 },
  skill:  { icon: '✨', name: '技能充能',    color: 0x70e0ff },
  xp:     { icon: '⭐', name: '武器经验 +25', color: 0xfff080 },
  magnet: { icon: '🧲', name: '磁力 10 秒',  color: 0x60a0ff },
  gamble: { icon: '🎲', name: '命运骰子',    color: 0xff60c0 },
};

export const BIOME_NAMES = {
  jungle: '丛林', desert: '沙漠', frost: '雪原', swamp: '沼泽', volcano: '火山', shadow: '暗影', hive: '虫巢', castle: '城堡',
};

// ---------------------------------------------------------------------
//  永久升级（金币购买，对所有恐龙生效）
// ---------------------------------------------------------------------
export const UPGRADES = [
  { id: 'hp',     icon: '❤️', name: '生命强化', desc: '最大生命 +10%',     max: 10, base: 60, step: 45 },
  { id: 'atk',    icon: '🦷', name: '利齿打磨', desc: '近战伤害 +10%',     max: 10, base: 60, step: 45 },
  { id: 'def',    icon: '🛡️', name: '厚皮护甲', desc: '受到伤害 -4%',       max: 8,  base: 70, step: 55 },
  { id: 'speed',  icon: '💨', name: '疾风之腿', desc: '移动速度 +5%',      max: 6,  base: 50, step: 45 },
  { id: 'rider',  icon: '🎯', name: '骑手特训', desc: '骑手武器伤害 +8%',  max: 10, base: 60, step: 45 },
  { id: 'cdr',    icon: '⏳', name: '远古智慧', desc: '技能冷却 -6%',      max: 6,  base: 80, step: 60 },
  { id: 'magnet', icon: '🧲', name: '磁力獠牙', desc: '拾取范围 +25%',     max: 4,  base: 40, step: 40 },
];

export function upgradeCost(up, level) {
  return up.base + up.step * level;
}

// ---------------------------------------------------------------------
//  实力排名：按实战判断，不是七项数值平均。
//  无尽跑酷里更看重整路清怪、血量和减伤、无敌窗口，再看普攻和技能覆盖。
//  前 8 名三星，中间 8 名两星，后 8 名一星。名次唯一，每只恐龙都有星。
// ---------------------------------------------------------------------
const STRENGTH_ORDER = [
  'giganotosaurus',      // 325 血 / 36 攻 / 攻击距离 2.8，怒吼覆盖整条路并眩晕
  'trex',                // 最高撕咬 38，同族整路咆哮，眩晕更久
  'diplodocus',          // 390 血、最长攻击距离，音爆贯穿整条路
  'brachiosaurus',       // 410 血，三道震踏沿路推进
  'allosaurus',          // 300 血 / 29 攻 / 速度 12.5，飞扑无敌，普攻面板进前五
  'ankylosaurus',        // 最高减伤，堡垒再减 80%，和食肉牛龙对调后进三星
  'carcharodontosaurus', // 320 血 / 30 攻，狂暴吸血
  'spinosaurus',         // 330 血的狂暴吸血，冷却比鲨齿龙长一档
  'carnotaurus',         // 最快的无敌冲锋，和甲龙对调后落到两星
  'triceratops',         // 厚甲无敌冲锋，输出不如异特龙
  'therizinosaurus',     // 攻速和狂暴倍率高，血量中等
  'baryonyx',            // 四连旋风还能打掉子弹
  'stegosaurus',         // 厚甲三连旋风，走得慢
  'styracosaurus',       // 厚甲，扇形骨刺数量多但每根很弱
  'iguanodon',           // 结实，两道震踏覆盖不如腕龙
  'yutyrannus',          // 和角鼻龙对调，两星
  'ceratosaurus',        // 和羽王龙对调，一星
  'parasaurolophus',     // 号角能回 30% 血，攻击偏低
  'pachycephalosaurus',  // 冲锋倍率高还能眩晕，血量和攻击距离短
  'gigantoraptor',       // 跑得快还有无敌，伤害低
  'dilophosaurus',       // 毒液扇形，身板薄
  'raptor',              // 攻速最快、飞扑无敌，但只有 170 血
  'pteranodon',          // 俯冲有伤害，空中仍会挨打
  'gallimimus',          // 最快，攻击和减伤都是全场最低，疾跑几乎不造成伤害
];
export const DINO_RANK = (() => {
  if (STRENGTH_ORDER.length !== DINOS.length || new Set(STRENGTH_ORDER).size !== DINOS.length
    || DINOS.some((d) => !STRENGTH_ORDER.includes(d.id))) {
    throw new Error('STRENGTH_ORDER must list every dinosaur once');
  }
  return Object.fromEntries(STRENGTH_ORDER.map((id, i) => {
    const rank = i + 1;
    return [id, { rank, stars: rank <= 8 ? 3 : rank <= 16 ? 2 : 1 }];
  }));
})();

// ---------------------------------------------------------------------
//  恐龙卡牌（商城）：随机抽恐龙卡，每张卡让那只恐龙的耐打度（最大生命）+4%，同一只的卡可以叠加
//  tiers：每张牌从哪一档里抽（3 / 2 / 1 星；null = 全部恐龙里随机）
// ---------------------------------------------------------------------
export const CARD = { hp: 0.04 };
export const CARD_PACKS = [
  { id: 'any1',  icon: '🃏', tiers: [null],          price: 50 },    // 普通恐龙卡牌：随机
  { id: 'high1', icon: '🥇', tiers: [3],             price: 60 },    // 高级：三星恐龙里随机
  { id: 'mid1',  icon: '🥈', tiers: [2],             price: 50 },    // 中级：二星恐龙里随机
  { id: 'low1',  icon: '🥉', tiers: [1],             price: 40 },    // 低级：一星恐龙里随机
  { id: 'any2',  icon: '🎴', tiers: [null, null],    price: 100 },   // 两张：随机
  { id: 'any3',  icon: '🎴', tiers: [null, null, null], price: 150 }, // 三张：随机
  { id: 'each3', icon: '🌈', tiers: [3, 2, 1],       price: 150 },   // 三张：三星、二星、一星各一张
];
/** 抽一张卡：tier = 1 / 2 / 3 星，或 null（全部恐龙） */
export function drawCard(tier, rand = Math.random) {
  const list = tier ? DINOS.filter((d) => DINO_RANK[d.id].stars === tier) : DINOS;
  return list[Math.floor(rand() * list.length)].id;
}
/** n 张卡带来的生命加成（按恐龙本身的血量算 4% 一张） */
export const cardHpBonus = (baseHp, n) => Math.round(baseHp * CARD.hp * (n || 0));

// ---------------------------------------------------------------------
//  皮肤：用金币解锁，只改外观（颜色 / 金属度 / 发光），数值完全不变
//  买一次所有恐龙都能用；每只恐龙各自记住穿哪套（save.dinoSkin）
// ---------------------------------------------------------------------
export const SKINS = [
  { id: 'default', name: '原色', price: 0, swatch: null },
  { id: 'jade',    name: '翡翠', price: 300,  colors: { main: 0x2f9a6a, belly: 0xc8f0d8, accent: 0x14503a, extra: 0x9cffd0 } },
  { id: 'ice',     name: '寒冰', price: 500,  colors: { main: 0x8ac8f0, belly: 0xeef8ff, accent: 0x2f5f94, extra: 0xffffff }, mat: { roughness: 0.4, metalness: 0.15 } },
  { id: 'lava',    name: '熔岩', price: 800,  colors: { main: 0x2a1a16, belly: 0x5a2a1a, accent: 0xff5a14, extra: 0xffb030 }, mat: { glow: 0.9 } },
  { id: 'shadow',  name: '暗影', price: 1000, colors: { main: 0x2a1a3a, belly: 0x5a3a7a, accent: 0xb04aff, extra: 0xe080ff }, mat: { glow: 0.8 } },
  { id: 'silver',  name: '白银', price: 1200, colors: { main: 0xc8ccd6, belly: 0xeef0f4, accent: 0x6a7080, extra: 0xffffff }, mat: { metalness: 0.35, roughness: 0.32, sheen: 0.22 } },
  { id: 'gold',    name: '黄金', price: 2000, colors: { main: 0xd8a830, belly: 0xf6e3a1, accent: 0x8a5a10, extra: 0xfff2c4 }, mat: { metalness: 0.35, roughness: 0.3, sheen: 0.3 } },
];
/** 换上皮肤后的外观定义（stats 等数值原样保留） */
export function skinnedDef(def, skinId) {
  const sk = SKINS.find((x) => x.id === skinId);
  if (!sk || !sk.colors) return def;
  return { ...def, colors: { ...def.colors, ...sk.colors }, skinMat: sk.mat || {} };
}

// 宝石：粉 / 黄 / 绿 / 蓝 / 紫只是颜色不同。价格和效果都跟原先那颗普通宝石一样：
// 4000 金币一颗，先进宝石袋；镶嵌后每颗 +2 攻击、+11 血，每只恐龙最多 5 颗（颜色随便混）
// 镶在出战恐龙上的宝石是一次性的：这一局结束（胜利、失败或中途退出）后直接消失，不退回袋子
export const GEM = { price: 4000, atk: 2, hp: 11, max: 5 };
export const GEM_COLORS = [
  { id: 'pink', hex: '#ff6eb4' },
  { id: 'yellow', hex: '#ffd84a' },
  { id: 'green', hex: '#5dde6a' },
  { id: 'blue', hex: '#4fc9ff' },
  { id: 'purple', hex: '#c084fc' },
];
export function emptyGemBag() {
  return Object.fromEntries(GEM_COLORS.map((c) => [c.id, 0]));
}
export function gemColor(id) { return GEM_COLORS.find((c) => c.id === id) || null; }
/** 镶嵌数量：新存档是颜色数组，老存档是数字 */
export function gemCount(gems) {
  const n = Array.isArray(gems) ? gems.length : (gems || 0);
  return Math.max(0, Math.min(GEM.max, n | 0));
}
export function gemBagTotal(bag) {
  if (typeof bag === 'number') return Math.max(0, bag | 0);
  if (!bag || typeof bag !== 'object') return 0;
  return GEM_COLORS.reduce((sum, c) => sum + Math.max(0, bag[c.id] | 0), 0);
}

// =====================================================================
//  宠物模式
//  5 只宠物（幼年 → 喂 10 次变成体）、饲料、住所、两位无攻击力的小骑手、
//  装备（普通骑手的武器）与技能（普通骑手的被动）、黑化生物小怪、
//  普通恐龙首领（骑手永远是黑心博士，黑化宝石 +2000 血）。
//  所有价格、规则都集中在 PET_RULES，改数字只改这里。
// =====================================================================
export const PET_RULES = {
  petPrice: 300,        // 购买一只宠物（幼年体）
  feedPrice: 10,        // 一份饲料
  feedsToAdult: 10,     // 喂满这么多次变成体
  feedsPerDay: 2,       // 每只宠物每天最多喂几次
  adultFeedsPerWeek: 2, // 成体每个 7 天窗口里至少要喂几次，否则饥饿、不能出战
  hungryWindow: 7,      // 「一周」按最近 7 天滚动计算
  habitatPrice: 20,     // 树林 / 荒原 / 湿地
  gearPrice: 100,       // 装备、技能
  bossGemHp: 2000,       // 黑化宝石给首领恐龙加的血量
  juvenileScale: 0.55,  // 幼年体的缩放（只影响菜单里的外观）
};

// 肉食恐龙吃的都是活物
export const FEEDS = {
  sheep:   { name: '绵羊', icon: '🐑', live: true },
  deer:    { name: '梅花鹿', icon: '🦌', live: true },
  fish:    { name: '活鱼', icon: '🐟', live: true },
  buffalo: { name: '水牛', icon: '🐃', live: true },
  branch:  { name: '树枝', icon: '🌿', live: false },
  shrub:   { name: '灌木', icon: '🌳', live: false },
};

// 住所只换背景，不影响数值。biome：菜单里用哪种地形做背景
export const HABITATS = [
  { id: 'lawn',      name: '草坪', icon: '🌱', price: 0,  biome: 'lawn' },
  { id: 'forest',    name: '树林', icon: '🌲', price: 20, biome: 'jungle', tint: 'rgba(10,60,20,.28)' },
  { id: 'wasteland', name: '荒原', icon: '🏜️', price: 20, biome: 'desert' },
  { id: 'wetland',   name: '湿地', icon: '🪷', price: 20, biome: 'swamp' },
];

// 幼年 → 成体：数值写的是成体。modelId：借用现有恐龙的身体比例
export const PETS = [
  {
    id: 'darkRaptor', modelId: 'raptor', name: '黑暗迅猛龙', en: 'Dark Velociraptor', era: '白垩纪晚期',
    desc: '浑身漆黑的迅猛龙，是最弱的宠物，扑上去一边咬一边用爪子挠。',
    body: 'theropod', scale: 0.78, riderScale: 0.8,
    features: ['feathers', 'sickleClaw', 'stripes'],
    colors: { main: 0x1b1b22, belly: 0x4a4a58, accent: 0x08080c, extra: 0x6a2a8a, eye: 0xff3030 },
    stats: { hp: 860, atk: 35, def: 0.06, speed: 14, reach: 1.9, atkRate: 1.7 },
    attack: 'maul', feed: 'sheep',
    skill: { type: 'pounce', name: '暗影扑咬', desc: '高高跃起（空中无敌），落地一口咬住并挠碎周围的敌人。', cd: 6, power: 1.85, radius: 6, dist: 20 },
  },
  {
    id: 'skyStego', modelId: 'stegosaurus', name: '天神剑龙', en: 'Sky Stegosaurus', era: '侏罗纪晚期',
    desc: '蓝白两色的神圣剑龙，背上的骨板像天空里的云，尾刺能把敌人甩飞。',
    body: 'stegosaur', scale: 1.1, riderScale: 1.0,
    features: ['plates', 'thagomizer'],
    colors: { main: 0x3d7fd8, belly: 0xf2f6ff, accent: 0xffffff, extra: 0x9cd0ff, eye: 0xfff0a0 },
    stats: { hp: 950, atk: 38, def: 0.3, speed: 8.5, reach: 2.8, atkRate: 0.85 },
    attack: 'tail', feed: 'branch',
    skill: { type: 'spin', name: '天罚旋风', desc: '原地旋转甩尾，三连击周围敌人，还能打散飞来的子弹。', cd: 9, power: 1.7, radius: 8, hits: 3 },
  },
  {
    id: 'mechScythe', modelId: 'therizinosaurus', name: '岩石镰刀龙', en: 'Rock Therizinosaurus', era: '白垩纪晚期',
    desc: '浑身岩石的镰刀龙，土黄色的身躯由一块块岩石拼接而成，连巨爪都像山岩一样坚硬。',
    body: 'theropod', scale: 1.15, riderScale: 1.0,
    features: ['longClaws', 'potBelly', 'longNeck', 'rockPlates'],
    colors: { main: 0xb48c4a, belly: 0xd8bd84, accent: 0x6e5128, extra: 0x8f6c38, eye: 0xff9a3a },
    skinMat: { roughness: 1 },
    stats: { hp: 950, atk: 40, def: 0.28, speed: 9.5, reach: 2.4, atkRate: 1.0 },
    attack: 'claw', feed: 'shrub',
    skill: { type: 'frenzy', name: '岩刃乱舞', desc: '6 秒内撕咬加速，镰刃吸取生命。', cd: 13, duration: 6, rateMul: 2.4, lifesteal: 0.2 },
  },
  {
    id: 'thunderSpino', modelId: 'spinosaurus', name: '雷霆棘龙', en: 'Thunder Spinosaurus', era: '白垩纪中期',
    desc: '蓝绿色的雷霆棘龙，背帆上雷光闪动，是血量最厚的宠物。',
    body: 'theropod', scale: 1.3, riderScale: 1.0,
    features: ['sail', 'crocSnout'],
    colors: { main: 0x2f8f9a, belly: 0xc8f0d8, accent: 0x2a6adf, extra: 0x58e08a, eye: 0xfff060 },
    stats: { hp: 1150, atk: 43, def: 0.15, speed: 10, reach: 2.6, atkRate: 0.95 },
    attack: 'bite', feed: 'fish',
    skill: { type: 'frenzy', name: '雷霆狂噬', desc: '6 秒内撕咬加速，并且撕咬可以吸血。', cd: 14, duration: 6, rateMul: 2.2, lifesteal: 0.25 },
  },
  {
    id: 'flameRex', modelId: 'trex', name: '烈焰霸王龙', en: 'Flame Tyrannosaurus', era: '白垩纪晚期',
    desc: '红橙相间的烈焰霸王龙，是最强的宠物，咬合力和攻击都最高。',
    body: 'theropod', scale: 1.3, riderScale: 1.0,
    features: ['bigHead', 'tinyArms', 'stripes', 'tyrantSkull'],
    colors: { main: 0xc8381c, belly: 0xffb04a, accent: 0x6a1408, extra: 0xff7a1a, eye: 0xffe040 },
    stats: { hp: 1050, atk: 50, def: 0.2, speed: 9.5, reach: 2.6, atkRate: 0.9 },
    attack: 'bite', feed: 'buffalo',
    // 烈火燃烧：敌人脚下燃起烈火，每次 15 伤害、每秒 2 次、持续 5 秒（固定伤害，不看攻击力）
    skill: { type: 'inferno', name: '烈火燃烧', desc: '前方整条道路上的敌人脚下燃起烈火：每次 15 伤害，每秒烧 2 次，持续 5 秒。', cd: 12, dmg: 15, perSec: 2, duration: 5, range: 34, radius: 14 },
  },
  {
    id: 'venomAllo', modelId: 'allosaurus', name: '毒液异特龙', en: 'Venom Allosaurus', era: '侏罗纪晚期',
    desc: '通体翠绿的异特龙，獠牙上滴着剧毒，被它咬中的猎物会一路中毒。',
    body: 'theropod', scale: 1.3, riderScale: 1.0,
    features: ['browHorns', 'stripes'],
    colors: { main: 0x2f9a3a, belly: 0xd4f2a0, accent: 0x14501c, extra: 0x9cff3a, eye: 0xd8ff3a },
    stats: { hp: 1020, atk: 44, def: 0.18, speed: 11, reach: 2.5, atkRate: 1.1 },
    attack: 'bite', feed: 'deer',
    skill: { type: 'venom', name: '剧毒喷吐', desc: '扇形喷出 7 团毒液，命中敌人持续中毒。', cd: 8, power: 1.5, count: 7, spread: 50, poison: 4 },
  },
];
export const petById = (id) => PETS.find((p) => p.id === id) || null;
/** 菜单、缩略图、战斗里统一用它找恐龙定义：普通恐龙或宠物 */
export const findDino = (id) => DINOS.find((d) => d.id === id) || PETS.find((p) => p.id === id) || null;

// 宠物骑手：一男一女，没有攻击力（武器靠装备）。黑心博士是敌方首领的骑手。
export const PET_RIDERS = [
  { id: 'kidBoy', name: '小骑手 · 男孩', en: 'Boy Rider', desc: '勇敢的小男孩，自己没有攻击力，靠宠物战斗。',
    colors: { main: 0x3a8ae0, accent: 0xf2c030, skin: 0xf2c9a0, extra: 0x5a3a20 }, weapon: null, bonus: {}, bonusText: '无攻击力' },
  { id: 'kidGirl', name: '小骑手 · 女孩', en: 'Girl Rider', desc: '机灵的小女孩，自己没有攻击力，靠宠物战斗。',
    colors: { main: 0xe0508a, accent: 0xffe070, skin: 0xf6d8b8, extra: 0x6a3a1a }, weapon: null, bonus: {}, bonusText: '无攻击力' },
];
export const DOCTOR = {
  id: 'doctor', name: '黑心博士', en: 'Dr. Blackheart', desc: '用黑化宝石和黑心药水害人的坏博士。',
  colors: { main: 0x2a1a3a, accent: 0x7a2ab0, skin: 0xe8c8a8, extra: 0x9cff3a },
  weapon: { type: 'potion', name: '黑心药水', dmg: 0, cd: 1, speed: 20, color: 0x9a3aff }, bonus: {}, bonusText: '',
};

/** 装备 = 普通骑手的武器；技能 = 普通骑手的被动加成。每件 100 币，一局用完就没了 */
export const gearList = () => RIDERS.map((r) => ({ id: r.id, name: r.weapon.name, weapon: r.weapon, rider: r.name }));
export const skillList = () => RIDERS.map((r) => ({ id: r.id, name: r.bonusText, bonus: r.bonus, rider: r.name }));
/** 把小骑手 + 装备 + 技能合成这一局的骑手定义 */
export function petRiderDef(riderId, gearId, skillId) {
  const kid = PET_RIDERS.find((r) => r.id === riderId) || PET_RIDERS[0];
  const g = RIDERS.find((r) => r.id === gearId);
  const s = RIDERS.find((r) => r.id === skillId);
  return { ...kid, weapon: g ? g.weapon : null, bonus: s ? s.bonus : {}, bonusText: s ? s.bonusText : kid.bonusText };
}

// ---------------------------------------------------------------------
//  黑化生物（宠物模式的小怪）。攻击力：2~3 / 4~5 / 超强 8 和 10
// ---------------------------------------------------------------------
Object.assign(ENEMIES, {
  darkAnt:       { name: '黑化巨蚁',   hp: 60,  dmg: 2,  speed: 6.0, radius: 0.8, atkRange: 1.5, atkCd: 1.0, score: 12, coins: 1, color: 0x2a1c22 },
  darkSnake:     { name: '黑化毒蛇',   hp: 100, dmg: 3,  speed: 6.5, radius: 0.7, atkRange: 1.7, atkCd: 1.1, score: 14, coins: 2, color: 0x2c2438, poison: 2 },
  darkWolf:      { name: '黑化恶狼',   hp: 75,  dmg: 3,  speed: 8.5, radius: 1.0, atkRange: 1.8, atkCd: 1.0, score: 16, coins: 2, color: 0x1c1a24, eye: 0xff2a2a, shard: 0x9a3aff },
  darkSpider:    { name: '黑化蜘蛛',   hp: 90,  dmg: 4,  speed: 6.0, radius: 0.85, atkRange: 1.5, atkCd: 1 / 1.1, score: 14, coins: 2, color: 0x241a2e },
  darkCentipede: { name: '黑化蜈蚣',   hp: 80,  dmg: 3,  speed: 7.0, radius: 0.9, atkRange: 1.9, atkCd: 1.1, score: 16, coins: 2, color: 0x3a1c2a, poison: 2 },
  darkEagle:     { name: '黑化金雕',   hp: 130, dmg: 4,  speed: 7.5, radius: 0.9, atkRange: 2.0, atkCd: 1.2, score: 24, coins: 3, flying: true, hover: 3.0, color: 0x6a5420 },
  darkZombie:    { name: '黑化僵尸',   hp: 180, dmg: 4,  speed: 4.4, radius: 0.9, atkRange: 1.9, atkCd: 1.3, score: 26, coins: 3, color: 0x6a7a58 },
  darkTiger:     { name: '黑化猛虎',   hp: 160, dmg: 8,  speed: 8.0, radius: 1.15, atkRange: 2.0, atkCd: 1.1, score: 28, coins: 4, color: 0x7a3a14 },
  darkLion:      { name: '黑化雄狮',   hp: 170, dmg: 7,  speed: 7.5, radius: 1.2, atkRange: 2.1, atkCd: 1.2, score: 28, coins: 4, color: 0x8a6420 },
  darkBear:      { name: '黑化棕熊',   hp: 240, dmg: 5,  speed: 5.0, radius: 1.5, atkRange: 2.4, atkCd: 1.5, score: 34, coins: 5, color: 0x4a2c1c, eye: 0xff2a2a, skin: 0x6a4a34, ears: true },
  // 攻击力超强
  darkWyvern:    { name: '黑化飞龙',   hp: 350, dmg: 8,  speed: 7.0, radius: 1.5, atkRange: 2.6, atkCd: 1.4, score: 60, coins: 8, flying: true, hover: 3.4, color: 0x3a2a5a },
  darkFlytrap:   { name: '黑化捕蝇草', hp: 70,  dmg: 3,  speed: 0,   radius: 1.0, atkRange: 2.4, atkCd: 1.0, score: 20, coins: 3, color: 0x4a2a5a },
  darkCroc:      { name: '黑化巨鳄',   hp: 350, dmg: 10, speed: 5.0, radius: 1.8, atkRange: 3.0, atkCd: 1.7, score: 80, coins: 10, color: 0x2a3a2e },
  darkLizard:    { name: '黑化蜥蜴怪', hp: 350, dmg: 10, speed: 5.5, radius: 1.8, atkRange: 3.2, atkCd: 1.7, score: 90, coins: 12, color: 0x2e3a2a },
});
// 三大泰坦：黑心博士的坐骑血量降到一半时，博士召唤它们助战（数值固定，不吃关卡倍率）
Object.assign(ENEMIES, {
  forestTitan:  { name: '森林泰坦', hp: 220, dmg: 16, speed: 3.8, radius: 1.7, atkRange: 2.8, atkCd: 1.8, score: 50, coins: 6, color: 0x4c7a3a, glow: 0x9cff4a, eye: 0xd8ff6a, titan: 'forest' },
  iceTitan:     { name: '冰雪泰坦', hp: 210, dmg: 15, speed: 3.8, radius: 1.7, atkRange: 2.8, atkCd: 1.8, score: 48, coins: 6, color: 0x8ec8e8, glow: 0x6ae0ff, eye: 0xe8faff, titan: 'ice' },
  radiantTitan: { name: '光辉泰坦', hp: 200, dmg: 14, speed: 3.8, radius: 1.7, atkRange: 2.8, atkCd: 1.8, score: 46, coins: 6, color: 0xd8b84a, glow: 0xffe27a, eye: 0xffffff, titan: 'radiant' },
});
export const TITANS = ['forestTitan', 'iceTitan', 'radiantTitan'];

export const DARK_TIERS = {
  1: ['darkAnt', 'darkSnake', 'darkWolf', 'darkSpider', 'darkCentipede'],
  2: ['darkEagle', 'darkZombie', 'darkTiger', 'darkLion', 'darkBear'],
  3: ['darkWyvern', 'darkLizard', 'darkCroc'],
};

// 宠物模式每关的怪物组成（和 LEVELS 一一对应，地形沿用）
export const PET_LEVELS = [
  { pool: { darkAnt: 3, darkSnake: 3, darkSpider: 2, chamberImp: 2 },                                              elite: 'darkEagle' },
  { pool: { darkAnt: 3, darkSnake: 3, darkSpider: 2, darkCentipede: 2, darkFlytrap: 1 },                       elite: 'darkEagle' },
  { pool: { darkWolf: 4, darkSnake: 2, darkAnt: 2, darkFlytrap: 1 },                                               elite: 'darkBear' },
  { pool: { darkSpider: 3, darkSnake: 3, darkCentipede: 2, darkAnt: 2, darkFlytrap: 2 },                           elite: 'darkZombie' },
  { pool: { darkWolf: 2, darkCentipede: 2, darkEagle: 2, darkZombie: 2, darkFlytrap: 1 },                          elite: 'darkTiger' },
  { pool: { darkZombie: 3, darkWolf: 2, darkEagle: 2, darkTiger: 2 },                              elite: 'darkLion' },
  { pool: { darkSnake: 2, darkSpider: 2, darkTiger: 2, darkLion: 2, darkBear: 1, darkEagle: 1, darkCroc: 1 },  elite: 'darkWyvern' },
  { pool: { darkLion: 2, darkBear: 2, darkTiger: 2, darkZombie: 2, darkEagle: 2, darkWyvern: 1, darkCroc: 2 },  elite: 'darkLizard' },
];

// ---------------------------------------------------------------------
//  首领：普通恐龙 + 黑心博士。简单 1 星 / 中等 2 星 / 困难 3 星
//  每只恐龙一份首领定义（BOSSES['pb_<id>']），血量 = 恐龙血量 + 黑化宝石 2000
// ---------------------------------------------------------------------
export const petBossKey = (dinoId) => 'pb_' + dinoId;
for (const d of DINOS) {
  BOSSES[petBossKey(d.id)] = {
    dinoId: d.id,
    get name() { return d.name; },
    title: '黑心博士的坐骑',
    hp: d.stats.hp + PET_RULES.bossGemHp,
    dmg: Math.round(d.stats.atk * 1.0),
    speed: 8, radius: Math.max(2, 1.7 * d.scale), height: 3 * d.scale + 1,
    patterns: ['slam', 'charge', 'volley'], summon: [], halfSummon: TITANS,
    skills: { slam: '重踏', charge: '狂暴冲撞', volley: '黑心药水' },
    anim: { slam: 'slam', charge: 'charge', volley: 'volley' },
    projColor: 0x9a3aff, color: 0x2a1a3a, phases: 2,
  };
}
export function petBossFor(diffId, rand = Math.random) {
  const stars = diffId === 'easy' ? 1 : diffId === 'hard' ? 3 : 2;
  const list = DINOS.filter((d) => DINO_RANK[d.id].stars === stars);
  return list[Math.floor(rand() * list.length)];
}
/** 宠物模式这一关的定义：沿用地形 / 长度 / 奖励，换上黑化怪和恐龙首领 */
export function petLevel(levelIdx, bossDino) {
  const L = LEVELS[levelIdx];
  const P = PET_LEVELS[levelIdx];
  return { ...L, pool: P.pool, elite: P.elite, boss: petBossKey(bossDino.id), spiders: false };
}
