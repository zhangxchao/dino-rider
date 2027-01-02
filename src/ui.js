// 菜单界面：标题 / 选择坐骑 / 关卡 / 升级 / 设置 / 帮助 / 暂停 / 结算 / 结局
import { DINOS, RIDERS, LEVELS, BOSSES, DIFFICULTIES, DIFFICULTY_IDS, DINO_RANK, SKINS, GEM, GEM_COLORS, gemCount, gemBagTotal, gemColor, CARD, CARD_PACKS, drawCard, cardHpBonus, PETS, PET_RIDERS, PET_RULES, FEEDS, HABITATS, petById, gearList, skillList } from './data.js';
import { petDef, ownedPet, isAdult, isHungry, canUse, recentFeeds, adultPets, feedsLeft, buyPet, feedPet, buyHabitat, setHabitat, toggleSlot, buyGem } from './pets.js';
import { save, persist, resetSave } from './save.js';
import { SKILL_ICON, WEAPON_ICON } from './hud.js';
import { formatTime } from './util.js';
import { motion } from './motion.js';
import { ART_STYLES } from './artstyle.js';
import { KIND_ICON, TEAM_MAX, BOOST, emptyBoost, creatureInfo, mountPicker, cardHp } from './arena.js';
import { dinoBio, formatLength, formatWeight, formatStatVal, fuseDinos } from './research.js';
import { t, LANGS, getLang, setLang } from './i18n.js';
import { meta, MISSIONS, ACHIEVEMENTS } from './meta.js';
import { canFullscreen, isFullscreen, isStandalone, isIPhone, isInAppBrowser, toggleFullscreen } from './fullscreen.js';

/** 攻速：最多两位小数，去掉多余的 0（0.85 → 0.85，1.0 → 1） */
export const fmtRate = (r) => String(+(+r).toFixed(2));

const BIOME_EMOJI = { jungle: '🌴', desert: '🏜️', frost: '❄️', swamp: '🍄', volcano: '🌋', shadow: '🏰', hive: '🦗', castle: '🗝️' };
const BIOME_BG = {
  jungle: 'linear-gradient(160deg,#2f7a3a 0%,#1b4a2a 55%,#0d2416 100%)',
  desert: 'linear-gradient(160deg,#e0a64a 0%,#a8622a 55%,#4a2a14 100%)',
  frost: 'linear-gradient(160deg,#9ad4ff 0%,#4a7ab0 55%,#1a2a4a 100%)',
  swamp: 'linear-gradient(160deg,#5a7a4a 0%,#2e4a3a 55%,#101c18 100%)',
  volcano: 'linear-gradient(160deg,#ff7a2a 0%,#8a1a14 55%,#240808 100%)',
  shadow: 'linear-gradient(160deg,#8a4ad0 0%,#3a1a6a 55%,#0e0620 100%)',
  hive: 'linear-gradient(160deg,#c0304a 0%,#5a1424 55%,#14040a 100%)',
  castle: 'linear-gradient(160deg,#b08a5a 0%,#5a4636 55%,#1a1410 100%)',
};
const WEAPON_TRAITS = (w) => {
  const r = [];
  if (w.count > 1) r.push(t('trait.count', { n: w.count }));
  if (w.pierce) r.push(t('trait.pierce', { n: w.pierce }));
  if (w.aoe) r.push(t('trait.aoe', { n: w.aoe }));
  if (w.homing) r.push(t('trait.homing'));
  if (w.bounce) r.push(t('trait.bounce', { n: w.bounce }));
  if (w.slow) r.push(t('trait.slow', { n: Math.round(w.slow * 100) }));
  if (w.burn) r.push(t('trait.burn'));
  if (w.arc) r.push(t('trait.arc'));
  if (w.knock) r.push(t('trait.knock'));
  return r;
};

function el(html) {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild;
}

// 结算数字从 0 滚动到最终值（先慢后快再慢，0.9 秒）
function countUp(root) {
  const els = [...root.querySelectorAll('[data-count]')];
  if (!els.length) return;
  const t0 = performance.now() + 250;
  const step = (now) => {
    const k = Math.min(1, Math.max(0, (now - t0) / 900));
    const e = 1 - Math.pow(1 - k, 3);
    for (const el of els) el.textContent = el.dataset.pre + Math.round(+el.dataset.count * e).toLocaleString();
    if (k < 1 && root.isConnected !== false) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export class UI {
  constructor(app) {
    this.app = app;
    this.root = document.getElementById('screens');
    this.current = null;
    this.tab = 'dino';
    this.root.addEventListener('mouseover', (e) => {
      const t = e.target.closest('button, .card, .tab, .level-card:not(.locked)');
      if (t && t !== this._lastHover) { this._lastHover = t; app.audio.play('hover', { volume: 0.25 }); }
    });
    this.root.addEventListener('click', (e) => {
      const t = e.target.closest('button, .tab');
      if (t) app.audio.play('click', { volume: 0.5 });
    });
  }

  show(name, data) {
    this.root.innerHTML = '';
    const node = this['build_' + name](data);
    node.id = 's-' + name;
    node.classList.add('screen', 'show');
    this.root.appendChild(node);
    this.current = name;
    this.app.onScreen(name);
  }

  hide() {
    this.root.innerHTML = '';
    this.current = null;
  }

  /** iPhone 不能网页全屏：提示「添加到主屏幕」；在 App 内置浏览器里则提示先用 Safari 打开 */
  fsHint() {
    if (!this.app.isTouch || isStandalone() || save.settings.fsHintClosed) return '';
    if (!isIPhone() && canFullscreen() && !isInAppBrowser()) return '';
    const key = isInAppBrowser() ? 'fs.hintInApp' : isIPhone() ? 'fs.hintIos' : '';
    if (!key) return '';
    return `<div class="fs-hint"><span>📱</span><div>${t(key)}</div><button class="btn ghost small">✕</button></div>`;
  }

  coinPill() { return `<div class="coin-pill"><i class="coin-ico"></i> <span>${save.coins}</span></div>`; }

  // ------------------------------------------------------------------
  build_title() {
    const d = DINOS.find((x) => x.id === save.dino) || DINOS[0];
    const r = RIDERS.find((x) => x.id === save.rider) || RIDERS[0];
    const totalStars = save.stars.reduce((a, b) => a + b, 0);
    const n = el(`
      <div>
        <div class="title-wrap">
          <div class="logo-big">${t('game.logo')}</div>
          <div class="logo-sub">${t('game.sub')}</div>
          <div class="tagline">${t('title.tagline')}</div>
        </div>
        <div class="menu">
          <button class="btn" data-act="levels"><span class="ico">⚔️</span>${t('title.start')}</button>
          <button class="btn ghost" data-act="select"><span class="ico">🦖</span>${t('title.select')}</button>
          <button class="btn ghost" data-act="shop"><span class="ico">🛒</span>${t('title.mall')}</button>
          <button class="btn ghost" data-act="pets"><span class="ico">🐾</span>${t('title.pets')}</button>
          <button class="btn ghost" data-act="colosseum"><span class="ico">🏟️</span>${t('title.arena')}</button>
          <button class="btn ghost" data-act="missions"><span class="ico">🎯</span>${t('title.missions')}${meta.claimable ? `<i class="badge">${meta.claimable}</i>` : ''}</button>
          <button class="btn ghost" data-act="settings"><span class="ico">⚙️</span>${t('title.settingsHelp')}</button>
          <button class="btn ghost" data-act="research"><span class="ico">🔬</span>${t('title.research')}</button>
        </div>
        <div class="current">
          <div class="lbl">${t('title.current')}</div>
          <div class="nm">${d.name}</div>
          <div class="rd">${t('common.rider', { name: r.name })}</div>
          <div class="rd" style="margin-top:8px;font-size:14px;color:#fffa">${t('title.progress', { stars: totalStars, maxStars: LEVELS.length * 3, cleared: save.stars.filter((s) => s > 0).length, total: LEVELS.length })}</div>
        </div>
        <div style="position:absolute;right:4vw;top:22px">${this.coinPill()}</div>
        <button class="btn ghost small lang-btn" data-lang>🌐 ${LANGS.find((l) => l.id === getLang()).label}</button>
        ${this.fsHint()}
      </div>`);
    n.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.act;
      if (a === 'settings') this.show('settings', { from: 'title' });
      else this.show(a);
    }));
    const fh = n.querySelector('.fs-hint');
    if (fh) fh.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); save.settings.fsHintClosed = true; persist(); fh.remove(); });
    n.querySelector('[data-lang]').addEventListener('click', () => {
      const i = LANGS.findIndex((l) => l.id === getLang());
      setLang(LANGS[(i + 1) % LANGS.length].id);
      this.show('title');
    });
    return n;
  }

  // ------------------------------------------------------------------
  build_select() {
    const n = el(`
      <div>
        <div class="topbar">
          <button class="btn ghost small" data-back>${t('common.back')}</button>
          <h2>${t('select.title')}</h2>
          <div class="tabs">
            <div class="tab ${this.tab === 'dino' ? 'active' : ''}" data-tab="dino">${t('select.tabDino', { n: DINOS.length })}</div>
            <div class="tab ${this.tab === 'rider' ? 'active' : ''}" data-tab="rider">${t('select.tabRider', { n: RIDERS.length })}</div>
          </div>
          <div class="spacer"></div>
          ${this.coinPill()}
        </div>
        <div class="grid-panel panel"><div class="card-grid"></div></div>
        <div class="info-panel panel"></div>
        <div class="hint-drag">${t('select.dragHint')}</div>
        <div class="preview-name"><div class="a"></div><div class="b"></div></div>
        <div class="bottom">
          <button class="btn" data-go>${t('select.go')}</button>
        </div>
      </div>`);
    const grid = n.querySelector('.card-grid');
    const info = n.querySelector('.info-panel');
    const pa = n.querySelector('.preview-name .a');
    const pb = n.querySelector('.preview-name .b');
    const thumbs = this.app.thumbs || { dino: {}, rider: {} };

    const renderInfo = () => {
      const d = DINOS.find((x) => x.id === save.dino) || DINOS[0];
      const r = RIDERS.find((x) => x.id === save.rider) || RIDERS[0];
      pa.textContent = d.name;
      pb.textContent = t('common.rider', { name: r.name });
      if (this.tab === 'dino') {
        const s = d.stats;
        const bar = (k, v, max, txt) => `<div class="stat-row"><span class="k">${k}</span><span class="bar"><i style="width:${Math.min(100, v / max * 100)}%"></i></span><span class="v">${txt}</span></div>`;
        const socketed = Array.isArray(save.dinoGems[d.id]) ? save.dinoGems[d.id] : [];
        const gemN = gemCount(socketed);
        const cardN = save.cards[d.id] || 0, cardPlus = cardHpBonus(s.hp, cardN);
        const hpTxt = s.hp + (gemN ? `<em class="gem-plus">+${gemN * GEM.hp}</em>` : '') + (cardPlus ? `<em class="card-plus">+${cardPlus}</em>` : '');
        const stone = (id, extra = '') => {
          const c = id ? gemColor(id) : null;
          return `<i class="gem-stone${c ? ' on' : ''}" ${c ? `style="--c:${c.hex}"` : ''} ${extra}></i>`;
        };
        info.innerHTML = `
          <h3>${d.name}</h3>
          ${d.en !== d.name ? `<div class="en">${d.en}</div>` : ''}
          <span class="era">${d.era}</span> <span class="era" style="background:rgba(79,201,255,.15);color:#8fdcff">${t('select.attack', { name: t('attack.' + d.attack) })}</span>
          <span class="era power s${DINO_RANK[d.id].stars}">${'★'.repeat(DINO_RANK[d.id].stars)}</span>
          <p>${d.desc}</p>
          <div style="margin-top:12px">
            ${bar(t('stat.hp'), s.hp + gemN * GEM.hp + cardPlus, 330, hpTxt)}
            ${bar(t('stat.atk'), s.atk + gemN * GEM.atk, 38, gemN ? `${s.atk}<em class="gem-plus">+${gemN * GEM.atk}</em>` : s.atk)}
            ${bar(t('stat.def'), s.def, 0.45, Math.round(s.def * 100) + '%')}
            ${bar(t('stat.speed'), s.speed, 17, s.speed)}
            ${bar(t('stat.atkRate'), s.atkRate, 1.8, fmtRate(s.atkRate))}
            ${bar(t('stat.reach'), s.reach, 3.2, s.reach.toFixed(1))}
          </div>
          ${cardN ? `<div class="card-note">🃏 ${t('card.owned', { n: cardN, pct: Math.round(cardN * CARD.hp * 100), hp: cardPlus })}</div>` : ''}
          <div class="skill-box">
            <div class="t">${SKILL_ICON[d.skill.type]} ${t('select.skill', { name: d.skill.name })}<small>${t('select.cd', { n: d.skill.cd })}</small></div>
            <div class="d">${d.skill.desc}</div>
          </div>
          <div class="gem-box">
            <div class="t">💎 ${t('gem.title')} <b>${gemN}/${GEM.max}</b><small>${t('gem.each', { atk: GEM.atk, hp: GEM.hp })}</small></div>
            <div class="gem-row">
              <span class="gems">${Array.from({ length: GEM.max }, (_, k) => stone(socketed[k], socketed[k] ? `data-unsocket="${k}" title="${t('gem.remove')}"` : '')).join('')}</span>
              <button class="btn ghost small" data-gem="remove" ${gemN <= 0 ? 'disabled' : ''}>－ ${t('gem.remove')}</button>
            </div>
            <div class="gem-picks">${GEM_COLORS.map((c) => {
              const n = save.gems[c.id] || 0;
              return `<button class="gem-pick" data-gem-add="${c.id}" ${gemN >= GEM.max || n <= 0 ? 'disabled' : ''} style="--c:${c.hex}">${stone(c.id)}<b>${t('gem.' + c.id)}</b><small>${n}</small></button>`;
            }).join('')}</div>
            <div class="gem-msg">${t('gem.bag', GEM_COLORS.reduce((o, c) => { o[c.id] = save.gems[c.id] || 0; return o; }, {}))}</div>
          </div>
          <div class="skin-box">
            <div class="t">🎨 ${t('skin.title')}<small>${t('skin.note')}</small></div>
            <div class="skins">${SKINS.map((sk) => {
              const owned = save.skins.includes(sk.id);
              const on = (save.dinoSkin[d.id] || 'default') === sk.id;
              const c = sk.colors ? [sk.colors.main, sk.colors.accent, sk.colors.belly] : [d.colors.main, d.colors.accent, d.colors.belly];
              const hex = (v) => '#' + (v ?? 0x777777).toString(16).padStart(6, '0');
              return `<button class="skin ${on ? 'on' : ''} ${owned ? '' : 'locked'}" data-skin="${sk.id}" title="${sk.name}">
                <i style="background:linear-gradient(135deg, ${hex(c[0])} 0 45%, ${hex(c[1])} 45% 70%, ${hex(c[2])} 70%)"></i>
                <b>${sk.name}</b><small>${owned ? (on ? t('skin.wearing') : t('skin.owned')) : `🔒 <i class="coin-ico"></i>${sk.price}`}</small></button>`;
            }).join('')}</div>
            <div class="skin-msg"></div>
          </div>`;
        const socketList = () => {
          if (!Array.isArray(save.dinoGems[d.id])) save.dinoGems[d.id] = [];
          return save.dinoGems[d.id];
        };
        const unsocketAt = (i) => {
          const list = socketList();
          if (i < 0 || i >= list.length) return false;
          const color = list.splice(i, 1)[0];
          if (gemColor(color)) save.gems[color] = (save.gems[color] || 0) + 1;
          return true;
        };
        info.querySelectorAll('[data-unsocket]').forEach((el) => el.addEventListener('click', () => {
          if (!unsocketAt(+el.dataset.unsocket)) return;
          this.app.audio.play('select');
          persist();
          renderInfo();
        }));
        info.querySelectorAll('[data-gem-add]').forEach((b) => b.addEventListener('click', () => {
          const color = b.dataset.gemAdd;
          const list = socketList();
          if (list.length >= GEM.max) return;
          if ((save.gems[color] || 0) <= 0) { this.app.audio.play('error'); info.querySelector('.gem-msg').textContent = t('gem.empty'); return; }
          save.gems[color]--;
          list.push(color);
          this.app.audio.play('powerup', { volume: 0.6, pitch: 1.3 });
          persist();
          renderInfo();
        }));
        info.querySelector('[data-gem="remove"]')?.addEventListener('click', () => {
          const list = socketList();
          if (!unsocketAt(list.length - 1)) return;
          this.app.audio.play('select');
          persist();
          renderInfo();
        });
        info.querySelectorAll('[data-skin]').forEach((b) => b.addEventListener('click', () => {
          const sk = SKINS.find((x) => x.id === b.dataset.skin);
          const msg = info.querySelector('.skin-msg');
          if (!save.skins.includes(sk.id)) {
            if (save.coins < sk.price) {
              this.app.audio.play('error');
              msg.textContent = t('skin.need', { n: sk.price - save.coins });
              return;
            }
            save.coins -= sk.price;
            save.skins.push(sk.id);
            this.app.audio.play('buy');
            n.querySelectorAll('.coin-pill span').forEach((x) => { x.textContent = save.coins; });
          } else this.app.audio.play('select');
          save.dinoSkin[d.id] = sk.id;
          persist();
          this.app.showcase?.setSelection(save.dino, save.rider, true);
          renderInfo();
        }));
      } else {
        const w = r.weapon;
        const dps = (w.dmg * (w.count || 1) / w.cd).toFixed(0);
        info.innerHTML = `
          <h3>${r.name}</h3>
          ${getLang() !== 'en' ? `<div class="en">${r.en}</div>` : ''}
          <p style="margin-top:8px">${r.desc}</p>
          <div class="skill-box">
            <div class="t">${WEAPON_ICON[w.type]} ${t('select.weapon', { name: w.name })}</div>
            <div class="d">${t('select.weaponStats', { dmg: w.dmg + (w.count > 1 ? ' × ' + w.count : ''), cd: w.cd, dps })}<br>${WEAPON_TRAITS(w).join(' · ') || t('trait.none')}</div>
          </div>
          <div class="skill-box" style="background:rgba(98,227,127,.08);border-color:rgba(98,227,127,.3)">
            <div class="t" style="color:#8ff0a0">${t('select.passive')}</div>
            <div class="d">${r.bonusText}</div>
          </div>
          <p style="margin-top:12px;color:var(--muted);font-size:12.5px">${t('select.riderNote')}</p>`;
      }
    };

    const renderGrid = () => {
      if (this.tab === 'dino') {
        grid.innerHTML = DINOS.map((d) => `
          <div class="card ${d.id === save.dino ? 'active' : ''}" data-id="${d.id}">
            <span class="stars s${DINO_RANK[d.id].stars}">${'★'.repeat(DINO_RANK[d.id].stars)}</span>
            <img src="${thumbs.dino[d.id] || ''}" alt="">
            <div class="nm" title="${d.name}">${d.name}</div>
          </div>`).join('');
      } else {
        grid.innerHTML = RIDERS.map((r) => `
          <div class="card ${r.id === save.rider ? 'active' : ''}" data-id="${r.id}">
            <img src="${thumbs.rider[r.id] || ''}" alt="">
            <div class="nm" title="${r.name}">${r.name}</div>
          </div>`).join('');
      }
      grid.querySelectorAll('.card').forEach((c) => c.addEventListener('click', () => {
        const id = c.dataset.id;
        if (this.tab === 'dino') {
          if (save.dino === id) return;
          save.dino = id;
          const d = DINOS.find((x) => x.id === id);
          this.app.audio.roar(d.scale);
        } else {
          if (save.rider === id) return;
          save.rider = id;
          const r = RIDERS.find((x) => x.id === id);
          this.app.audio.play(r.weapon.type);
        }
        persist();
        grid.querySelectorAll('.card').forEach((x) => x.classList.toggle('active', x.dataset.id === id));
        this.app.showcase?.setSelection(save.dino, save.rider, true);
        renderInfo();
      }));
    };

    n.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
      this.tab = t.dataset.tab;
      n.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
      renderGrid(); renderInfo();
    }));
    n.querySelector('[data-back]').addEventListener('click', () => this.show('title'));
    n.querySelector('[data-go]').addEventListener('click', () => this.show('levels'));
    renderGrid(); renderInfo();
    return n;
  }

  // ------------------------------------------------------------------
  build_levels(data = {}) {
    const pet = !!data.pet;   // 宠物出征：同样的 8 个地形，怪物是黑化生物，首领是骑着恐龙的黑心博士
    const d = pet ? (petById(save.pets.active) || PETS[0]) : (DINOS.find((x) => x.id === save.dino) || DINOS[0]);
    const r = pet ? (PET_RIDERS.find((x) => x.id === save.pets.rider) || PET_RIDERS[0]) : (RIDERS.find((x) => x.id === save.rider) || RIDERS[0]);
    const cards = LEVELS.map((lv, i) => {
      const locked = false;   // 所有关卡一开始就能挑战
      const stars = save.stars[i] || 0;
      return `
        <div class="level-card ${locked ? 'locked' : ''}" data-i="${i}" style="animation-delay:${i * 0.06}s">
          <div class="bg" style="background:${BIOME_BG[lv.biome]}"></div>
          <div class="num">${String(i + 1).padStart(2, '0')}</div>
          <div class="emoji">${BIOME_EMOJI[lv.biome]}</div>
          <h4>${lv.name}</h4>
          <div class="boss">${pet ? t('pet.levels.route', { len: lv.length }) : t('levels.route', { len: lv.length, boss: BOSSES[lv.boss].name })}</div>
          <div class="desc">${lv.desc}</div>
          <div class="stars">${[0, 1, 2].map((k) => `<span class="${k < stars ? 'on' : 'off'}">★</span>`).join('')}
            ${save.bestTime[i] ? `<span style="font-size:12px;color:#fffa;letter-spacing:0;margin-left:8px">${t('levels.best', { time: formatTime(save.bestTime[i]) })}</span>` : ''}</div>
          ${locked ? '<div class="lock">🔒</div>' : ''}
        </div>`;
    }).join('');
    const endlessLocked = false;
    const dk = pet ? 'pet.diff.' : 'diff.';
    const diff = DIFFICULTIES[save.settings.difficulty] ? save.settings.difficulty : 'medium';
    const n = el(`
      <div>
        <div class="topbar">
          <button class="btn ghost small" data-back>${t('common.back')}</button>
          <h2>${t('levels.title')}</h2>
          <span style="color:var(--muted);font-weight:700">${t('levels.team', { dino: d.name, rider: r.name })}</span>
          <button class="btn ghost small" data-sel>${t('levels.change')}</button>
          ${pet ? `<span style="color:var(--muted);font-weight:700">${t('pet.levels.gear', { gear: save.pets.gear ? RIDERS.find((x) => x.id === save.pets.gear).weapon.name : t('pet.none2'), skill: save.pets.skill ? RIDERS.find((x) => x.id === save.pets.skill).bonusText : t('pet.none2') })}</span>` : ''}
          <div class="spacer"></div>
          ${this.coinPill()}
        </div>
        <div class="map">
          <div class="diff-bar">
            <span class="diff-label">${t('diff.label')}</span>
            <div class="seg" data-diff>${DIFFICULTY_IDS.map((id) => `<button data-v="${id}" class="${id === diff ? 'on' : ''}">${t('diff.' + id)}</button>`).join('')}</div>
            <span class="diff-desc">${t(dk + diff + '.desc')}</span>
          </div>
          ${cards}
          ${pet ? '' : `<div class="level-card endless ${endlessLocked ? 'locked' : ''}" data-endless style="animation-delay:.4s">
            <div class="bg" style="background:linear-gradient(120deg,#3a1a0a,#7a2a1a 40%,#2a1a4a)"></div>
            <div class="emoji">♾️</div>
            <h4>${t('endless.name')}</h4>
            <div class="desc">${t('endless.desc')}${save.endlessBest ? t('endless.best', { n: save.endlessBest }) : endlessLocked ? t('endless.locked') : t('endless.none')}</div>
            ${endlessLocked ? '<div class="lock">🔒</div>' : ''}
          </div>`}
        </div>
      </div>`);
    n.querySelector('[data-back]').addEventListener('click', () => this.show(pet ? 'pets' : 'title'));
    n.querySelector('[data-sel]').addEventListener('click', () => this.show(pet ? 'pets' : 'select'));
    n.querySelectorAll('.seg[data-diff] button').forEach((b) => b.addEventListener('click', () => {
      save.settings.difficulty = b.dataset.v;
      persist();
      this.app.audio.play('select');
      n.querySelectorAll('.seg[data-diff] button').forEach((x) => x.classList.toggle('on', x === b));
      n.querySelector('.diff-desc').textContent = t(dk + b.dataset.v + '.desc');
    }));
    n.querySelectorAll('.level-card[data-i]').forEach((c) => c.addEventListener('click', () => {
      const i = +c.dataset.i;
      this.app.audio.play('select');
      if (pet && !canUse(d.id)) { this.app.audio.play('error'); this.show('pets'); return; }   // 幼年 / 饥饿的宠物不能出战
      if (pet) this.app.startGame({ levelIdx: i, petMode: true, dinoId: d.id, riderId: r.id });
      else this.app.startGame({ levelIdx: i, dinoId: save.dino, riderId: save.rider });
    }));
    n.querySelector('[data-endless]')?.addEventListener('click', () => {
      if (endlessLocked) { this.app.audio.play('error'); return; }
      this.app.audio.play('select');
      this.app.startGame({ endless: true, dinoId: save.dino, riderId: save.rider });
    });
    return n;
  }

  // ------------------------------------------------------------------
  // ------------------------------------------------------------------
  build_missions() {
    const n = el(`
      <div>
        <div class="topbar">
          <button class="btn ghost small" data-back>${t('common.back')}</button>
          <h2>${t('missions.title')}</h2>
          <div class="spacer"></div>
          ${this.coinPill()}
        </div>
        <div class="missions panel"></div>
      </div>`);
    const box = n.querySelector('.missions');
    const burst = (btn, amount) => {
      const r = btn.getBoundingClientRect();
      const f = document.createElement('div');
      f.className = 'coin-float';
      f.textContent = t('missions.got', { n: amount });
      f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = r.top + 'px';
      document.body.appendChild(f);
      setTimeout(() => f.remove(), 1100);
      this.app.audio.play('coin', { volume: 0.6, pitch: 0.9 });
      setTimeout(() => this.app.audio.play('star', { volume: 0.4 }), 120);
    };
    const render = () => {
      n.querySelector('.coin-pill span').textContent = save.coins;
      meta.checkAchievements();
      const D = meta.daily;
      const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
      const left = Math.max(0, mid - now) / 60000;
      const bar = (p, g) => `<div class="mbar"><i style="width:${Math.min(100, p / g * 100).toFixed(1)}%"></i></div>`;
      const btn = (state, key, reward) => state === 'claimed' ? `<span class="m-claimed">✓ ${t('missions.claimed')}</span>`
        : state === 'ready' ? `<button class="btn small" data-claim="${key}"><i class="coin-ico"></i> ${reward}</button>`
        : `<span class="m-reward"><i class="coin-ico"></i> ${reward}</span>`;
      const doneN = ACHIEVEMENTS.filter((a) => save.achv[a.id]).length;
      box.innerHTML = `
        <div class="m-head"><h3>📅 ${t('missions.daily')}</h3><span>${t('missions.reset', { h: Math.floor(left / 60), m: Math.floor(left % 60) })}</span></div>
        <div class="m-daily">${D.list.map((m, i) => {
          const tpl = MISSIONS.find((x) => x.id === m.id) || { icon: '🎯' };
          const st = m.claimed ? 'claimed' : m.prog >= m.goal ? 'ready' : 'todo';
          return `<div class="m-card ${st}"><div class="ic">${tpl.icon}</div><div class="main"><div class="tt">${meta.missionText(m)}</div>${bar(m.prog, m.goal)}<div class="pr">${Math.min(m.prog, m.goal).toLocaleString()} / ${m.goal.toLocaleString()}</div></div>${btn(st, 'm' + i, meta.missionReward(m))}</div>`;
        }).join('')}</div>
        <div class="m-head"><h3>🏅 ${t('missions.achv')}</h3><span>${t('missions.count', { n: doneN, total: ACHIEVEMENTS.length })}</span></div>
        <div class="m-achv">${ACHIEVEMENTS.map((a) => {
          const s = save.achv[a.id];
          const st = s === 'claimed' ? 'claimed' : s === 'done' ? 'ready' : 'todo';
          const v = Math.min(a.get(), a.goal);
          return `<div class="a-card ${st}"><div class="ic">${a.icon}</div><div class="main"><div class="tt">${t(`meta.a.${a.id}.name`)}</div><div class="ds">${t(`meta.a.${a.id}.desc`)}</div>${st === 'todo' ? bar(v, a.goal) : ''}</div>${btn(st, 'a' + a.id, a.reward)}</div>`;
        }).join('')}</div>`;
      box.querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.claim;
        const got = k[0] === 'm' ? meta.claimMission(+k.slice(1)) : meta.claimAchievement(k.slice(1));
        if (got) { burst(b, got); render(); }
      }));
    };
    render();
    n.querySelector('[data-back]').addEventListener('click', () => this.show('title'));
    return n;
  }

  // ------------------------------------------------------------------
  //  商城：恐龙卡牌（每张耐打度 +4%）+ 宝石（进宝石袋，在选择坐骑界面镶嵌）+ 皮肤（只改外观）
  // ------------------------------------------------------------------
  build_shop() {
    const thumbs = this.app.thumbs || { dino: {}, rider: {} };
    const prizes = [0, 5, 10, 20, 30, 40, 50, 60];
    const cost = 20;
    let angle = 0, result = '';
    let lastDraw = null;               // 刚抽到的卡（显示在卡牌区下面）
    const stars = (id) => `<span class="stars s${DINO_RANK[id].stars}">${'★'.repeat(DINO_RANK[id].stars)}</span>`;
    const cardCell = (id, n, fresh) => {
      const d = DINOS.find((x) => x.id === id);
      return `<div class="dcard ${n ? '' : 'none'} ${fresh ? 'fresh' : ''}">
        <img src="${thumbs.dino[id] || ''}" alt="">
        <b>${d.name}</b>${stars(id)}
        ${n ? `<i class="cnt">×${n}</i>` : ''}
      </div>`;
    };
    const n = el(`
      <div>
        <div class="topbar">
          <button class="btn ghost small" data-back>${t('common.back')}</button>
          <h2>🛒 ${t('mall.title')}</h2>
          <div class="spacer"></div>
          ${this.coinPill()}
        </div>
        <div class="list panel mall"></div>
      </div>`);
    const list = n.querySelector('.list');
    const hex = (v) => '#' + (v ?? 0x777777).toString(16).padStart(6, '0');
    const render = (msg = '') => {
      n.querySelector('.coin-pill span').textContent = save.coins;
      const placed = Object.values(save.dinoGems).reduce((a, b) => a + gemCount(b), 0);
      const bagN = gemBagTotal(save.gems);
      const totalCards = Object.values(save.cards).reduce((a, b) => a + b, 0);
      list.innerHTML = `
        <section class="lucky">
          <div class="wheel-frame">
            <div class="wheel" style="transform:rotate(${angle}deg)">
              ${prizes.map((v, i) => `<b style="transform:rotate(${i * 45}deg)">+${v}</b>`).join('')}
            </div>
          </div>
          <div>
            <h3>${t('wheel.title')}</h3>
            <small>${t('wheel.note')}</small>
            <button class="btn small" data-spin ${save.coins < cost ? 'disabled' : ''}>${t('wheel.spin')} · <i class="coin-ico"></i> ${cost}</button>
            <div role="status">${result}</div>
            ${save.coins < cost ? `<small>${t('skin.need', { n: cost - save.coins })}</small>` : ''}
          </div>
        </section>
        <h3 class="mall-h">🃏 ${t('mall.cards')} <small>${t('mall.cardNote', { pct: Math.round(CARD.hp * 100) })}</small></h3>
        <div class="mall-packs">${CARD_PACKS.map((pk) => `
          <div class="card-pack">
            <div class="ic">${pk.icon}</div>
            <b>${t('card.pack.' + pk.id)}</b>
            <small>${t('card.packDesc.' + pk.id)}</small>
            <button class="btn small" data-card="${pk.id}" ${save.coins < pk.price ? 'disabled' : ''}><i class="coin-ico"></i> ${pk.price}</button>
          </div>`).join('')}</div>
        ${lastDraw ? `<div class="card-reveal"><span>${t('card.got')}</span>${lastDraw.map((id) => cardCell(id, save.cards[id], true)).join('')}</div>` : ''}
        <details class="card-album" ${lastDraw ? 'open' : ''}><summary>${t('card.album', { n: totalCards })}</summary>
          <div class="album-grid">${DINOS.map((d) => cardCell(d.id, save.cards[d.id] || 0, false)).join('')}</div>
        </details>
        <h3 class="mall-h">💎 ${t('mall.gems')}</h3>
        <p class="mall-gem-note">${t('mall.gemDesc', { atk: GEM.atk, hp: GEM.hp, max: GEM.max })} ${t('mall.bag', { n: bagN, m: placed })}</p>
        ${GEM_COLORS.map((c) => `
        <div class="up-row">
          <div class="ico"><i class="gem-stone on lg" style="--c:${c.hex}"></i></div>
          <div class="main">
            <div class="t">${t('gem.' + c.id)} <span style="color:var(--muted);font-size:13px">${t('mall.colorBag', { n: save.gems[c.id] || 0 })}</span></div>
            <div class="d">${t('gem.each', { atk: GEM.atk, hp: GEM.hp })}</div>
          </div>
          <button class="btn small" data-buy="gem:${c.id}" ${save.coins < GEM.price ? 'disabled' : ''}><i class="coin-ico"></i> ${GEM.price}</button>
        </div>`).join('')}
        <h3 class="mall-h">🎨 ${t('mall.skins')} <small>${t('skin.note')}</small></h3>
        <div class="mall-skins">${SKINS.filter((sk) => sk.colors).map((sk) => {
          const owned = save.skins.includes(sk.id);
          return `<div class="mall-skin ${owned ? 'owned' : ''}">
            <i style="background:linear-gradient(135deg, ${hex(sk.colors.main)} 0 45%, ${hex(sk.colors.accent)} 45% 70%, ${hex(sk.colors.belly)} 70%)"></i>
            <b>${sk.name}</b>
            ${owned ? `<span class="own">✔ ${t('skin.owned')}</span>` : `<button class="btn small" data-buy="${sk.id}" ${save.coins < sk.price ? 'disabled' : ''}><i class="coin-ico"></i> ${sk.price}</button>`}
          </div>`;
        }).join('')}</div>
        <p class="mall-msg">${msg}</p>
        <p style="color:var(--muted);font-size:12.5px">${t('mall.hint')}</p>`;
      list.querySelector('[data-spin]').addEventListener('click', async () => {
        if (list.inert || save.coins < cost) return;
        list.inert = true;
        const index = Math.floor(Math.random() * prizes.length);
        const prize = prizes[index], net = prize - cost;
        // 一次写入扣费和奖励，动画期间离开也不会丢失或重复结算。
        save.coins += net;
        persist();
        n.querySelector('.coin-pill span').textContent = save.coins - prize;
        list.querySelector('[role=status]').textContent = '…';
        const from = angle;
        angle = (360 - index * 45) % 360;
        const wheel = list.querySelector('.wheel');
        if (wheel.animate && !save.settings.reduceMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const spin = wheel.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${1440 + angle}deg)` }],
            { duration: 2600, easing: 'cubic-bezier(.12,.56,.15,1)' });
          await spin.finished.catch(() => {});
        }
        list.inert = false;
        if (!n.isConnected) return;
        result = t('wheel.result', { n: prize, net: net > 0 ? '+' + net : net });
        render();
        this.app.audio.play('buy');
      });
      list.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => {
        const pk = CARD_PACKS.find((x) => x.id === b.dataset.card);
        if (save.coins < pk.price) { this.app.audio.play('error'); render(t('skin.need', { n: pk.price - save.coins })); return; }
        save.coins -= pk.price;
        lastDraw = pk.tiers.map((tier) => drawCard(tier));
        for (const id of lastDraw) save.cards[id] = (save.cards[id] || 0) + 1;
        persist();
        this.app.audio.play('buy');
        render(t('card.gotMsg', { names: lastDraw.map((id) => DINOS.find((x) => x.id === id).name).join(getLang() === 'zh-CN' ? '、' : ', '), pct: Math.round(CARD.hp * 100) }));
        const rv = list.querySelector('.card-reveal');
        if (rv) rv.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }));
      list.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.buy;
        const gemId = id.startsWith('gem:') ? id.slice(4) : '';
        const buyingGem = !!gemColor(gemId);
        const price = buyingGem ? GEM.price : SKINS.find((x) => x.id === id).price;
        if (save.coins < price) { this.app.audio.play('error'); render(t('skin.need', { n: price - save.coins })); return; }
        save.coins -= price;
        if (buyingGem) save.gems[gemId] = (save.gems[gemId] || 0) + 1;
        else if (!save.skins.includes(id)) save.skins.push(id);
        persist();
        this.app.audio.play('buy');
        render(buyingGem ? t('mall.gotGem', { color: t('gem.' + gemId), n: gemBagTotal(save.gems) }) : t('mall.gotSkin'));
      }));
    };
    n.querySelector('[data-back]').addEventListener('click', () => this.show('title'));
    render();
    return n;
  }

  // ------------------------------------------------------------------
  //  宠物乐园：我的宠物（投喂 / 住所 / 宝石 / 使用）+ 宠物商城（宠物 / 饲料 / 住所 / 装备 / 技能 / 宝石）
  // ------------------------------------------------------------------
  build_pets(data = {}) {
    if (data.tab) this.petTab = data.tab;
    this.petTab = this.petTab || 'mine';
    this.petStep = data.step || 'view';       // view | pick（点「使用」后列出所有宠物）| ride（选小骑手，成体且不饥饿才能出发）
    const P = save.pets;
    if (!P.active || !ownedPet(P.active)) P.active = Object.keys(P.owned)[0] || null;
    const thumbs = this.app.thumbs || { dino: {}, rider: {} };
    const hex = (v) => '#' + (v ?? 0x777777).toString(16).padStart(6, '0');
    const n = el(`
      <div>
        <div class="topbar">
          <button class="btn ghost small" data-back>${t('common.back')}</button>
          <h2>🐾 ${t('pet.title')}</h2>
          <div class="tabs">
            <div class="tab ${this.petTab === 'mine' ? 'active' : ''}" data-tab="mine">${t('pet.tabMine')}</div>
            <div class="tab ${this.petTab === 'shop' ? 'active' : ''}" data-tab="shop">${t('pet.tabShop')}</div>
          </div>
          <div class="spacer"></div>
          ${this.coinPill()}
        </div>
        <div class="pet-body"></div>
      </div>`);
    const body = n.querySelector('.pet-body');
    const refreshCoins = () => n.querySelectorAll('.coin-pill span').forEach((x) => { x.textContent = save.coins; });
    const feedName = (d) => FEEDS[d.feed].name;

    /** 菜单背景：显示选中的宠物（幼年体缩小），背景是它的住所 */
    const syncShowcase = () => {
      const app = this.app;
      if (!app.showcase) return;
      const d = P.active ? petDef(P.active) : null;
      const o = d ? ownedPet(d.id) : null;
      const hab = HABITATS.find((h) => h.id === P.habitat) || HABITATS[0];
      if (this.petTab === 'shop' || !d) {
        // 商城页不挡视线：显示当前选中的宠物（没有就显示第一只宠物）
        const first = d || PETS[0];
        if (app.showcase.biome !== hab.biome) app.rebuildShowcase(hab.biome);
        app.showcase.setSelection(first.id, P.rider, false, { juvenile: !d || !isAdult(first.id), noRider: true });
      } else {
        if (app.showcase.biome !== hab.biome) app.rebuildShowcase(hab.biome);
        const adult = isAdult(d.id);
        app.showcase.setSelection(d.id, P.rider, false, { juvenile: !adult, noRider: !adult && this.petStep !== 'ride' });
      }
      app.showcase.setFrame(this.petTab === 'mine' ? 'center' : 'right');
    };

    // ---------------- 我的宠物 ----------------
    const renderMine = () => {
      const ids = Object.keys(P.owned);
      if (!ids.length) {
        body.innerHTML = `<div class="center-panel panel pet-empty"><h3>🥚 ${t('pet.none')}</h3><div class="row-btns"><button class="btn" data-go-shop>${t('pet.goShop')}</button></div></div>`;
        body.querySelector('[data-go-shop]').addEventListener('click', () => this.show('pets', { tab: 'shop' }));
        return;
      }
      if (this.petStep === 'pick') return renderPick();
      if (this.petStep === 'ride') return renderRide();
      const d = petDef(P.active);
      const o = ownedPet(d.id);
      const adult = isAdult(d.id);
      const s = d.stats;
      const gemN = gemCount(save.dinoGems[d.id]);
      const socketed = Array.isArray(save.dinoGems[d.id]) ? save.dinoGems[d.id] : [];
      const bar = (k, v, max, txt) => `<div class="stat-row"><span class="k">${k}</span><span class="bar"><i style="width:${Math.min(100, v / max * 100)}%"></i></span><span class="v">${txt}</span></div>`;
      const stone = (id, extra = '') => { const c = id ? gemColor(id) : null; return `<i class="gem-stone${c ? ' on' : ''}" ${c ? `style="--c:${c.hex}"` : ''} ${extra}></i>`; };
      const left = feedsLeft(d.id);
      body.innerHTML = `
        <div class="grid-panel panel"><div class="card-grid">${ids.map((id) => {
          const pd = petDef(id);
          return `<div class="card ${id === d.id ? 'active' : ''}" data-id="${id}">
            <span class="stars s${isAdult(id) ? 3 : 1}">${isHungry(id) ? '🍖 ' + t('pet.hungry') : isAdult(id) ? t('pet.stage.adult') : t('pet.stage.baby')}</span>
            <img src="${thumbs.dino[id] || ''}" alt="${pd.name}"><div class="nm" title="${pd.name}">${pd.name}</div></div>`;
        }).join('')}</div></div>
        <div class="info-panel panel">
          <h3>${d.name}</h3>
          ${getLang() !== 'en' ? `<div class="en">${d.en}</div>` : ''}
          <span class="era">${adult ? t('pet.stage.adult') : t('pet.stage.baby')}</span>
          ${isHungry(d.id) ? `<span class="era" style="background:rgba(255,120,90,.18);color:#ff9a8a">🍖 ${t('pet.hungry')}</span>` : ''}
          <span class="era" style="background:rgba(79,201,255,.15);color:#8fdcff">${t('select.attack', { name: t('attack.' + d.attack) })}</span>
          <p>${d.desc}</p>
          <div style="margin-top:10px">
            ${bar(t('stat.hp'), s.hp + gemN * GEM.hp, 1300, gemN ? `${s.hp}<em class="gem-plus">+${gemN * GEM.hp}</em>` : s.hp)}
            ${bar(t('stat.atk'), s.atk + gemN * GEM.atk, 50, gemN ? `${s.atk}<em class="gem-plus">+${gemN * GEM.atk}</em>` : s.atk)}
            ${bar(t('stat.def'), s.def, 0.45, Math.round(s.def * 100) + '%')}
            ${bar(t('stat.speed'), s.speed, 17, s.speed)}
            ${bar(t('stat.atkRate'), s.atkRate, 1.8, fmtRate(s.atkRate))}
          </div>
          <div class="skill-box">
            <div class="t">🍖 ${t('pet.growth', { n: Math.min(o.feeds, PET_RULES.feedsToAdult), max: PET_RULES.feedsToAdult })}
              <small>${FEEDS[d.feed].icon} ${feedName(d)}${FEEDS[d.feed].live ? ' · ' + t('pet.diet.live') : ''}</small></div>
            <div class="pet-dots">${Array.from({ length: PET_RULES.feedsToAdult }, (_, k) => `<i class="${k < o.feeds ? 'on' : ''}"></i>`).join('')}</div>
            ${adult ? `<div class="d">${isHungry(d.id) ? t('pet.hungryHint') : t('pet.grown')}</div>
                <div class="d">${t('pet.adultNote', { need: PET_RULES.adultFeedsPerWeek })} · ${t('pet.weekFed', { n: recentFeeds(d.id), need: PET_RULES.adultFeedsPerWeek })}</div>` : ''}
            <div class="row-btns" style="justify-content:flex-start;margin-top:8px">
              <button class="btn small" data-feed ${left <= 0 || save.coins < PET_RULES.feedPrice ? 'disabled' : ''}>${FEEDS[d.feed].icon} ${t('pet.feedBtn', { feed: feedName(d) })} · <i class="coin-ico"></i>${PET_RULES.feedPrice}</button>
              <span class="d" style="align-self:center">${left > 0 ? t('pet.feedLeft', { n: left }) : t('pet.feedDone', { max: PET_RULES.feedsPerDay })}</span></div>
          </div>
          <div class="skill-box">
            <div class="t">🏡 ${t('pet.habitat')}</div>
            <div class="hab-row">${HABITATS.map((h) => {
              const own = P.habitats.includes(h.id);
              return `<button class="hab ${P.habitat === h.id ? 'on' : ''}" data-hab="${h.id}"><b>${h.icon} ${h.name}</b><small>${own ? (P.habitat === h.id ? t('pet.living') : t('pet.moveIn')) : `🔒 <i class="coin-ico"></i>${h.price}`}</small></button>`;
            }).join('')}</div>
            <div class="d">${t('pet.habShared')}</div>
          </div>
          <div class="gem-box">
            <div class="t">💎 ${t('gem.title')} <b>${gemN}/${GEM.max}</b><small>${t('gem.each', { atk: GEM.atk, hp: GEM.hp })}</small></div>
            <div class="gem-row"><span class="gems">${Array.from({ length: GEM.max }, (_, k) => stone(socketed[k], socketed[k] ? `data-unsocket="${k}" title="${t('gem.remove')}"` : '')).join('')}</span></div>
            <div class="gem-picks">${GEM_COLORS.map((c) => {
              const cnt = save.gems[c.id] || 0;
              return `<button class="gem-pick" data-gem-add="${c.id}" ${gemN >= GEM.max || cnt <= 0 ? 'disabled' : ''} style="--c:${c.hex}">${stone(c.id)}<b>${t('gem.' + c.id)}</b><small>${cnt}</small></button>`;
            }).join('')}</div>
          </div>
          <div class="pet-msg"></div>
          <div class="row-btns" style="justify-content:flex-start;margin-top:10px">
            <button class="btn" data-use>🐾 ${t('pet.use')}</button>
          </div>
        </div>`;
      const msg = (txt) => { body.querySelector('.pet-msg').textContent = txt; };
      body.querySelectorAll('.card').forEach((c) => c.addEventListener('click', () => {
        if (P.active === c.dataset.id) return;
        P.active = c.dataset.id;
        persist();
        this.app.audio.roar(d.scale);
        syncShowcase(); renderMine();
      }));
      body.querySelector('[data-feed]')?.addEventListener('click', () => {
        const r = feedPet(d.id);
        if (!r.ok) { this.app.audio.play('error'); msg(r.reason === 'coins' ? t('pet.need', { n: r.need }) : t('pet.feedDone', { max: PET_RULES.feedsPerDay })); return; }
        this.app.audio.play('buy');
        refreshCoins();
        syncShowcase(); renderMine();
        const m2 = r.grew ? t('pet.grew', { name: d.name }) : r.adult ? t('pet.fedAdult', { n: recentFeeds(d.id) }) : t('pet.fed', { n: PET_RULES.feedsToAdult - ownedPet(d.id).feeds });
        body.querySelector('.pet-msg').textContent = m2;
        if (r.grew) this.app.audio.play('levelUp');
        else this.app.showcase?.feed(d.feed, FEEDS[d.feed].live);
      });
      body.querySelectorAll('[data-hab]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.hab;
        if (!P.habitats.includes(id)) {
          const r = buyHabitat(id);
          if (!r.ok) { this.app.audio.play('error'); msg(t('pet.need', { n: r.need })); return; }
          this.app.audio.play('buy');
          refreshCoins();
        }
        setHabitat(id);
        this.app.audio.play('select');
        syncShowcase(); renderMine();
      }));
      body.querySelectorAll('[data-unsocket]').forEach((e) => e.addEventListener('click', () => {
        const list = socketed; const i = +e.dataset.unsocket;
        if (i < 0 || i >= list.length) return;
        const color = list.splice(i, 1)[0];
        if (gemColor(color)) save.gems[color] = (save.gems[color] || 0) + 1;
        persist(); this.app.audio.play('select'); renderMine();
      }));
      body.querySelectorAll('[data-gem-add]').forEach((b) => b.addEventListener('click', () => {
        const color = b.dataset.gemAdd;
        if (!Array.isArray(save.dinoGems[d.id])) save.dinoGems[d.id] = [];
        const list = save.dinoGems[d.id];
        if (list.length >= GEM.max || (save.gems[color] || 0) <= 0) { this.app.audio.play('error'); return; }
        save.gems[color]--; list.push(color);
        persist(); this.app.audio.play('powerup', { volume: 0.6, pitch: 1.3 }); renderMine();
      }));
      body.querySelector('[data-use]')?.addEventListener('click', () => { this.app.audio.roar(d.scale); this.petStep = 'pick'; renderMine(); });
    };

    // ---------------- 点「使用」：列出所有宠物的名字，点谁就用谁 ----------------
    const renderPick = () => {
      const ids = Object.keys(P.owned);
      const state = (id) => (isHungry(id) ? ['hungry', '🍖 ' + t('pet.hungry')] : isAdult(id) ? ['ready', '⚔️ ' + t('pet.stage.adult')] : ['baby', '🥚 ' + t('pet.stage.baby')]);
      body.innerHTML = `
        <div class="center-panel panel pet-pick">
          <h2>${t('pet.pickPet')}</h2>
          <div class="pick-list">${ids.map((id) => {
            const pd = petDef(id);
            const [cls, txt] = state(id);
            return `<button class="btn pick-pet ${cls} ${id === P.active ? 'active' : ''}" data-pick="${id}">
              <img src="${thumbs.dino[id] || ''}" alt=""><b>${pd.name}</b><small>${txt}</small></button>`;
          }).join('')}</div>
          <p class="pet-note">${t('pet.pickNote')}</p>
          <div class="row-btns"><button class="btn ghost" data-cancel>${t('common.back')}</button></div>
        </div>`;
      body.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
        P.active = b.dataset.pick; persist();
        this.app.audio.roar(petDef(P.active).scale);
        this.petStep = 'ride';
        syncShowcase(); renderMine();
      }));
      body.querySelector('[data-cancel]').addEventListener('click', () => { this.petStep = 'view'; renderMine(); });
    };

    // ---------------- 选小骑手，再出发（幼年 / 饥饿的宠物只能选骑手，不能出战） ----------------
    const renderRide = () => {
      const d = petDef(P.active);
      const ok = canUse(d.id);
      const why = isHungry(d.id) ? t('pet.hungryHint') : t('pet.useHint');
      const gear = P.gear ? RIDERS.find((r) => r.id === P.gear) : null;
      const skill = P.skill ? RIDERS.find((r) => r.id === P.skill) : null;
      body.innerHTML = `
        <div class="center-panel panel pet-ride">
          <h2>${t('pet.pickRider')}</h2>
          <div class="ride-cards">${PET_RIDERS.map((r) => `
            <div class="card ${r.id === P.rider ? 'active' : ''}" data-rider="${r.id}">
              <img src="${thumbs.rider[r.id] || ''}" alt=""><div class="nm">${r.name}</div><div class="rb">${r.bonusText}</div></div>`).join('')}</div>
          <p class="pet-note">${t('pet.rider.note')}</p>
          <div class="ride-gear">
            <div>⚔️ ${t('pet.gearNow', { name: gear ? gear.weapon.name : t('pet.none2') })}</div>
            <div>✨ ${t('pet.skillNow', { name: skill ? skill.bonusText : t('pet.none2') })}</div>
            <button class="btn ghost small" data-shop>🛒 ${t('pet.tabShop')}</button>
          </div>
          <div class="row-btns">
            <button class="btn ghost" data-cancel>${t('common.back')}</button>
            ${ok ? `<button class="btn" data-go>⚔️ ${t('pet.go')} · ${d.name}</button>` : `<button class="btn" disabled>🔒 ${why}</button>`}
          </div>
        </div>`;
      body.querySelectorAll('[data-rider]').forEach((c) => c.addEventListener('click', () => {
        P.rider = c.dataset.rider; persist(); this.app.audio.play('select');
        body.querySelectorAll('[data-rider]').forEach((x) => x.classList.toggle('active', x === c));
      }));
      body.querySelector('[data-shop]').addEventListener('click', () => this.show('pets', { tab: 'shop' }));
      body.querySelector('[data-cancel]').addEventListener('click', () => { this.petStep = 'pick'; renderMine(); });
      body.querySelector('[data-go]')?.addEventListener('click', () => this.show('levels', { pet: true }));
      syncShowcase();
    };

    // ---------------- 宠物商城 ----------------
    const renderShop = (note = '') => {
      const anyOwned = Object.keys(P.owned).length > 0;
      const gears = gearList(), skills = skillList();
      const gearCard = (slot, it) => {
        const on = P[slot] === it.id;
        const r = RIDERS.find((x) => x.id === it.id);
        const sw = `linear-gradient(135deg, ${hex(r.colors.main)} 0 45%, ${hex(r.colors.accent)} 45% 70%, ${hex(r.colors.extra)} 70%)`;
        return `<div class="mall-skin ${on ? 'owned' : ''}"><i style="background:${sw}"></i><b>${it.name}</b><small class="sub">${it.rider}</small>
          <button class="btn small" data-slot="${slot}" data-id="${it.id}">${on ? t('pet.unequip') : `<i class="coin-ico"></i> ${PET_RULES.gearPrice}`}</button></div>`;
      };
      body.innerHTML = `<div class="list panel mall">
        <h3 class="mall-h">🐾 ${t('pet.shop.pets')} <small>${t('pet.shop.petsNote', { n: PET_RULES.feedsToAdult })}</small></h3>
        ${PETS.map((d) => {
          const own = ownedPet(d.id);
          return `<div class="up-row">
            <div class="ico"><img class="pet-thumb" src="${thumbs.dino[d.id] || ''}" alt=""></div>
            <div class="main"><div class="t">${d.name} <span style="color:var(--muted);font-size:13px">${t('stat.hp')} ${d.stats.hp} · ${t('stat.atk')} ${d.stats.atk}</span></div>
              <div class="d">${FEEDS[d.feed].icon} ${t('pet.eats', { feed: FEEDS[d.feed].name })}${FEEDS[d.feed].live ? ' · ' + t('pet.diet.live') : ''}</div></div>
            ${own ? `<span class="own">✔ ${t('pet.owned')}</span>` : `<button class="btn small" data-buy-pet="${d.id}" ${save.coins < PET_RULES.petPrice ? 'disabled' : ''}><i class="coin-ico"></i> ${PET_RULES.petPrice}</button>`}
          </div>`;
        }).join('')}
        <h3 class="mall-h">🍖 ${t('pet.shop.feeds')} <small>${t('pet.shop.feedsNote', { n: PET_RULES.feedsPerDay })}</small></h3>
        ${Object.entries(FEEDS).map(([fid, f]) => {
          const d = PETS.find((x) => x.feed === fid);
          const own = d && ownedPet(d.id);
          const adult = own && isAdult(d.id);
          const left = own ? feedsLeft(d.id) : 0;
          const can = own && left > 0 && save.coins >= PET_RULES.feedPrice;
          return `<div class="up-row">
            <div class="ico">${f.icon}</div>
            <div class="main"><div class="t">${f.name}${f.live ? ` <span style="color:#ff9a8a;font-size:13px">${t('pet.diet.live')}</span>` : ''}</div>
              <div class="d">${own ? (adult ? t('pet.shop.feedAdult', { pet: d.name, n: recentFeeds(d.id), need: PET_RULES.adultFeedsPerWeek, left }) : t('pet.shop.feedFor', { pet: d.name, n: left })) : t('pet.shop.noPet', { pet: d.name })}</div></div>
            <button class="btn small" data-feed-pet="${d.id}" ${can ? '' : 'disabled'}><i class="coin-ico"></i> ${PET_RULES.feedPrice}</button>
          </div>`;
        }).join('')}
        <h3 class="mall-h">🏡 ${t('pet.shop.habitats')} <small>${t('pet.shop.habNote', { n: PET_RULES.habitatPrice })}</small></h3>
        <div class="mall-skins">${HABITATS.map((h) => {
          const own = P.habitats.includes(h.id);
          return `<div class="mall-skin ${own ? 'owned' : ''}"><i class="hab-ico">${h.icon}</i><b>${h.name}</b>
            ${own ? `<span class="own">✔ ${t('pet.owned')}</span>` : `<button class="btn small" data-buy-hab="${h.id}" ${save.coins < h.price ? 'disabled' : ''}><i class="coin-ico"></i> ${h.price}</button>`}</div>`;
        }).join('')}</div>
        <h3 class="mall-h">⚔️ ${t('pet.shop.gear')} <small>${t('pet.shop.gearNote', { n: PET_RULES.gearPrice })}</small></h3>
        <div class="mall-skins">${gears.map((it) => gearCard('gear', it)).join('')}</div>
        <h3 class="mall-h">✨ ${t('pet.shop.skills')} <small>${t('pet.shop.skillNote', { n: PET_RULES.gearPrice })}</small></h3>
        <div class="mall-skins">${skills.map((it) => gearCard('skill', it)).join('')}</div>
        <h3 class="mall-h">💎 ${t('mall.gems')}</h3>
        <p class="mall-gem-note">${t('mall.gemDesc', { atk: GEM.atk, hp: GEM.hp, max: GEM.max })} ${t('mall.bag', { n: gemBagTotal(save.gems), m: Object.values(save.dinoGems).reduce((a, b) => a + gemCount(b), 0) })}</p>
        ${GEM_COLORS.map((c) => `<div class="up-row">
          <div class="ico"><i class="gem-stone on lg" style="--c:${c.hex}"></i></div>
          <div class="main"><div class="t">${t('gem.' + c.id)} <span style="color:var(--muted);font-size:13px">${t('mall.colorBag', { n: save.gems[c.id] || 0 })}</span></div>
            <div class="d">${t('gem.each', { atk: GEM.atk, hp: GEM.hp })}</div></div>
          <button class="btn small" data-buy-gem="${c.id}" ${save.coins < GEM.price ? 'disabled' : ''}><i class="coin-ico"></i> ${GEM.price}</button></div>`).join('')}
        <p class="mall-msg">${note}</p>
        ${anyOwned ? '' : `<p style="color:var(--muted);font-size:12.5px">${t('pet.none')}</p>`}
      </div>`;
      const again = (m) => { refreshCoins(); this.app.audio.play('buy'); renderShop(m); };
      const fail = (r) => { this.app.audio.play('error'); renderShop(r.reason === 'coins' ? t('pet.need', { n: r.need }) : ''); };
      body.querySelectorAll('[data-buy-pet]').forEach((b) => b.addEventListener('click', () => {
        const r = buyPet(b.dataset.buyPet);
        if (!r.ok) return fail(r);
        P.active = P.active || b.dataset.buyPet;
        persist(); syncShowcase();
        again(t('pet.bought', { name: petDef(b.dataset.buyPet).name }));
      }));
      body.querySelectorAll('[data-feed-pet]').forEach((b) => b.addEventListener('click', () => {
        const r = feedPet(b.dataset.feedPet);
        if (!r.ok) return fail(r);
        const d = petDef(b.dataset.feedPet);
        if (r.grew) this.app.audio.play('levelUp');
        else if (d.id === P.active) this.app.showcase?.feed(d.feed, FEEDS[d.feed].live);
        again(r.grew ? t('pet.grew', { name: d.name }) : r.adult ? t('pet.fedAdult', { n: recentFeeds(d.id) }) : t('pet.fed', { n: PET_RULES.feedsToAdult - ownedPet(d.id).feeds }));
      }));
      body.querySelectorAll('[data-buy-hab]').forEach((b) => b.addEventListener('click', () => {
        const r = buyHabitat(b.dataset.buyHab);
        if (!r.ok) return fail(r);
        again(t('pet.habBought', { name: HABITATS.find((h) => h.id === b.dataset.buyHab).name }));
      }));
      body.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => {
        const r = toggleSlot(b.dataset.slot, b.dataset.id);
        if (!r.ok) return fail(r);
        const rd = RIDERS.find((x) => x.id === b.dataset.id);
        const name = b.dataset.slot === 'gear' ? rd.weapon.name : rd.bonusText;
        again(r.action === 'unequip' ? t('pet.msg.unequip', { n: PET_RULES.gearPrice }) : r.action === 'swap' ? t('pet.msg.swap', { name }) : t('pet.msg.equip', { name }));
      }));
      body.querySelectorAll('[data-buy-gem]').forEach((b) => b.addEventListener('click', () => {
        const r = buyGem(b.dataset.buyGem);
        if (!r.ok) return fail(r);
        again(t('mall.gotGem', { color: t('gem.' + b.dataset.buyGem), n: r.total }));
      }));
    };

    const render = () => { syncShowcase(); if (this.petTab === 'shop') renderShop(); else renderMine(); };
    n.querySelectorAll('.tab').forEach((tb) => tb.addEventListener('click', () => {
      this.petTab = tb.dataset.tab; this.petStep = 'view';
      n.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === tb));
      render();
    }));
    n.querySelector('[data-back]').addEventListener('click', () => {
      // 离开宠物乐园：把菜单背景和坐骑恢复成普通模式
      const app = this.app;
      if (app.showcase && app.showcase.biome !== app.menuBiome()) app.rebuildShowcase(app.menuBiome());
      app.showcase?.setSelection(save.dino, save.rider);
      this.show('title');
    });
    render();
    return n;
  }

  // ------------------------------------------------------------------
  // ------------------------------------------------------------------
  //  斗兽场：选 A 组 / B 组的生物、恐龙加强框、单挑 / 团战
  // ------------------------------------------------------------------
  build_colosseum() {
    if (!this.arenaCfg) {
      this.arenaCfg = { mode: 'duel', control: null, A: [{ id: 'trex', boost: emptyBoost() }], B: [{ id: 'triceratops', boost: emptyBoost() }] };
    }
    const cfg = this.arenaCfg;
    const thumbs = this.app.thumbs || { dino: {}, rider: {} };
    let boostOpen = null;       // 'A0' 这样的槽位键
    let picker = null;          // { team, idx(-1 = 新增), kind }
    const n = el(`
      <div class="ar-sel">
        <div class="topbar">
          <button class="btn ghost small" data-back>${t('common.back')}</button>
          <h2>🏟️ ${t('arena.title')}</h2>
          <div class="seg" data-seg="mode"><button data-v="duel">${t('arena.duel')}</button><button data-v="team">${t('arena.team')}</button><button data-v="relay">${t('arena.relay')}</button></div>
          <div class="seg" data-seg="control"><button data-v="">${t('arena.ctlNone')}</button><button data-v="A">${t('arena.ctlA')}</button><button data-v="B">${t('arena.ctlB')}</button></div>
          <div class="spacer"></div>
        </div>
        <div class="ar-cols"></div>
        <div class="ar-pick hidden"></div>
        <div class="bottom"><button class="btn" data-go>⚔️ ${t('arena.go')}</button></div>
      </div>`);
    const cols = n.querySelector('.ar-cols');
    const pickEl = n.querySelector('.ar-pick');

    const portrait = (info) => {
      const img = thumbs.dino[info.id];
      return img ? `<img src="${img}" alt="">` : `<div class="emo">${KIND_ICON[info.kind]}</div>`;
    };
    const effStats = (slot, info) => {
      const b = slot.boost;
      const hp = info.hp + b.gem * GEM.hp + (b.power ? BOOST.powerHp : 0) + (b.black ? BOOST.blackHp : 0) + cardHp(info);
      const atk = Math.round(info.atk + b.gem * GEM.atk);
      return `${t('stat.hp')} ${hp} · ${t('stat.atk')} ${atk}${info.dfn ? ` · ${t('stat.def')} ${Math.round(info.dfn * 100)}%` : ''} · ${t('stat.atkRate')} ${fmtRate(1 / info.atkCd)}${t('stat.perSec')}`;
    };
    const toggle = (key, on, dis) => `<div class="seg mini" data-b="${key}"><button data-v="1" class="${on ? 'on' : ''}" ${dis ? 'disabled' : ''}>${t('common.on')}</button><button data-v="0" class="${!on ? 'on' : ''}" ${dis ? 'disabled' : ''}>${t('common.off')}</button></div>`;
    const boostPanel = (slot, info) => {
      const b = slot.boost;
      const can = info.canBoost;
      return `<div class="ar-boost">
        <div class="bh">🧪 ${t('arena.boostBox')}</div>
        <div class="br"><span>💎 ${t('boost.gem')}<small>${t('boost.gemHint', { hp: GEM.hp, atk: GEM.atk })}</small></span>
          <span class="step"><button data-gem="-1">−</button><b>${b.gem}</b><button data-gem="1">＋</button></span></div>
        <div class="br"><span>🔷 ${t('boost.power')}<small>${t('boost.powerHint', { hp: BOOST.powerHp })}</small></span>${toggle('power', b.power)}</div>
        <div class="br"><span>🖤 ${t('boost.black')}<small>${t('boost.blackHint', { hp: BOOST.blackHp })}</small></span>${toggle('black', b.black)}</div>
        <div class="br"><span>💥 ${t('boost.ult')}<small>${can ? t('boost.ultHint') : t('boost.only')}</small></span>${toggle('ult', b.ult && can, !can)}</div>
        <div class="br"><span>🌟 ${t('boost.awaken')}<small>${can ? t('boost.awakenHint') : t('boost.only')}</small></span>${toggle('awaken', b.awaken && can, !can)}</div>
        ${can ? `<div class="bn">${t('boost.note')}</div>` : ''}
      </div>`;
    };
    const render = () => {
      // 单挑：每组 1 个；团战 / 车轮战：每组最多 5 个
      const multi = cfg.mode === 'team' || cfg.mode === 'relay';
      const allowCtl = cfg.mode === 'duel' || cfg.mode === 'relay';
      for (const tm of ['A', 'B']) {
        if (!multi) cfg[tm] = cfg[tm].slice(0, 1);
        if (!cfg[tm].length) cfg[tm] = [{ id: tm === 'A' ? 'trex' : 'triceratops', boost: emptyBoost() }];
      }
      if (!allowCtl) cfg.control = null;
      n.querySelectorAll('[data-seg="mode"] button').forEach((b) => b.classList.toggle('on', b.dataset.v === cfg.mode));
      const ctlSeg = n.querySelector('[data-seg="control"]');
      ctlSeg.style.display = allowCtl ? '' : 'none';
      ctlSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === (cfg.control || '')));
      cols.innerHTML = ['A', 'B'].map((tm) => {
        const rows = cfg[tm].map((slot, i) => {
          const info = creatureInfo(slot.id);
          const key = tm + i;
          const ord = cfg.mode === 'relay' ? `<span class="ar-ord">#${i + 1}</span>` : '';
          return `<div class="ar-slot ${boostOpen === key ? 'open' : ''}" data-key="${key}">
            <div class="head">
              <div class="pt">${portrait(info)}</div>
              <div class="mn"><div class="nm">${ord}${info.name}${cfg.control === tm ? ' 🎮' : ''}</div><div class="st">${KIND_ICON[info.kind]} ${t('arena.kind.' + info.kind)} · ${effStats(slot, info)}</div>
                <div class="tags">${slot.boost.ult && info.canBoost ? `<i>💥</i>` : ''}${slot.boost.awaken && info.canBoost ? `<i>🌟</i>` : ''}${slot.boost.gem ? `<i>💎×${slot.boost.gem}</i>` : ''}${slot.boost.power ? '<i>🔷</i>' : ''}${slot.boost.black ? '<i>🖤</i>' : ''}</div></div>
              <div class="bt"><button class="btn small ghost" data-change>${t('arena.change')}</button><button class="btn small ghost" data-boost>🧪 ${t('arena.boost')}</button>${multi && cfg[tm].length > 1 ? `<button class="btn small danger" data-del>✕</button>` : ''}</div>
            </div>
            ${boostOpen === key ? boostPanel(slot, info) : ''}
          </div>`;
        }).join('');
        const add = multi && cfg[tm].length < TEAM_MAX ? `<button class="btn ghost small ar-add" data-add="${tm}">＋ ${t('arena.add')} (${cfg[tm].length}/${TEAM_MAX})</button>` : '';
        return `<section class="ar-col ${tm.toLowerCase()}"><h3>${t('arena.team' + tm)}${cfg.mode === 'relay' ? ` <small class="ar-hint">${t('arena.relayHint')}</small>` : ''}</h3>${rows}${add}</section>`;
      }).join('');
      bindCols();
    };
    const renderPicker = () => {
      if (!picker) { pickEl.classList.add('hidden'); pickEl.innerHTML = ''; return; }
      mountPicker(pickEl, {
        title: t('arena.choose', { team: t('arena.team' + picker.team) }),
        kind: picker.kind,
        thumbs,
        onClose: () => { picker = null; renderPicker(); },
        onPick: (id) => {
          const info = creatureInfo(id);
          const keep = (b) => ({ ...emptyBoost(), ...b, ult: info.canBoost && b.ult, awaken: info.canBoost && b.awaken });
          if (picker.idx < 0) cfg[picker.team].push({ id: info.id, boost: emptyBoost() });
          else { const slot = cfg[picker.team][picker.idx]; slot.id = info.id; slot.boost = keep(slot.boost); }
          picker = null; renderPicker(); render();
        },
      });
    };
    const bindCols = () => {
      cols.querySelectorAll('.ar-slot').forEach((row) => {
        const key = row.dataset.key, tm = key[0], idx = +key.slice(1);
        const slot = cfg[tm][idx];
        row.querySelector('[data-change]').addEventListener('click', () => { picker = { team: tm, idx, kind: creatureInfo(slot.id).kind }; renderPicker(); });
        row.querySelector('[data-boost]').addEventListener('click', () => { boostOpen = boostOpen === key ? null : key; render(); });
        const del = row.querySelector('[data-del]');
        if (del) del.addEventListener('click', () => { cfg[tm].splice(idx, 1); boostOpen = null; render(); });
        row.querySelectorAll('[data-gem]').forEach((b) => b.addEventListener('click', () => {
          slot.boost.gem = Math.max(0, Math.min(BOOST.gemMax, slot.boost.gem + +b.dataset.gem)); render();
        }));
        row.querySelectorAll('.seg[data-b] button').forEach((b) => b.addEventListener('click', () => {
          slot.boost[b.parentElement.dataset.b] = b.dataset.v === '1'; render();
        }));
      });
      cols.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => { picker = { team: b.dataset.add, idx: -1, kind: 'dino' }; renderPicker(); }));
    };
    n.querySelectorAll('[data-seg="mode"] button').forEach((b) => b.addEventListener('click', () => { cfg.mode = b.dataset.v; boostOpen = null; render(); }));
    n.querySelectorAll('[data-seg="control"] button').forEach((b) => b.addEventListener('click', () => { cfg.control = b.dataset.v || null; render(); }));
    n.querySelector('[data-back]').addEventListener('click', () => this.show('title'));
    n.querySelector('[data-go]').addEventListener('click', () => {
      this.app.startArena(JSON.parse(JSON.stringify(cfg)));
    });
    render();
    return n;
  }

  build_settings({ from = 'title', tab = 'settings' } = {}) {
    const s = save.settings;
    const isHelp = tab === 'help';
    const settingsBody = `
          <div class="set-row"><label>${t('settings.lang')}</label><div class="seg" data-lang>${LANGS.map((l) => `<button data-v="${l.id}" class="${l.id === getLang() ? 'on' : ''}">${l.label}</button>`).join('')}</div></div>
          ${from === 'title' ? `<div class="set-row"><label>${t('settings.difficulty')}</label><div class="seg" data-k="difficulty">${DIFFICULTY_IDS.map((v) => `<button data-v="${v}" class="${(s.difficulty || 'medium') === v ? 'on' : ''}">${t('diff.' + v)}</button>`).join('')}</div></div>` : ''}
          <div class="set-row"><label>${t('settings.music')}</label><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-k="music"></div>
          <div class="set-row"><label>${t('settings.sfx')}</label><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-k="sfx"></div>
          <div class="set-row"><label>${t('settings.mute')}</label><div class="seg" data-k="mute"><button data-v="1" class="${s.mute ? 'on' : ''}">${t('common.on')}</button><button data-v="0" class="${!s.mute ? 'on' : ''}">${t('common.off')}</button></div></div>
          <div class="set-row"><label>${t('settings.quality')}</label><div class="seg" data-k="quality"><button data-v="high" class="${s.quality === 'high' ? 'on' : ''}">${t('settings.qualityHigh')}</button><button data-v="low" class="${s.quality === 'low' ? 'on' : ''}">${t('settings.qualityLow')}</button></div></div>
          <div class="set-row"><label>${t('settings.art')}<small class="set-sub">${t('settings.artHint')}</small></label><div class="seg" data-k="artStyle">${ART_STYLES.map((v) => `<button data-v="${v}" class="${(s.artStyle || 'none') === v ? 'on' : ''}">${t('settings.art.' + v)}</button>`).join('')}</div></div>
          <div class="set-row"><label>${t('settings.fx')}</label><div class="seg" data-k="fx">${['full', 'medium', 'low'].map((v) => `<button data-v="${v}" class="${(s.fx || 'medium') === v ? 'on' : ''}">${t('settings.fx.' + v)}</button>`).join('')}</div></div>
          <div class="set-row"><label>${t('settings.dmgNum')}</label><div class="seg" data-k="dmgNum">${['all', 'crit', 'off'].map((v) => `<button data-v="${v}" class="${(s.dmgNum || (this.app.mobile ? 'crit' : 'all')) === v ? 'on' : ''}">${t('settings.dmgNum.' + v)}</button>`).join('')}</div></div>
          <div class="set-row"><label>${t('settings.autoRes')}</label><div class="seg" data-k="autoRes"><button data-v="1" class="${s.autoRes !== false ? 'on' : ''}">${t('common.on')}</button><button data-v="0" class="${s.autoRes === false ? 'on' : ''}">${t('common.off')}</button></div></div>
          <div class="set-row"><label>${t('settings.fps')}</label><div class="seg" data-k="showFps"><button data-v="1" class="${s.showFps ? 'on' : ''}">${t('common.on')}</button><button data-v="0" class="${!s.showFps ? 'on' : ''}">${t('common.off')}</button></div></div>
          <div class="set-row"><label>${t('settings.shake')}</label><div class="seg" data-k="shake"><button data-v="1" class="${s.shake ? 'on' : ''}">${t('common.on')}</button><button data-v="0" class="${!s.shake ? 'on' : ''}">${t('common.off')}</button></div></div>
          <div class="set-row"><label>${t('settings.reduceMotion')}</label><div class="seg" data-k="reduceMotion"><button data-v="1" class="${s.reduceMotion ? 'on' : ''}">${t('common.on')}</button><button data-v="0" class="${!s.reduceMotion ? 'on' : ''}">${t('common.off')}</button></div></div>
          ${this.app.isTouch && canFullscreen() ? `<div class="set-row"><label>${t('settings.autoFs')}</label><div class="seg" data-k="autoFs"><button data-v="1" class="${s.autoFs !== false ? 'on' : ''}">${t('common.on')}</button><button data-v="0" class="${s.autoFs === false ? 'on' : ''}">${t('common.off')}</button></div></div>` : ''}
          <div class="set-row"><label>${t('settings.motion')}<small class="set-sub">${t('settings.motionHint')}</small></label><div class="seg" data-k="motion"><button data-v="1" class="${s.motion ? 'on' : ''}">${t('common.on')}</button><button data-v="0" class="${!s.motion ? 'on' : ''}">${t('common.off')}</button></div></div>
          ${this.app.isTouch ? `<div class="set-row"><label>${t('settings.vibrate')}</label><div class="seg" data-k="vibrate"><button data-v="1" class="${s.vibrate !== false ? 'on' : ''}">${t('common.on')}</button><button data-v="0" class="${s.vibrate === false ? 'on' : ''}">${t('common.off')}</button></div></div>` : ''}
          ${from === 'title' ? `<div class="set-row"><label>${t('settings.tutorial')}</label><button class="btn ghost small" data-tut>${save.tutorialDone ? t('settings.tutorialBtn') : t('settings.tutorialOn')}</button></div>` : ''}
          ${from === 'title' ? `<div class="set-row"><label>${t('settings.reset')}</label><button class="btn danger small" data-reset>${t('settings.resetBtn')}</button></div>` : ''}`;
    const helpBody = `
          <div class="keys">
            <div><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd></div><div>${t('help.move')}</div>
            <div><kbd>${t('help.mouse')}</kbd></div><div>${t('help.drag')}</div>
            <div><kbd>${t('help.space')}</kbd> / <kbd>W</kbd></div><div>${t('help.jump')}</div>
            <div><kbd>Q</kbd> / <kbd>E</kbd> / <kbd>Shift</kbd></div><div>${t('help.skill')}</div>
            <div><kbd>R</kbd></div><div>${t((DINOS.find((d) => d.id === save.dino) || {}).ult === 'blaze' ? 'help.ultBlaze' : 'help.ult')}</div>
            <div><kbd>Esc</kbd> / <kbd>P</kbd></div><div>${t('help.pause')}</div>
          </div>
          <div class="help-tip">
            ${t('help.tips')}<br>
            ${t('help.tips2')}<br>
            ${t('help.tips3')}
          </div>`;
    const n = el(`
      <div>
        ${from === 'pause' ? '<div class="overlay-dim"></div>' : ''}
        <div class="center-panel panel">
          <h2>${t('settings.mergedTitle')}</h2>
          <div class="tabs set-tabs">
            <div class="tab ${!isHelp ? 'active' : ''}" data-stab="settings">${t('settings.title')}</div>
            <div class="tab ${isHelp ? 'active' : ''}" data-stab="help">${t('help.title')}</div>
          </div>
          ${isHelp ? helpBody : settingsBody}
          <div class="row-btns"><button class="btn" data-back>${isHelp ? t('help.ok') : t('settings.done')}</button></div>
        </div>
      </div>`);
    n.querySelectorAll('[data-stab]').forEach((tb) => tb.addEventListener('click', () => {
      if (tb.dataset.stab === tab) return;
      this.show('settings', { from, tab: tb.dataset.stab });
    }));
    n.querySelectorAll('input[type=range]').forEach((inp) => inp.addEventListener('input', () => {
      s[inp.dataset.k] = +inp.value;
      this.app.applySettings();
      persist();
    }));
    n.querySelectorAll('.seg[data-lang] button').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.v === getLang()) return;
      setLang(b.dataset.v);
      this.show('settings', { from, tab });
    }));
    n.querySelectorAll('.seg[data-k]').forEach((seg) => seg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      const k = seg.dataset.k;
      const v = b.dataset.v;
      s[k] = k === 'quality' || k === 'fx' || k === 'artStyle' || k === 'difficulty' || k === 'dmgNum' ? v : v === '1';
      seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      this.app.applySettings();
      persist();
      if (k === 'motion') { if (v === '1') motion.start(); else motion.stop(); }
    })));
    const tut = n.querySelector('[data-tut]');
    if (tut) tut.addEventListener('click', () => { save.tutorialDone = false; save.tutUlt = false; persist(); tut.textContent = t('settings.tutorialOn'); });
    const reset = n.querySelector('[data-reset]');
    if (reset) {
      let armed = false;
      reset.addEventListener('click', () => {
        if (!armed) { armed = true; reset.textContent = t('settings.resetConfirm'); return; }
        resetSave();
        this.app.showcase?.setSelection(save.dino, save.rider);
        this.show('title');
      });
    }
    n.querySelector('[data-back]').addEventListener('click', () => {
      if (from === 'pause') this.show('pause');
      else { motion.stop(); this.show('title'); }   // 菜单里只是试一下摄像头，离开设置就关掉
    });
    return n;
  }

  // ------------------------------------------------------------------
  build_help(opts = {}) {
    return this.build_settings({ ...opts, tab: 'help' });
  }

  // ------------------------------------------------------------------
  //  恐龙研究院：恐龙图鉴（真实身长/体重/食物/数值，宠物乐园草坪环境）+ 恐龙大融合（2~3 只融合）
  // ------------------------------------------------------------------
  build_research(data = {}) {
    if (data.tab) this.resTab = data.tab;
    this.resTab = this.resTab || 'index';
    this.resDino = this.resDino || save.dino || DINOS[0].id;
    this.fusePick = this.fusePick || ['ankylosaurus', 'stegosaurus'];
    this.fusedDef = this.fusedDef || null;
    const thumbs = this.app.thumbs || { dino: {}, rider: {} };

    const ensureLawn = () => {
      const app = this.app;
      if (app.showcase && app.showcase.biome !== 'lawn') app.rebuildShowcase('lawn');
    };
    const showDinoOnLawn = (dinoOrDef, celebrate = false) => {
      ensureLawn();
      const app = this.app;
      if (!app.showcase) return;
      app.showcase.setSelection(dinoOrDef, save.rider, celebrate, { noRider: true, noSaddle: true });
      app.showcase.setFrame('center');
      if (celebrate && dinoOrDef && typeof dinoOrDef === 'object' && dinoOrDef.fusion) {
        const col = dinoOrDef.colors.extra || 0xffd54a;
        app.showcase.ring(0, 0, 0, col, 11, 0.9);
        app.showcase.ring(0, 0, 0, dinoOrDef.colors.accent || 0x4fc9ff, 7, 0.7);
      }
    };

    const n = el(`
      <div>
        <div class="topbar">
          <button class="btn ghost small" data-back>${t('common.back')}</button>
          <h2>🔬 ${t('research.title')}</h2>
          <div class="tabs">
            <div class="tab ${this.resTab === 'index' ? 'active' : ''}" data-rtab="index">🦕 ${t('research.tabIndex')}</div>
            <div class="tab ${this.resTab === 'fusion' ? 'active' : ''}" data-rtab="fusion">🧬 ${t('research.tabFusion')}</div>
          </div>
          <div class="spacer"></div>
        </div>
        <div class="grid-panel panel"></div>
        <div class="info-panel panel"></div>
        <div class="hint-drag">${t('select.dragHint')}</div>
        <div class="preview-name"><div class="a"></div><div class="b"></div></div>
      </div>`);
    const leftPanel = n.querySelector('.grid-panel');
    const info = n.querySelector('.info-panel');
    const pa = n.querySelector('.preview-name .a');
    const pb = n.querySelector('.preview-name .b');

    const bar = (k, v, max, txt, note = '') => `<div class="stat-row"><span class="k">${k}</span><span class="bar"><i style="width:${Math.min(100, v / max * 100)}%"></i></span><span class="v">${txt}${note ? `<em class="res-from">${note}</em>` : ''}</span></div>`;

    const renderIndex = (celebrate = false) => {
      const d = DINOS.find((x) => x.id === this.resDino) || DINOS[0];
      const bio = dinoBio(d.id);
      const s = d.stats;
      pa.textContent = d.name;
      pb.textContent = `${d.era} · ${formatLength(bio.lengthM, bio.wingspan)} · ${formatWeight(bio.weightKg)}`;
      showDinoOnLawn(d.id, celebrate);

      leftPanel.innerHTML = `<div class="card-grid">${DINOS.map((x) => `
        <div class="card ${x.id === d.id ? 'active' : ''}" data-id="${x.id}">
          <span class="stars s${DINO_RANK[x.id].stars}">${'★'.repeat(DINO_RANK[x.id].stars)}</span>
          <img src="${thumbs.dino[x.id] || ''}" alt="">
          <div class="nm" title="${x.name}">${x.name}</div>
        </div>`).join('')}</div>`;
      leftPanel.querySelectorAll('.card').forEach((c) => c.addEventListener('click', () => {
        if (this.resDino === c.dataset.id) return;
        this.resDino = c.dataset.id;
        const picked = DINOS.find((x) => x.id === this.resDino);
        this.app.audio.roar(picked.scale);
        renderIndex(true);
      }));

      info.innerHTML = `
        <h3>${d.name}</h3>
        ${d.en !== d.name ? `<div class="en">${d.en}</div>` : ''}
        <span class="era">${d.era}</span>
        <span class="era power s${DINO_RANK[d.id].stars}">${'★'.repeat(DINO_RANK[d.id].stars)}</span>
        <p>${d.desc}</p>
        <div class="res-bio">
          <div class="bio-cell"><span>📏 ${t('research.length')}</span><b>${formatLength(bio.lengthM, bio.wingspan)}</b></div>
          <div class="bio-cell"><span>⚖️ ${t('research.weight')}</span><b>${formatWeight(bio.weightKg)}</b></div>
        </div>
        <div class="res-section">
          <div class="rs-t">⚔️ ${t('research.attack')}</div>
          <div class="res-tags"><span class="rtag atk">${t('attack.' + d.attack)}</span></div>
        </div>
        <div class="res-section">
          <div class="rs-t">🍖 ${t('research.food')}</div>
          <div class="res-tags">${bio.foods.map((f) => `<span class="rtag food">${t('food.' + f)}</span>`).join('')}</div>
        </div>
        <div class="res-section">
          <div class="rs-t">📊 ${t('research.stats')}</div>
          ${bar(t('stat.hp'), s.hp, 410, s.hp)}
          ${bar(t('stat.atk'), s.atk, 38, s.atk)}
          ${bar(t('stat.def'), s.def, 0.45, Math.round(s.def * 100) + '%')}
          ${bar(t('stat.speed'), s.speed, 17, s.speed)}
          ${bar(t('stat.atkRate'), s.atkRate, 1.8, fmtRate(s.atkRate))}
          ${bar(t('stat.reach'), s.reach, 3.2, s.reach.toFixed(1))}
        </div>
        <div class="res-section">
          <div class="rs-t">🧬 ${t('research.traits')}</div>
          <div class="res-tags">${bio.traits.map((tr) => `<span class="rtag trait">${t('research.slot.' + tr.slot)} · ${t('research.trait.' + tr.key)}</span>`).join('')}</div>
        </div>`;
    };

    const renderFusion = (celebrate = false) => {
      const picks = this.fusePick.filter((id) => DINOS.some((d) => d.id === id));
      this.fusePick = picks;
      const canFuse = picks.length >= 2 && picks.length <= 3;

      const slotsHtml = [0, 1, 2].map((i) => {
        const id = picks[i];
        const d = id ? DINOS.find((x) => x.id === id) : null;
        return d
          ? `<div class="fslot filled" data-unpick="${id}"><img src="${thumbs.dino[id] || ''}" alt=""><b>${d.name}</b><i>✕</i></div>`
          : `<div class="fslot empty"><span>${i === 2 ? t('research.slotOpt') : t('research.slotNeed', { n: i + 1 })}</span></div>`;
      }).join('<span class="fplus">＋</span>');

      leftPanel.innerHTML = `
        <div class="fuse-tray">
          <div class="fslots">${slotsHtml}</div>
          <div class="factions">
            <button class="btn small" data-fuse ${canFuse ? '' : 'disabled'}>🧬 ${t('research.fuseBtn')}</button>
            <button class="btn ghost small" data-rand>🎲 ${t('research.randomBtn')}</button>
            <button class="btn ghost small" data-clear ${picks.length ? '' : 'disabled'}>${t('research.clearBtn')}</button>
          </div>
        </div>
        <div class="card-grid">${DINOS.map((x) => {
          const idx = picks.indexOf(x.id);
          return `<div class="card ${idx >= 0 ? 'active fuse-on' : ''}" data-id="${x.id}">
            ${idx >= 0 ? `<span class="fnum">${idx + 1}</span>` : `<span class="stars s${DINO_RANK[x.id].stars}">${'★'.repeat(DINO_RANK[x.id].stars)}</span>`}
            <img src="${thumbs.dino[x.id] || ''}" alt="">
            <div class="nm" title="${x.name}">${x.name}</div>
          </div>`;
        }).join('')}</div>`;

      leftPanel.querySelectorAll('[data-unpick]').forEach((elSlot) => elSlot.addEventListener('click', () => {
        this.fusePick = this.fusePick.filter((x) => x !== elSlot.dataset.unpick);
        this.app.audio.play('select');
        renderFusion(false);
      }));
      leftPanel.querySelectorAll('.card').forEach((c) => c.addEventListener('click', () => {
        const id = c.dataset.id;
        const idx = this.fusePick.indexOf(id);
        if (idx >= 0) this.fusePick.splice(idx, 1);
        else if (this.fusePick.length < 3) this.fusePick.push(id);
        else { this.app.audio.play('error'); return; }
        this.app.audio.play('select');
        renderFusion(false);
      }));
      leftPanel.querySelector('[data-fuse]').addEventListener('click', () => {
        if (this.fusePick.length < 2) return;
        this.fusedDef = fuseDinos(this.fusePick);
        this.app.audio.roar(this.fusedDef.scale);
        this.app.audio.play('powerup', { volume: 0.65, pitch: 1.15 });
        renderFusion(true);
      });
      leftPanel.querySelector('[data-rand]').addEventListener('click', () => {
        const cnt = Math.random() < 0.5 ? 2 : 3;
        const pool = [...DINOS].sort(() => Math.random() - 0.5);
        this.fusePick = pool.slice(0, cnt).map((d) => d.id);
        this.fusedDef = fuseDinos(this.fusePick);
        this.app.audio.roar(this.fusedDef.scale);
        this.app.audio.play('powerup', { volume: 0.65, pitch: 1.15 });
        renderFusion(true);
      });
      leftPanel.querySelector('[data-clear]').addEventListener('click', () => {
        this.fusePick = [];
        this.fusedDef = null;
        renderFusion(false);
      });

      const fd = this.fusedDef;
      if (!fd) {
        const previewId = picks[0] || this.resDino || DINOS[0].id;
        const pd = DINOS.find((x) => x.id === previewId) || DINOS[0];
        pa.textContent = t('research.fuseIdleTitle');
        pb.textContent = t('research.fuseIdleSub');
        showDinoOnLawn(pd.id, false);
        info.innerHTML = `
          <h3>🧬 ${t('research.tabFusion')}</h3>
          <p style="margin-top:8px">${t('research.fuseGuide')}</p>
          <div class="skill-box" style="margin-top:14px">
            <div class="t">📋 ${t('research.fuseRulesTitle')}</div>
            <div class="d">${t('research.fuseRules')}</div>
          </div>`;
        return;
      }

      const F = fd.fusion;
      const s = F.stats;
      pa.textContent = fd.name;
      pb.textContent = t('research.fusedFrom', { names: F.parents.map((p) => p.name).join(' + ') });
      showDinoOnLawn(fd, celebrate);

      const conflictHtml = F.conflicts.length
        ? `<div class="res-section">
            <div class="rs-t">⚖️ ${t('research.conflicts')}</div>
            <div class="res-notes">${F.conflicts.map((c) => {
              const statLbl = c.stat === 'lengthM' ? t('research.length') : t('stat.' + c.stat);
              const losersTxt = c.losers.map((l) => `${l.dino.name}(${formatStatVal(c.stat, l.val)})`).join(' / ');
              return `<div class="rnote"><b>${t('research.slot.' + c.slot)}</b> · ${t('research.conflictLine', {
                stat: statLbl,
                winner: c.winner.name,
                wval: formatStatVal(c.stat, c.winnerVal),
                losers: losersTxt,
                trait: t('research.trait.' + c.winnerTrait.key),
              })}</div>`;
            }).join('')}
            ${F.altExpressions.map((a) => `<div class="rnote alt">↳ ${a.colorOnly
              ? t('research.altColor', { name: a.dino.name })
              : t('research.altSlot', { name: a.dino.name, slot: t('research.slot.' + a.slot), trait: t('research.trait.' + a.trait.key) })}</div>`).join('')}
            </div>
          </div>`
        : '';

      info.innerHTML = `
        <h3>🧬 ${fd.name}</h3>
        <div class="en">${fd.en}</div>
        <div class="res-tags" style="margin:6px 0 8px">${F.parents.map((p) => `<span class="rtag parent">${p.name}</span>`).join('')}</div>
        <div class="res-bio">
          <div class="bio-cell"><span>📏 ${t('research.length')}</span><b>${formatLength(F.lengthM, F.allWingspan)}</b><small>${F.lengthWinner}</small></div>
          <div class="bio-cell"><span>⚖️ ${t('research.weight')}</span><b>${formatWeight(F.weightKg)}</b><small>${F.weightWinner}</small></div>
        </div>
        <div class="res-section">
          <div class="rs-t">⚔️ ${t('research.attack')}</div>
          <div class="res-tags">${F.attacks.map((a) => `<span class="rtag atk">${t('attack.' + a)}</span>`).join('')}</div>
        </div>
        <div class="res-section">
          <div class="rs-t">🍖 ${t('research.food')}</div>
          <div class="res-tags">${F.foods.map((f) => `<span class="rtag food">${t('food.' + f)}</span>`).join('')}</div>
        </div>
        <div class="res-section">
          <div class="rs-t">📊 ${t('research.statsMax')}</div>
          ${bar(t('stat.hp'), s.hp, 410, s.hp)}
          ${bar(t('stat.atk'), s.atk, 38, s.atk)}
          ${bar(t('stat.def'), s.def, 0.45, Math.round(s.def * 100) + '%')}
          ${bar(t('stat.speed'), s.speed, 17, s.speed)}
          ${bar(t('stat.atkRate'), s.atkRate, 1.8, fmtRate(s.atkRate))}
          ${bar(t('stat.reach'), s.reach, 3.2, s.reach.toFixed(1))}
        </div>
        <div class="res-section">
          <div class="rs-t">🧬 ${t('research.fusedTraits')}</div>
          <div class="res-tags">${F.traits.map((tr) => `<span class="rtag trait">${t('research.slot.' + tr.slot)}：${tr.dino.name}·${t('research.trait.' + tr.trait.key)}</span>`).join('')}</div>
        </div>
        ${conflictHtml}`;
    };

    const render = (celebrate = false) => {
      if (this.resTab === 'fusion') renderFusion(celebrate);
      else renderIndex(celebrate);
    };

    n.querySelectorAll('[data-rtab]').forEach((tb) => tb.addEventListener('click', () => {
      this.resTab = tb.dataset.rtab;
      n.querySelectorAll('[data-rtab]').forEach((x) => x.classList.toggle('active', x === tb));
      render(false);
    }));
    n.querySelector('[data-back]').addEventListener('click', () => {
      const app = this.app;
      if (app.showcase && app.showcase.biome !== app.menuBiome()) app.rebuildShowcase(app.menuBiome());
      app.showcase?.setSelection(save.dino, save.rider);
      this.show('title');
    });
    render(false);
    return n;
  }

  // ------------------------------------------------------------------
  build_pause() {
    const g = this.app.game;
    const st = g ? `
          <div class="pause-stats">
            <div><b>${Math.round(g.player.pos.z)}</b><span>${t('pause.dist')}</span></div>
            <div><b>${g.stats.kills}</b><span>${t('result.kills')}</span></div>
            <div><b>${g.stats.maxCombo}</b><span>${t('result.combo')}</span></div>
            <div><b class="gold">${g.stats.coins}</b><span>${t('pause.coins')}</span></div>
          </div>
          ${meta.daily.list.map((m) => `<div class="pause-m ${m.prog >= m.goal ? 'ok' : ''}">${m.prog >= m.goal ? '✓' : '🎯'} ${meta.missionText(m)} <em>${Math.min(m.prog, m.goal).toLocaleString()}/${m.goal.toLocaleString()}</em></div>`).join('')}` : '';
    const n = el(`
      <div>
        <div class="overlay-dim"></div>
        <div class="center-panel panel" style="width:min(440px,92vw)">
          <h2>${t('pause.title')}</h2>
          ${st}
          <div style="display:flex;flex-direction:column;gap:12px;margin-top:14px">
            <button class="btn" data-a="resume">${t('pause.resume')}</button>
            <button class="btn ghost" data-a="restart">${t('pause.restart')}</button>
            ${canFullscreen() && !isStandalone() ? `<button class="btn ghost" data-a="fs">${isFullscreen() ? t('pause.fsExit') : t('pause.fs')}</button>` : ''}
            <button class="btn ghost" data-a="settings">⚙️ ${t('title.settingsHelp')}</button>
            <button class="btn danger" data-a="quit">${t('pause.quit')}</button>
          </div>
        </div>
      </div>`);
    // 重新开始 / 退出会丢掉这一局：要再点一次确认
    const armed = new Set();
    const confirm = (b, a) => {
      if (armed.has(a)) return true;
      armed.add(a);
      b.dataset.label = b.textContent;
      b.textContent = t('pause.confirm');
      b.classList.add('armed');
      setTimeout(() => { armed.delete(a); b.textContent = b.dataset.label; b.classList.remove('armed'); }, 2500);
      return false;
    };
    n.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.a;
      if ((a === 'restart' || a === 'quit') && !confirm(b, a)) return;
      if (a === 'resume') this.app.resume();
      else if (a === 'restart') this.app.restart();
      else if (a === 'fs') { toggleFullscreen(); setTimeout(() => this.show('pause'), 300); }
      else if (a === 'settings') this.show('settings', { from: 'pause' });
      else if (a === 'help') this.show('help', { from: 'pause' });
      else if (a === 'quit') this.app.exitToMenu();
    }));
    return n;
  }

  // ------------------------------------------------------------------
  build_result(r) {
    const hasNext = r.win && !r.final && r.levelIdx + 1 < LEVELS.length;
    const cnt = (v, pre = '') => `<span data-count="${v}" data-pre="${pre}">${pre}0</span>`;
    const scoreRow = r.score != null ? `
        <div class="res-score"><div class="k">${t('result.score')}</div><div class="v">${cnt(r.score)}</div>
          ${r.dmg ? `<div class="dm">${t('result.dmg')} ${cnt(r.dmg)}</div>` : ''}</div>` : '';
    let body;
    if (r.win) {
      body = `
        ${r.newBest ? `<div class="stamp">${t('result.newRecord')}</div>` : ''}
        <h2 style="color:#ffe27a">${t('result.win')}${r.difficulty ? ` <span class="diff-tag ${r.difficulty}">${t('diff.' + r.difficulty)}</span>` : ''}</h2>
        <div class="big-stars">${[0, 1, 2].map((k) => `<span class="${k < r.stars ? 'on' : ''}" style="animation-delay:${0.2 + k * 0.25}s">★</span>`).join('')}</div>
        ${scoreRow}
        <div class="result-grid three">
          <div class="cell"><div class="k">${t('result.time')}</div><div class="v">${formatTime(r.time)}</div>${r.prevBest ? `<div class="sub">${t('result.best', { t: formatTime(r.newBest ? r.time : r.prevBest) })}</div>` : ''}</div>
          <div class="cell"><div class="k">${t('result.kills')}</div><div class="v">${cnt(r.kills)}</div></div>
          <div class="cell"><div class="k">${t('result.combo')}</div><div class="v">${cnt(r.maxCombo)}</div></div>
          ${r.petMode && !r.armed ? '' : `<div class="cell"><div class="k">${t('result.weaponLv')}</div><div class="v">Lv.${r.weaponLv >= 10 ? 'MAX' : r.weaponLv}</div></div>`}
          <div class="cell"><div class="k">${t('result.coinsPicked')}</div><div class="v gold">${cnt(r.coins, '+')}</div></div>
          <div class="cell"><div class="k">${t('result.reward')}</div><div class="v gold">${cnt(r.reward, '+')}</div></div>
        </div>
        ${r.firstBonus ? `<div class="first-bonus">${t('result.firstClear', { n: r.firstBonus })}</div>` : ''}
        <div class="star-reqs">
          <div class="ok">${t('result.starClear')}</div>
          <div class="${r.hpR >= 0.5 ? 'ok' : ''}">${t('result.starHp', { n: Math.round(r.hpR * 100) })}</div>
          <div class="${r.killRate >= 0.7 ? 'ok' : ''}">${t('result.starKill', { n: Math.round(r.killRate * 100) })}</div>
        </div>`;
    } else {
      body = `
        <h2 style="color:#ff8080">${r.endless ? t('result.endlessOver') : t('result.lose')}</h2>
        ${r.endless ? `<div style="text-align:center;font-size:22px;font-weight:900;margin-bottom:12px">${t('result.dist', { n: r.dist })}${r.newBest ? ` <span style="color:var(--gold)">${t('result.newBest')}</span>` : ''}</div>` : `<p style="text-align:center;color:var(--muted);margin-bottom:12px">${r.bossReached ? t('result.bossReached') : t('result.progress', { n: Math.round(r.progress * 100) })}${t('result.tryUpgrade')}${r.difficulty && r.difficulty !== 'easy' ? t('result.tryEasy') : ''}</p>`}
        ${scoreRow}
        <div class="result-grid">
          ${r.petMode && !r.armed ? '' : `<div class="cell"><div class="k">${t('result.weaponLv')}</div><div class="v">Lv.${r.weaponLv >= 10 ? 'MAX' : r.weaponLv}</div></div>`}
          <div class="cell"><div class="k">${t('result.kills')}</div><div class="v">${cnt(r.kills)}</div></div>
          <div class="cell"><div class="k">${t('result.combo')}</div><div class="v">${cnt(r.maxCombo)}</div></div>
          <div class="cell"><div class="k">${t('result.coinsGot')}</div><div class="v gold">${cnt(r.coins, '+')}</div></div>
        </div>
`;
    }
    const n = el(`
      <div>
        <div class="overlay-dim"></div>
        <div class="center-panel panel result">
          ${body}
          <div class="row-btns">
            ${r.final && r.win ? `<button class="btn" data-a="ending">${t('result.ending')}</button>` : ''}
            ${hasNext ? `<button class="btn" data-a="next">${t('result.next')}</button>` : ''}
            <button class="btn ${hasNext || (r.final && r.win) ? 'ghost' : ''}" data-a="retry">↻ ${r.win ? t('result.replay') : t('result.retry')}</button>
            ${save.coins >= GEM.price ? `<button class="btn ghost shop-hot" data-a="shop">🛒 ${t('title.mall')}</button>` : ''}
            <button class="btn ghost" data-a="menu">${t('result.menu')}</button>
          </div>
        </div>
      </div>`);
    n.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.a;
      if (a === 'next') this.app.startGame(this.app.lastOpts?.petMode ? { ...this.app.lastOpts, levelIdx: r.levelIdx + 1 } : { levelIdx: r.levelIdx + 1, dinoId: save.dino, riderId: save.rider });
      else if (a === 'retry') this.app.restart();
      else if (a === 'ending') this.app.exitToMenu('ending');
      else if (a === 'shop') this.app.exitToMenu('shop');
      else this.app.exitToMenu();
    }));
    if (r.win) setTimeout(() => this.app.audio.play('star'), 250);
    countUp(n);
    // 通关后自动进入下一关（最后一关自动看结局）：按钮上倒数，点任何按钮都会取消倒数
    const auto = n.querySelector('[data-a=next], [data-a=ending]');
    if (r.win && auto) {
      const label = auto.textContent;
      let left = 6;
      const tick = () => {
        if (!n.isConnected || this.current !== 'result') return;
        if (left <= 0) { auto.click(); return; }
        auto.textContent = `${label} (${left})`;
        left--;
        this.autoTimer = setTimeout(tick, 1000);
      };
      clearTimeout(this.autoTimer);
      auto.textContent = `${label} (${left})`;
      this.autoTimer = setTimeout(tick, 50);   // 等界面挂到页面上之后再开始倒数
      n.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => clearTimeout(this.autoTimer), { capture: true }));
    }
    return n;
  }

  // ------------------------------------------------------------------
  build_ending() {
    const stars = save.stars.reduce((a, b) => a + b, 0);
    const n = el(`
      <div>
        <canvas class="fireworks" style="position:absolute;inset:0;width:100%;height:100%"></canvas>
        <div class="end-wrap">
          <div class="logo-big" style="font-size:clamp(44px,7vw,96px)">${t('ending.title')}</div>
          <p>${t('ending.story')}</p>
          <div class="result-grid" style="max-width:520px;margin:0 auto">
            <div class="cell"><div class="k">${t('ending.kills')}</div><div class="v">${save.stats.kills}</div></div>
            <div class="cell"><div class="k">${t('ending.bosses')}</div><div class="v">${save.stats.bosses}</div></div>
            <div class="cell"><div class="k">${t('ending.stars')}</div><div class="v" style="color:var(--gold)">★ ${stars} / ${LEVELS.length * 3}</div></div>
            <div class="cell"><div class="k">${t('ending.endless')}</div><div class="v" style="color:var(--good)">${t('ending.unlocked')}</div></div>
          </div>
          <p class="credits">${t('ending.credits')}</p>
          <div class="row-btns"><button class="btn" data-a="menu">${t('ending.menu')}</button><button class="btn ghost" data-a="endless">${t('ending.playEndless')}</button></div>
        </div>
      </div>`);
    n.querySelector('[data-a=menu]').addEventListener('click', () => { this.stopFireworks?.(); this.show('title'); });
    n.querySelector('[data-a=endless]').addEventListener('click', () => { this.stopFireworks?.(); this.app.startGame({ endless: true, dinoId: save.dino, riderId: save.rider }); });
    requestAnimationFrame(() => this.fireworks(n.querySelector('.fireworks')));
    this.app.audio.startMusic('victory');
    return n;
  }

  fireworks(canvas) {
    const ctx = canvas.getContext('2d');
    const parts = [];
    let alive = true;
    let last = performance.now();
    let spawnAcc = 0;
    const resize = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    resize();
    const burst = () => {
      const x = canvas.width * (0.15 + Math.random() * 0.7);
      const y = canvas.height * (0.1 + Math.random() * 0.4);
      const hue = Math.floor(Math.random() * 360);
      const n = 70 + Math.floor(Math.random() * 50);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 80 + Math.random() * 260;
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1.2 + Math.random() * 0.8, t: 0, hue: hue + Math.random() * 40 });
      }
      this.app.audio.play('explosion', { volume: 0.25, pitch: 1.6 });
    };
    const step = (now) => {
      if (!alive || !canvas.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      spawnAcc += dt;
      if (spawnAcc > 0.55) { spawnAcc = 0; burst(); }
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.t += dt;
        if (p.t > p.life) { parts.splice(i, 1); continue; }
        p.vy += 160 * dt; p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const a = 1 - p.t / p.life;
        ctx.fillStyle = `hsla(${p.hue},100%,65%,${a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    this.stopFireworks = () => { alive = false; };
  }
}
