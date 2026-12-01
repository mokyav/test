(() => {
  'use strict';

  // ===== 本物の時計/タイマーを先に退避(tick速度の変更より前) =====
  // このスクリプト自身の処理(bot・タイマー・描画)は、常にこの本物の時計で動く
  const _rNow = window.performance.now.bind(window.performance), _rDateNow = Date.now.bind(Date);
  const _rRAF = window.requestAnimationFrame.bind(window), _rST = window.setTimeout.bind(window), _rSI = window.setInterval.bind(window);
  const _rCT = window.clearTimeout.bind(window), _rCI = window.clearInterval.bind(window);
  const performance = { now: _rNow };
  const requestAnimationFrame = _rRAF, setTimeout = _rST, setInterval = _rSI, clearTimeout = _rCT, clearInterval = _rCI;

  const TAG_H = 2.3;            // 名前表示の高さ(初期値。自動補正される)
  const BOX_H = 1.8, BOX_W = 0.6;
  const EYE_H = 1.62;           // 目線の高さ
  const STALE_MS = 1200;        // 画面内にいるのにタグが見つからないプレイヤーを忘れるまで
  const STALE_BEHIND_MS = 45000; // 画面外/背後のプレイヤーを覚えておく時間
  const DEBUG = true;

  // ===== 設定(保存) =====
  const DEF = {
    speed: 12, fastMul: 3, sens: 0.0022, wheelStep: 1.15,
    showSelf: true, fixTags: true, hideDup: true,
    esp: false, espBox: true, espTracer: true, espName: true, espDist: 200, espHp: true,
    focusName: '', lockOn: false, lockSpeed: 1.5,
    autoLimit: true, autoDist: 7,
    arrow: false, distHud: false, autoW: false,
    invMove: true, fakeLock: false,                        // InvMove / ポインターロック偽装(フォーカスのない窓用)
    skin: 'default', skin3d: true, skinFront: 'auto',      // スキン変更(通常/kirby/toad/custom) / 3Dパーツ / 顔の向き
    dash: false, dashKey: 'ControlLeft', keyTarget: 'document',
    warn: false, warnDist: 10, warnName: '', warnSound: true,
    pvp: false, pvpWalk: true, pvpWalkAlways: true, pvpAttack: true,
    pvpReach: 3.5, pvpStop: 2, pvpCps: 12, pvpSearch: 30, pvpPitch: 15, pvpIgnore: '',
    pvpBotOnly: true, pvpJump: true, pvpScan: 8,
    pvpPearl: true, pvpPearlDist: 15, pvpPearlCd: 12, pvpPearlSlot: '3', pvpWeaponSlot: '1', pvpSlotOnTarget: true,
    pvpBotMode: '1', tabAuto: true,                       // bot判定: 1=名前の正規表現 / 2=Tab一覧に載っていない人
    blockAware: true, pvpLos: true, blockTest: false,     // ブロック探知 / 壁越しは攻撃しない / テスト表示
    pvpSwim: true, pvpSwimMargin: 0.6, pvpOver: true,
    pvpSwitch: true, pvpSwitchSec: 30, pvpReload: true, pvpReloadSec: 30,   // 倒せない標的の乗り換え / 攻撃できない時のページ再読み込み                    // 敵が上にいる間Spaceを押す(水中用)
    autoRejoin: true, rejoinAlways: false,                 // メニューに戻ったら自動で PvP → Quick Play → Auto PvP ON
    replayRec: true, replaySec: 120, replayBack: 20, replayFollow: 'free', replayLoop: false,   // Replay(周りのプレイヤーの記録)
    assist: false, assistWhen: 'attack', assistPart: 'chest', assistFov: 30, assistRange: 12,   // AimAssist
    assistStrength: 0.18, assistMax: 2.5, assistPitch: 0.6, assistBotOnly: true, assistLos: true,
    botRegex: '^[A-Z][a-z]+[A-Z][a-z]+\\.[A-Za-z0-9]{3,6}$',
    keys: {},                                              // キー設定(設定メニュー「キー」タブ。空なら既定)
    replayModels: true, replayBox: false,                  // Replay: スキン付きのモデルを動かして見せる / モデルがある人にも枠を出す
    tickOn: false, tickMul: 2, tickClock: true, tickTimers: true,   // 自分のtick速度アップ(実験)
    tickDate: true, tickMaxDt: 250, tickTimerMs: 150, tickAuto: true,   // Date.nowも速める / 1フレームで進める最大時間(ms,0=無制限) / 速めるタイマーの最大間隔(ms,0=全部)
    oreEsp: false, oreTarget: 'diamond_ore', oreDist: 60, oreMax: 150, oreTracer: false, oreHidden: false, oreLock: true,   // 鉱石ESP(oreHidden=壁の中の鉱石も探す・実験)
    hand: true, handSwing: true, handBob: true, handSwap: true, handDrop: true,   // 手モーション(mb-hand-sway統合)
    handStrength: 0.0004, handStiffness: 0.06, handDamping: 0.8, handMaxAngle: 0.25, handPosScale: 0.35,
    handSwingMs: 380, handSwingScale: 1, handHoldMs: 250, handBobAmount: 0.02, handBobSpeed: 0.16,
    handSwapMs: 350, handSwapDist: 0.6, handSwapDrop: 0.2, handSwapTilt: 25,
    handDropMs: 280, handDropPush: 0.28, handDropLift: 0.06, handDropTilt: 28,
  };
  // 鉱石の種類(表示ON/OFFは oreF_<名前>)。inferinum_ore は以前の登録を壊さないよう残してあります
  const ORE_LIST = ['diamond_ore', 'gold_ore', 'iron_ore', 'emerald_ore', 'redstone_ore', 'lapis_lazuli_ore', 'quartz', 'inferinum_ore'];
  for (const n of ORE_LIST) DEF['oreF_' + n] = true;
  const LS = 'mb-freecam-settings';
  const cfg = { ...DEF };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) {}
  cfg.lockOn = false;   // 起動時は常にOFF(前回ONのまま勝手にロックされるのを防ぐ)
  cfg.pvp = false;
  cfg.assist = false;   // 起動時は常にOFF
  cfg.blockTest = false;
  cfg.tickOn = false;   // 起動時は常にOFF
  if (!cfg.tkMig2) { cfg.tickMaxDt = 250; cfg.tickTimerMs = 150; cfg.tickAuto = true; cfg.tkMig2 = true; }   // 一度だけ: 落ちにくい初期値(250ms/150ms/自動抑制ON)に揃える
  try { const _o = JSON.parse(localStorage.getItem(LS) || '{}'); if (_o.oreD === false) cfg.oreF_diamond_ore = false; if (_o.oreI === false) cfg.oreF_inferinum_ore = false; if (_o.oreE === false) cfg.oreF_emerald_ore = false; } catch (e) {}   // 旧設定の引き継ぎ
  let RESUMED = false;                                                                  // 自分の再読み込み直後か
  try { if (sessionStorage.getItem('fc_pvp_resume') === '1') { sessionStorage.removeItem('fc_pvp_resume'); cfg.pvp = true; RESUMED = true; } } catch (e) {}   // 再読み込み後はPvPを自動で再開
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch (e) {} };
  const log = (...a) => DEBUG && console.log('[mb-freecam]', ...a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  // ===== tick速度(ゲームの時計とタイマーを速める) =====
  //  ・performance.now / Date.now / requestAnimationFrame の時刻を倍率kで進める → ゲームの物理・移動のdtが大きくなる
  //  ・setTimeout / setInterval の待ち時間を 1/k にする → タイマーで回っているtickも速くなる
  // 倍率1のときは何も変えない(素通し)。サーバーが認める速度かどうかは別問題(巻き戻し/切断の可能性あり)
  const TK = { k: 1, kt: 1, vB: _rNow(), rB: 0, D0: _rDateNow(), V0: 0, nid: 1e9, vi: new Map(), raf: 0, rafPs: 0, rafT: 0, fV: 0, fR: 0, base: 1, baseT: 1, auto: 1, good: 0, lastTs: 0 };
  TK.lastTs = TK.vB; TK.rB = TK.vB; TK.V0 = TK.vB; TK.rafT = TK.vB; TK.fV = TK.vB; TK.fR = TK.vB;
  // 倍率>1のとき、前フレームからの時間の進みを tickMaxDt(ms) までに抑える(dtが巨大になって物理が壊れる/落ちるのを防ぐ。タブ復帰時の巨大dtも防ぐ)
  const tkCap = () => { const c = Number(cfg.tickMaxDt); return c > 0 ? c : Infinity; };
  const tkV = (r) => {
    const cap = tkCap();
    if (TK.k <= 1 || cap === Infinity) return TK.vB + (r - TK.rB) * TK.k;
    return TK.fV + Math.min((r - TK.fR) * TK.k, cap);
  };
  // 倍率が掛かるタイマーか(長い間隔のタイマー=ping/心拍/報告などは速めない: 洪水でサーバーに切られるのを防ぐ)
  const tkTm = (ms) => { const lim = Number(cfg.tickTimerMs); return TK.kt !== 1 && (!(lim > 0) || (Number(ms) || 0) <= lim) ? TK.kt : 1; };
  function tkApply() {
    const on = !!cfg.tickOn, _mm = Number(cfg.tickMul), m = clamp(isFinite(_mm) ? _mm : 1, 0, 200);   // 0=時計を止める(ゲーム停止) / 200=200倍
    const r = _rNow();
    const _v = tkV(r); TK.vB = _v; TK.rB = r; TK.fV = _v; TK.fR = r;   // 倍率を変えても時間が飛ばないように基準を取り直す
    TK.base = on && cfg.tickClock ? m : 1;
    TK.baseT = on && cfg.tickTimers ? (m > 0 ? m : 1) : 1;   // 倍率0のときタイマーは通常速度のまま(止めると復帰できなくなるため)
    TK.auto = 1; TK.good = 0; tkEff();
  }
  // 実際に使う倍率 = 設定倍率 × 自動抑制係数(1未満にはならない。0や1未満の倍率はそのまま)
  function tkEff() {
    TK.k = TK.base > 1 ? Math.max(1, TK.base * TK.auto) : TK.base;
    TK.kt = TK.baseT > 1 ? Math.max(1, TK.baseT * TK.auto) : TK.baseT;
  }
  function tkSetAuto(a) {
    const r = _rNow(), v = tkV(r);
    TK.vB = v; TK.rB = r; TK.fV = v; TK.fR = r;   // 時間が飛ばないよう基準を取り直す
    TK.auto = a; tkEff();
  }
  // 見張り: 描画が極端に重く(フレーム間隔>200ms)なったら倍率を半分に。軽い状態が続けば少しずつ戻す(フリーズ/切断の予防)
  function tkWatch(ts) {
    const rd = ts - TK.lastTs; TK.lastTs = ts;
    if (cfg.tickAuto === false || !(TK.base > 1)) { if (TK.auto !== 1) tkSetAuto(1); return; }
    if (rd > 200) { tkSetAuto(Math.max(0.01, TK.auto * 0.5)); TK.good = 0; }
    else if (rd < 50) { if (TK.auto < 1 && ++TK.good >= 120) { tkSetAuto(Math.min(1, TK.auto * 1.5)); TK.good = 0; } }
    else TK.good = 0;
  }
  try {
    window.performance.now = () => tkV(_rNow());
    Date.now = () => (cfg.tickDate === false ? _rDateNow() : Math.floor(TK.D0 + (tkV(_rNow()) - TK.V0)));   // 必ず整数で返す(ゲームが BigInt(Date.now()) を使うため。小数だと RangeError)
    window.requestAnimationFrame = (cb) => (typeof cb === 'function' ? _rRAF((ts) => { TK.raf++; tkWatch(ts); const v = Math.max(tkV(ts), TK.fV); TK.fV = v; TK.fR = ts; return cb(v); }) : _rRAF(cb));
    window.setTimeout = function (fn, ms, ...a) {
      const kk = typeof fn === 'function' ? tkTm(ms) : 1;
      return _rST(fn, kk !== 1 ? Math.max((Number(ms) || 0) > 0 ? 1 : 0, (Number(ms) || 0) / kk) : ms, ...a);
    };
    window.setInterval = function (fn, ms, ...a) {         // 倍率が途中で変わっても追従するよう、毎回待ち時間を決め直す
      if (typeof fn !== 'function') return _rSI(fn, ms, ...a);
      const id = TK.nid++, rec = { h: 0, dead: false };
      const next = () => { rec.h = _rST(step, Math.max(1, (Number(ms) || 0) / tkTm(ms))); };
      const step = () => { if (rec.dead) return; try { fn(...a); } finally { if (!rec.dead) next(); } };
      next();
      TK.vi.set(id, rec);
      return id;
    };
    const clr = (real) => function (id) {
      const r = TK.vi.get(id);
      if (r) { r.dead = true; _rCT(r.h); TK.vi.delete(id); } else real(id);
    };
    window.clearInterval = clr(_rCI); window.clearTimeout = clr(_rCT);
  } catch (e) { log('tick patch failed', e); }
  window.__fcTick = () => console.log({ k: TK.k, kt: TK.kt, rafPerSec: TK.rafPs, intervals: TK.vi.size, perfNow: window.performance.now(), real: _rNow() });

  // ===== キー設定(設定メニューの「キー」タブで変更。localStorageに保存) =====
  const KEY_DEFS = [
    ['freecam', 'Freecam ON/OFF', 'KeyJ'], ['panel', '設定メニューを開く', 'KeyH'], ['lock', 'ロックオン ON/OFF', 'KeyL'],
    ['autoW', '常時W ON/OFF', 'KeyN'], ['pvp', 'PvP bot ON/OFF', 'KeyP'], ['dash', 'ダッシュモード ON/OFF', 'KeyK'],
    ['assist', 'AimAssist ON/OFF', 'KeyG'], ['reload', '自動再読み込み ON/OFF', 'KeyY'],
    ['tick', 'tick速度アップ ON/OFF', 'KeyU'], ['ore', '鉱石ESP ON/OFF', 'KeyO'], ['oreLearn', '見ているブロックを鉱石として登録', 'KeyI'],
    ['hand', '手モーション 全体 ON/OFF', 'F8'], ['handSwing', '手のスイング 本家式/元 切替', 'F9'],
    ['replay', 'Replay 再生/停止', 'KeyB'], ['rpPause', 'Replay 一時停止/再開', 'KeyV'], ['rpBack', 'Replay 5秒戻す', 'BracketLeft'],
    ['rpFwd', 'Replay 5秒進む', 'BracketRight'], ['rpSlow', 'Replay 速度を下げる', 'Comma'], ['rpFast', 'Replay 速度を上げる', 'Period'],
  ];
  const KD = {};
  for (const d of KEY_DEFS) KD[d[0]] = d[2];
  const K = (id) => { const v = cfg.keys && cfg.keys[id]; return typeof v === 'string' ? v : KD[id]; };   // '' = 未設定
  const isK = (e, id) => { const k = K(id); return !!k && e.code === k; };
  const KN_MAP = { ControlLeft: 'Ctrl(左)', ControlRight: 'Ctrl(右)', ShiftLeft: 'Shift(左)', ShiftRight: 'Shift(右)', AltLeft: 'Alt(左)', AltRight: 'Alt(右)',
    MetaLeft: 'Cmd(左)', MetaRight: 'Cmd(右)', BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'",
    Backquote: '`', Minus: '-', Equal: '=', Backslash: '\\', CapsLock: 'CapsLock', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  const KN = (c) => {
    if (!c) return '未設定';
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (/^Digit\d$/.test(c)) return c.slice(5);
    return KN_MAP[c] || c;
  };
  const KC = { wait: null };

  const S = {
    on: false, pos: [0, 0, 0], yaw: 0, pitch: 0,
    keys: Object.create(null),
    cams: new Set(), main: null, target: null,
    scenes: new Set(), real: null,
    self: null, selfPrev: new Map(), selfFixed: false, dup: [],
    ents: new Map(), hp: new Map(),
    pending: false, lastOverlay: 0, lastBeep: 0,
    autoName: null, pvpW: false, lastHit: 0, hitCount: 0, pvpInfo: '', aimOff: 0, pitchBias: 0,
    noTgtSince: 0, lastScan: 0, pvpUp: false, pvpUpOn: false,
    aim: { last: null, sx: 0, sy: 0, ey: 9, ep: 9, x: { g: -0.0022, bad: 0 }, y: { g: -0.0022, bad: 0 } },
    rect: { left: 0, top: 0, width: innerWidth, height: innerHeight },
    q: null, p: null, s: null, tmpM: null,
  };

  const curCam = () => (S.on ? S.target : S.main);
  function realPos() {
    const e = S.on ? S.real : (S.main && S.main.__fcLast);
    return e ? [e[12], e[13], e[14]] : null;
  }

  // ===== 既存のprototype trapと共存できるtrap =====
  function trap(prop, cb) {
    const prev = Object.getOwnPropertyDescriptor(Object.prototype, prop);
    try {
      Object.defineProperty(Object.prototype, prop, {
        configurable: true, enumerable: false,
        get() { return prev && prev.get ? prev.get.call(this) : undefined; },
        set(v) {
          if (prev && prev.set) prev.set.call(this, v);
          else Object.defineProperty(this, prop, { value: v, writable: true, configurable: true, enumerable: true });
          if (v === true) { try { cb(this); } catch (e) {} }
        },
      });
    } catch (e) { log('trap failed', prop, e); }
  }

  // ===== カメラ =====
  function canvasAspect() {
    const c = getCanvas();
    if (c && c.clientWidth && c.clientHeight) return c.clientWidth / c.clientHeight;
    return innerWidth / innerHeight;
  }
  function scoreCam(cam, ca) {
    if (cam.isArrayCamera) return -1;
    let s = 0;
    if (cam.__fcMoved) s += 4;
    if (Math.abs(cam.aspect - ca) < 0.02) s += 2;
    if (cam.fov !== 50) s += 1;
    return s;
  }
  function pickMain() {
    const ca = canvasAspect();
    let best = null, bs = -1;
    for (const cam of S.cams) { const sc = scoreCam(cam, ca); if (sc > bs) { bs = sc; best = cam; } }
    return best;
  }

  // Sceneは「親なしのScene」がupdateMatrixWorldされた瞬間に捕まえる
  let sceneWatch = false;
  function watchScenes(cam) {
    if (sceneWatch) return;
    let p = Object.getPrototypeOf(cam);
    while (p && !Object.prototype.hasOwnProperty.call(p, 'traverse')) p = Object.getPrototypeOf(p);
    if (!p) return;
    sceneWatch = true;
    const orig = p.updateMatrixWorld;
    const wrap = function (...a) {
      if (this.type === 'Scene' && this.parent === null && !S.scenes.has(this)) {
        S.scenes.add(this);
        log('scene captured, children =', this.children.length);
      }
      return orig.apply(this, a);
    };
    p.updateMatrixWorld = wrap;
    const iv = setInterval(() => {
      const sc = getScene();
      if (sc && sc.children.length >= 20) {
        if (p.updateMatrixWorld === wrap) p.updateMatrixWorld = orig;
        clearInterval(iv);
        log('scene watch end');
      }
    }, 2000);
  }
  function getScene() {
    let best = null, n = -1;
    for (const sc of S.scenes) if (sc.children.length > n) { n = sc.children.length; best = sc; }
    return best;
  }

  function applyPose(cam, pos, yaw, pitch) {
    const Vec = cam.position.constructor, Quat = cam.quaternion.constructor;
    if (!S.q) { S.q = new Quat(); S.p = new Vec(); S.s = new Vec(1, 1, 1); }
    const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2);
    const cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
    S.q.set(cy * sp, sy * cp, -sy * sp, cy * cp);
    S.p.set(pos[0], pos[1], pos[2]);
    cam.matrixWorld.compose(S.p, S.q, S.s);
    if (cam.matrixWorldInverse) cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  }

  function aimAngles(from, ent) {
    const m = ent.obj.matrixWorld.elements;
    const dx = m[12] - from[0], dy = m[13] + 1.4 - from[1], dz = m[14] - from[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.asin(clamp(dy / len, -1, 1)) };
  }

  // ===== 手モーション(mb-hand-sway を統合) =====
  //  視点慣性 / 本家式スイング / 歩き / 持ち替え / Q捨て。時間は本物の時計(tickの影響を受けない)で動く。
  //  カメラごとの updateMatrixWorld ラッパー(hookCamera)の中から呼ぶので、他のフックと干渉しない。
  const HS_DEG = Math.PI / 180;
  const HS_ARM = [0.56, -0.52, -0.72];   // スイングの回転中心(腕の根元)
  const HS = {
    keys: new Set(), targets: [], snap: new Map(), st: new WeakMap(), M: null,
    swapStart: -1, dropStart: -1, swingStart: -1, suppressUntil: 0, prevPunch: undefined,
    ox: 0, oy: 0, ovx: 0, ovy: 0, lastT: 0, bobAmp: 0, bobPhase: 0, hand: null,
  };
  const HAND_FMT = {
    handStrength: (v) => v.toFixed(4), handStiffness: (v) => v.toFixed(2), handDamping: (v) => v.toFixed(2), handMaxAngle: (v) => v.toFixed(2), handPosScale: (v) => v.toFixed(2),
    handSwingMs: (v) => v.toFixed(0), handSwingScale: (v) => v.toFixed(1), handHoldMs: (v) => v.toFixed(0),
    handBobAmount: (v) => v.toFixed(3), handBobSpeed: (v) => v.toFixed(2),
    handSwapMs: (v) => v.toFixed(0), handSwapDist: (v) => v.toFixed(2), handSwapDrop: (v) => v.toFixed(2), handSwapTilt: (v) => v.toFixed(0),
    handDropMs: (v) => v.toFixed(0), handDropPush: (v) => v.toFixed(2), handDropLift: (v) => v.toFixed(2), handDropTilt: (v) => v.toFixed(0),
  };
  function hsReset() {
    HS.swapStart = HS.dropStart = HS.swingStart = -1; HS.suppressUntil = 0; HS.prevPunch = undefined; HS.snap.clear();
  }
  function hsOnSwap() {
    HS.swapStart = performance.now();
    HS.suppressUntil = 0; HS.swingStart = -1; HS.snap.clear();   // 持ち替え時は古いスナップショットを捨てる(拡大バグ対策)
  }
  window.addEventListener('keydown', (e) => {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) HS.keys.add(e.code);
    if (!cfg.hand || S.on) return;
    if (!e.repeat && /^Digit[1-9]$/.test(e.code) && document.pointerLockElement) hsOnSwap();
    if (e.code === 'KeyQ' && !e.repeat && document.pointerLockElement) HS.dropStart = performance.now();
  }, true);
  window.addEventListener('keyup', (e) => { HS.keys.delete(e.code); }, true);
  window.addEventListener('blur', () => HS.keys.clear());
  window.addEventListener('wheel', () => { if (cfg.hand && !S.on && document.pointerLockElement) hsOnSwap(); }, { capture: true, passive: true });
  window.addEventListener('mousemove', (e) => {
    if (!cfg.hand || S.on || !document.pointerLockElement) return;
    // 左に振る(movementX<0)→ 手は右(ox>0)にずれて、あとから追いつく
    HS.ox -= (e.movementX || 0) * cfg.handStrength;
    HS.oy -= (e.movementY || 0) * cfg.handStrength;
  }, true);

  function hsFind(cam) {
    return cam.children.find((c) => c.isGroup && c.rightArm && c.item) || null;
  }
  function hsTargets(hand, cam) {
    const set = new Set();
    const add = (o) => { if (o && o.isObject3D && o !== hand && o !== cam) set.add(o); };
    add(hand.rightArm); add(hand.item);
    for (const k of ['rightArmPunch', 'itemPunch', 'shovel', 'axe', 'sword']) {
      const v = hand[k];
      (Array.isArray(v) ? v : [v]).forEach((a) => a && add(a.obj));
    }
    return [...set];
  }
  function hsInitMath(hand) {
    if (HS.M) return;
    const M4 = hand.matrix.constructor;
    HS.M = { T: new M4(), O: new M4(), Oi: new M4(), R: new M4(), Tmp: new M4(), D: new M4(), B: new M4() };
  }
  function hsTrackSwing(hand, now) {
    const lp = hand.lastPunch;
    if (HS.prevPunch !== undefined && lp !== HS.prevPunch) {
      HS.suppressUntil = now + cfg.handSwingMs + cfg.handHoldMs;
      if (HS.swingStart < 0 || now - HS.swingStart >= cfg.handSwingMs / 2) HS.swingStart = now;
    }
    HS.prevPunch = lp;
  }
  function hsSnapshotOrRestore(suppress) {
    for (const o of HS.targets) {
      let s = HS.snap.get(o);
      if (!suppress) {
        if (!s) { s = {}; HS.snap.set(o, s); }
        s.p = [o.position.x, o.position.y, o.position.z];
        s.q = [o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w];
        s.s = [o.scale.x, o.scale.y, o.scale.z];
      } else if (s) {
        // ゲーム側がスケールを変えた = アイテムが切り替わった → 古い値は捨てる
        const d = Math.abs(o.scale.x - s.s[0]) + Math.abs(o.scale.y - s.s[1]) + Math.abs(o.scale.z - s.s[2]);
        if (d > 1e-4) { HS.snap.delete(o); continue; }
        o.position.set(s.p[0], s.p[1], s.p[2]);          // scale は書き戻さない(位置と回転だけ)
        o.quaternion.set(s.q[0], s.q[1], s.q[2], s.q[3]);
      }
    }
  }
  function hsApplySwing(hand, p) {
    hsInitMath(hand);
    const m = HS.M, k = cfg.handSwingScale;
    const sq = Math.sqrt(p), f = Math.sin(p * p * Math.PI), g = Math.sin(sq * Math.PI);
    const [ax, ay, az] = HS_ARM;
    m.T.makeTranslation(-0.4 * g * k, 0.2 * Math.sin(sq * 2 * Math.PI) * k, -0.2 * Math.sin(p * Math.PI) * k);
    m.R.makeRotationY((45 - 20 * f * k) * HS_DEG);
    m.Tmp.makeRotationZ(-20 * g * k * HS_DEG); m.R.multiply(m.Tmp);
    m.Tmp.makeRotationX(-80 * g * k * HS_DEG); m.R.multiply(m.Tmp);
    m.Tmp.makeRotationY(-45 * HS_DEG); m.R.multiply(m.Tmp);
    m.O.makeTranslation(ax, ay, az);
    m.Oi.makeTranslation(-ax, -ay, -az);
    m.D.copy(m.T).multiply(m.O).multiply(m.R).multiply(m.Oi);
    m.B.compose(hand.position, hand.quaternion, hand.scale);
    m.D.multiply(m.B);
    m.D.decompose(hand.position, hand.quaternion, hand.scale);
  }
  function hsApply(hand, now) {
    const dt = Math.min((now - HS.lastT) / 16.667, 3);
    HS.lastT = now;
    if (cfg.handSwing) { hsTrackSwing(hand, now); hsSnapshotOrRestore(now < HS.suppressUntil); }

    let st = HS.st.get(hand);
    if (!st) {
      st = { px: hand.position.x, py: hand.position.y, pz: hand.position.z, rx: hand.rotation.x, ry: hand.rotation.y, rz: hand.rotation.z, last: null };
      HS.st.set(hand, st);
    }
    if (st.last) {   // ゲームが値を書き換えていたら、それを新しい基準にする
      if (hand.position.x !== st.last.px || hand.position.y !== st.last.py || hand.position.z !== st.last.pz) { st.px = hand.position.x; st.py = hand.position.y; st.pz = hand.position.z; }
      if (hand.rotation.x !== st.last.rx || hand.rotation.y !== st.last.ry || hand.rotation.z !== st.last.rz) { st.rx = hand.rotation.x; st.ry = hand.rotation.y; st.rz = hand.rotation.z; }
    }

    // 視点慣性(バネ)
    HS.ovx = (HS.ovx + (0 - HS.ox) * cfg.handStiffness * dt) * Math.pow(cfg.handDamping, dt);
    HS.ovy = (HS.ovy + (0 - HS.oy) * cfg.handStiffness * dt) * Math.pow(cfg.handDamping, dt);
    HS.ox += HS.ovx * dt; HS.oy += HS.ovy * dt;
    const lim = cfg.handMaxAngle;
    HS.ox = clamp(isFinite(HS.ox) ? HS.ox : 0, -lim, lim);
    HS.oy = clamp(isFinite(HS.oy) ? HS.oy : 0, -lim, lim);
    const ox = HS.ox, oy = HS.oy;

    // 歩き
    const moving = cfg.handBob && document.pointerLockElement && HS.keys.size > 0;
    HS.bobAmp += ((moving ? 1 : 0) - HS.bobAmp) * 0.12 * dt;
    if (HS.bobAmp < 0.001) HS.bobAmp = 0; else HS.bobPhase += cfg.handBobSpeed * dt * (0.4 + 0.6 * HS.bobAmp);
    const bx = Math.sin(HS.bobPhase) * cfg.handBobAmount * HS.bobAmp;
    const by = -Math.abs(Math.cos(HS.bobPhase)) * cfg.handBobAmount * HS.bobAmp;
    const brz = Math.sin(HS.bobPhase) * 2 * HS_DEG * HS.bobAmp;

    // 持ち替え: 左下から右へ ease-out
    let sx = 0, sy = 0, sry = 0, srz = 0;
    if (cfg.handSwap && HS.swapStart >= 0) {
      const p = (now - HS.swapStart) / cfg.handSwapMs;
      if (p >= 1) HS.swapStart = -1;
      else {
        const r = Math.pow(1 - Math.max(p, 0), 3);
        sx = -cfg.handSwapDist * r; sy = -cfg.handSwapDrop * r;
        sry = -cfg.handSwapTilt * HS_DEG * r; srz = -cfg.handSwapTilt * 0.5 * HS_DEG * r;
      }
    }

    // 捨て(Q): 前に突き出してふわっと戻る
    let dz = 0, dy2 = 0, drx = 0;
    if (cfg.handDrop && HS.dropStart >= 0) {
      const p = (now - HS.dropStart) / cfg.handDropMs;
      if (p >= 1) HS.dropStart = -1;
      else {
        const k = p < 0.35 ? Math.sin((p / 0.35) * Math.PI / 2) : Math.cos(((p - 0.35) / 0.65) * Math.PI / 2);
        dz = -cfg.handDropPush * k; dy2 = cfg.handDropLift * k; drx = -cfg.handDropTilt * HS_DEG * k;
      }
    }

    hand.rotation.set(st.rx + oy + drx, st.ry + ox + sry, st.rz + brz + srz);
    hand.position.set(st.px + ox * cfg.handPosScale + bx + sx, st.py - oy * cfg.handPosScale + by + sy + dy2, st.pz + dz);

    if (cfg.handSwing && HS.swingStart >= 0) {
      const p = (now - HS.swingStart) / cfg.handSwingMs;
      if (p >= 1) HS.swingStart = -1;
      else if (p > 0) hsApplySwing(hand, p);
    }
    st.last = { px: hand.position.x, py: hand.position.y, pz: hand.position.z, rx: hand.rotation.x, ry: hand.rotation.y, rz: hand.rotation.z };
  }
  // hookCamera のラッパーから、orig.apply の「前」に呼ぶ
  function handStep(cam) {
    if (!cfg.hand) return;
    if (S.on) { HS.keys.clear(); return; }                    // Freecam中は手を触らない
    const now = performance.now();
    if (!cam.__hsT || now - cam.__hsT > 1000 || (cam.__hsHand && cam.__hsHand.parent !== cam)) {
      cam.__hsT = now;
      const h = hsFind(cam);
      if (h !== cam.__hsHand) { cam.__hsHand = h; hsReset(); if (h) log('hand detected'); }
      if (h) HS.targets = hsTargets(h, cam);
    }
    const hand = cam.__hsHand;
    if (!hand) return;
    HS.hand = hand;
    if (now - HS.lastT < 1.5) return;                          // 同じフレームでの二重適用を避ける
    hsApply(hand, now);
  }
  window.__fcHand = () => console.log({ hand: HS.hand, targets: HS.targets, ox: HS.ox, oy: HS.oy, keys: [...HS.keys], on: cfg.hand });

  function hookCamera(cam) {
    if (cam.__fcHooked) return;
    cam.__fcHooked = true; cam.__fcMoved = false; cam.__fcLast = null;
    S.cams.add(cam);
    watchScenes(cam);
    const orig = cam.updateMatrixWorld;
    cam.updateMatrixWorld = function (...args) {
      try { handStep(this); } catch (er) { if (!HS.err) { HS.err = 1; log('hand error', er); } }
      const r = orig.apply(this, args);
      if (S.on) {
        if (this === S.target) {
          if (!S.tmpM) S.tmpM = new this.matrixWorld.constructor();
          S.tmpM.compose(this.position, this.quaternion, this.scale);
          S.real = Array.from(S.tmpM.elements);      // ゲーム本来の姿勢
          applyPose(this, S.pos, S.yaw, S.pitch);
          forceSelf();
          try { rpModels(); } catch (er) { log('replay models error', er); }
          queueOverlay();
        }
      } else {
        const e = this.matrixWorld.elements;
        if (e[12] !== 0 || e[13] !== 0 || e[14] !== 0) this.__fcMoved = true;
        this.__fcLast = Array.from(e);
        if (this === S.main) queueOverlay();
      }
      return r;
    };
  }
  trap('isPerspectiveCamera', hookCamera);

  // 描画の最後(microtask)で、確定した行列を使ってオーバーレイ更新
  function queueOverlay() {
    if (S.pending) return;
    S.pending = true;
    queueMicrotask(() => {
      S.pending = false;
      S.lastOverlay = performance.now();
      try { overlay(); } catch (e) { log('overlay error', e); }
    });
  }
  function overlay() {
    refreshRect();
    document.documentElement.classList.toggle('fc-on', S.on && cfg.fixTags);
    updateTags();
    drawCanvas();
  }

  // ===== 行列ユーティリティ =====
  function invRigid(e) {
    const r = new Array(16).fill(0);
    r[0] = e[0]; r[1] = e[4]; r[2] = e[8];
    r[4] = e[1]; r[5] = e[5]; r[6] = e[9];
    r[8] = e[2]; r[9] = e[6]; r[10] = e[10];
    r[12] = -(e[0] * e[12] + e[1] * e[13] + e[2] * e[14]);
    r[13] = -(e[4] * e[12] + e[5] * e[13] + e[6] * e[14]);
    r[14] = -(e[8] * e[12] + e[9] * e[13] + e[10] * e[14]);
    r[15] = 1;
    return r;
  }

  let cv = null;
  function getCanvas() {
    if (cv && cv.isConnected) return cv;
    let best = null, ba = 0;
    for (const c of document.querySelectorAll('canvas')) {
      if (c.id === 'fc-esp') continue;
      const a = c.clientWidth * c.clientHeight;
      if (a > ba) { ba = a; best = c; }
    }
    return (cv = best);
  }
  function refreshRect() {
    const c = getCanvas();
    if (c) { const r = c.getBoundingClientRect(); S.rect = { left: r.left, top: r.top, width: r.width, height: r.height }; }
    else S.rect = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  }
  function toScreen(p, V, P) {
    const x = V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12];
    const y = V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13];
    const z = V[2] * p[0] + V[6] * p[1] + V[10] * p[2] + V[14];
    const cx = P[0] * x + P[4] * y + P[8] * z + P[12];
    const cy = P[1] * x + P[5] * y + P[9] * z + P[13];
    const cw = P[3] * x + P[7] * y + P[11] * z + P[15];
    if (cw <= 0) return null;
    const R = S.rect;
    return { x: R.left + (cx / cw * 0.5 + 0.5) * R.width, y: R.top + (-cy / cw * 0.5 + 0.5) * R.height };
  }

  // ===== エンティティ探索 =====
  function collectCands() {
    const out = [];
    const root = getScene();
    if (!root) return out;
    const walk = (o, d) => {
      for (const c of o.children) {
        if (c.isMesh || c.isLight || c.isCamera || c.isSprite || c.isPoints || c.isLine || c.__fcGhost) continue;
        const n = c.children.length;
        if (n >= 2 && n <= 60) out.push({ obj: c, d });
        if (d < 3 && n) walk(c, d + 1);
      }
    };
    walk(root, 0);
    return out;
  }

  // 自分のモデル = 足元(目線の1.62下)にあるGroup(手用の小さいGroupは除外)
  function findSelf(cands) {
    const cam = S.target; const e = cam && cam.__fcLast;
    if (!e) return null;
    const known = new Set([...S.ents.values()].map((x) => x.obj));
    const list = cands.filter((c) => !known.has(c.obj)).map((c) => {
      const m = c.obj.matrixWorld.elements;
      const dx = m[12] - e[12], dy = m[13] - e[13], dz = m[14] - e[14];
      return { c, dh: Math.hypot(dx, dz), dy, d3: Math.hypot(dx, dy, dz) };
    }).sort((a, b) => a.d3 - b.d3);
    const hit = list
      .map((x) => ({ x, s: x.dh + Math.abs(x.dy + EYE_H) }))
      .filter((o) => o.s < 0.6 && o.x.c.obj.children.length >= 4)
      .sort((a, b) => a.s - b.s)[0];
    return hit ? hit.x.c.obj : null;
  }
  function isUnder(o, root) { for (let p = o; p; p = p.parent) if (p === root) return true; return false; }
  // 自分の体の周りにある「別のグループ」(手の表示・複製など)。Freecam中は隠す
  function findDup(cands, real) {
    const entObjs = [...S.ents.values()].map((x) => x.obj);
    const out = [];
    for (const c of cands) {
      const o = c.obj;
      if (isUnder(o, S.self) || isUnder(S.self, o)) continue;
      if (entObjs.some((eo) => isUnder(o, eo) || isUnder(eo, o))) continue;
      const m = o.matrixWorld.elements;
      const dh = Math.hypot(m[12] - real[12], m[14] - real[14]);
      const dy = m[13] - real[13];
      if (dh < 1.2 && dy > -2.4 && dy < 0.6) out.push(o);
    }
    return out;
  }
  // 自分のモデルが真っ黒になる対策: テクスチャ/マテリアルを再アップロードさせる
  function fixSelfMaterials() {
    if (!S.self || S.selfFixed) return;
    S.selfFixed = true;
    S.self.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material || [])) {
        for (const k of ['map', 'emissiveMap', 'alphaMap']) {
          const t = m[k];
          if (t && t.image) t.needsUpdate = true;
        }
        m.needsUpdate = true;
      }
    });
  }
  function forceSelf() {
    if (!cfg.showSelf) { if (S.selfPrev.size) restoreSelf(); return; }
    if (!S.self) return;
    fixSelfMaterials();
    S.self.traverse((o) => {
      if (o.visible === false && !o.isLight) {
        if (!S.selfPrev.has(o)) S.selfPrev.set(o, false);
        o.visible = true;
      }
    });
    if (cfg.hideDup) {
      for (const o of S.dup) {
        if (o.visible !== false) {
          if (!S.selfPrev.has(o)) S.selfPrev.set(o, true);
          o.visible = false;
        }
      }
    }
  }
  function restoreSelf() {
    for (const [o, v] of S.selfPrev) o.visible = v;
    S.selfPrev.clear();
  }

  // ===== ネームタグ(DOM) =====
  // 位置は要素の見た目の中心(getBoundingClientRect)から取る。CSSの書き方が変わっても動く
  function tagPos(el) {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;       // display:none など
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function tagName(el) {
    const sp = el.querySelector('span[data]');
    if (!sp) return '';
    const parts = sp.getAttribute('data').split('\\').filter((s) => s.trim());
    return (parts[parts.length - 1] || '').trim();
  }
  function findTags() {
    const out = [];
    for (const sp of document.querySelectorAll('span[data]')) {
      const p = sp.parentElement;
      if (!p || p.tagName !== 'DIV' || out.includes(p)) continue;
      if (tagLayer.contains(p) || p.closest('#fc-panel')) continue;
      if (!p.hasAttribute('data-fc-tag')) {
        if (getComputedStyle(p).position !== 'absolute') continue;   // チャット等は除外
        p.setAttribute('data-fc-tag', '1');
      }
      if (!tagPos(p)) continue;
      out.push(p);
    }
    return out;
  }

  function rematch() {
    if (RP.on && cfg.replayModels) return;   // 再生中は名前の対応づけを固定(動かしたモデルに誤って名前を割り当てないため)
    const tags = findTags();
    const cam = S.on ? S.target : S.main;
    if (!cam || !getScene()) return;
    const real = S.on ? S.real : cam.__fcLast;
    if (!real) return;
    refreshRect();
    const V = invRigid(real), P = cam.projectionMatrix.elements;
    const nowT = performance.now();
    const R = S.rect;
    // 消えたプレイヤーを忘れる:
    //  ・オブジェクトが外れた/隠れた
    //  ・画面内にいるのにタグが見つからない状態が続いた
    //  ・画面外/背後にいる間はタグが出ないので、長めに記憶を保つ
    for (const [n, e] of S.ents) {
      if (!e.obj.parent || e.obj.visible === false) { S.ents.delete(n); continue; }
      const m = e.obj.matrixWorld.elements;
      const s = toScreen([m[12], m[13] + e.h, m[14]], V, P);
      const onScreen = s && s.x > R.left + 20 && s.x < R.left + R.width - 20 && s.y > R.top + 20 && s.y < R.top + R.height - 20;
      if (nowT - e.seen > (onScreen ? STALE_MS : STALE_BEHIND_MS)) S.ents.delete(n);
    }
    const needCands = tags.length || (S.on && cfg.hideDup && S.self);
    const all = needCands ? collectCands() : [];
    if (S.on && cfg.hideDup && S.self) S.dup = findDup(all, real); else S.dup = [];
    if (!tags.length) return;
    const cands = all.filter((c) => c.obj !== S.self);
    const used = new Set();
    for (const el of tags) {
      const t = tagPos(el), name = tagName(el);
      if (!t || !name) continue;
      let best = null, bd = 90;
      for (const c of cands) {
        if (used.has(c.obj)) continue;
        const m = c.obj.matrixWorld.elements;
        const s = toScreen([m[12], m[13] + TAG_H, m[14]], V, P);
        if (!s) continue;
        const d = Math.hypot(s.x - t.x, s.y - t.y) + c.d * 3;
        if (d < bd) { bd = d; best = c; }
      }
      if (!best) continue;
      used.add(best.obj);
      // 同じオブジェクトに別の名前が残っていたら消す(オブジェクトの使い回し対策)
      for (const [n2, e2] of S.ents) if (n2 !== name && e2.obj === best.obj) S.ents.delete(n2);
      const m = best.obj.matrixWorld.elements;
      const s0 = toScreen([m[12], m[13], m[14]], V, P);
      const s1 = toScreen([m[12], m[13] + 1, m[14]], V, P);
      let h = TAG_H;
      if (s0 && s1 && Math.abs(s0.y - s1.y) > 6) {
        h = clamp((s0.y - t.y) / (s0.y - s1.y), 0.3, 4);
      }
      const prev = S.ents.get(name);
      if (prev && prev.h) h = prev.h * 0.7 + h * 0.3;
      S.ents.set(name, {
        obj: best.obj, name, html: el.innerHTML, h, seen: nowT,
        fs0: parseFloat(el.style.fontSize) || 16,
        d0: Math.hypot(m[12] - real[12], m[13] + h - real[13], m[14] - real[14]),
      });
    }
  }

  function findByName(q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return null;
    let hit = null;
    for (const e of S.ents.values()) {
      if (e.obj.visible === false) continue;
      const n = e.name.toLowerCase();
      if (n === q) return e;
      if (!hit && n.includes(q)) hit = e;
    }
    return hit;
  }

  // ===== 体力(本家の注視ツールチップ div.mbh-row のハート画像を読む) =====
  const HEART_CACHE = new Map();
  let HEART_MAX = 0;
  function heartInfo(row) {
    const imgs = [...row.querySelectorAll('img')];
    if (!imgs.length) return null;
    const reds = [];
    for (const img of imgs) {
      const src = img.currentSrc || img.src;
      if (HEART_CACHE.has(src)) { reds.push(HEART_CACHE.get(src)); continue; }
      if (!img.complete || !img.naturalWidth) return null;
      let n = 0;
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i] > 150 && d[i + 1] < 90 && d[i + 2] < 90) n++;
      } catch (e) { return null; }
      HEART_CACHE.set(src, n);
      reds.push(n);
    }
    HEART_MAX = Math.max(HEART_MAX, ...reds);
    const full = HEART_MAX || 1;
    let hearts = 0;
    // 1個ごとに 満タン/半分/空 に丸める(点滅やハイライトの揺れで値がずれるのを防ぐ)
    for (const r of reds) { const q = r / full; hearts += q > 0.8 ? 1 : q > 0.2 ? 0.5 : 0; }
    return { hearts, max: imgs.length, reds };
  }
  // 画面中央(照準)にいるプレイヤー
  function crosshairEnt() {
    const cam = S.main;
    const real = S.on ? S.real : (cam && cam.__fcLast);
    if (!cam || !real) return null;
    const V = invRigid(real), P = cam.projectionMatrix.elements;
    const cx = S.rect.left + S.rect.width / 2, cy = S.rect.top + S.rect.height / 2;
    let best = null, bd = 1e9;
    for (const ent of S.ents.values()) {
      const m = ent.obj.matrixWorld.elements;
      const a = toScreen([m[12], m[13] + 0.2, m[14]], V, P), b = toScreen([m[12], m[13] + 1.6, m[14]], V, P);
      if (!a || !b) continue;
      const h = Math.abs(a.y - b.y), midY = (a.y + b.y) / 2;
      const dx = Math.abs(a.x - cx), dy = Math.abs(midY - cy);
      if (dx < h * 0.4 && dy < h * 0.65) {
        // 重なっている時はツールチップに出る「手前の人」= 一番近い人を選ぶ
        const d = Math.hypot(m[12] - real[12], m[13] + 0.9 - real[13], m[14] - real[14]);
        if (d < bd) { bd = d; best = ent; }
      }
    }
    return best;
  }
  function hpOwner(row) {
    let c = row.parentElement, txt = '';
    for (let i = 0; i < 3 && c; i++, c = c.parentElement) {
      const t = (c.textContent || '').trim();
      if (t && t.length < 80) { txt = t; break; }
    }
    if (txt) for (const e of S.ents.values()) if (txt.includes(e.name)) return e;
    return crosshairEnt();
  }
  const HPP = new Map();
  function readTooltipHp(now) {
    for (const row of document.querySelectorAll('.mbh-row')) {
      const r = row.getBoundingClientRect();
      if (!r.width) continue;
      const info = heartInfo(row);
      if (!info) continue;
      const owner = hpOwner(row);
      if (!owner) continue;
      const old = S.hp.get(owner.name);
      if (old && now - old.t < 2500 && Math.abs(old.hearts - info.hearts) > 3) {
        // 直前の値から急に3ハート以上変わった時は、2回続けて同じ値になるまで採用しない(読み違い対策)
        const pd = HPP.get(owner.name);
        if (pd === undefined || Math.abs(pd - info.hearts) > 0.01) { HPP.set(owner.name, info.hearts); continue; }
      }
      HPP.delete(owner.name);
      S.hp.set(owner.name, { hearts: info.hearts, max: info.max, t: now });
    }
  }

  // ===== フォーカス対象 =====
  // 名前指定あり → その人。空欄 → 一番近いプレイヤーを自動選択。
  // 距離制限ON(またはPvP): 範囲内の最寄りを選び、一度ロックしたら範囲以上に離れるまで固定。
  function entDist(ent, e) {
    const m = ent.obj.matrixWorld.elements;
    return Math.hypot(m[12] - e[0], m[13] + 0.9 - e[1], m[14] - e[2]);
  }
  // ===== Tab一覧(= bot以外のプレイヤー)の取得 =====
  // Tab一覧は div.chakra-stack の中に span[data] が並ぶ行: (73) [LEGEND] [DT10] moka
  const TAB = { names: new Set(), last: 0, tried: 0, busy: false, want: false, unk: new Map(), scanAt: 0 };
  function tabRowName(row) {
    const sps = row.children;
    if (!sps.length) return null;
    let d0 = null, name = null;
    for (let i = 0; i < sps.length; i++) {
      const sp = sps[i];
      if (sp.tagName !== 'SPAN' || !sp.hasAttribute('data')) return null;
      const d = sp.getAttribute('data');
      if (d0 === null) d0 = d; else if (d !== d0) return null;          // 1行の中は全部同じdata
      const t = (sp.textContent || '').trim();
      if (i === sps.length - 1) { if (!/^[^\s:]{2,32}$/.test(t)) return null; name = t; }
      else if (t && !/^\(\d+\)$/.test(t) && !/^\[[^\]\s]{1,12}\]$/.test(t)) return null;   // レベル/ランクのみ許可
    }
    return name;
  }
  function scanTabList(now) {
    const rows = new Set();
    for (const sp of document.querySelectorAll('span[data]')) {
      const p = sp.parentElement;
      if (!p || p.tagName !== 'DIV' || rows.has(p)) continue;
      if (tagLayer.contains(p) || p.closest('#fc-panel')) continue;
      rows.add(p);
    }
    const found = new Set();
    for (const row of rows) {
      if (row.closest('[style*="will-change"]')) continue;                 // 頭上のネームタグは除外
      const r = row.getBoundingClientRect();
      if (!r.width || !r.height) continue;                                 // 非表示
      const cs = getComputedStyle(row);
      if (cs.position === 'absolute' || cs.display !== 'flex') continue;   // chakra-stack = flex
      const n = tabRowName(row);
      if (n) found.add(n.toLowerCase());
    }
    if (!found.size) return false;
    TAB.names = found; TAB.last = now;
    return true;
  }
  // Tabキーを一瞬だけ押して一覧を開き、読み取ってすぐ離す
  function tabRefresh(now) {
    if (TAB.busy || !document.pointerLockElement || isTyping(document.activeElement) || panel.style.display === 'block') return;
    if (now - TAB.tried < (TAB.want ? 3000 : 8000)) return;
    TAB.tried = now; TAB.busy = true; TAB.want = false;
    const k = { code: 'Tab', key: 'Tab', kc: 9 };
    sendKey('keydown', k);
    setTimeout(() => scanTabList(performance.now()), 130);
    setTimeout(() => { scanTabList(performance.now()); sendKey('keyup', k); TAB.busy = false; }, 280);
  }
  function tabStep(now) {
    if (now - TAB.scanAt > 250) { TAB.scanAt = now; scanTabList(now); }   // 自分でTabを押した時も拾う
    if (cfg.tabAuto) tabRefresh(now);
  }
  function isBotTab(ent) {
    const now = performance.now();
    if (!TAB.names.size || now - TAB.last > 60000) { TAB.want = true; return false; }   // 一覧が無い/古い → 攻撃しない
    const n = ent.name.trim().toLowerCase();
    if (TAB.names.has(n)) { TAB.unk.delete(n); return false; }
    // 一覧にいない人: 入ったばかりの本物かもしれないので、更新を頼んで少し待ってからbot扱い
    let t0 = TAB.unk.get(n);
    if (t0 === undefined) { t0 = now; TAB.unk.set(n, t0); TAB.want = true; }
    return now - t0 > 2500;
  }
  // botの名前判定(例: ShyTiger.MStY / QuickPanda.toFQ)
  let _botSrc = null, _botRe = null;
  function isBot(ent) {
    if (cfg.pvpBotMode === '2') return isBotTab(ent);
    const src = cfg.botRegex || DEF.botRegex;
    if (src !== _botSrc) { _botSrc = src; try { _botRe = new RegExp(src); } catch (e) { _botRe = null; } }
    return !!(_botRe && _botRe.test(ent.name));
  }
  const SKIP = new Map();                                      // 一時的に狙わない相手 name → 解除時刻
  function ignored(ent) {
    if (!cfg.pvp) return false;
    const su = SKIP.get(ent.name);
    if (su !== undefined) { if (performance.now() < su) return true; SKIP.delete(ent.name); }
    if (cfg.pvpBotOnly && !isBot(ent)) return true;
    const list = (cfg.pvpIgnore || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!list.length) return false;
    const n = ent.name.toLowerCase();
    return list.some((x) => n === x || n.includes(x));
  }
  function autoTarget() {
    const e = realPos();
    if (!e || !S.ents.size) { S.autoName = null; return null; }
    const lim = cfg.pvp ? cfg.pvpSearch : (cfg.autoLimit ? cfg.autoDist : Infinity);
    const sticky = cfg.pvp || cfg.autoLimit;
    let near = null, nd = Infinity;
    for (const ent of S.ents.values()) {
      if (ent.obj.visible === false || ignored(ent)) continue;
      const d = entDist(ent, e);
      if (d < nd) { nd = d; near = ent; }
    }
    if (sticky && S.autoName) {
      const cur = S.ents.get(S.autoName);
      if (cur && cur.obj.visible !== false && !ignored(cur)) {
        const cd = entDist(cur, e);
        // PvP中は、4m以上近い別の人が現れたら乗り換える
        if (cd < lim && (!cfg.pvp || cd <= nd + 4)) return cur;
      }
      S.autoName = null;
    }
    if (!near || nd >= lim) { S.autoName = null; return null; }
    S.autoName = near.name;
    return near;
  }
  function getFocus() {
    const named = (cfg.focusName || '').trim();
    const f = named ? findByName(named) : autoTarget();
    if (f && cfg.pvp && cfg.pvpBotOnly && !isBot(f)) return null;   // PvP中はbot以外は対象にしない
    return f;
  }

  // ===== ON/OFF =====
  function enable() {
    if (cfg.pvp) setPvp(false);
    const cam = S.main || pickMain();
    if (!cam || !cam.__fcLast) { log('カメラ未捕獲'); return; }
    S.target = cam;
    const e = cam.__fcLast;
    S.real = e.slice();
    S.pos = [e[12], e[13], e[14]];
    S.yaw = Math.atan2(e[8], e[10]);
    S.pitch = Math.asin(clamp(-e[9], -1, 1));
    S.self = findSelf(collectCands());
    S.selfFixed = false; S.dup = [];
    S.on = true;
    S.aim.last = null;
    hud.style.display = 'block';
    log('ON target=', cam.id, 'self=', S.self ? S.self.type + '(' + S.self.children.length + ')' : null);
  }
  function disable() {
    S.on = false; S.target = null;
    S.keys = Object.create(null);
    rpModelsClear();
    restoreSelf(); S.self = null; S.dup = [];
    hud.style.display = 'none';
    log('OFF');
  }
  function resetPvpState() {
    S.autoName = null; S.aim.last = null; S.pvpW = false; S.aimOff = 0; S.pitchBias = 0; S.noTgtSince = 0;
    AV.until = 0; AV.hist.length = 0; ROT.left = 0; ROT.last = null;
  }
  function setPvp(v) {
    cfg.pvp = !!v;
    if (cfg.pvp && S.on) disable();
    resetPvpState();
    save(); syncPanel();
    toast('PvP bot ' + (cfg.pvp ? 'ON' : 'OFF'));
  }
  function jumpToFocus() {
    const f = getFocus();
    if (!f) { log('フォーカス対象が見つかりません'); return; }
    if (!S.on) enable();
    if (!S.on) return;
    const m = f.obj.matrixWorld.elements;
    const hx = m[12], hy = m[13] + 1.4, hz = m[14];
    const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
    const fw = [-sy * cp, sp, -cy * cp];
    S.pos = [hx - fw[0] * 5, hy - fw[1] * 5, hz - fw[2] * 5];
  }

  // ===== DOM(HUD / ESP / タグ層 / 警告 / 設定) =====
  const hud = document.createElement('div');
  const tagLayer = document.createElement('div');
  const espCv = document.createElement('canvas');
  const panel = document.createElement('div');
  const warnEl = document.createElement('div');
  const distEl = document.createElement('div');
  const toastEl = document.createElement('div');
  const btEl = document.createElement('div');
  const tagEls = new Map();
  let espCtx = null, toastTimer = 0;

  const css = document.createElement('style');
  css.textContent = `
    html.fc-on :not(#fc-tags) > div[style*="will-change"]:has(> span[data]),
    html.fc-on [data-fc-tag]{visibility:hidden!important}
    #fc-hud{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2147483000;padding:4px 10px;background:rgba(0,0,0,.55);color:#fff;font:12px sans-serif;border-radius:4px;pointer-events:none;display:none}
    #fc-warn{position:fixed;top:44px;left:50%;transform:translateX(-50%);z-index:2147483001;padding:6px 16px;background:rgba(200,20,20,.85);color:#fff;font:bold 15px sans-serif;border-radius:6px;pointer-events:none;display:none}
    #fc-dist{position:fixed;top:80px;left:50%;transform:translateX(-50%);z-index:2147483000;padding:3px 12px;background:rgba(0,0,0,.6);color:#ffd27a;font:bold 14px sans-serif;border-radius:5px;pointer-events:none;display:none}
    #fc-toast{position:fixed;bottom:90px;left:50%;transform:translateX(-50%);z-index:2147483001;padding:4px 12px;background:rgba(0,0,0,.7);color:#fff;font:13px sans-serif;border-radius:4px;pointer-events:none;display:none}
    #fc-bt{position:fixed;top:8px;left:8px;z-index:2147483000;padding:5px 9px;background:rgba(0,0,0,.65);color:#9f9;font:11px/1.45 monospace;white-space:pre;border-radius:4px;pointer-events:none;display:none}
    #fc-tags{position:fixed;inset:0;pointer-events:none;z-index:2147482500;display:none}
    #fc-esp{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147482000}
    #fc-panel{position:fixed;top:40px;right:12px;width:290px;max-height:80vh;overflow:auto;z-index:2147483646;background:rgba(18,18,24,.94);color:#eee;font:12px/1.5 sans-serif;border:1px solid #444;border-radius:8px;padding:8px 10px;display:none}
    #fc-panel .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
    #fc-panel .x{cursor:pointer;padding:0 6px}
    #fc-panel .tabs{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px}
    #fc-panel button{background:#2c2c38;color:#eee;border:1px solid #555;border-radius:4px;padding:3px 8px;cursor:pointer;font:12px sans-serif}
    #fc-panel button.on{background:#47476a}
    #fc-panel label{display:block;margin:6px 0}
    #fc-panel input[type=range]{width:100%}
    #fc-panel input[type=text]{width:100%;box-sizing:border-box;background:#111;color:#eee;border:1px solid #555;border-radius:4px;padding:3px 6px}
    #fc-panel select{background:#111;color:#eee;border:1px solid #555;border-radius:4px;padding:2px 4px;margin-left:4px}
    #fc-panel .st{margin:4px 0;color:#9fd}
    #fc-panel .sec{margin-top:8px;border-top:1px solid #444;padding-top:6px}
    #fc-list{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
    #fc-panel .kr{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:3px 0}
    #fc-panel .kr button{min-width:92px}
  `;

  const SLOT_OPTS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<option value="${n}">${n}</option>`).join('');

  hud.id = 'fc-hud'; tagLayer.id = 'fc-tags'; espCv.id = 'fc-esp'; panel.id = 'fc-panel';
  btEl.id = 'fc-bt'; warnEl.id = 'fc-warn'; distEl.id = 'fc-dist'; toastEl.id = 'fc-toast';
  panel.innerHTML = `
    <div class="hd"><b>mb-freecam</b><span class="x" data-act="close">✕</span></div>
    <div class="tabs"><button data-tab="fc" class="on">Freecam</button><button data-tab="esp">ESP</button><button data-tab="rp">Replay</button><button data-tab="ore">鉱石</button><button data-tab="tk">Tick</button><button data-tab="hs">手</button><button data-tab="kc">キー</button></div>
    <div data-pg="fc">
      <div class="st" id="fc-status">OFF</div>
      <button data-act="toggle">Freecam ON/OFF (<span data-kl="freecam"></span>)</button>
      <label>速度 <span data-v="speed"></span><input type="range" data-k="speed" min="1" max="100" step="1"></label>
      <label>感度 <span data-v="sens"></span><input type="range" data-k="sens" min="0.0005" max="0.006" step="0.0001"></label>
      <label><input type="checkbox" data-k="showSelf"> 自分の体を表示</label>
      <label>スキン(自分の体のみ) <select data-k="skin"><option value="default">通常</option><option value="kirby">カービィ</option><option value="toad">キノピオ</option><option value="custom">自分のPNG</option></select></label>
      <label><input type="checkbox" data-k="skin3d"> 3Dパーツ(カービィの丸い体 / キノピオの傘)</label>
      <label>顔の向き(逆なら変更) <select data-k="skinFront"><option value="auto">自動</option><option value="+z">+Z</option><option value="-z">-Z</option><option value="+x">+X</option><option value="-x">-X</option></select></label>
      <label>自分のPNG(64×64) <input type="file" id="fc-skin-file" accept="image/png"></label>
      <label><input type="checkbox" data-k="hideDup"> 自分の2重表示/手を隠す</label>
      <label><input type="checkbox" data-k="fixTags"> 名前表示を補正</label>
      <div style="color:#999">WASD移動 / Space上昇 / Shift下降 / Ctrl加速 / ホイール速度</div>
    </div>
    <div data-pg="rp" style="display:none">
      <div class="st" id="fc-rp-st">記録なし</div>
      <label><input type="checkbox" data-k="replayRec"> 周りのプレイヤーの動きを常に記録</label>
      <label>記録する長さ <span data-v="replaySec"></span>秒<input type="range" data-k="replaySec" min="30" max="900" step="10"></label>
      <label>再生を始める位置 <span data-v="replayBack"></span>秒前<input type="range" data-k="replayBack" min="5" max="300" step="5"></label>
      <label>視点 <select data-k="replayFollow"><option value="free">自由に動く(Freecam)</option><option value="self">録画者の視点に追従</option></select></label>
      <label><input type="checkbox" data-k="replayLoop"> ループ再生</label>
      <label><input type="checkbox" data-k="replayModels"> プレイヤーを実際のモデル(スキン付き)で表示</label>
      <label><input type="checkbox" data-k="replayBox"> 　モデルがある人にもオレンジの枠を出す</label>
      <button data-act="rp-play">▶ 再生 / ■ 停止 (<span data-kl="replay"></span>)</button>
      <button data-act="rp-pause">⏸ 一時停止 / 再開 (<span data-kl="rpPause"></span>)</button>
      <label>位置 <input type="range" id="fc-rp-pos" min="0" max="1000" step="1" value="0"></label>
      <label>速度 <select id="fc-rp-speed"><option value="0.25">x0.25</option><option value="0.5">x0.5</option><option value="1" selected>x1</option><option value="2">x2</option><option value="4">x4</option></select></label>
      <button data-act="rp-save">💾 いまの記録をJSONで保存</button>
      <label>保存した記録を読み込む <input type="file" id="fc-rp-file" accept=".json,application/json"></label>
      <button data-act="rp-clear">記録を消す</button>
      <div style="color:#999">再生中は、今も居る人は「その人の実際のモデル(スキン付き)」を記録した位置に動かして表示します。退出した人は記録中に取っておいたモデルを再利用します(取れなかった人はオレンジの枠+軌跡で表示)。再生中の操作キーは「キー」タブで確認/変更できます。</div>
    </div>
    <div data-pg="esp" style="display:none">
      <label><input type="checkbox" data-k="esp"> ESP有効</label>
      <label><input type="checkbox" data-k="espBox"> ボックス</label>
      <label><input type="checkbox" data-k="espTracer"> トレーサー</label>
      <label><input type="checkbox" data-k="espName"> 名前/距離</label>
      <label><input type="checkbox" data-k="espHp"> 体力バー(注視ツールチップで見た人を記録)</label>
      <label>最大距離 <span data-v="espDist"></span><input type="range" data-k="espDist" min="20" max="400" step="10"></label>
    </div>

    <div data-pg="ore" style="display:none">
      <div class="st" id="fc-ore-st" style="white-space:pre-line">未登録</div>
      <label><input type="checkbox" data-k="oreEsp"> 鉱石ESP 有効 [<span data-kl="ore"></span>]</label>
      <label>登録する鉱石
        <select data-k="oreTarget">${ORE_LIST.map((n) => `<option value="${n}">${n}</option>`).join('')}</select>
      </label>
      <button data-act="ore-learn">画面中央で見ているブロックを登録 [<span data-kl="oreLearn"></span>]</button>
      <div style="color:#999;margin:4px 0">使い方: 鉱石を画面の真ん中に合わせて、登録キー(またはこのボタン)。面ごとに絵が違う鉱石は、別の面でも登録してください。</div>
      ${ORE_LIST.map((n) => `<label><input type="checkbox" data-k="oreF_${n}"> ${n} を表示</label>`).join('\n      ')}
      <label>表示する距離 <span data-v="oreDist"></span>m<input type="range" data-k="oreDist" min="10" max="200" step="5"></label>
      <label>最大表示数 <span data-v="oreMax"></span><input type="range" data-k="oreMax" min="10" max="400" step="10"></label>
      <label><input type="checkbox" data-k="oreTracer"> 線(トレーサー)も引く</label>
      <label><input type="checkbox" data-k="oreHidden"> 壁の中(岩に埋まった)鉱石も探す(実験・点線の枠)</label>
      <label><input type="checkbox" data-k="oreLock"> 一度見えた鉱石を記憶(ロック)する(◇=今は見えない記憶分。地形の再ロード中だけ見えるものを残す)</label>
      <button data-act="ore-mem-clear">記憶した鉱石を消す</button>
      <button data-act="ore-clear">選択中の鉱石の登録を消す</button>
      <button data-act="ore-clear-all">全部の登録を消す</button>
      <button data-act="ore-diag">診断(コンソールに出力)</button>
      <div style="color:#999;margin-top:4px">壁越しに枠で表示します。岩に完全に埋まった鉱石は地形モデルに面が無いため、通常は見つかりません。「壁の中も探す」をONにすると、チャンクのブロックデータ(配列)を探して読みます。うまく特定できない時は、コンソールで __fcOreData() の出力を確認してください。</div>
    </div>
    <div data-pg="tk" style="display:none">
      <div class="st" id="fc-tk-st" style="white-space:pre-line">Tick: OFF</div>
      <label><input type="checkbox" data-k="tickOn"> 自分のtick速度アップ [<span data-kl="tick"></span>]</label>
      <label>倍率 <span data-v="tickMul"></span>x (0 = 時計停止 / 最大 200)<input type="range" data-k="tickMul" min="0" max="200" step="0.5"></label>
      <label>倍率(数字で入力)<input type="number" data-k="tickMul" min="0" max="200" step="0.1"></label>
      <label><input type="checkbox" data-k="tickClock"> 時計(performance.now / Date.now / rAF)を速める</label>
      <label><input type="checkbox" data-k="tickTimers"> タイマー(setTimeout / setInterval)も速める</label>
      <label>速めるタイマーの最大間隔 <span data-v="tickTimerMs"></span>(0=全部。長い間隔のping/心拍は速めない)<input type="range" data-k="tickTimerMs" min="0" max="2000" step="10"></label>
      <label>1フレームで進める最大時間 <span data-v="tickMaxDt"></span>(0=無制限。高倍率で落ちる/すり抜ける時は小さく)<input type="range" data-k="tickMaxDt" min="0" max="1000" step="10"></label>
      <label><input type="checkbox" data-k="tickDate"> Date.now も速める(OFFにするとping/サーバー時刻がずれにくい)</label>
      <label><input type="checkbox" data-k="tickAuto"> 重くなったら倍率を自動で下げる(フリーズ予防。軽くなれば戻る)</label>
      <div style="color:#999">ゲーム側の時計を速める実験機能です。物理・移動がフレーム時間(dt)で動いているゲームなら速くなります。サーバーが位置を検証している場合は巻き戻される/切断されることがあります。まず1.2〜1.5倍くらいから試してください。ゲーム全体の時計が速くなるので、他のプレイヤーの動きの補間なども速く見えることがあります。</div>
    </div>
    <div data-pg="hs" style="display:none">
      <label><input type="checkbox" data-k="hand"> 手モーション 有効 [<span data-kl="hand"></span>]</label>
      <div style="color:#9cf;margin-top:4px">視点慣性</div>
      <label>置いていかれ量 <span data-v="handStrength"></span><input type="range" data-k="handStrength" min="0.0001" max="0.002" step="0.0001"></label>
      <label>追いつく速さ <span data-v="handStiffness"></span><input type="range" data-k="handStiffness" min="0.01" max="0.2" step="0.01"></label>
      <label>減衰 <span data-v="handDamping"></span><input type="range" data-k="handDamping" min="0.5" max="0.95" step="0.01"></label>
      <label>回転の上限 <span data-v="handMaxAngle"></span>rad<input type="range" data-k="handMaxAngle" min="0.05" max="0.6" step="0.01"></label>
      <label>位置のずれの割合 <span data-v="handPosScale"></span><input type="range" data-k="handPosScale" min="0" max="1" step="0.05"></label>
      <div style="color:#9cf;margin-top:4px">スイング</div>
      <label><input type="checkbox" data-k="handSwing"> 本家式スイング(OFF=元のゲームの動き) [<span data-kl="handSwing"></span>]</label>
      <label>1スイングの長さ <span data-v="handSwingMs"></span>ms<input type="range" data-k="handSwingMs" min="150" max="800" step="10"></label>
      <label>スイングの大きさ <span data-v="handSwingScale"></span>x<input type="range" data-k="handSwingScale" min="0.2" max="2" step="0.1"></label>
      <label>元の動きを止める余韻 <span data-v="handHoldMs"></span>ms<input type="range" data-k="handHoldMs" min="0" max="600" step="10"></label>
      <div style="color:#9cf;margin-top:4px">歩き</div>
      <label><input type="checkbox" data-k="handBob"> 歩きモーション</label>
      <label>揺れの大きさ <span data-v="handBobAmount"></span><input type="range" data-k="handBobAmount" min="0" max="0.06" step="0.005"></label>
      <label>揺れの速さ <span data-v="handBobSpeed"></span><input type="range" data-k="handBobSpeed" min="0.05" max="0.4" step="0.01"></label>
      <div style="color:#9cf;margin-top:4px">持ち替え(数字キー / ホイール)</div>
      <label><input type="checkbox" data-k="handSwap"> 持ち替えモーション</label>
      <label>長さ <span data-v="handSwapMs"></span>ms<input type="range" data-k="handSwapMs" min="100" max="800" step="10"></label>
      <label>左からの距離 <span data-v="handSwapDist"></span><input type="range" data-k="handSwapDist" min="0" max="1.2" step="0.05"></label>
      <label>下からの距離 <span data-v="handSwapDrop"></span><input type="range" data-k="handSwapDrop" min="0" max="0.6" step="0.05"></label>
      <label>傾き <span data-v="handSwapTilt"></span>°<input type="range" data-k="handSwapTilt" min="0" max="60" step="1"></label>
      <div style="color:#9cf;margin-top:4px">捨てモーション(Q)</div>
      <label><input type="checkbox" data-k="handDrop"> 捨てモーション</label>
      <label>長さ <span data-v="handDropMs"></span>ms<input type="range" data-k="handDropMs" min="100" max="600" step="10"></label>
      <label>前に突き出す距離 <span data-v="handDropPush"></span><input type="range" data-k="handDropPush" min="0" max="0.6" step="0.02"></label>
      <label>上に跳ねる量 <span data-v="handDropLift"></span><input type="range" data-k="handDropLift" min="0" max="0.2" step="0.01"></label>
      <label>前に傾く角度 <span data-v="handDropTilt"></span>°<input type="range" data-k="handDropTilt" min="0" max="60" step="1"></label>
      <div style="color:#999">Freecam中は手を動かしません。mb-hand-sway のユーザースクリプトは無効にしてください(二重に動きます)。</div>
    </div>
    <div data-pg="kc" style="display:none">
      <div style="color:#9fd;margin-bottom:4px">ボタンを押してから、割り当てたいキーを押します(Esc=取消 / Backspace=未設定)。</div>
      <div id="fc-kc-list"></div>
      <button data-act="kc-reset">すべて初期値に戻す</button>
      <div style="color:#999;margin-top:4px">WASD/Space/Tab/Enterは使えません。他の機能と同じキーにすると、そちらの割り当てが外れます。</div>
    </div>
    <div class="sec">
      <b>フォーカス</b>
      <label>プレイヤー名(空欄=一番近い人を自動ロック)<input type="text" data-k="focusName" list="fc-names" placeholder="空欄で最寄りを自動選択"></label>
      <datalist id="fc-names"></datalist>
      <label><input type="checkbox" data-k="autoLimit"> 自動ロックに距離制限(範囲内のみ・離れるまで固定)</label>
      <label>自動ロック距離 <span data-v="autoDist"></span>m<input type="range" data-k="autoDist" min="2" max="30" step="1"></label>
      <div style="margin-top:6px;color:#9cf">AimAssist [<span data-kl="assist"></span>] (PvE / 個人サーバーのAI bot戦用: 自分の操作に少しだけ補正を足す)</div>
      <label><input type="checkbox" data-k="assist"> AimAssist 有効</label>
      <label>動かすタイミング
        <select data-k="assistWhen"><option value="attack">左クリックを押している間</option><option value="always">常時</option></select>
      </label>
      <label>狙う場所
        <select data-k="assistPart"><option value="chest">胴体</option><option value="head">頭</option></select>
      </label>
      <label>補正がかかる範囲 視点から±<span data-v="assistFov"></span>°<input type="range" data-k="assistFov" min="5" max="90" step="1"></label>
      <label>補正がかかる距離 <span data-v="assistRange"></span>m<input type="range" data-k="assistRange" min="3" max="40" step="1"></label>
      <label>補正の強さ <span data-v="assistStrength"></span><input type="range" data-k="assistStrength" min="0.02" max="0.6" step="0.01"></label>
      <label>1フレームの最大補正 <span data-v="assistMax"></span>°<input type="range" data-k="assistMax" min="0.5" max="8" step="0.5"></label>
      <label>上下の補正の割合 <span data-v="assistPitch"></span><input type="range" data-k="assistPitch" min="0" max="1" step="0.05"></label>
      <label><input type="checkbox" data-k="assistBotOnly"> bot判定(上の方法1/2)に当てはまる相手だけ</label>
      <label><input type="checkbox" data-k="assistLos"> 壁越しの相手は狙わない</label>
      <label><input type="checkbox" data-k="lockOn"> ロックオン [<span data-kl="lock"></span>] (Freecam中=カメラを向ける / 通常時=実際の視点を動かす)</label>
      <label>ロックオン速度 <span data-v="lockSpeed"></span>x<input type="range" data-k="lockSpeed" min="0.5" max="2.5" step="0.1"></label>
      <label><input type="checkbox" data-k="arrow"> 方向矢印(画面外のとき端に表示)</label>
      <label><input type="checkbox" data-k="distHud"> 距離HUD</label>
      <button data-act="tp">フォーカス対象へ移動</button>
      <div id="fc-list"></div>
    </div>
    <div class="sec">
      <b>PvP bot [<span data-kl="pvp"></span>]</b>
      <label><input type="checkbox" data-k="pvp"> PvP bot 有効(Freecamは自動OFF)</label>
      <label><input type="checkbox" data-k="pvpBotOnly"> botだけ攻撃(名前で判定)</label>
      <label>bot判定の方法
        <select data-k="pvpBotMode"><option value="1">1: 名前の正規表現</option><option value="2">2: Tab一覧にいない人</option></select>
      </label>
      <label>(方法1)bot名の判定(正規表現)<input type="text" data-k="botRegex"></label>
      <label><input type="checkbox" data-k="tabAuto"> (方法2)Tab一覧を自動で開いて更新(一瞬だけ表示されます)</label>
      <label><input type="checkbox" data-k="pvpWalk"> 対象に向かって自動で歩く</label>
      <label><input type="checkbox" data-k="pvpWalkAlways"> 対象がいなくても前進する</label>
      <label><input type="checkbox" data-k="pvpJump"> 前が塞がれたら横に避けつつジャンプも併用</label>
      <label>対象なし時に1回転して探す間隔 <span data-v="pvpScan"></span>秒(0=しない)<input type="range" data-k="pvpScan" min="0" max="30" step="1"></label>
      <label><input type="checkbox" data-k="pvpAttack"> 範囲内で自動攻撃</label>
      <label>攻撃範囲 <span data-v="pvpReach"></span>m<input type="range" data-k="pvpReach" min="2" max="6" step="0.1"></label>
      <label>停止距離 <span data-v="pvpStop"></span>m<input type="range" data-k="pvpStop" min="1" max="4" step="0.1"></label>
      <label>攻撃CPS <span data-v="pvpCps"></span><input type="range" data-k="pvpCps" min="1" max="30" step="1"></label>
      <label>探索範囲 <span data-v="pvpSearch"></span>m<input type="range" data-k="pvpSearch" min="5" max="100" step="1"></label>
      <label>上下の追従幅 ±<span data-v="pvpPitch"></span>°<input type="range" data-k="pvpPitch" min="0" max="45" step="1"></label>
      <label>除外する名前(カンマ区切り・味方など)<input type="text" data-k="pvpIgnore" list="fc-names" placeholder="例: friend1,friend2"></label>
      <label><input type="checkbox" data-k="pvpPearl"> エンダーパール自動使用</label>
      <label>パールを使う距離 <span data-v="pvpPearlDist"></span>m以上<input type="range" data-k="pvpPearlDist" min="10" max="40" step="1"></label>
      <label>パールの間隔 <span data-v="pvpPearlCd"></span>秒<input type="range" data-k="pvpPearlCd" min="3" max="60" step="1"></label>
      <label>パールのスロット<select data-k="pvpPearlSlot">${SLOT_OPTS}</select> 武器のスロット<select data-k="pvpWeaponSlot">${SLOT_OPTS}</select></label>
      <label><input type="checkbox" data-k="pvpSlotOnTarget"> 新しい標的を殴る前に武器スロットを押す</label>
      <label><input type="checkbox" data-k="blockAware"> 周囲のブロックを探知して避ける/登る/穴を避ける</label>
      <label><input type="checkbox" data-k="pvpLos"> 壁越し(間にブロックがある時)は攻撃しない</label>
      <label><input type="checkbox" data-k="pvpSwim"> 敵が上にいる間Spaceを押す(下なら押さない・水中用)</label>
      <label><input type="checkbox" data-k="pvpOver"> 水中で前に壁/段差がある時は上から乗り越える</label>
      <label>「上」とみなす高さ差 <span data-v="pvpSwimMargin"></span>m<input type="range" data-k="pvpSwimMargin" min="0.2" max="2" step="0.1"></label>
      <label><input type="checkbox" data-k="pvpSwitch"> 同じ標的を一定時間倒せなければ別の標的に変える</label>
      <label>倒せない時間 <span data-v="pvpSwitchSec"></span>秒<input type="range" data-k="pvpSwitchSec" min="10" max="120" step="5"></label>
      <label><input type="checkbox" data-k="pvpReload"> 標的変更後も攻撃できない時はページを再読み込み</label>
      <label>攻撃できない時間 <span data-v="pvpReloadSec"></span>秒<input type="range" data-k="pvpReloadSec" min="10" max="120" step="5"></label>
      <label><input type="checkbox" data-k="autoRejoin"> 自動再接続: メニューに戻ったら「PvP」→「Quick Play」を押し、接続できたらAuto PvPをON</label>
      <label><input type="checkbox" data-k="rejoinAlways"> 　再読み込み直後だけでなく、メニューが出たら常に再接続する</label>
      <label><input type="checkbox" data-k="blockTest"> ブロック探知テスト表示(緑=空き / 赤=ブロック)</label>
      <button data-act="bt">ブロック探知テスト(コンソールに結果)</button>
      <div style="color:#999">名前指定が空欄なら探索範囲内の最寄りのbotを狙います</div>
    </div>
    <div class="sec">
      <b>距離警告</b>
      <label><input type="checkbox" data-k="warn"> 有効</label>
      <label>距離 <span data-v="warnDist"></span>m<input type="range" data-k="warnDist" min="5" max="30" step="1"></label>
      <label>対象プレイヤー名(空欄=全員)<input type="text" data-k="warnName" list="fc-names" placeholder="空欄で全員"></label>
      <label><input type="checkbox" data-k="warnSound"> 音を鳴らす</label>
    </div>
    <div class="sec">
      <b>移動</b>
      <label><input type="checkbox" data-k="autoW"> 常時W(自動前進) [<span data-kl="autoW"></span>]</label>
      <label><input type="checkbox" data-k="invMove"> インベントリ中も移動(InvMove)</label>
      <label><input type="checkbox" data-k="fakeLock"> ポインターロック偽装(フォーカスのない窓でもbot・視点を動かす)</label>
      <label><input type="checkbox" data-k="dash"> ダッシュモード(歩く間ダッシュキーを押す) [<span data-kl="dash"></span>]</label>
      <label>ダッシュキー
        <select data-k="dashKey"><option value="ControlLeft">Ctrl</option><option value="ShiftLeft">Shift</option></select>
      </label>
      <label>キー送信先
        <select data-k="keyTarget"><option value="document">document</option><option value="window">window</option><option value="canvas">canvas</option></select>
      </label>
    </div>`;

  const FMT = {
    ...HAND_FMT,
    tickMaxDt: (v) => (v > 0 ? v.toFixed(0) + 'ms' : '無制限'), tickTimerMs: (v) => (v > 0 ? v.toFixed(0) + 'ms' : '全部'),
    tickMul: (v) => (isFinite(v) ? v.toFixed(v >= 10 ? 0 : 1) : '1.0'), oreDist: (v) => v.toFixed(0), oreMax: (v) => v.toFixed(0),
    speed: (v) => v.toFixed(0), sens: (v) => v.toFixed(4), espDist: (v) => v.toFixed(0),
    warnDist: (v) => v.toFixed(0), lockSpeed: (v) => v.toFixed(1), autoDist: (v) => v.toFixed(0),
    pvpReach: (v) => v.toFixed(1), pvpStop: (v) => v.toFixed(1), pvpCps: (v) => v.toFixed(0),
    pvpSearch: (v) => v.toFixed(0), pvpPitch: (v) => v.toFixed(0),
    pvpSwimMargin: (v) => v.toFixed(1), pvpSwitchSec: (v) => v.toFixed(0), replaySec: (v) => v.toFixed(0), replayBack: (v) => v.toFixed(0), assistFov: (v) => v.toFixed(0), assistRange: (v) => v.toFixed(0), assistStrength: (v) => v.toFixed(2), assistMax: (v) => v.toFixed(1), assistPitch: (v) => v.toFixed(2), pvpReloadSec: (v) => v.toFixed(0), pvpScan: (v) => v.toFixed(0), pvpPearlDist: (v) => v.toFixed(0), pvpPearlCd: (v) => v.toFixed(0),
  };
  function syncPanel() {
    panel.querySelectorAll('[data-k]').forEach((i) => {
      const k = i.dataset.k;
      if (i.type === 'checkbox') i.checked = !!cfg[k]; else i.value = cfg[k];
      const v = panel.querySelector(`[data-v="${k}"]`);
      if (v && FMT[k]) v.textContent = FMT[k](Number(cfg[k]));
    });
  }
  function panelClick(e) {
    const t = e.target;
    const tab = t.closest && t.closest('[data-tab]');
    if (tab) {
      panel.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === tab));
      panel.querySelectorAll('[data-pg]').forEach((pg) => { pg.style.display = pg.dataset.pg === tab.dataset.tab ? 'block' : 'none'; });
      return;
    }
    const kb = t.closest && t.closest('[data-kc]');
    if (kb) { KC.wait = kb.dataset.kc; kcRefresh(); toast('割り当てたいキーを押してください(Esc=取消 / Backspace=未設定)'); return; }
    const nb = t.closest && t.closest('[data-name]');
    if (nb) { cfg.focusName = nb.dataset.name; S.autoName = null; save(); syncPanel(); return; }
    const a = t.closest && t.closest('[data-act]');
    const act = a && a.dataset.act;
    if (act === 'close') togglePanel(false);
    else if (act === 'toggle') (S.on ? disable() : enable());
    else if (act === 'tp') jumpToFocus();
    else if (act === 'rp-play') (RP.on ? rpStop() : rpStart());
    else if (act === 'rp-pause') { if (RP.on) RP.paused = !RP.paused; }
    else if (act === 'rp-save') rpSave();
    else if (act === 'rp-clear') { REC.frames.length = 0; REC.loaded = null; REC.objs.clear(); if (RP.on) rpStop(); toast('Replayの記録を消しました'); }
    else if (act === 'bt') { try { window.__fcBlockTest(); } catch (er) { log('blocktest error', er); } }
    else if (act === 'ore-learn') oreLearn();
    else if (act === 'ore-clear') { const n = OREN.includes(cfg.oreTarget) ? cfg.oreTarget : OREN[0]; ORE.sig[n] = []; oreFlat(); oreSave(); toast(n + ' の登録を消しました'); }
    else if (act === 'ore-clear-all') { for (const n of OREN) ORE.sig[n] = []; oreFlat(); oreSave(); toast('鉱石の登録をすべて消しました'); }
    else if (act === 'ore-mem-clear') { ORE.mem.clear(); ORE.lastBuild = 0; toast('記憶した鉱石を消しました'); }
    else if (act === 'ore-diag') { try { window.__fcOre(); toast('コンソールに出力しました'); } catch (er) { log('ore diag error', er); } }
    else if (act === 'kc-reset') { cfg.keys = {}; save(); KC.wait = null; kcRefresh(); toast('キー設定を初期値に戻しました'); }
  }
  function bindPanel() {
    panel.querySelectorAll('[data-k]').forEach((i) => {
      i.addEventListener('input', () => {
        const k = i.dataset.k;
        cfg[k] = i.type === 'checkbox' ? i.checked : ((i.type === 'range' || i.type === 'number') ? parseFloat(i.value) : i.value);
        if (k === 'focusName' || k === 'autoLimit' || k === 'autoDist' || k === 'pvpSearch' || k === 'pvpIgnore' || k === 'pvpBotOnly' || k === 'botRegex' || k === 'pvpBotMode') { S.autoName = null; TAB.want = true; TAB.unk.clear(); }
        if (k === 'pvp') { if (cfg.pvp && S.on) disable(); resetPvpState(); }
        if (k === 'keyTarget' || k === 'dashKey') releaseAllKeys();
        if (k === 'hand' || k === 'handSwing') hsReset();
        if (k === 'tickOn' || k === 'tickMul' || k === 'tickClock' || k === 'tickTimers' || k === 'tickMaxDt' || k === 'tickTimerMs' || k === 'tickDate' || k === 'tickAuto') { tkApply(); if (k === 'tickMul' && i.type === 'number') panel.querySelectorAll('input[type=range][data-k="tickMul"]').forEach((r) => { r.value = cfg.tickMul; }); }
        const v = panel.querySelector(`[data-v="${k}"]`);
        if (v && FMT[k]) v.textContent = FMT[k](Number(cfg[k]));
        save();
      });
    });
    for (const t of ['keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'click', 'wheel']) {
      panel.addEventListener(t, (e) => e.stopPropagation());
    }
    syncPanel();
  }
  function bindReplayPanel() {
    const pos = panel.querySelector('#fc-rp-pos'), sp = panel.querySelector('#fc-rp-speed'), fi = panel.querySelector('#fc-rp-file');
    pos.addEventListener('input', () => { if (RP.on) RP.pos = clamp(Number(pos.value) / 1000, 0, 1) * rpTotal(); });
    sp.addEventListener('input', () => { RP.speed = Number(sp.value) || 1; });
    fi.addEventListener('change', () => {
      const file = fi.files && fi.files[0];
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const j = JSON.parse(String(rd.result));
          if (!j || !Array.isArray(j.frames) || j.frames.length < 2) throw new Error('frames');
          REC.loaded = j.frames;
          toast(`Replayを読み込みました(${(j.frames[j.frames.length - 1].t / 1000).toFixed(0)}秒)`);
        } catch (er) { toast('Replayファイルを読み込めませんでした'); }
        fi.value = '';
      };
      rd.readAsText(file);
    });
  }
  function kcRefresh() {
    panel.querySelectorAll('[data-kl]').forEach((el) => { el.textContent = KN(K(el.dataset.kl)); });
    panel.querySelectorAll('[data-kc]').forEach((b) => {
      const id = b.dataset.kc;
      b.textContent = KC.wait === id ? '…キーを押す' : KN(K(id));
      b.classList.toggle('on', KC.wait === id);
    });
  }
  function bindKeyPanel() {
    const box = panel.querySelector('#fc-kc-list');
    for (const [id, label] of KEY_DEFS) {
      const row = document.createElement('div'); row.className = 'kr';
      const sp = document.createElement('span'); sp.textContent = label;
      const b = document.createElement('button'); b.dataset.kc = id;
      row.appendChild(sp); row.appendChild(b); box.appendChild(row);
    }
    kcRefresh();
  }
  function togglePanel(force) {
    const open = force === undefined ? panel.style.display !== 'block' : force;
    panel.style.display = open ? 'block' : 'none';
    if (open) { syncPanel(); try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} }
  }
  function refreshPanelInfo() {
    if (panel.style.display !== 'block') return;
    const st = panel.querySelector('#fc-status');
    if (st) st.textContent = S.on ? 'Freecam: ON' : 'Freecam: OFF';
    const rs = panel.querySelector('#fc-rp-st');
    if (rs) {
      const a = rpSrc(), sec = a.length > 1 ? (a[a.length - 1].t - a[0].t) / 1000 : 0;
      rs.textContent = RP.on ? `再生中 ${(RP.pos / 1000).toFixed(1)} / ${sec.toFixed(1)}秒` : (a.length > 1 ? `${REC.loaded ? '読み込んだ記録' : '記録中'}: ${sec.toFixed(0)}秒分` : '記録なし');
    }
    const ts = panel.querySelector('#fc-tk-st');
    if (ts) ts.textContent = (cfg.tickOn ? `ON  x${Number(cfg.tickMul).toFixed(1)}(時計 x${TK.k.toFixed(1)} / タイマー x${TK.kt.toFixed(1)}${TK.auto < 1 ? ' / 自動抑制中 x' + TK.auto.toFixed(2) : ''})` : 'OFF') + `\nゲームのrAF: ${TK.rafPs}回/秒  動いているsetInterval: ${TK.vi.size}個`;
    const os = panel.querySelector('#fc-ore-st');
    if (os) os.textContent = OREN.map((n) => `${n}: ${ORE.sig[n].length ? '登録' + ORE.sig[n].length + '種 / 検出 ' + (ORE.cnt[n] || 0) : '未登録'}`).join('\n') + (cfg.oreEsp ? `\n走査 ${ORE.ms.toFixed(1)}ms/フレーム` : '\n(ESPがOFF)') + (cfg.oreLock ? `\n記憶: ${ORE.mem.size}個(◇=今は見えない記憶分)` : '') + (cfg.oreHidden ? `\n壁の中: ${HID.status}` : '');
    const names = [...S.ents.keys()];
    const key = names.join('|');
    if (panel.__names === key) return;
    panel.__names = key;
    const dl = panel.querySelector('#fc-names'), list = panel.querySelector('#fc-list');
    dl.innerHTML = ''; list.innerHTML = '';
    for (const n of names) {
      const o = document.createElement('option'); o.value = n; dl.appendChild(o);
      const b = document.createElement('button'); b.textContent = n; b.dataset.name = n;
      list.appendChild(b);
    }
  }
  function toast(msg) {
    toastEl.textContent = msg; toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, 1400);
  }

  function mount() {
    const root = document.documentElement;
    root.appendChild(css); root.appendChild(hud); root.appendChild(tagLayer);
    root.appendChild(espCv); root.appendChild(warnEl); root.appendChild(distEl);
    root.appendChild(toastEl); root.appendChild(btEl); root.appendChild(panel);
    espCtx = espCv.getContext('2d');
    bindPanel();
    bindReplayPanel();
    bindKeyPanel();
    const fit = () => {
      const dpr = devicePixelRatio || 1;
      espCv.width = Math.round(innerWidth * dpr); espCv.height = Math.round(innerHeight * dpr);
    };
    fit(); addEventListener('resize', fit);
  }
  if (document.documentElement) mount();
  else document.addEventListener('DOMContentLoaded', mount, { once: true });

  // ===== ポインターロック偽装(フォーカスのない窓用) =====
  try {
    const d0 = Object.getOwnPropertyDescriptor(Document.prototype, 'pointerLockElement');
    if (d0 && d0.get) {
      Object.defineProperty(Document.prototype, 'pointerLockElement', {
        configurable: true, enumerable: d0.enumerable,
        get() {
          const r = d0.get.call(this);
          try {
            if (r || !cfg.fakeLock || this !== document || document.hasFocus()) return r;
            return getCanvas() || r;
          } catch (e) { return r; }
        },
      });
    }
  } catch (e) {}
  // フォーカスのない窓でゲームメニューが開かないようにする
  document.addEventListener('pointerlockchange', (e) => {
    if (cfg.fakeLock && !document.hasFocus()) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('blur', (e) => {
    if (cfg.fakeLock && e.target === window) e.stopImmediatePropagation();
  }, true);

  // ===== キー割り当ての受け付け(最初に登録するので、パネル内でもゲームより先に受け取る) =====
  window.addEventListener('keydown', (e) => {
    if (!KC.wait || e.__fc) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const id = KC.wait;
    let code = e.code;
    if (code === 'Escape') { KC.wait = null; kcRefresh(); toast('キャンセルしました'); return; }
    if (code === 'Backspace' || code === 'Delete') code = '';
    else if (MOVE_KEYS.has(code) || code === 'Tab' || code === 'Enter') { toast('そのキーは移動/ゲーム操作で使うので割り当てできません'); return; }
    const next = { ...(cfg.keys || {}) };
    let taken = '';
    if (code) for (const d of KEY_DEFS) if (d[0] !== id && K(d[0]) === code) { next[d[0]] = ''; taken = d[1]; }
    next[id] = code;
    cfg.keys = next; save(); KC.wait = null; kcRefresh();
    const def = KEY_DEFS.find((d) => d[0] === id);
    toast(`${def ? def[1] : id} = ${KN(code)}` + (taken ? `(「${taken}」の割り当てを解除)` : ''));
  }, true);

  // ===== 入力 =====
  const inPanel = (e) => panel.contains(e.target);
  for (const t of ['keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'click', 'pointerdown', 'pointerup', 'contextmenu', 'wheel']) {
    window.addEventListener(t, (e) => {
      if (!inPanel(e)) return;
      if (t === 'click') panelClick(e);
      e.stopImmediatePropagation();
    }, true);
  }

  // ===== InvMove(インベントリを開いたままでも移動) =====
  const IM_KEYS = {
    KeyW: { code: 'KeyW', key: 'w', kc: 87 }, KeyA: { code: 'KeyA', key: 'a', kc: 65 },
    KeyS: { code: 'KeyS', key: 's', kc: 83 }, KeyD: { code: 'KeyD', key: 'd', kc: 68 },
    Space: { code: 'Space', key: ' ', kc: 32 },
    ShiftLeft: { code: 'ShiftLeft', key: 'Shift', kc: 16 },
    ControlLeft: { code: 'ControlLeft', key: 'Control', kc: 17 },
  };
  const IM = { open: false, last: 0, real: Object.create(null), sent: Object.create(null) };
  const imTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  window.addEventListener('keydown', (e) => {
    if (e.__fc || !IM_KEYS[e.code] || imTyping(e.target)) return;
    IM.real[e.code] = true;
  }, true);
  window.addEventListener('keyup', (e) => {
    if (e.__fc || !IM_KEYS[e.code]) return;
    IM.real[e.code] = false;
  }, true);
  window.addEventListener('blur', () => { for (const c in IM.real) IM.real[c] = false; });

  function invOpen() {
    if (document.pointerLockElement) return false;
    const w = document.querySelector('[data-mbh-invwin]');
    if (w && w.getClientRects().length) return true;
    for (const p of document.querySelectorAll('p')) {
      if (p.textContent.trim() === 'Inventory' && p.getClientRects().length) return true;
    }
    return false;
  }
  function imStep(now) {
    if (now - IM.last > 200) { IM.last = now; IM.open = invOpen(); }
    const ok = cfg.invMove && IM.open && !S.on && panel.style.display !== 'block' && !imTyping(document.activeElement);
    for (const c in IM_KEYS) {
      const h = IM.sent[c] || (IM.sent[c] = { down: false, last: 0 });
      holdKey(h, !!(ok && IM.real[c]), now, IM_KEYS[c]);
    }
  }

  const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight']);
  const isTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

  window.addEventListener('keydown', (e) => {
    if (e.__fc) return;                        // 自分が送った合成キーは素通し
    if (!e.repeat && !isTyping(e.target)) {
      if (isK(e, 'freecam')) { e.preventDefault(); e.stopImmediatePropagation(); S.on ? disable() : enable(); return; }
      if (isK(e, 'panel')) { e.preventDefault(); e.stopImmediatePropagation(); togglePanel(); return; }
      if (isK(e, 'pvp')) { e.preventDefault(); e.stopImmediatePropagation(); setPvp(!cfg.pvp); return; }
      if (isK(e, 'dash')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.dash = !cfg.dash; save(); syncPanel();
        toast('ダッシュモード ' + (cfg.dash ? 'ON' : 'OFF'));
        return;
      }
      if (isK(e, 'lock')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.lockOn = !cfg.lockOn; save(); syncPanel();
        S.autoName = null;
        const named = (cfg.focusName || '').trim();
        toast('ロックオン ' + (cfg.lockOn ? 'ON' : 'OFF') +
          (cfg.lockOn ? (named ? (getFocus() ? '' : '(対象が未検出)') : '(最寄りを自動ロック)') : ''));
        S.aim.last = null;
        return;
      }
      if (isK(e, 'reload')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.pvpReload = !cfg.pvpReload; if (!cfg.pvpReload) RL.armed = false; save(); syncPanel();
        toast('自動再読み込み ' + (cfg.pvpReload ? 'ON' : 'OFF'));
        return;
      }
      if (isK(e, 'tick')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.tickOn = !cfg.tickOn; tkApply(); save(); syncPanel();
        toast('tick速度 ' + (cfg.tickOn ? 'ON x' + Number(cfg.tickMul).toFixed(1) : 'OFF'));
        return;
      }
      if (isK(e, 'ore')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.oreEsp = !cfg.oreEsp; save(); syncPanel();
        toast('鉱石ESP ' + (cfg.oreEsp ? 'ON' : 'OFF') + (cfg.oreEsp && !ORE.flat.length ? '(まだ鉱石を登録していません: 鉱石を見て ' + KN(K('oreLearn')) + ')' : ''));
        return;
      }
      if (isK(e, 'oreLearn')) { e.preventDefault(); e.stopImmediatePropagation(); oreLearn(); return; }
      if (isK(e, 'hand')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.hand = !cfg.hand; hsReset(); save(); syncPanel();
        toast('手モーション ' + (cfg.hand ? 'ON' : 'OFF'));
        return;
      }
      if (isK(e, 'handSwing')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.handSwing = !cfg.handSwing; hsReset(); save(); syncPanel();
        toast('手のスイング ' + (cfg.handSwing ? '本家式' : '元のゲーム'));
        return;
      }
      if (isK(e, 'replay')) { e.preventDefault(); e.stopImmediatePropagation(); RP.on ? rpStop() : rpStart(); return; }
      if (RP.on && (isK(e, 'rpPause') || isK(e, 'rpBack') || isK(e, 'rpFwd') || isK(e, 'rpSlow') || isK(e, 'rpFast'))) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (isK(e, 'rpPause')) { RP.paused = !RP.paused; toast(RP.paused ? 'Replay 一時停止' : 'Replay 再開'); }
        else if (isK(e, 'rpBack')) RP.pos = Math.max(0, RP.pos - 5000);
        else if (isK(e, 'rpFwd')) RP.pos = Math.min(rpTotal(), RP.pos + 5000);
        else { const sp = [0.25, 0.5, 1, 2, 4]; let i = sp.indexOf(RP.speed); if (i < 0) i = 2; i = clamp(i + (isK(e, 'rpFast') ? 1 : -1), 0, sp.length - 1); RP.speed = sp[i]; toast('Replay 速度 x' + RP.speed); }
        return;
      }
      if (isK(e, 'assist')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.assist = !cfg.assist; save(); syncPanel();
        toast('AimAssist ' + (cfg.assist ? 'ON' : 'OFF') + (cfg.assist && (S.on || cfg.pvp || cfg.lockOn) ? '(Freecam/PvP/ロックオン中は動きません)' : ''));
        return;
      }
      if (isK(e, 'autoW')) {
        e.preventDefault(); e.stopImmediatePropagation();
        cfg.autoW = !cfg.autoW; save(); syncPanel();
        toast('常時W ' + (cfg.autoW ? 'ON' : 'OFF'));
        return;
      }
    }
    if (!S.on) return;
    if (MOVE_KEYS.has(e.code)) { S.keys[e.code] = true; e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  window.addEventListener('keyup', (e) => {
    if (e.__fc) return;
    if (!S.on) return;
    if (MOVE_KEYS.has(e.code)) { S.keys[e.code] = false; e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  window.addEventListener('mousemove', (e) => {
    if (e.__fc) return;                       // 自分が送った合成イベントは素通し
    if (!S.on || !document.pointerLockElement) return;
    e.stopImmediatePropagation();
    if (cfg.lockOn && getFocus()) return;
    S.yaw -= e.movementX * cfg.sens;
    S.pitch = clamp(S.pitch - e.movementY * cfg.sens, -1.55, 1.55);
  }, true);

  for (const type of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'contextmenu']) {
    window.addEventListener(type, (e) => {
      if (e.__fc) return;                     // PvP botの合成クリックは素通し
      if (!S.on || !document.pointerLockElement) return;
      e.stopImmediatePropagation();
      if (type === 'contextmenu') e.preventDefault();
    }, true);
  }

  window.addEventListener('wheel', (e) => {
    if (!S.on) return;
    cfg.speed = clamp(cfg.speed * (e.deltaY < 0 ? cfg.wheelStep : 1 / cfg.wheelStep), 1, 100);
    save();
    e.stopImmediatePropagation(); e.preventDefault();
  }, { capture: true, passive: false });

  // ===== 描画: タグ =====
  function updateTags() {
    const show = S.on && cfg.fixTags && !(cfg.esp && cfg.espName) && !(RP.on && cfg.replayModels);
    tagLayer.style.display = show ? 'block' : 'none';
    const cam = curCam();
    if (!show || !cam) return;
    const V = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements, ce = cam.matrixWorld.elements;
    const alive = new Set();
    for (const ent of S.ents.values()) {
      const m = ent.obj.matrixWorld.elements;
      const s = toScreen([m[12], m[13] + ent.h, m[14]], V, P);
      let el = tagEls.get(ent.name);
      if (!s) { if (el) el.style.display = 'none'; continue; }
      if (!el) {
        el = document.createElement('div');
        el.style.cssText = 'position:absolute;left:0;top:0;white-space:nowrap;will-change:transform;';
        tagLayer.appendChild(el); tagEls.set(ent.name, el);
      }
      if (el.__html !== ent.html) { el.innerHTML = ent.html; el.__html = ent.html; }
      const d = Math.max(0.5, Math.hypot(m[12] - ce[12], m[13] + ent.h - ce[13], m[14] - ce[14]));
      const fs = clamp(ent.fs0 * ent.d0 / d, 8, 28);
      el.style.display = 'block';
      el.style.fontSize = fs + 'px';
      el.style.transform = `translate(-50%, -50%) translate(${s.x}px, ${s.y}px)`;
      alive.add(ent.name);
    }
    for (const [n, el] of tagEls) if (!alive.has(n)) el.style.display = 'none';
  }

  // ===== 描画: ESPキャンバス(ボックス / 体力バー / 方向矢印) =====
  function drawCanvas() {
    if (!espCtx) return;
    const ctx = espCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, espCv.width, espCv.height);
    if (!cfg.esp && !cfg.arrow && !cfg.blockTest && !RP.on && !cfg.oreEsp) return;
    const cam = curCam() || S.main;
    if (!cam) return;
    const dpr = devicePixelRatio || 1;
    ctx.scale(dpr, dpr);
    if (cfg.esp && !RP.on) drawBoxes(ctx, cam);
    if (cfg.arrow && !RP.on) drawArrow(ctx, cam);
    if (RP.on) drawReplay(ctx, cam);
    if (cfg.blockTest) drawProbes(ctx, cam);
    if (cfg.oreEsp) drawOres(ctx, cam);
  }

  function drawHpBar(ctx, ent, cx, y, now) {
    const hp = S.hp.get(ent.name);
    if (!hp) return;
    const age = (now - hp.t) / 1000;
    if (age > 180) return;
    const w = 56, h = 6, frac = clamp(hp.hearts / hp.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = age > 8 ? 0.55 : 1;
    ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(cx - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = frac > 0.6 ? '#35d44a' : frac > 0.3 ? '#e6c229' : '#e23b3b';
    ctx.fillRect(cx - w / 2, y, w * frac, h);
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)';
    const txt = `♥${hp.hearts.toFixed(1)}/${hp.max}${age > 8 ? '?' : ''}`;
    ctx.strokeText(txt, cx, y - 3); ctx.fillStyle = '#fff'; ctx.fillText(txt, cx, y - 3);
    ctx.restore();
  }

  function drawBoxes(ctx, cam) {
    const V = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements, ce = cam.matrixWorld.elements;
    const focus = getFocus();
    const now = performance.now();
    ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    for (const ent of S.ents.values()) {
      const m = ent.obj.matrixWorld.elements;
      const x = m[12], y = m[13], z = m[14];
      const dist = Math.hypot(x - ce[12], y - ce[13], z - ce[14]);
      if (dist > cfg.espDist) continue;
      let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, n = 0;
      for (const dx of [-BOX_W / 2, BOX_W / 2]) for (const dy of [0, BOX_H]) for (const dz of [-BOX_W / 2, BOX_W / 2]) {
        const s = toScreen([x + dx, y + dy, z + dz], V, P);
        if (!s) continue;
        n++; minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
      }
      if (!n) continue;
      const isF = focus === ent;
      ctx.lineWidth = isF ? 3 : 1.5;
      ctx.strokeStyle = isF ? '#ff3b3b' : '#37e6ff';
      if (cfg.espBox) ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
      if (cfg.espTracer) {
        ctx.beginPath(); ctx.moveTo(innerWidth / 2, innerHeight); ctx.lineTo((minX + maxX) / 2, maxY); ctx.stroke();
      }
      if (cfg.espName) {
        ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
        const txt = `${ent.name}  ${dist | 0}m`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(txt, (minX + maxX) / 2, minY - 5);
        ctx.fillStyle = isF ? '#ff7070' : '#fff'; ctx.fillText(txt, (minX + maxX) / 2, minY - 5);
      }
      if (cfg.espHp) drawHpBar(ctx, ent, (minX + maxX) / 2, minY - (cfg.espName ? 28 : 14), now);
    }
  }

  function drawArrow(ctx, cam) {
    const f = getFocus();
    if (!f) return;
    const V = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements;
    const m = f.obj.matrixWorld.elements;
    const px = m[12], py = m[13] + 1.0, pz = m[14];
    const W = innerWidth, H = innerHeight, mg = 44;
    const s = toScreen([px, py, pz], V, P);
    if (s && s.x > mg && s.x < W - mg && s.y > mg && s.y < H - mg) return;   // 画面内なら不要
    const vx = V[0] * px + V[4] * py + V[8] * pz + V[12];
    const vy = V[1] * px + V[5] * py + V[9] * pz + V[13];
    let dx = vx, dy = -vy;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) { dx = 0; dy = 1; } else { dx /= len; dy /= len; }
    const cx = W / 2, cy = H / 2, rx = cx - mg, ry = cy - mg;
    const t = Math.min(rx / (Math.abs(dx) || 1e-6), ry / (Math.abs(dy) || 1e-6));
    const ax = cx + dx * t, ay = cy + dy * t;
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#ffb020'; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    const rp = realPos();
    const d = rp ? Math.hypot(px - rp[0], py - rp[1], pz - rp[2]) : 0;
    const txt = `${f.name}  ${d.toFixed(0)}m`;
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)';
    ctx.strokeText(txt, ax - dx * 38, ay - dy * 22 + 4);
    ctx.fillStyle = '#ffd27a'; ctx.fillText(txt, ax - dx * 38, ay - dy * 22 + 4);
  }

  // ===== 距離警告 / 距離HUD =====
  let ac = null;
  function beep() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square'; o.frequency.value = 880; g.gain.value = 0.05;
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + 0.15);
    } catch (e) {}
  }
  function warnStep(now) {
    if (!cfg.warn) { warnEl.style.display = 'none'; return; }
    const e = realPos();                       // ゲーム本来のカメラ位置から測る
    if (!e) return;
    const q = (cfg.warnName || '').trim().toLowerCase();
    let near = null, nd = 1e9;
    for (const ent of S.ents.values()) {
      if (q && !ent.name.toLowerCase().includes(q)) continue;
      const m = ent.obj.matrixWorld.elements;
      const d = Math.hypot(m[12] - e[0], m[13] + 0.9 - e[1], m[14] - e[2]);
      if (d < nd) { nd = d; near = ent; }
    }
    if (near && nd <= cfg.warnDist) {
      warnEl.textContent = `⚠ ${near.name} が ${nd.toFixed(1)}m まで接近`;
      warnEl.style.display = 'block';
      if (cfg.warnSound && now - S.lastBeep > 1500) { S.lastBeep = now; beep(); }
    } else {
      warnEl.style.display = 'none';
    }
  }
  function distStep() {
    if (!cfg.distHud) { distEl.style.display = 'none'; return; }
    const e = realPos(), f = getFocus();
    if (!e) return;
    if (!f) {
      const named = (cfg.focusName || '').trim();
      const lim = cfg.pvp ? cfg.pvpSearch : (cfg.autoLimit ? cfg.autoDist : 0);
      distEl.textContent = named ? `${named}: 未検出` : (lim ? `${lim}m以内に対象なし` : '対象なし');
    } else {
      const m = f.obj.matrixWorld.elements;
      const d = Math.hypot(m[12] - e[0], m[13] + 0.9 - e[1], m[14] - e[2]);
      const dy = m[13] - (e[1] - EYE_H);
      distEl.textContent = `${f.name}  ${d.toFixed(1)}m  (高さ ${dy >= 0 ? '+' : ''}${dy.toFixed(1)})`;
    }
    distEl.style.display = 'block';
  }

  // ===== ロックオン(通常時): 実際の視点を動かす =====
  // 合成mousemoveを送り、動いた量から感度を学習して補正する
  function learn(ax, delta, sent) {
    if (Math.abs(sent) < 4) return;
    const r = delta / sent, sg = Math.sign(ax.g);
    if (r * sg > 0) { ax.g = sg * clamp(Math.abs(ax.g) * 0.8 + Math.abs(r) * 0.2, 0.0004, 0.02); ax.bad = 0; }
    else if (++ax.bad > 15) { ax.g = -ax.g; ax.bad = 0; }
  }
  function sendMouse(lockEl, mx, my) {
    const ev = new MouseEvent('mousemove', {
      bubbles: true, cancelable: true, view: window, movementX: mx, movementY: my,
    });
    ev.__fc = true;
    lockEl.dispatchEvent(ev);
  }
  function aimStep() {
    const A = S.aim;
    const cam = S.main, e = cam && cam.__fcLast, f = getFocus(), lockEl = document.pointerLockElement;
    if (!e || !f || !lockEl) { A.last = null; A.ey = 9; A.ep = 9; return; }
    const yaw = Math.atan2(e[8], e[10]), pitch = Math.asin(clamp(-e[9], -1, 1));
    if (A.last) {
      learn(A.x, wrapPi(yaw - A.last.yaw), A.sx);
      learn(A.y, pitch - A.last.pitch, A.sy);
    }
    const t = aimAngles([e[12], e[13], e[14]], f);
    // PvP中は上下を相手の高さに合わせすぎない(水平を基準に少しだけ追従)
    if (cfg.pvp) {
      // 遠くは水平気味に、近い敵(7m未満)は上下にいても当てられるよう大きく追従
      const mm = f.obj.matrixWorld.elements, hd = Math.hypot(mm[12] - e[12], mm[14] - e[14]);
      const lim = (hd < 7 ? Math.max(cfg.pvpPitch, 75) : cfg.pvpPitch) * Math.PI / 180;
      t.pitch = clamp(t.pitch, -lim, lim);
    }
    if (cfg.pvp && S.pitchBias) t.pitch += S.pitchBias;          // エンダーパールの放物線ぶん上を向く
    // 回避中は目標の向きを横にずらす(前がふさがれた時に一度横を向く)
    if (cfg.pvp && S.aimOff) t.yaw += S.aimOff;
    const ey = wrapPi(t.yaw - yaw), ep = t.pitch - pitch;
    A.ey = Math.abs(ey); A.ep = Math.abs(ep);
    const GAIN = 0.35 * cfg.lockSpeed, MAX = 60 * cfg.lockSpeed;
    A.sx = Math.abs(ey) < 0.003 ? 0 : Math.round(clamp(ey * GAIN / A.x.g, -MAX, MAX));
    A.sy = Math.abs(ep) < 0.003 ? 0 : Math.round(clamp(ep * GAIN / A.y.g, -MAX, MAX));
    A.last = { yaw, pitch };
    if (A.sx || A.sy) sendMouse(lockEl, A.sx, A.sy);
  }

  // ===== Replay: 周りのプレイヤーの動きを記録して、あとからFreecamで見返す =====
  // 記録: 20回/秒で「自分の視点」と「見えているプレイヤーの位置・向き」を保存(直近N秒だけ保持)
  // 再生: Freecamに入り、記録した人たちをオレンジの枠と軌跡で描画(本物のモデルは動かさない)
  const REC = { frames: [], last: 0, loaded: null, objs: new Map() };   // objs: 名前 → 記録中に見た実物のモデル(退出後の再利用用)
  const RP = { on: false, pos: 0, paused: false, speed: 1, auto: false, view: null, uiAt: 0 };
  const r2 = (v) => Math.round(v * 100) / 100;
  function recordStep(now) {
    if (!cfg.replayRec || RP.on || now - REC.last < 50) return;
    const M = S.on ? S.real : (S.main && S.main.__fcLast);
    if (!M) return;
    REC.last = now;
    const ents = [];
    for (const en of S.ents.values()) {
      if (en.obj.visible === false) continue;
      const m = en.obj.matrixWorld.elements;
      ents.push([en.name, r2(m[12]), r2(m[13]), r2(m[14]), Math.round(Math.atan2(m[8], m[10]) * 1000) / 1000]);
      REC.objs.set(en.name, { o: en.obj, t: now });
    }
    REC.frames.push({ t: now, s: [r2(M[12]), r2(M[13]), r2(M[14]), Math.round(Math.atan2(M[8], M[10]) * 1000) / 1000, Math.round(Math.asin(clamp(-M[9], -1, 1)) * 1000) / 1000], e: ents });
    const cut = now - cfg.replaySec * 1000;
    let k = 0; while (k < REC.frames.length && REC.frames[k].t < cut) k++;
    if (k) REC.frames.splice(0, k);
    for (const [n, v] of REC.objs) if (v.t < cut) REC.objs.delete(n);
  }
  const rpSrc = () => REC.loaded || REC.frames;
  const rpTotal = () => { const a = RP.src || rpSrc(); return a.length > 1 ? a[a.length - 1].t - a[0].t : 0; };
  function frameMap(fr) {
    if (!fr.m) { fr.m = new Map(); for (const e of fr.e) fr.m.set(e[0], e); }
    return fr.m;
  }
  function rpIdx(a, t) {                                              // a[i].t-base <= t < a[i+1].t-base
    const base = a[0].t; let lo = 0, hi = a.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (a[mid].t - base <= t) lo = mid; else hi = mid - 1; }
    return lo;
  }
  function rpSample() {
    const a = RP.src, base = a[0].t, t = RP.pos;
    const i = rpIdx(a, t), A = a[i], B = a[Math.min(i + 1, a.length - 1)];
    const span = B.t - A.t, u = span > 0 ? clamp((t - (A.t - base)) / span, 0, 1) : 0;
    const L = (x, y) => x + (y - x) * u;
    const s = [L(A.s[0], B.s[0]), L(A.s[1], B.s[1]), L(A.s[2], B.s[2]), A.s[3] + wrapPi(B.s[3] - A.s[3]) * u, L(A.s[4], B.s[4])];
    const bm = frameMap(B), ents = [];
    for (const ea of A.e) {
      const eb = bm.get(ea[0]);
      const x = eb ? L(ea[1], eb[1]) : ea[1], y = eb ? L(ea[2], eb[2]) : ea[2], z = eb ? L(ea[3], eb[3]) : ea[3];
      const yaw = eb ? ea[4] + wrapPi(eb[4] - ea[4]) * u : ea[4];
      const trail = [];                                               // 直近3秒の軌跡
      for (let j = i; j >= 0 && a[j].t - base >= t - 3000; j -= 2) { const p = frameMap(a[j]).get(ea[0]); if (p) trail.push([p[1], p[2], p[3]]); }
      ents.push({ name: ea[0], x, y, z, yaw, trail });
    }
    RP.view = { s, ents };
  }
  function rpStart() {
    const a = rpSrc();
    if (a.length < 2) { toast('Replayの記録がまだありません(記録ONで少し遊んでから)'); return; }
    RP.src = a;
    const total = a[a.length - 1].t - a[0].t;
    RP.pos = REC.loaded ? 0 : Math.max(0, total - cfg.replayBack * 1000);
    RP.paused = false; RP.auto = !S.on;
    if (!S.on) enable();
    if (!S.on) { toast('Freecamを開始できませんでした(カメラ未捕獲)'); return; }
    RP.on = true;
    rpSample();
    const s = RP.view.s; S.pos = [s[0], s[1], s[2]]; S.yaw = s[3]; S.pitch = s[4];   // 録画した人の位置から始める
    toast('Replay 再生開始');
  }
  function rpStop() {
    RP.on = false; RP.view = null;
    rpModelsClear();
    if (RP.auto && S.on) disable();
    RP.auto = false;
    toast('Replay 停止');
  }
  function rpStep(now, dt) {
    if (!RP.on) return;
    if (!S.on) { RP.on = false; RP.view = null; rpModelsClear(); return; }   // Freecamを自分で切った → 再生終了
    const total = rpTotal();
    if (!RP.paused) {
      RP.pos += dt * 1000 * RP.speed;
      if (RP.pos >= total) { if (cfg.replayLoop) RP.pos = 0; else { RP.pos = total; RP.paused = true; } }
    }
    rpSample();
    if (cfg.replayFollow === 'self' && RP.view) { const s = RP.view.s; S.pos = [s[0], s[1], s[2]]; S.yaw = s[3]; S.pitch = s[4]; }
    if (panel.style.display === 'block' && now - RP.uiAt > 200) {
      RP.uiAt = now;
      const sl = panel.querySelector('#fc-rp-pos');
      if (sl && document.activeElement !== sl && total > 0) sl.value = String(Math.round(RP.pos / total * 1000));
    }
  }
  function rpSave() {
    const a = rpSrc();
    if (a.length < 2) { toast('保存できる記録がありません'); return; }
    const base = a[0].t;
    const data = JSON.stringify({ v: 1, frames: a.map((f) => ({ t: Math.round(f.t - base), s: f.s, e: f.e })) });
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const el = document.createElement('a');
    const d = new Date(), z2 = (n) => String(n).padStart(2, '0');
    el.href = url; el.download = `mb-replay-${d.getFullYear()}${z2(d.getMonth() + 1)}${z2(d.getDate())}-${z2(d.getHours())}${z2(d.getMinutes())}${z2(d.getSeconds())}.json`;
    document.body.appendChild(el); el.click(); el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast(`Replayを保存しました(${((a[a.length - 1].t - base) / 1000).toFixed(0)}秒)`);
  }
  // ===== Replay: 実際のモデル(スキン付き)を、記録した位置に動かして見せる =====
  //  ・今もそこに居る人: ゲームが持っているその人のモデル(Object3D)を、描画の直前に記録位置へ動かす → 描画後に元の位置へ戻す(ゲーム側の状態は壊さない)
  //  ・退出した人: 記録中に取っておいたモデルを一時的にシーンへ戻して使う(ゴースト)
  //  ・どちらも無い人: 従来のオレンジの枠
  const RPM = { saved: new Map(), ghosts: new Set(), names: new Set(), self: false, pend: false };
  function rpPlace(obj, x, y, z, yaw) {
    if (!RPM.saved.has(obj)) {
      const p = obj.position, q = obj.quaternion;
      RPM.saved.set(obj, [p.x, p.y, p.z, q.x, q.y, q.z, q.w, obj.visible]);
    }
    let px = x, py = y, pz = z;
    const par = obj.parent;
    if (par && par.type !== 'Scene') {                                 // 親が原点にいない場合はローカル座標へ直す
      const pm = par.matrixWorld.elements;
      if (pm[12] || pm[13] || pm[14] || pm[0] !== 1 || pm[5] !== 1 || pm[10] !== 1) {
        const I = invAffine(pm);
        if (I) { const l = toLocal(I, [x, y, z]); px = l[0]; py = l[1]; pz = l[2]; }
      }
    }
    obj.position.set(px, py, pz);
    obj.quaternion.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
    obj.visible = true;
    obj.updateMatrix();
    obj.updateMatrixWorld(true);
  }
  function rpModelsRestoreProps() {
    for (const [o, v] of RPM.saved) { o.position.set(v[0], v[1], v[2]); o.quaternion.set(v[3], v[4], v[5], v[6]); o.visible = v[7]; }
    RPM.saved.clear();
  }
  function rpModelsClear() {
    rpModelsRestoreProps();
    for (const g of RPM.ghosts) { try { if (g.parent) g.parent.remove(g); } catch (e) {} }
    RPM.ghosts.clear(); RPM.names.clear(); RPM.self = false;
  }
  function rpModels() {
    if (!RP.on || !RP.view || !cfg.replayModels) { if (RPM.saved.size || RPM.ghosts.size) rpModelsClear(); return; }
    const sc = getScene();
    const liveObjs = new Map();
    for (const en of S.ents.values()) liveObjs.set(en.obj, en.name);
    const used = new Set();
    RPM.names.clear(); RPM.self = false;
    for (const e of RP.view.ents) {
      let obj = null;
      const en = S.ents.get(e.name);
      if (en && en.obj.parent && en.obj !== S.self) obj = en.obj;
      else {
        const rec = REC.objs.get(e.name);
        if (rec && rec.o && rec.o !== S.self) {
          const who = liveObjs.get(rec.o);
          if (!who || who === e.name) {
            obj = rec.o;
            if (!obj.parent && sc) { obj.__fcGhost = true; sc.add(obj); RPM.ghosts.add(obj); }
          }
        }
      }
      if (!obj || used.has(obj)) continue;
      used.add(obj);
      rpPlace(obj, e.x, e.y, e.z, e.yaw);
      RPM.names.add(e.name);
    }
    if (S.self && cfg.showSelf) {                                      // 録画者(自分)のモデル
      const s = RP.view.s;
      if (cfg.replayFollow === 'self') rpPlace(S.self, s[0], s[1] - EYE_H - 500, s[2], s[3]);   // 一人称は頭がカメラに被るので足元の下へ退避
      else { rpPlace(S.self, s[0], s[1] - EYE_H, s[2], s[3]); RPM.self = true; }
    }
    if (!RPM.pend) { RPM.pend = true; queueMicrotask(() => { RPM.pend = false; rpModelsRestoreProps(); }); }
  }
  // 再生中の描画: 録画した人たち=オレンジの枠+軌跡+向き、録画者=緑の枠(モデルがある人は枠なし)
  function drawReplay(ctx, cam) {
    if (!RP.view) return;
    const V = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements, ce = cam.matrixWorld.elements;
    const box = (x, y, z, color, label, yaw, trail, noBox) => {
      let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, n = 0;
      for (const dx of [-BOX_W / 2, BOX_W / 2]) for (const dy of [0, BOX_H]) for (const dz of [-BOX_W / 2, BOX_W / 2]) {
        const s = toScreen([x + dx, y + dy, z + dz], V, P);
        if (!s) continue;
        n++; minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
      }
      if (trail && trail.length > 1) {                                // 軌跡(足元)
        ctx.strokeStyle = color; ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.beginPath();
        let st = false;
        for (const p of trail) { const q = toScreen([p[0], p[1] + 0.05, p[2]], V, P); if (!q) { st = false; continue; } if (!st) { ctx.moveTo(q.x, q.y); st = true; } else ctx.lineTo(q.x, q.y); }
        ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (!n) return;
      ctx.lineWidth = 2; ctx.strokeStyle = color; if (!noBox) ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
      const a = toScreen([x, y + 1.4, z], V, P), b = toScreen([x - Math.sin(yaw) * 1.2, y + 1.4, z - Math.cos(yaw) * 1.2], V, P);
      if (!noBox && a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }   // 向き
      const cx = (minX + maxX) / 2, d = Math.hypot(x - ce[12], y - ce[13], z - ce[14]);
      ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
      const txt = `${label}  ${d | 0}m`;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(txt, cx, minY - 5);
      ctx.fillStyle = color; ctx.fillText(txt, cx, minY - 5);
    };
    ctx.save();
    for (const e of RP.view.ents) box(e.x, e.y, e.z, '#ffb347', e.name, e.yaw, e.trail, RPM.names.has(e.name) && !cfg.replayBox);
    if (cfg.replayFollow !== 'self') { const s = RP.view.s; box(s[0], s[1] - EYE_H, s[2], '#5dff7a', '録画者', s[3], null, RPM.self && !cfg.replayBox); }
    ctx.restore();
  }

  // ===== 鉱石ESP(学習式): diamond_ore / inferinum_ore / emerald_ore =====
  // ブロックの種類名はゲーム内部から直接は取れないので、「そのブロックの見た目(テクスチャ上の位置)」を覚えて探す。
  //  1) 鉱石を画面の真ん中で見て、登録キー(初期 I)か設定の「登録」ボタン → 見ている面のテクスチャを「署名」として保存
  //  2) 近くの地形メッシュを少しずつ走査して、同じ署名の面を持つブロックを探し、壁越しに枠で表示
  // ※ 岩に完全に埋まっていて外から見える面が無い鉱石は、地形モデルにそもそも存在しないので見つかりません
  const ORE_LS = 'mb-freecam-ore';
  const OREN = ORE_LIST;
  const ORE_COL = { diamond_ore: '#37e6ff', gold_ore: '#ffd23d', iron_ore: '#e6b896', emerald_ore: '#3dff6b', redstone_ore: '#ff3b3b', lapis_lazuli_ore: '#4d7dff', quartz: '#f4f4f4', inferinum_ore: '#ff7a2f' };
  const ORE_SHORT = { diamond_ore: 'diamond', gold_ore: 'gold', iron_ore: 'iron', emerald_ore: 'emerald', redstone_ore: 'redstone', lapis_lazuli_ore: 'lapis', quartz: 'quartz', inferinum_ore: 'inferinum' };
  const HID = { gen: 1, status: '未調査', lay: null, ids: {}, lut: null, map: null, cache: new WeakMap(), arr: new WeakMap(), lastTry: 0, lastIds: 0, logged: false };
  const ORE = { sig: Object.fromEntries(OREN.map((n) => [n, []])), flat: [], gen: 1, cache: new WeakMap(), found: [], cnt: {}, rr: 0, order: [], listRef: null, lastBuild: 0, ms: 0, dc: 0, mem: new Map(), wk: null };
  try {
    const j = JSON.parse(localStorage.getItem(ORE_LS) || '{}');
    for (const n of OREN) if (Array.isArray(j[n])) ORE.sig[n] = j[n].filter((x) => x && (x.k === 't' || x.k === 'i') && Array.isArray(x.v));
  } catch (e) {}
  const oreSave = () => { try { localStorage.setItem(ORE_LS, JSON.stringify(ORE.sig)); } catch (e) {} };
  function oreFlat() {
    ORE.flat = [];
    for (const n of OREN) for (const sg of ORE.sig[n]) ORE.flat.push({ n, k: sg.k, v: sg.v });
    ORE.gen++; ORE.found = []; ORE.cnt = {};
    HID.gen++; HID.ids = {}; HID.map = null; HID.lut = null;
  }
  oreFlat();
  const oreEq = (a, b, t1, t2) => {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > (i < 4 ? t1 : t2)) return false;
    return true;
  };
  // uv以外で「ブロックの種類」を持っていそうな頂点属性(あれば署名に足す)
  const ORE_SKIPATTR = /^(position|normal|uv|uv1|uv2|color|skinIndex|skinWeight|tangent)$/;
  const ORE_EXTRA = /tex|tile|block|mat|^id$|type|atlas|layer/i;
  function oreExtra(g) {
    if (g.__fcOreEx !== undefined) return g.__fcOreEx;
    let r = null;
    for (const k in g.attributes) {
      const a = g.attributes[k];
      if (!a || a.isInstancedBufferAttribute || ORE_SKIPATTR.test(k) || /fluid/i.test(k)) continue;
      if (a.itemSize <= 2 && ORE_EXTRA.test(k)) { r = a; break; }
    }
    return (g.__fcOreEx = r);
  }
  // 1ブロック=1インスタンスの地形用: インスタンスごとの属性(テクスチャ番号など)
  function oreInstAttrs(g) {
    if (g.__fcOreIA) return g.__fcOreIA;
    const r = [];
    for (const k in g.attributes) {
      const a = g.attributes[k];
      if (a && a.isInstancedBufferAttribute && a.itemSize <= 4 && !/color|light|shade|bright|ao$/i.test(k)) r.push(a);
    }
    return (g.__fcOreIA = r);
  }
  function oreInstSig(attrs, i) {
    const v = [];
    for (const a of attrs) {
      v.push(a.getX(i));
      if (a.itemSize > 1) v.push(a.getY(i));
      if (a.itemSize > 2) v.push(a.getZ(i));
      if (a.itemSize > 3) v.push(a.getW(i));
    }
    return v;
  }
  // ===== 一度見えた鉱石を記憶(ロック) =====
  //  チャンクの再ロード中だけ一瞬見える鉱石を、見えなくなった後も残す。位置(0.25刻み)をキーにして、新しい判定で上書き
  function oreMemAdd(h) {
    const key = Math.round(h.x * 4) + ',' + Math.round(h.y * 4) + ',' + Math.round(h.z * 4);
    if (ORE.mem.size >= 6000 && !ORE.mem.has(key)) ORE.mem.delete(ORE.mem.keys().next().value);
    ORE.mem.set(key, { n: h.n, x: h.x, y: h.y, z: h.z });
  }
  // 毎フレーム: 地形Meshの中身(頂点数・バージョン)が変わっていたら、すぐ読み直す(ロードの一瞬を取りこぼさない)
  function oreDirtyPass(until) {
    const n = ORE.order.length;
    if (!n) return;
    for (let k = 0; k < n && performance.now() < until; k++) {
      ORE.dc = (ORE.dc + 1) % n;
      const Mh = ORE.order[ORE.dc];
      if (Mh.isInstancedMesh) continue;
      const g = Mh.geometry, pos = g && g.attributes && g.attributes.position, idx = g && g.index;
      if (!pos) continue;
      const q = pos.version + ':' + pos.count + ':' + (idx ? idx.count + ':' + idx.version : '-');
      const C = ORE.cache.get(Mh);
      if (C && C.gen === ORE.gen && C.q === q && C.done) continue;
      oreScanMesh(Mh, until);
    }
  }
  function oreCache(Mh, ver) {
    let C = ORE.cache.get(Mh);
    if (!C || C.gen !== ORE.gen || C.ver !== ver) { C = { gen: ORE.gen, ver, i: 0, hits: [], seen: new Set(), done: false, mesh: Mh }; ORE.cache.set(Mh, C); }
    return C;
  }
  const meKey = (me) => me[12].toFixed(1) + ',' + me[13].toFixed(1) + ',' + me[14].toFixed(1);
  // 三角形(=1面の半分)から、そのブロックの中心を出す: 最長辺の中点 = 面の中心、そこから法線の逆向きに0.5
  function oreAddHit(C, me, pos, nrm, i0, i1, i2, n) {
    const W = (i) => {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      return [me[0] * x + me[4] * y + me[8] * z + me[12], me[1] * x + me[5] * y + me[9] * z + me[13], me[2] * x + me[6] * y + me[10] * z + me[14]];
    };
    const P0 = W(i0), P1 = W(i1), P2 = W(i2);
    const dd = (A, B) => (A[0] - B[0]) ** 2 + (A[1] - B[1]) ** 2 + (A[2] - B[2]) ** 2;
    const d01 = dd(P0, P1), d12 = dd(P1, P2), d20 = dd(P2, P0);
    let A = P0, B = P1;
    if (d12 >= d01 && d12 >= d20) { A = P1; B = P2; } else if (d20 >= d01 && d20 >= d12) { A = P2; B = P0; }
    const F = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
    let nx, ny, nz;
    if (nrm) {
      const lx = nrm.getX(i0), ly = nrm.getY(i0), lz = nrm.getZ(i0);
      nx = me[0] * lx + me[4] * ly + me[8] * lz; ny = me[1] * lx + me[5] * ly + me[9] * lz; nz = me[2] * lx + me[6] * ly + me[10] * lz;
    } else {
      const ax = P1[0] - P0[0], ay = P1[1] - P0[1], az = P1[2] - P0[2], bx = P2[0] - P0[0], by = P2[1] - P0[1], bz = P2[2] - P0[2];
      nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx;
    }
    const L = Math.hypot(nx, ny, nz) || 1;
    const bx0 = F[0] - nx / L * 0.5, by0 = F[1] - ny / L * 0.5, bz0 = F[2] - nz / L * 0.5;
    const key = Math.round(bx0 * 4) + ',' + Math.round(by0 * 4) + ',' + Math.round(bz0 * 4);
    if (C.seen.has(key)) return;
    C.seen.add(key);
    C.hits.push({ n, x: bx0, y: by0, z: bz0, m: C.mesh });
    if (cfg.oreLock) oreMemAdd(C.hits[C.hits.length - 1]);
  }
  // 通常のチャンクMesh: 三角形ごとにuvの外接矩形(=そのテクスチャのタイル)を調べて署名と照合。時間切れなら false(続きは次フレーム)
  function oreScanMesh(Mh, until) {
    const g = Mh.geometry, pos = g.attributes.position, uv = g.attributes.uv;
    if (!pos || !uv) return true;
    const me = Mh.matrixWorld.elements, idx = g.index;
    const ver = pos.version + ':' + pos.count + ':' + (idx ? idx.count + ':' + idx.version : '-') + ':' + meKey(me);
    const C = oreCache(Mh, ver);
    C.q = pos.version + ':' + pos.count + ':' + (idx ? idx.count + ':' + idx.version : '-');
    if (C.done) return true;
    const sigs = ORE.flat.filter((x) => x.k === 't');
    if (!sigs.length) { C.done = true; return true; }
    const ex = oreExtra(g), nex = ex ? 1 : 0, nrm = g.attributes.normal;
    const nt = ((idx ? idx.count : pos.count) / 3) | 0;
    let guard = 0;
    while (C.i < nt) {
      const t = C.i++;
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      const u0 = uv.getX(i0), u1 = uv.getX(i1), u2 = uv.getX(i2), v0 = uv.getY(i0), v1 = uv.getY(i1), v2 = uv.getY(i2);
      const a = Math.min(u0, u1, u2), b = Math.min(v0, v1, v2), c = Math.max(u0, u1, u2), d = Math.max(v0, v1, v2);
      const e0 = ex ? ex.getX(i0) : 0;
      for (let s = 0; s < sigs.length; s++) {
        const v = sigs[s].v;
        if (v.length !== 4 + nex) continue;
        if (Math.abs(v[0] - a) > 6e-4 || Math.abs(v[1] - b) > 6e-4 || Math.abs(v[2] - c) > 6e-4 || Math.abs(v[3] - d) > 6e-4) continue;
        if (nex && Math.abs(v[4] - e0) > 0.01) continue;
        oreAddHit(C, me, pos, nrm, i0, i1, i2, sigs[s].n);
        break;
      }
      if ((++guard & 511) === 0 && performance.now() > until) return false;
    }
    C.done = true;
    return true;
  }
  // InstancedMesh(1ブロック=1インスタンス)の地形
  function oreScanInst(Mh, until) {
    const g = Mh.geometry, attrs = oreInstAttrs(g), im = Mh.instanceMatrix;
    if (!attrs.length || !im) return true;
    const me = Mh.matrixWorld.elements;
    const C = oreCache(Mh, Mh.count + ':' + im.version + ':' + meKey(me));
    if (C.done) return true;
    const sigs = ORE.flat.filter((x) => x.k === 'i');
    if (!sigs.length) { C.done = true; return true; }
    const arr = im.array;
    let guard = 0;
    while (C.i < Mh.count) {
      const i = C.i++, v = oreInstSig(attrs, i);
      for (let s = 0; s < sigs.length; s++) {
        if (!oreEq(v, sigs[s].v, 1e-3, 1e-3)) continue;
        const k = i * 16, x = arr[k + 12], y = arr[k + 13], z = arr[k + 14];
        C.hits.push({ n: sigs[s].n, x: me[0] * x + me[4] * y + me[8] * z + me[12], y: me[1] * x + me[5] * y + me[9] * z + me[13], z: me[2] * x + me[6] * y + me[10] * z + me[14] });
        break;
      }
      if ((++guard & 255) === 0 && performance.now() > until) return false;
    }
    C.done = true;
    return true;
  }
  function oreStep(now) {
    if (!cfg.oreEsp) { ORE.ms = 0; return; }
    const M = S.on ? S.real : (S.main && S.main.__fcLast);
    // Freecam中は「カメラの位置」を中心に探す(以前は本来の位置の周りだけを走査していたので、離れると鉱石が出なかった)
    const eye = S.on ? S.pos.slice() : (M ? [M[12], M[13], M[14]] : null);
    if (!eye || !ORE.flat.length) { ORE.found = []; ORE.cnt = {}; return; }
    const t0 = performance.now();
    const list = terrainMeshes(now, eye, true);                        // 鉱石ESP専用の一覧(1秒キャッシュ)
    const wk = list.length && list[0].parent ? list[0].parent.uuid : null;   // ワールド(シーン)が変わったら記憶を捨てる
    if (wk && ORE.wk && wk !== ORE.wk) ORE.mem.clear();
    if (wk) ORE.wk = wk;
    if (ORE.listRef !== list) {                                        // 新しい一覧 → 近い順に並べ直す
      ORE.listRef = list; ORE.rr = 0;
      const mid = (Mh) => {
        const bb = Mh.geometry.boundingBox, me = Mh.matrixWorld.elements;
        if (!bb) return 1e9;
        const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = (bb.min.z + bb.max.z) / 2;
        return Math.hypot(me[0] * cx + me[4] * cy + me[8] * cz + me[12] - eye[0], me[1] * cx + me[5] * cy + me[9] * cz + me[13] - eye[1], me[2] * cx + me[6] * cy + me[10] * cz + me[14] - eye[2]);
      };
      ORE.order = list.map((Mh) => [mid(Mh), Mh]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    }
    const until = t0 + 3;                                              // 1フレーム3msまで
    while (ORE.rr < ORE.order.length && performance.now() < until) {
      const Mh = ORE.order[ORE.rr];
      const fin = Mh.isInstancedMesh ? oreScanInst(Mh, until) : oreScanMesh(Mh, until);
      if (!fin) break;
      ORE.rr++;
    }
    if (cfg.oreLock) { try { oreDirtyPass(performance.now() + 2); } catch (e) { log('ore dirty error', e); } }
    try { hidStep(now, performance.now() + 2.5); } catch (e) { log('hidden ore error', e); }
    if (now - ORE.lastBuild > 400) {
      ORE.lastBuild = now;
      const f = [], cnt = {}, seen = new Set();
      for (const Mh of ORE.order) {
        const C = ORE.cache.get(Mh);
        if (!C || C.gen !== ORE.gen) continue;
        for (const h of C.hits) {
          const key = Math.round(h.x * 4) + ',' + Math.round(h.y * 4) + ',' + Math.round(h.z * 4);
          if (seen.has(key)) continue;
          seen.add(key); f.push(h); cnt[h.n] = (cnt[h.n] || 0) + 1;
        }
      }
      if (cfg.oreHidden) for (const Mh of ORE.order) {                  // 壁の中(ブロックデータから)
        const H = HID.cache.get(Mh);
        if (!H || H.gen !== HID.gen) continue;
        for (const h of H.hits) {
          const key = Math.round(h.x * 4) + ',' + Math.round(h.y * 4) + ',' + Math.round(h.z * 4);
          if (seen.has(key)) continue;
          seen.add(key); f.push(h); cnt[h.n] = (cnt[h.n] || 0) + 1;
        }
      }
      if (cfg.oreLock && ORE.mem.size) {                               // 記憶している鉱石(今は見えていないもの)を足す
        const e1 = eye, e2 = [eye[0], eye[1] - 1.6, eye[2]];
        for (const [key, h] of ORE.mem) {
          if (!ORE.sig[h.n] || !ORE.sig[h.n].length) { ORE.mem.delete(key); continue; }     // 登録を消した鉱石は忘れる
          if (seen.has(key)) continue;
          if (!S.on && (Math.hypot(h.x - e1[0], h.y - e1[1], h.z - e1[2]) < 0.75 || Math.hypot(h.x - e2[0], h.y - e2[1], h.z - e2[2]) < 0.75)) { ORE.mem.delete(key); continue; }   // 自分がそのブロックの中にいる = 掘られた
          seen.add(key); f.push({ n: h.n, x: h.x, y: h.y, z: h.z, lk: 1 }); cnt[h.n] = (cnt[h.n] || 0) + 1;
        }
      }
      ORE.found = f; ORE.cnt = cnt;
    }
    ORE.ms = performance.now() - t0;
  }
  const BOX_EDGES = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  function drawOres(ctx, cam) {
    if (!ORE.found.length) return;
    const V = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements, ce = cam.matrixWorld.elements;
    const arr = [];
    for (const h of ORE.found) {
      if (cfg['oreF_' + h.n] === false) continue;
      const d = Math.hypot(h.x - ce[12], h.y - ce[13], h.z - ce[14]);
      if (d <= cfg.oreDist) arr.push([d, h]);
    }
    arr.sort((a, b) => a[0] - b[0]);
    const n = Math.min(arr.length, cfg.oreMax | 0);
    ctx.save();
    ctx.lineWidth = 1.5; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < n; i++) {
      const d = arr[i][0], h = arr[i][1], col = ORE_COL[h.n];
      const pts = [];
      for (let c = 0; c < 8; c++) pts.push(toScreen([h.x + (c & 1 ? 0.5 : -0.5), h.y + (c & 2 ? 0.5 : -0.5), h.z + (c & 4 ? 0.5 : -0.5)], V, P));
      ctx.strokeStyle = col;
      if (h.hid || h.lk) ctx.setLineDash(h.lk ? [2, 3] : [4, 3]);
      ctx.beginPath();
      for (const [a, b] of BOX_EDGES) { if (pts[a] && pts[b]) { ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y); } }
      ctx.stroke();
      if (h.hid || h.lk) ctx.setLineDash([]);
      const c0 = toScreen([h.x, h.y, h.z], V, P), top = toScreen([h.x, h.y + 0.6, h.z], V, P);
      if (cfg.oreTracer && c0) { ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(innerWidth / 2, innerHeight); ctx.lineTo(c0.x, c0.y); ctx.stroke(); ctx.globalAlpha = 1; }
      if (top) {
        const txt = `${ORE_SHORT[h.n] || h.n}${h.hid ? '*' : ''}${h.lk ? '◇' : ''} ${d | 0}m`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(txt, top.x, top.y);
        ctx.fillStyle = col; ctx.fillText(txt, top.x, top.y);
        ctx.lineWidth = 1.5;
      }
    }
    ctx.restore();
  }
  // 画面中央の線を地形に飛ばして、当たった面(または1ブロック)の署名を返す
  function orePick() {
    let o, d;
    if (S.on) {
      const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
      o = S.pos.slice(); d = [-sy * cp, sp, -cy * cp];
    } else {
      const M = S.main && S.main.__fcLast;
      if (!M) return null;
      o = [M[12], M[13], M[14]]; d = [-M[8], -M[9], -M[10]];
    }
    const reach = 30, b = [o[0] + d[0] * reach, o[1] + d[1] * reach, o[2] + d[2] * reach];
    TER.t = 0;
    const list = terrainMeshes(performance.now(), o);
    let best = 2, hit = null;
    for (const Mh of list) {
      const I = Mh.__fcInv, g = Mh.geometry, bb = g && g.boundingBox;
      if (!I || !bb) continue;
      const la = toLocal(I, o), lb = toLocal(I, b), dl = [lb[0] - la[0], lb[1] - la[1], lb[2] - la[2]];
      if (Mh.isInstancedMesh) {
        const arr = Mh.instanceMatrix.array, n = Mh.count;
        for (let i = 0; i < n; i++) {
          const k = i * 16, x = arr[k + 12], y = arr[k + 13], z = arr[k + 14];
          if (Math.hypot(x - la[0], y - la[1], z - la[2]) > reach + 2) continue;
          const kx = arr[k] || 1, ky = arr[k + 5] || 1, kz = arr[k + 10] || 1;
          const t = segBox(la, dl, [x + (bb.min.x - 0.01) * kx, y + (bb.min.y - 0.01) * ky, z + (bb.min.z - 0.01) * kz],
            [x + (bb.max.x + 0.01) * kx, y + (bb.max.y + 0.01) * ky, z + (bb.max.z + 0.01) * kz], 1);
          if (t >= 0 && t < best) { best = t; hit = { Mh, inst: i }; }
        }
      } else {
        if (segBox(la, dl, [bb.min.x - 0.01, bb.min.y - 0.01, bb.min.z - 0.01], [bb.max.x + 0.01, bb.max.y + 0.01, bb.max.z + 0.01], 1) < 0) continue;
        const pos = g.attributes.position, idx = g.index;
        if (!pos) continue;
        const nt = ((idx ? idx.count : pos.count) / 3) | 0;
        for (let t = 0; t < nt; t++) {
          const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          const r = segTri(la, dl, pos.getX(i0), pos.getY(i0), pos.getZ(i0), pos.getX(i1), pos.getY(i1), pos.getZ(i1), pos.getX(i2), pos.getY(i2), pos.getZ(i2));
          if (r >= 0 && r < best) { best = r; hit = { Mh, i0, i1, i2 }; }
        }
      }
    }
    if (!hit) return null;
    const g = hit.Mh.geometry, r5 = (x) => Math.round(x * 1e5) / 1e5;
    if (hit.inst !== undefined) {
      const attrs = oreInstAttrs(g);
      return attrs.length ? { k: 'i', v: oreInstSig(attrs, hit.inst).map(r5) } : null;
    }
    const uv = g.attributes.uv;
    if (!uv) return null;
    const us = [uv.getX(hit.i0), uv.getX(hit.i1), uv.getX(hit.i2)], vs = [uv.getY(hit.i0), uv.getY(hit.i1), uv.getY(hit.i2)];
    const v = [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)];
    const ex = oreExtra(g);
    if (ex) v.push(ex.getX(hit.i0));
    return { k: 't', v: v.map(r5) };
  }
  function oreLearn() {
    const name = OREN.includes(cfg.oreTarget) ? cfg.oreTarget : OREN[0];
    let sg = null;
    try { sg = orePick(); } catch (e) { log('ore pick error', e); }
    if (!sg) { toast('ブロックを特定できません(鉱石を画面の真ん中に。地形が未検出なら、コンソールで __fcOre() の結果を確認)'); return; }
    let moved = '';
    for (const n of OREN) {
      const before = ORE.sig[n].length;
      ORE.sig[n] = ORE.sig[n].filter((x) => !(x.k === sg.k && oreEq(x.v, sg.v, 6e-4, 0.01)));
      if (n !== name && ORE.sig[n].length !== before) moved = `(${n}から付け替え)`;
    }
    ORE.sig[name].push(sg);
    oreFlat(); oreSave();
    if (!cfg.oreEsp) { cfg.oreEsp = true; save(); syncPanel(); }
    toast(`${name} を登録しました(${ORE.sig[name].length}種類)${moved}`);
  }
  window.__fcOre = () => {                                             // 診断: 地形メッシュの構造と登録内容
    TER.t = 0;
    const M = S.main && S.main.__fcLast;
    const list = terrainMeshes(performance.now(), M ? [M[12], M[13], M[14]] : null);
    console.log('[mb-freecam] 地形Mesh', list.length, '登録', JSON.stringify(ORE.sig), '検出', ORE.cnt);
    console.table(list.slice(0, 60).map((m) => {
      const g = m.geometry, a = g.attributes || {}, mat = Array.isArray(m.material) ? m.material[0] : m.material;
      return {
        name: m.name, instanced: !!m.isInstancedMesh,
        count: m.isInstancedMesh ? m.count : (a.position ? a.position.count : 0),
        attrs: Object.keys(a).map((k) => k + ':' + a[k].itemSize + (a[k].isInstancedBufferAttribute ? 'i' : '') + (a[k].normalized ? 'n' : '')).join(' '),
        extraAttr: oreExtra(g) ? 'あり' : 'なし', mat: mat && mat.type, map: mat && mat.map && mat.map.image ? (mat.map.image.width + 'x' + mat.map.image.height) : '-',
      };
    }));
  };


  // ===== 壁の中(岩に埋まった)鉱石: チャンクのブロックデータ(型付き配列)を探して読む =====
  //  1) 地形メッシュ(Mh)から辿れる大きな型付き配列(Uint8/16/32Array)を探す
  //  2) 「見えている鉱石」の座標でその配列を読み、全部が同じ番号(ID)になる並び順(x/y/z・サイズ・ずれ)を探して特定する(自動校正)
  //  3) 特定できたら、配列の中から同じIDのブロックを全部拾って、壁越しに点線の枠で出す
  // 配列が見つからないゲーム構造だと特定できません → その時は __fcOreData() の出力を見てください
  const hidIsTA = (o) => ArrayBuffer.isView(o) && !(o instanceof DataView);
  function hidSkip(o) { return !o || typeof o !== 'object' || o.isObject3D || o.isBufferGeometry || o.isMaterial || o.isTexture || o.isBufferAttribute || o.isInterleavedBuffer || o.nodeType || o === window; }
  function hidFind(Mh) {
    const c = HID.arr.get(Mh);
    if (c && performance.now() - c.t < 5000) return c.list;
    const out = [], seen = new Set(), q = [];
    const push = (o, p, d) => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); q.push([o, p, d]); };
    try { push(Mh.name, 'name', 0); push(Mh.userData, 'userData', 0); } catch (e) {}
    for (const k of Object.keys(Mh)) {
      if (/^(geometry|material|parent|children|matrix|matrixWorld|modelViewMatrix|normalMatrix|position|rotation|quaternion|scale|up|layers|id|uuid|type|name|userData)$/.test(k) || k.indexOf('__fc') === 0) continue;
      try { push(Mh[k], k, 0); } catch (e) {}
    }
    let nodes = 0;
    while (q.length && nodes < 300) {
      const [o, p, d] = q.shift(); nodes++;
      if (hidIsTA(o)) { if (o.length >= 4096 && o.length <= 4194304 && !(o instanceof Float32Array) && !(o instanceof Float64Array)) out.push({ path: p, a: o }); continue; }
      if (hidSkip(o) || d >= 3) continue;
      let keys;
      try { keys = o instanceof Map ? Array.from(o.keys()).slice(0, 24) : Object.keys(o).slice(0, 40); } catch (e) { continue; }
      for (const k of keys) { let v; try { v = o instanceof Map ? o.get(k) : o[k]; } catch (e) { continue; } if (v && typeof v === 'object') push(v, p + '.' + String(k), d + 1); }
    }
    HID.arr.set(Mh, { t: performance.now(), list: out });
    return out;
  }
  const hidArrAt = (Mh, path) => { const l = hidFind(Mh); for (const x of l) if (x.path === path) return x.a; return null; };
  function hidDims(L) {
    const r = [];
    for (const sx of [16, 18, 32, 34]) for (const sz of [16, 18, 32, 34]) { const sy = L / (sx * sz); if (Number.isInteger(sy) && sy >= 4 && sy <= 1024) r.push([sx, sy, sz]); }
    return r;
  }
  const HID_PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];   // 添字 = a + b*A + c*A*B の a,b,c がそれぞれ x/y/z のどれか
  function hidIndex(lay, ix, iy, iz) {
    const c = [ix, iy, iz], d = lay.dims, p = lay.perm;
    const a = c[p[0]], b = c[p[1]], cc = c[p[2]];
    if (a < 0 || b < 0 || cc < 0 || a >= d[p[0]] || b >= d[p[1]] || cc >= d[p[2]]) return -1;
    return a + b * d[p[0]] + cc * d[p[0]] * d[p[1]];
  }
  function hidCoords(lay, i) {
    const d = lay.dims, p = lay.perm, A = d[p[0]], B = d[p[1]];
    const out = [0, 0, 0];
    out[p[0]] = i % A; out[p[1]] = Math.floor(i / A) % B; out[p[2]] = Math.floor(i / (A * B));
    return out;
  }
  const hidLocal = (h, me, lay) => [Math.floor(h.x - me[12] + 1e-3) + lay.dx, Math.floor(h.y - me[13] + 1e-3) + lay.dy, Math.floor(h.z - me[14] + 1e-3) + lay.dz];
  function hidCalibrate(now) {
    if (now - HID.lastTry < 2500) return;
    HID.lastTry = now;
    const byMesh = new Map();
    for (const h of ORE.found) { if (!h.m) continue; let e = byMesh.get(h.m); if (!e) byMesh.set(h.m, e = {}); (e[h.n] || (e[h.n] = [])).push(h); }
    let best = null;
    for (const [Mh, e] of byMesh) for (const n in e) if (e[n].length >= 3 && (!best || e[n].length > best.hits.length)) best = { Mh, n, hits: e[n].slice(0, 24) };
    if (!best) { HID.status = '見えている鉱石が足りません(登録した鉱石を、同じチャンクで3個以上見つけさせてください)'; return; }
    const arrs = hidFind(best.Mh);
    if (!arrs.length) {
      HID.status = 'メッシュからブロックデータの配列が見つかりません(__fcOreData() をコンソールで実行)';
      if (!HID.logged) { HID.logged = true; try { window.__fcOreData(); } catch (e) {} }
      return;
    }
    const me = best.Mh.matrixWorld.elements;
    let found = null;
    outer:
    for (const { path, a } of arrs) for (const dims of hidDims(a.length)) for (const perm of HID_PERMS) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = -96; dy <= 96; dy++) {
      const lay = { path, dims, perm, dx, dy, dz };
      const tally = new Map(); let bad = false;
      for (const h of best.hits) {
        const l = hidLocal(h, me, lay), i = hidIndex(lay, l[0], l[1], l[2]);
        if (i < 0 || a[i] === 0) { bad = true; break; }
        tally.set(a[i], (tally.get(a[i]) || 0) + 1);
      }
      if (bad) continue;
      let v0 = -1, c0 = 0; for (const [v, c] of tally) if (c > c0) { v0 = v; c0 = c; }
      if (c0 < Math.min(3, best.hits.length) || c0 < best.hits.length * 0.8) continue;
      let cnt = 0, tot = 0; for (let i = 0; i < a.length; i += 7) { tot++; if (a[i] === v0) cnt++; }
      if (cnt > tot * 0.1) continue;                                   // 多すぎる値(空気や石)は鉱石ではない
      found = lay; break outer;
    }
    if (!found) { HID.status = '配列は見つかったが並び順を特定できません(' + arrs.map((x) => x.path + ':' + x.a.length).join(', ') + ')'; return; }
    HID.lay = found; HID.gen++; HID.ids = {}; HID.map = null;
    HID.status = '特定OK ' + found.path + ' ' + found.dims.join('x') + ' 並び' + found.perm.join('') + ' ずれ(' + found.dx + ',' + found.dy + ',' + found.dz + ')';
    log('hidden ore layout', found);
  }
  function hidLearnIds() {
    if (!HID.lay) return;
    const tally = {};
    for (const h of ORE.found) {
      if (!h.m || h.hid) continue;
      const a = hidArrAt(h.m, HID.lay.path); if (!a) continue;
      const l = hidLocal(h, h.m.matrixWorld.elements, HID.lay), i = hidIndex(HID.lay, l[0], l[1], l[2]);
      if (i < 0 || !a[i]) continue;
      const t = tally[h.n] || (tally[h.n] = {}); t[a[i]] = (t[a[i]] || 0) + 1;
    }
    let changed = false;
    for (const n in tally) {
      let tot = 0; for (const v in tally[n]) tot += tally[n][v];
      for (const v in tally[n]) {
        const c = tally[n][v];
        if ((c >= 2 || tot <= 3) && c >= tot * 0.25) { const s = HID.ids[n] || (HID.ids[n] = new Set()); if (!s.has(+v)) { s.add(+v); changed = true; } }
      }
    }
    if (changed || !HID.map) {
      HID.map = new Map(); HID.lut = new Uint8Array(65536);
      for (const n in HID.ids) for (const v of HID.ids[n]) { if (v > 0 && v < 65536) { HID.map.set(v, n); HID.lut[v] = 1; } }
      HID.gen++;
    }
  }
  function hidStep(now, until) {
    if (!cfg.oreHidden) { if (HID.lay === null && HID.status !== '未調査') HID.status = '未調査'; return; }
    if (!HID.lay) { hidCalibrate(now); return; }
    if (now - HID.lastIds > 1500) { HID.lastIds = now; hidLearnIds(); }
    if (!HID.map || !HID.map.size) { HID.status = '特定OK(まだ鉱石のIDを学習できていません)'; return; }
    const lay = HID.lay;
    for (const Mh of ORE.order) {
      if (performance.now() > until) break;
      const a = hidArrAt(Mh, lay.path); if (!a) continue;
      const me = Mh.matrixWorld.elements, pv = Mh.geometry && Mh.geometry.attributes.position ? Mh.geometry.attributes.position.version : 0;
      const ver = a.length + ':' + pv + ':' + meKey(me) + ':' + HID.gen;
      let H = HID.cache.get(Mh);
      if (!H || H.ver !== ver) { H = { ver, gen: HID.gen, i: 0, hits: [], done: false }; HID.cache.set(Mh, H); }
      if (H.done) continue;
      const L = a.length, lut = HID.lut;
      while (H.i < L) {
        const end = Math.min(L, H.i + 4096);
        for (let i = H.i; i < end; i++) {
          const v = a[i];
          if (v < 65536 && lut[v]) {
            const c = hidCoords(lay, i);
            H.hits.push({ n: HID.map.get(v), x: me[12] + c[0] - lay.dx + 0.5, y: me[13] + c[1] - lay.dy + 0.5, z: me[14] + c[2] - lay.dz + 0.5, hid: true });
          }
        }
        H.i = end;
        if (performance.now() > until) break;
      }
      if (H.i >= L) H.done = true;
    }
    HID.status = '動作中 ' + HID.lay.path + '  ID: ' + Object.keys(HID.ids).map((n) => (ORE_SHORT[n] || n) + '=' + Array.from(HID.ids[n]).join('/')).join(' ');
  }
  window.__fcOreData = () => {                                          // 診断: 地形メッシュから見つかる配列・レイアウト・学習したID
    const list = (ORE.order && ORE.order.length ? ORE.order : terrainMeshes(performance.now(), null, true)).slice(0, 6);
    console.log('[mb-freecam] 壁の中の鉱石', '状態:', HID.status, 'レイアウト:', HID.lay, 'ID:', Object.fromEntries(Object.keys(HID.ids).map((n) => [n, Array.from(HID.ids[n])])));
    for (const Mh of list) {
      let ud = null; try { ud = Mh.userData; } catch (e) {}
      console.log('mesh name=', Mh.name, 'typeof name=', typeof Mh.name, 'userData=', ud, 'ownKeys=', Object.keys(Mh).filter((k) => k.indexOf('__fc') !== 0).join(','));
      console.table(hidFind(Mh).map((x) => ({ path: x.path, type: x.a.constructor.name, length: x.a.length })));
    }
  };

  // ===== AimAssist: 自分の操作に「相手の方へ少しだけ」補正を足す =====
  // 視点の近く(角度±fov以内・距離以内・壁越しでない)にいる相手のうち、一番視点に近い人へ、
  // 実際のマウス移動と同じ形(movementX/Y)で少しずつ寄せる。手でマウスを動かしている間は弱める。
  const AS = { lastYaw: null, lastPitch: null, moved: false, lmb: false, sx: 0, sy: 0, cur: null };
  window.addEventListener('mousemove', (ev) => { if (ev.isTrusted && (ev.movementX || ev.movementY)) AS.moved = true; }, true);
  window.addEventListener('mousedown', (ev) => { if (ev.isTrusted && ev.button === 0) AS.lmb = true; }, true);
  window.addEventListener('mouseup', (ev) => { if (ev.isTrusted && ev.button === 0) AS.lmb = false; }, true);
  window.addEventListener('blur', () => { AS.lmb = false; });
  function assistStep(now, dt) {
    const lockEl = document.pointerLockElement, M = S.main && S.main.__fcLast;
    const active = cfg.assist && !S.on && !cfg.pvp && !cfg.lockOn && lockEl && M;
    if (!active) { AS.lastYaw = null; AS.cur = null; AS.sx = AS.sy = 0; AS.moved = false; return; }
    const yaw = Math.atan2(M[8], M[10]), pitch = Math.asin(clamp(-M[9], -1, 1));
    // 感度の学習: 手でマウスを動かしていない区間で、自分が送った分だけ視点がどれだけ動いたかを見る
    if (AS.lastYaw !== null && !AS.moved) {
      if (AS.sx) learn(S.aim.x, wrapPi(yaw - AS.lastYaw), AS.sx);
      if (AS.sy) learn(S.aim.y, pitch - AS.lastPitch, AS.sy);
    }
    const userActive = AS.moved;
    AS.lastYaw = yaw; AS.lastPitch = pitch; AS.moved = false; AS.sx = AS.sy = 0;
    if (cfg.assistWhen === 'attack' && !AS.lmb) { AS.cur = null; return; }
    if (isTyping(document.activeElement) || panel.style.display === 'block') return;
    const e = [M[12], M[13], M[14]], fov = cfg.assistFov * Math.PI / 180, h = cfg.assistPart === 'head' ? 1.5 : 1.0;
    const list = (cfg.pvpIgnore || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    const cands = [];
    for (const ent of S.ents.values()) {
      if (ent.obj.visible === false) continue;
      if (cfg.assistBotOnly && !isBot(ent)) continue;
      const n = ent.name.toLowerCase();
      if (list.some((x) => n === x || n.includes(x))) continue;
      const m = ent.obj.matrixWorld.elements;
      const dx = m[12] - e[0], dy = m[13] + h - e[1], dz = m[14] - e[2], dh = Math.hypot(dx, dz), d = Math.hypot(dh, dy);
      if (d > cfg.assistRange || d < 0.6) continue;
      const ey = wrapPi(Math.atan2(-dx, -dz) - yaw), ep = Math.atan2(dy, dh) - pitch, ang = Math.hypot(ey, ep);
      if (ang > fov) continue;
      cands.push({ ent, ey, ep, ang, d, b: [m[12], m[13] + h, m[14]], score: ang - (AS.cur === ent.name ? 0.06 : 0) });
    }
    if (!cands.length) { AS.cur = null; return; }
    cands.sort((a, b) => a.score - b.score);
    let pick = null;
    if (cfg.assistLos) { terrainMeshes(now, e); }
    for (let i = 0; i < Math.min(3, cands.length); i++) {
      const c = cands[i];
      if (cfg.assistLos && TER.list.length) {
        const t = castSeg(e, c.b);
        if (t !== null && t * c.d < c.d - 0.9) continue;       // 壁越し
      }
      pick = c; break;
    }
    if (!pick) { AS.cur = null; return; }
    AS.cur = pick.ent.name;
    if (pick.ang < 0.006) return;                              // ほぼ真ん中 → 何もしない
    const f = dt * 60;
    // 視点に近いほど強く、手でマウスを動かしている間は弱く
    const k = (1 - Math.pow(1 - cfg.assistStrength, f)) * (0.4 + 0.6 * (1 - pick.ang / fov)) * (userActive ? 0.6 : 1);
    const cap = cfg.assistMax * Math.PI / 180 * f;
    const dY = clamp(pick.ey * k, -cap, cap), dP = clamp(pick.ep * k * cfg.assistPitch, -cap, cap);
    AS.sx = Math.round(dY / S.aim.x.g);
    AS.sy = Math.round(dP / S.aim.y.g);
    if (AS.sx || AS.sy) sendMouse(lockEl, AS.sx, AS.sy);
  }

  // ===== 回転ジョブ(周囲探索の1回転 / 詰まった時の90°) =====
  const ROT = { left: 0, last: null, until: 0, sx: 0 };
  function startRotate(rad, now, why) {
    ROT.left = rad; ROT.last = null; ROT.until = now + 4500; ROT.sx = 0;
    log('rotate', Math.round(rad * 180 / Math.PI) + '°', why || '');
  }
  function rotStep(now) {
    if (!ROT.left) return false;
    const e = S.main && S.main.__fcLast, lockEl = document.pointerLockElement;
    if (!e || !lockEl || now > ROT.until || S.on || !cfg.pvp) { ROT.left = 0; ROT.last = null; return false; }
    const yaw = Math.atan2(e[8], e[10]);
    if (ROT.last !== null) {
      const d = wrapPi(yaw - ROT.last);
      ROT.left -= d;                                // 実際に回った量を引く
      learn(S.aim.x, d, ROT.sx);
    }
    ROT.last = yaw;
    if (Math.abs(ROT.left) < 0.08) { ROT.left = 0; ROT.last = null; S.aim.last = null; return false; }
    const step = Math.sign(ROT.left) * Math.min(Math.abs(ROT.left), 0.09);
    ROT.sx = Math.round(clamp(step / S.aim.x.g, -90, 90));
    if (ROT.sx) sendMouse(lockEl, ROT.sx, 0);
    return true;
  }

  // ===== 合成入力(キーは送信先を選べる / クリックはゲームのcanvasへ) =====
  const K_W = { code: 'KeyW', key: 'w', kc: 87 };
  const K_SPACE = { code: 'Space', key: ' ', kc: 32 };
  const K_DASH = {
    ControlLeft: { code: 'ControlLeft', key: 'Control', kc: 17 },
    ShiftLeft: { code: 'ShiftLeft', key: 'Shift', kc: 16 },
  };
  const digitKey = (n) => ({ code: 'Digit' + n, key: String(n), kc: 48 + Number(n) });
  const HOLD = { w: { down: false, last: 0 }, dash: { down: false, last: 0 }, space: { down: false, last: 0 } };

  function keyEv(type, k) {
    const ev = new KeyboardEvent(type, {
      code: k.code, key: k.key, keyCode: k.kc, which: k.kc,
      bubbles: true, cancelable: true, composed: true, view: window,
      ctrlKey: k.key === 'Control' && type === 'keydown',
      shiftKey: k.key === 'Shift' && type === 'keydown',
    });
    ev.__fc = true;
    return ev;
  }
  function sendKey(type, k) {
    const ev = keyEv(type, k);
    const t = cfg.keyTarget === 'window' ? window
      : cfg.keyTarget === 'canvas' ? (getCanvas() || document)
      : document;
    t.dispatchEvent(ev);
  }
  function tapKey(k) {
    if (k === K_SPACE && HOLD.space.down) return;      // Space長押し中は重ねない
    sendKey('keydown', k);
    setTimeout(() => sendKey('keyup', k), 120);
  }
  function holdKey(h, want, now, k) {
    if (want) {
      if (!h.down || now - h.last > 500) {      // 押しっぱなし。たまに再送して保つ
        sendKey('keydown', k);
        h.down = true; h.last = now; h.k = k;
      }
    } else if (h.down) {
      sendKey('keyup', h.k || k);
      h.down = false;
    }
  }
  function releaseAllKeys() {
    holdKey(HOLD.w, false, 0, K_W);
    holdKey(HOLD.dash, false, 0, K_DASH[cfg.dashKey] || K_DASH.ControlLeft);
    holdKey(HOLD.space, false, 0, K_SPACE);
    for (const c in IM.sent) holdKey(IM.sent[c], false, 0, IM_KEYS[c]);
  }
  window.addEventListener('blur', releaseAllKeys);

  function mouseEv(type, button) {
    const R = S.rect;
    const down = type === 'mousedown';
    const ev = new MouseEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window,
      button, buttons: down ? (button === 2 ? 2 : 1) : 0,
      clientX: R.left + R.width / 2, clientY: R.top + R.height / 2,
    });
    ev.__fc = true;
    return ev;
  }
  function clickGame(button) {
    const t = getCanvas() || document.pointerLockElement;
    if (!t) return false;
    t.dispatchEvent(mouseEv('mousedown', button));
    if (button === 2) setTimeout(() => t.dispatchEvent(mouseEv('mouseup', button)), 80);
    else t.dispatchEvent(mouseEv('mouseup', button));
    return true;
  }

  // ===== ブロック探知: 地形メッシュに線を飛ばして当たりを調べる =====
  // 地形(チャンクのMesh / InstancedMesh)を探して、線分とのレイキャストを自前で行う
  const TER = { list: [], fluid: [], t: 0, grids: new WeakMap(), meshes: 0, inst: 0, tris: 0, fl: 0 };
  const BK = {
    t: 0, gap: 120, ok: false, ms: 0, rays: [], ring: [], wall: false, step: false, pit: false,
    prefer: 1, los: false, water: false, overOK: false, dh: 0, groundD: null, lastJump: 0, lastLos: 0, lastWall: 0, pitSince: 0, info: '',
  };
  const bkFresh = (now) => cfg.blockAware && BK.ok && now - BK.t < 500;

  function invAffine(e) {
    const a = e[0], b = e[4], c = e[8], d = e[1], f = e[5], g = e[9], h = e[2], i = e[6], j = e[10];
    const det = a * (f * j - g * i) - b * (d * j - g * h) + c * (d * i - f * h);
    if (Math.abs(det) < 1e-12) return null;
    const k = 1 / det;
    const m = [(f * j - g * i) * k, (c * i - b * j) * k, (b * g - c * f) * k,
               (g * h - d * j) * k, (a * j - c * h) * k, (c * d - a * g) * k,
               (d * i - f * h) * k, (b * h - a * i) * k, (a * f - b * d) * k];
    const tx = e[12], ty = e[13], tz = e[14];
    return { m, t: [-(m[0] * tx + m[1] * ty + m[2] * tz), -(m[3] * tx + m[4] * ty + m[5] * tz), -(m[6] * tx + m[7] * ty + m[8] * tz)] };
  }
  const toLocal = (I, p) => [
    I.m[0] * p[0] + I.m[1] * p[1] + I.m[2] * p[2] + I.t[0],
    I.m[3] * p[0] + I.m[4] * p[1] + I.m[5] * p[2] + I.t[1],
    I.m[6] * p[0] + I.m[7] * p[1] + I.m[8] * p[2] + I.t[2]];

  const ORE_T = { t: 0, list: [], fluid: [] };                         // 鉱石ESP専用の地形一覧(PvP等の一覧とは別に、Freecamの位置を中心にする)
  function terrainMeshes(now, eye, own) {
    const ST = own ? ORE_T : TER, CNT = own ? { meshes: 0, inst: 0, tris: 0, fl: 0 } : TER;
    if (now - ST.t < (own && cfg.oreLock ? 300 : 1000) && (ST.list.length || ST.fluid.length)) return ST.list;
    ST.t = now;
    const sc = getScene(), out = [], fl = [];
    CNT.meshes = 0; CNT.inst = 0; CNT.tris = 0; CNT.fl = 0;
    if (!sc) { ST.list = out; ST.fluid = fl; return out; }
    const skip = new Set();
    for (const en of S.ents.values()) skip.add(en.obj);
    if (S.self) skip.add(S.self);
    const TERR_R = own ? cfg.oreDist + 8 : (cfg.oreEsp ? Math.max(60, cfg.oreDist + 8) : 60);
    const bad = /sky|cloud|star|sun|moon|particle|shadow|select|highlight|outline|wire|break|crack/i;
    sc.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.visible === false) return;
      const g = o.geometry, pos = g && g.attributes && g.attributes.position;
      if (!pos) return;
      const isFluid = !!g.attributes.fluidKind;                          // 水/溶岩のMesh(固体の壁ではなく「水中判定」に使う)
      const inst = !!o.isInstancedMesh;
      if (!inst && pos.count < (isFluid ? 12 : 300)) return;
      if (inst && !(o.count > 0)) return;
      if (bad.test(o.name || '')) return;
      if (!isFluid) {
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        if (mat && (mat.visible === false || (mat.transparent && mat.opacity < 0.99) || mat.colorWrite === false)) return;
      }
      for (let p = o; p; p = p.parent) if (skip.has(p) || p.isCamera || p.__fcGhost) return;
      try { if (!g.boundingBox) g.computeBoundingBox(); } catch (er) { return; }
      const bb = g.boundingBox;
      if (!bb) return;
      const half = Math.hypot(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) / 2;
      if (!inst && !isFluid && half < 3) return;                         // 小さいMesh(プレイヤー/アイテム等)は地形ではない
      const me = o.matrixWorld.elements, inv = invAffine(me);
      if (!inv) return;
      if (!inst && eye) {                                                // 遠いチャンクは除外
        const c = [(bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2];
        const wx = me[0] * c[0] + me[4] * c[1] + me[8] * c[2] + me[12];
        const wy = me[1] * c[0] + me[5] * c[1] + me[9] * c[2] + me[13];
        const wz = me[2] * c[0] + me[6] * c[1] + me[10] * c[2] + me[14];
        if (Math.hypot(wx - eye[0], wy - eye[1], wz - eye[2]) > half + TERR_R) return;
      }
      o.__fcInv = inv;
      if (isFluid) { fl.push(o); CNT.fl++; return; }
      out.push(o);
      CNT.meshes++;
      if (inst) CNT.inst++; else CNT.tris += ((g.index ? g.index.count : pos.count) / 3) | 0;
    });
    ST.list = out; ST.fluid = fl;
    return out;
  }

  // 地形の三角形を (x,z) の格子に振り分けておく(ジオメトリごとに1回だけ作る)
  function gridFor(g) {
    let G = TER.grids.get(g);
    if (G !== undefined) return G;
    G = null;
    try {
      const pos = g.attributes.position;
      if (pos && !pos.normalized) {
        const il = !!pos.isInterleavedBufferAttribute;
        const A = il ? pos.data.array : pos.array, st = il ? pos.data.stride : pos.itemSize, off = il ? pos.offset : 0;
        const idx = g.index ? g.index.array : null;
        const nt = ((idx ? idx.length : pos.count) / 3) | 0;
        const bb = g.boundingBox, CS = 2;
        const x0 = bb.min.x, z0 = bb.min.z;
        const nx = Math.max(1, Math.ceil((bb.max.x - x0) / CS) + 1), nz = Math.max(1, Math.ceil((bb.max.z - z0) / CS) + 1);
        if (nx * nz <= 90000) {
          const cells = new Array(nx * nz);
          const vi = (k) => (idx ? idx[k] : k) * st + off;
          for (let t = 0; t < nt; t++) {
            const i0 = vi(t * 3), i1 = vi(t * 3 + 1), i2 = vi(t * 3 + 2);
            const xa = A[i0], xb = A[i1], xc = A[i2], za = A[i0 + 2], zb = A[i1 + 2], zc = A[i2 + 2];
            const cx0 = Math.max(0, Math.floor((Math.min(xa, xb, xc) - x0) / CS)), cx1 = Math.min(nx - 1, Math.floor((Math.max(xa, xb, xc) - x0) / CS));
            const cz0 = Math.max(0, Math.floor((Math.min(za, zb, zc) - z0) / CS)), cz1 = Math.min(nz - 1, Math.floor((Math.max(za, zb, zc) - z0) / CS));
            for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
              const ci = cz * nx + cx;
              (cells[ci] || (cells[ci] = [])).push(t);
            }
          }
          G = { A, st, off, idx, nt, nx, nz, x0, z0, CS, cells, stamp: new Uint32Array(nt), q: 0 };
        }
      }
    } catch (er) { G = null; }
    TER.grids.set(g, G);
    return G;
  }

  // 線分(o→o+d, t=0..1)と三角形(Möller–Trumbore・両面)
  function segTri(o, d, ax, ay, az, bx, by, bz, cx, cy, cz) {
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (det > -1e-9 && det < 1e-9) return -1;
    const inv = 1 / det, tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az;
    const u = (tx * px + ty * py + tz * pz) * inv;
    if (u < 0 || u > 1) return -1;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
    if (v < 0 || u + v > 1) return -1;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    return t >= 0 && t <= 1 ? t : -1;
  }
  // 線分と軸平行の箱(スラブ法)。当たれば入口のt、外れなら -1
  function segBox(o, d, mn, mx, tmax) {
    let t0 = 0, t1 = tmax;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < mn[a] || o[a] > mx[a]) return -1; continue; }
      let ta = (mn[a] - o[a]) / d[a], tb = (mx[a] - o[a]) / d[a];
      if (ta > tb) { const x = ta; ta = tb; tb = x; }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return -1;
    }
    return t0;
  }
  function castMesh(Mh, o, d, best) {
    const g = Mh.geometry, bb = g.boundingBox;
    const mn = [bb.min.x - 0.01, bb.min.y - 0.01, bb.min.z - 0.01], mx = [bb.max.x + 0.01, bb.max.y + 0.01, bb.max.z + 0.01];
    if (Mh.isInstancedMesh) {                                        // 1ブロック=1インスタンスの地形: 各ブロックを箱として判定
      const arr = Mh.instanceMatrix.array, n = Mh.count;
      const lo = [Math.min(o[0], o[0] + d[0] * best) - 2, Math.min(o[1], o[1] + d[1] * best) - 2, Math.min(o[2], o[2] + d[2] * best) - 2];
      const hi = [Math.max(o[0], o[0] + d[0] * best) + 2, Math.max(o[1], o[1] + d[1] * best) + 2, Math.max(o[2], o[2] + d[2] * best) + 2];
      for (let i = 0; i < n; i++) {
        const k = i * 16, x = arr[k + 12], y = arr[k + 13], z = arr[k + 14];
        if (x < lo[0] || x > hi[0] || y < lo[1] || y > hi[1] || z < lo[2] || z > hi[2]) continue;
        const sx = arr[k] || 1, sy = arr[k + 5] || 1, sz = arr[k + 10] || 1;
        const t = segBox(o, d, [x + mn[0] * sx, y + mn[1] * sy, z + mn[2] * sz], [x + mx[0] * sx, y + mx[1] * sy, z + mx[2] * sz], best);
        if (t >= 0 && t < best) best = t;
      }
      return best;
    }
    const tIn = segBox(o, d, mn, mx, best);
    if (tIn < 0) return best;
    const G = gridFor(g);
    if (!G) return best;
    // 箱を出る位置を求める(逆向きから同じ箱を判定)
    const tOut = (() => {
      const o2 = [o[0] + d[0], o[1] + d[1], o[2] + d[2]], d2 = [-d[0], -d[1], -d[2]];
      const r = segBox(o2, d2, mn, mx, 1);
      return r < 0 ? best : Math.min(best, 1 - r);
    })();
    const L = Math.hypot(d[0], d[2]) * Math.max(0, tOut - tIn);
    const n = Math.max(1, Math.ceil(L / (G.CS * 0.4)));
    G.q++;
    const A = G.A, st = G.st, off = G.off, idx = G.idx;
    for (let s = 0; s <= n; s++) {
      const t = tIn + (tOut - tIn) * s / n;
      const cx = Math.floor((o[0] + d[0] * t - G.x0) / G.CS), cz = Math.floor((o[2] + d[2] * t - G.z0) / G.CS);
      if (cx < 0 || cz < 0 || cx >= G.nx || cz >= G.nz) continue;
      const cell = G.cells[cz * G.nx + cx];
      if (!cell) continue;
      for (let c = 0; c < cell.length; c++) {
        const tr = cell[c];
        if (G.stamp[tr] === G.q) continue;
        G.stamp[tr] = G.q;
        const i0 = (idx ? idx[tr * 3] : tr * 3) * st + off, i1 = (idx ? idx[tr * 3 + 1] : tr * 3 + 1) * st + off, i2 = (idx ? idx[tr * 3 + 2] : tr * 3 + 2) * st + off;
        const r = segTri(o, d, A[i0], A[i0 + 1], A[i0 + 2], A[i1], A[i1 + 1], A[i1 + 2], A[i2], A[i2 + 1], A[i2 + 2]);
        if (r >= 0 && r < best) best = r;
      }
    }
    return best;
  }
  // ワールド座標の線分 a→b が地形に当たる位置(0..1)。当たらなければ null
  function castSeg(a, b, list) {
    let best = 1;                                                    // 1のまま = 当たらなかった
    for (const Mh of (list || TER.list)) {
      const I = Mh.__fcInv;
      if (!I) continue;
      const la = toLocal(I, a), lb = toLocal(I, b);
      best = castMesh(Mh, la, [lb[0] - la[0], lb[1] - la[1], lb[2] - la[2]], best);
    }
    return best < 1 ? best : null;
  }

  // 周囲を調べる(対象がいれば「対象の方向」を基準に): 8方向・正面の5段の高さ・天井・足元の地面・穴・水中か・対象との見通し
  const LVL = [0.4, 1.3, 2.3, 3.3, 4.3];                              // 足元からの高さ(1ブロックずつ)
  function probeRun(now) {
    const t0 = performance.now();
    BK.t = now;
    const M = S.on ? S.real : (S.main && S.main.__fcLast);
    if (!M) { BK.ok = false; return; }
    const e = [M[12], M[13], M[14]];
    terrainMeshes(now, e);
    const camYaw = Math.atan2(M[8], M[10]), feet = e[1] - EYE_H;
    const f = (cfg.pvp || cfg.blockTest) ? getFocus() : null;
    let yaw = camYaw, dh = Infinity;
    if (f) {                                                           // 回避で視点がずれていても「対象への道」を調べる
      const m = f.obj.matrixWorld.elements;
      dh = Math.hypot(m[12] - e[0], m[14] - e[2]);
      if (dh > 0.3) yaw = Math.atan2(-(m[12] - e[0]), -(m[14] - e[2]));
    }
    BK.dh = dh;
    const rays = [];
    const cast = (a, b, tag, ofs, list) => {
      const t = castSeg(a, b, list);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      rays.push({ a, b, t, tag });
      return t === null ? null : t * len + (ofs || 0);               // 体の中心からの距離
    };
    const R0 = 0.35, R1 = 2.0;                                        // 体の外側から飛ばす(自分の体に当たらないように)
    const ring = [], fw = [];
    for (let k = 0; k < 8; k++) {
      const ang = yaw + k * Math.PI / 4, dx = -Math.sin(ang), dz = -Math.cos(ang);
      const one = (h, tag) => cast([e[0] + dx * R0, feet + h, e[2] + dz * R0], [e[0] + dx * R1, feet + h, e[2] + dz * R1], tag + k, R0);
      if (k === 0) { for (let i = 0; i < LVL.length; i++) fw.push(one(LVL[i], 'f' + i + '_')); ring.push({ lo: fw[0], hi: fw[1] }); }
      else ring.push({ lo: one(0.4, 'lo'), hi: one(1.3, 'hi') });
    }
    const gd = cast([e[0], feet + 0.6, e[2]], [e[0], feet - 3, e[2]], 'down');
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const ga = cast([e[0] + fx * 1.1, feet + 0.6, e[2] + fz * 1.1], [e[0] + fx * 1.1, feet - 3, e[2] + fz * 1.1], 'ahead');
    const ce = cast([e[0], e[1], e[2]], [e[0], e[1] + 6, e[2]], 'up');   // 天井
    BK.ring = ring; BK.groundD = gd;
    BK.ok = TER.list.length > 0 && gd !== null;                       // 地形を認識できている(足元に地面がある)時だけ有効
    // 水中か: 腰から真上に線を飛ばして水面(fluidメッシュ)に当たれば水の中
    BK.water = TER.fluid.length > 0 && castSeg([e[0], feet + 0.9, e[2]], [e[0], feet + 40, e[2]], TER.fluid) !== null;
    // 対象より手前にあるものだけを障害物とみなす(対象の後ろの壁や、対象が壁際にいるだけでは避けない)
    const lim = Math.min(1.3, dh - 0.3);
    const blk = (d) => d !== null && d < lim;
    const fb = fw.map(blk);
    BK.wall = fb[1];
    BK.step = !BK.wall && fb[0];
    let top = -1; for (let i = 0; i < fb.length; i++) if (fb[i]) top = i;
    const ceilH = ce === null ? 99 : EYE_H + ce;                       // 足元から天井までの高さ
    BK.overOK = (BK.wall || BK.step) && top >= 0 && top < LVL.length - 1 && ceilH >= LVL[top + 1] + 1.0;   // 上を通り越せるか
    BK.pit = BK.ok && !BK.water && ga === null;
    const sc = (r) => (r.hi === null ? 2.5 : r.hi) + (r.lo === null ? 2.5 : r.lo) * 0.5;
    BK.prefer = (sc(ring[1]) + sc(ring[2])) >= (sc(ring[7]) + sc(ring[6])) ? 1 : -1;   // 1=左 / -1=右(空いている側)
    // 対象との間にブロックがあるか: 足元/胸/頭の3点のうち1点でも見通せれば「見えている」
    BK.los = false;
    if (f) {
      const m = f.obj.matrixWorld.elements;
      let blocked = 0, n = 0;
      for (const h of [0.3, 1.0, 1.7]) {
        const b = [m[12], m[13] + h, m[14]];
        const len = Math.hypot(b[0] - e[0], b[1] - e[1], b[2] - e[2]);
        const tt = castSeg(e, b);
        rays.push({ a: e.slice(), b, t: tt, tag: 'los' });
        n++;
        if (len > 1.5 && tt !== null && tt * len < len - 0.9) blocked++;
      }
      BK.los = n > 0 && blocked === n;
    }
    BK.rays = rays;
    BK.ms = performance.now() - t0;
    BK.gap = BK.ms > 8 ? 300 : 120;
    if (cfg.blockTest) {
      const dd = (v) => (v === null ? '  -  ' : v.toFixed(1).padStart(5));
      btEl.style.display = 'block';
      btEl.textContent =
        `ブロック探知テスト  ${BK.ok ? 'OK' : 'NG(地形/地面を検出できない)'}  ${BK.ms.toFixed(1)}ms\n` +
        `地形Mesh ${TER.meshes} (Instanced ${TER.inst})  三角形 ${TER.tris}  水Mesh ${TER.fl}\n` +
        `地面まで ${dd(gd)}m  水中:${BK.water ? 'はい' : 'いいえ'}  天井 ${dd(ce)}m\n` +
        `正面 壁:${BK.wall ? '有' : '無'} 段差:${BK.step ? '有' : '無'} 乗り越え:${BK.overOK ? '可' : '不可'} 前方の穴:${BK.pit ? '有' : '無'}\n` +
        `正面5段(下→上): ` + fw.map((v) => dd(v)).join(' ') + `\n` +
        `空いている側: ${BK.prefer > 0 ? '左' : '右'}   対象との間: ${f ? (BK.los ? 'ブロックで見えない' : '見通し良好') : '対象なし'}\n` +
        `8方向(胸): ` + ring.map((r) => dd(r.hi)).join(' ');
    }
  }
  // 判断(戻り値: 穴の手前で止まるべきならtrue)
  //  ・目の前に敵がいて見えている(engaged) → 避けない/登らない/止まらない = 殴ることを最優先
  //  ・水中で壁/段差 → 上から乗り越える(Space長押し)
  //  ・陸で1段 → ジャンプ / 壁 → 空いた側へ避ける / 壁越し → 横に回る / 穴 → 手前で止まる
  const OV = { until: 0 };
  function blockPlan(now, ctx) {
    if (ctx.engaged) {
      if (now < AV.until || S.aimOff) { AV.until = 0; S.aimOff = 0; AV.hist.length = 0; }
      OV.until = 0; BK.pitSince = 0;
      return false;
    }
    if ((BK.wall || BK.step) && BK.water && cfg.pvpOver && BK.overOK) { OV.until = now + 600; return false; }
    if (now < AV.until || ROT.left) return false;
    if (BK.step && !BK.water && now - BK.lastJump > 450) { BK.lastJump = now; tapKey(K_SPACE); return false; }
    const side = (why, ms) => {
      AV.side = BK.prefer; AV.until = now + ms; S.aimOff = AV.side * 1.25; AV.hist.length = 0; BK.lastWall = now;
      log(why, AV.side > 0 ? 'left' : 'right');
    };
    if (BK.wall) { side('wall → avoid', 600); return false; }
    if (cfg.pvpLos && BK.los && now - BK.lastLos > 1400) { BK.lastLos = now; side('block between → go around', 500); return false; }
    if (BK.pit && ctx.dyT > -1.5) {                                   // 敵が1.5m以上下にいる時以外は穴に落ちない
      if (!BK.pitSince) BK.pitSince = now;
      if (now - BK.pitSince > 1500) { BK.pitSince = 0; side('pit → go around', 700); return false; }
      return true;
    }
    BK.pitSince = 0;
    return false;
  }
  // テスト表示: 緑=空き / 赤=ブロックに当たった(赤点が当たった位置)
  function drawProbes(ctx, cam) {
    if (!BK.rays.length) return;
    const V = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements;
    ctx.save();
    for (const r of BK.rays) {
      const end = r.t === null ? r.b : [r.a[0] + (r.b[0] - r.a[0]) * r.t, r.a[1] + (r.b[1] - r.a[1]) * r.t, r.a[2] + (r.b[2] - r.a[2]) * r.t];
      const s0 = toScreen(r.a, V, P), s1 = toScreen(end, V, P);
      if (!s0 || !s1) continue;
      ctx.lineWidth = r.tag === 'los' ? 2.5 : 1.5;
      ctx.strokeStyle = r.tag === 'los' ? (r.t === null ? '#ffff55' : '#ff55ff') : (r.t === null ? 'rgba(80,255,120,.8)' : 'rgba(255,70,70,.95)');
      ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke();
      if (r.t !== null) { ctx.fillStyle = '#ff3030'; ctx.beginPath(); ctx.arc(s1.x, s1.y, 3, 0, 6.3); ctx.fill(); }
    }
    ctx.restore();
  }

  // ===== PvP bot: 詰まり検知 / 回避 =====
  const AV = { hist: [], until: 0, side: 1, count: 0, lastBlock: 0, chainStart: 0 };
  // Wで歩いているのに位置が進まない = 前がふさがれている
  function stuckCheck(now, e) {
    AV.hist.push({ t: now, x: e[0], z: e[2] });
    while (AV.hist.length && now - AV.hist[0].t > 700) AV.hist.shift();
    const h0 = AV.hist[0];
    if (!h0 || now - h0.t < 450) return false;
    if (Math.hypot(e[0] - h0.x, e[2] - h0.z) >= 0.45) return false;
    AV.hist.length = 0;
    return true;
  }
  // 詰まりが続いているか記録。5秒以上続いたらtrue(→ 1回転して周りを探す)
  function noteBlock(now) {
    const chain = now - AV.lastBlock < 3500;
    AV.count = chain ? AV.count + 1 : 0;
    if (!chain) AV.chainStart = now;
    AV.lastBlock = now;
    return now - AV.chainStart > 5000;
  }
  function updateAvoid(now, e, walking) {
    if (now < AV.until) { S.aimOff = AV.side * 1.25; return; }   // 回避中(約70°横を向いて歩く)
    if (S.aimOff) { S.aimOff = 0; AV.hist.length = 0; return; }  // 回避終了 → 相手の方へ向き直る
    if (!walking) { AV.hist.length = 0; return; }
    if (!stuckCheck(now, e)) return;
    if (noteBlock(now)) {                                         // 5秒詰まり続けた → 1回転
      startRotate(2 * Math.PI, now, 'stuck 5s');
      AV.count = 0; AV.chainStart = now;
      return;
    }
    AV.side = -AV.side;                                           // 毎回逆側を試す
    AV.until = now + 550 + 250 * Math.min(AV.count, 4);
    S.aimOff = AV.side * 1.25;
    if (cfg.pvpJump) tapKey(K_SPACE);
    log('blocked → avoid', AV.side > 0 ? 'left' : 'right', (AV.until - now) | 0, 'ms');
  }

  // ===== PvP bot: エンダーパール(3番 → 右クリック → 1番に戻る) =====
  const PEARL = { busy: false, last: 0 };
  function throwPearl(now, dist) {
    PEARL.busy = true; PEARL.last = now;
    const slot = digitKey(cfg.pvpPearlSlot), weapon = digitKey(cfg.pvpWeaponSlot);
    S.pitchBias = 0.5 * Math.asin(clamp(dist / 75, 0, 1));        // 放物線ぶん少し上を向く
    log('ender pearl', dist.toFixed(1) + 'm');
    tapKey(slot);
    setTimeout(() => { if (cfg.pvp) clickGame(2); }, 450);        // 狙いが落ち着いてから右クリック
    setTimeout(() => { tapKey(weapon); S.pitchBias = 0; PEARL.busy = false; S.slotTarget = null; }, 850);
    setTimeout(() => { tapKey(weapon); }, 1300);                  // 戻り損ねた時の保険(すでに武器なら何も起きない)
  }

  // ===== PvP bot: 歩く / 攻撃 =====
  // ===== 自動再接続: メニュー → PvPカード → Quick Play → 接続できたらAuto PvP ON =====
  const RJ = { stage: 'idle', since: 0, cardAt: 0, qpAt: 0, tries: 0, last: 0, calm: 0 };
  const visibleEl = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const findPvpCard = () => { for (const im of document.querySelectorAll('img[src*="/assets/pvp-"]')) if (visibleEl(im)) return im; return null; };
  const findQuickPlay = () => { for (const b of document.querySelectorAll('button')) if (/^quick\s*play$/i.test((b.textContent || '').trim()) && visibleEl(b)) return b; return null; };
  function fireClick(el) {
    const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...o, pointerType: 'mouse', isPrimary: true }) : new MouseEvent(t, o));
    }
  }
  // 「押し直し」で接続が最初からやり直しにならないよう、押したあとは長めに待つ(カード8秒 / Quick Play 30秒)
  function rejoinStep(now) {
    if (!cfg.autoRejoin) { RJ.stage = 'idle'; return; }
    if (now - RJ.last < 500) return;
    RJ.last = now;
    const card = findPvpCard(), qp = findQuickPlay();
    if (RJ.stage === 'idle') {
      if (!(RESUMED || cfg.rejoinAlways) || !(card || qp)) return;   // 自分で再読み込みした直後(または「常に」設定)のメニューだけ
      RJ.stage = 'menu'; RJ.since = now; RJ.cardAt = 0; RJ.qpAt = 0; RJ.tries = 0; RJ.calm = 0; RESUMED = false;
      log('rejoin: start');
    }
    if (now - RJ.since > 120000) { RJ.stage = 'idle'; toast('自動再接続: 時間切れ'); log('rejoin: timeout'); return; }
    const busy = (el) => el && (el.disabled || el.hasAttribute('data-loading') || el.getAttribute('aria-busy') === 'true');
    if (RJ.stage === 'menu') {
      if (qp) {
        if (busy(qp)) return;
        fireClick(qp); RJ.qpAt = now; RJ.stage = 'joining'; RJ.tries++; RJ.calm = 0; log('rejoin: Quick Play');
        return;
      }
      if (card && now - RJ.cardAt > 8000) {                           // モーダルが開くまで待つ(連打すると開閉してしまう)
        const t = card.closest('button,a,[role="button"]') || card;
        fireClick(t); RJ.cardAt = now; log('rejoin: PvP card');
      }
      return;
    }
    if (RJ.stage === 'joining') {
      if (!qp && !card) {                                             // メニューが消えた = 接続中/接続済み
        if (!(S.main && S.main.__fcLast)) return;
        if (!RJ.calm) { RJ.calm = now; return; }
        if (now - RJ.calm < 2500) return;                             // 消えたまま2.5秒安定 = 接続できた
        RJ.stage = 'idle';
        if (!cfg.pvp) setPvp(true);
        toast('自動再接続 完了 → Auto PvP ON');
        log('rejoin: done');
        return;
      }
      RJ.calm = 0;
      // メニューの部品が残っていても、接続中の可能性があるので30秒は何も押さない
      if (now - RJ.qpAt < 30000) return;
      if (RJ.tries >= 3) { RJ.stage = 'idle'; toast('自動再接続: 接続できませんでした'); log('rejoin: give up'); return; }
      RJ.stage = 'menu'; RJ.cardAt = 0;                               // 30秒たっても進まない → 最初からやり直す
      log('rejoin: retry from menu');
    }
  }

  // ===== 標的の乗り換え / 攻撃できない時の再読み込み =====
  const FT = { name: null, since: 0, hp: null };
  const RL = { armed: false, since: 0, hits: 0, warned: false };
  // 同じ標的と戦い続けてHPが動かないまま一定時間 → その標的を30秒だけ除外して別の標的へ。乗り換えたらtrue
  function fightWatch(now, f) {
    if (!cfg.pvpSwitch || (cfg.focusName || '').trim()) { FT.name = null; return false; }
    if (FT.name !== f.name) { FT.name = f.name; FT.since = now; FT.hp = null; return false; }
    const hp = S.hp.get(f.name);
    if (hp && now - hp.t < 3000) {
      if (FT.hp === null) FT.hp = hp.hearts;
      else if (Math.abs(hp.hearts - FT.hp) >= 0.5) { FT.hp = hp.hearts; FT.since = now; }   // HPが動いた = 戦えている
    }
    if (now - FT.since < cfg.pvpSwitchSec * 1000) return false;
    SKIP.set(f.name, now + 30000);
    log('target switch:', f.name, 'no HP change for', cfg.pvpSwitchSec, 's');
    toast(`${f.name} を${cfg.pvpSwitchSec}秒倒せず → 標的変更`);
    FT.name = null; S.autoName = null; S.aim.last = null; AV.until = 0; S.aimOff = 0; OV.until = 0;
    RL.armed = true; RL.since = now; RL.hits = S.hitCount; RL.warned = false;   // ここから攻撃できない時間を数える
    return true;
  }
  // 標的変更後に、一定時間1回も攻撃(クリック)できなければページを再読み込みして、PvPは再読み込み後に自動再開
  function reloadWatch(now) {
    if (!RL.armed) return;
    if (!cfg.pvp || S.on || !cfg.pvpReload) { RL.armed = false; return; }
    if (S.hitCount !== RL.hits) { RL.armed = false; return; }            // 攻撃できた → 解除
    const left = cfg.pvpReloadSec * 1000 - (now - RL.since);
    if (left <= 5000 && !RL.warned) { RL.warned = true; toast('攻撃できないため、5秒後にページを再読み込みします'); }
    if (left <= 0) {
      RL.armed = false;
      try { sessionStorage.setItem('fc_pvp_resume', '1'); } catch (e) {}
      location.reload();
    }
  }
  function pvpStep(now) {
    S.pvpW = false; S.pvpUp = false;
    S.pvpInfo = '';
    if (!cfg.pvp || S.on) { S.aimOff = 0; AV.until = 0; return; }
    if (panel.style.display === 'block') return;
    const lock = !!document.pointerLockElement;
    const e = realPos(), f = getFocus();
    if (!e) { S.pvpInfo = '(カメラ未捕獲)'; return; }
    reloadWatch(now);

    if (!f) {
      FT.name = null;
      S.aimOff = 0; AV.until = 0;
      if (!S.noTgtSince) S.noTgtSince = now;
      if (ROT.left) { S.pvpInfo = '周囲を探索中(回転)'; return; }
      const walking = cfg.pvpWalk && cfg.pvpWalkAlways;
      if (walking) {
        S.pvpW = true;
        if (bkFresh(now)) {                                   // 探知: 1段なら登る / 壁・穴なら明るい側へ回転
          if (BK.step && now - BK.lastJump > 450) { BK.lastJump = now; tapKey(K_SPACE); }
          else if (!ROT.left && (BK.wall || BK.pit)) { startRotate(BK.prefer * Math.PI / 2.5, now, BK.pit ? 'pit' : 'wall'); S.pvpW = false; }
        }
        if (!ROT.left && stuckCheck(now, e)) {
          if (noteBlock(now)) { startRotate(2 * Math.PI, now, 'stuck 5s'); S.pvpW = false; AV.count = 0; AV.chainStart = now; }
          else {
            startRotate((bkFresh(now) ? BK.prefer : (Math.random() < 0.5 ? 1 : -1)) * Math.PI / 2, now, 'blocked (no target)');
            if (cfg.pvpJump) tapKey(K_SPACE);
            S.pvpW = false;
          }
        }
      } else {
        AV.hist.length = 0;
      }
      const sc = cfg.pvpScan * 1000;
      if (sc > 0 && now - S.noTgtSince > sc && now - S.lastScan > sc) {
        S.lastScan = now;
        startRotate(2 * Math.PI, now, 'scan');
        S.pvpW = false;
      }
      S.pvpInfo = (cfg.pvpBotOnly ? 'botなし' : '対象なし') + (S.pvpW ? ' 前進中' : '') + (lock ? '' : ' (ロック外れ:画面クリック)');
      return;
    }

    S.noTgtSince = 0;
    if (fightWatch(now, f)) { S.pvpInfo = '標的変更'; return; }
    if (ROT.left) { ROT.left = 0; ROT.last = null; S.aim.last = null; }   // 対象を発見 → 回転を中止して追跡
    if (PEARL.busy) { S.pvpInfo = 'エンダーパール使用中'; return; }

    const m = f.obj.matrixWorld.elements;
    const dh = Math.hypot(m[12] - e[0], m[14] - e[2]);          // 水平距離
    const d3 = entDist(f, e);                                   // 3D距離
    let walk = cfg.pvpWalk && dh > cfg.pvpStop;
    // 目の前(攻撃範囲+0.8m)で見えている敵は、避けずに殴る
    const sightOk = !(cfg.pvpLos && bkFresh(now) && BK.los);
    const engaged = d3 <= cfg.pvpReach + 0.8 && sightOk;
    if (engaged) { if (AV.until || S.aimOff) { AV.until = 0; S.aimOff = 0; } AV.hist.length = 0; }
    else if (cfg.pvpWalk) updateAvoid(now, e, walk);
    if (ROT.left) { S.pvpInfo = '詰まり → 周囲を探索(1回転)'; return; }
    // 敵が自分より上にいる間はSpaceを押す(水中で浮上する用)。下なら押さない
    const dyT = m[13] - (e[1] - EYE_H);
    if (cfg.pvpSwim) { S.pvpUpOn = dyT > (S.pvpUpOn ? cfg.pvpSwimMargin * 0.5 : cfg.pvpSwimMargin); S.pvpUp = S.pvpUpOn; }
    else S.pvpUpOn = false;
    const pitStop = cfg.pvpWalk && bkFresh(now) ? blockPlan(now, { dyT, engaged }) : false;
    const climbing = now < OV.until;                            // 水中で壁を乗り越え中
    if (climbing) S.pvpUp = true;
    const avoiding = now < AV.until;
    if (avoiding && cfg.pvpWalk) walk = true;                   // 回避中は歩き続ける
    if (pitStop && !avoiding) walk = false;                     // 穴の手前で止まる
    const inReach = d3 <= cfg.pvpReach;
    // 距離が近いほど狙いのズレに厳しく(当たり判定の幅から計算)
    const tol = clamp(Math.atan2(0.45, Math.max(dh, 0.5)), 0.12, 0.35);
    const tolP = clamp(Math.atan2(0.8, Math.max(d3, 0.8)), 0.15, 0.6);   // 上下方向のズレの許容
    const facing = S.aim.ey < tol && S.aim.ep < tolP && !S.aimOff;
    const losOk = sightOk;                                       // 間にブロックがあれば殴らない

    // 遠い敵 + 直近で詰まっていない(=正面に障害物がなさそう) + 敵の方を向いている → パール
    if (cfg.pvpPearl && lock && !avoiding && !PEARL.busy && dh >= cfg.pvpPearlDist && dh <= 45 &&
        now - PEARL.last > cfg.pvpPearlCd * 1000 && now - Math.max(AV.lastBlock, BK.lastWall) > 3000 &&
        S.aim.ey < 0.25 && !S.aimOff && !isTyping(document.activeElement)) {
      throwPearl(now, d3);
      S.pvpInfo = 'エンダーパールを投げる';
      return;
    }

    if (walk) S.pvpW = true;
    if (cfg.pvpAttack && lock && inReach && facing && losOk && !isTyping(document.activeElement) && now - S.lastHit >= 1000 / cfg.pvpCps) {
      if (cfg.pvpSlotOnTarget && S.slotTarget !== f.name) {      // 新しい標的を殴る前に武器スロットへ
        S.slotTarget = f.name;
        tapKey(digitKey(cfg.pvpWeaponSlot));
        S.lastHit = now - 1000 / cfg.pvpCps + 120;               // 持ち替えが反映されるまで120ms待ってから殴る
      } else {
        S.lastHit = now;
        if (clickGame(0)) S.hitCount++;
      }
    }
    S.pvpInfo = `${f.name} ${d3.toFixed(1)}m 歩行:${walk ? 'ON' : '-'}${climbing ? ' 乗り越え↑' : ''}${engaged ? ' 近接' : ''}${avoiding ? ' 回避' + (AV.side > 0 ? '←' : '→') : ''} 攻撃:${inReach && facing && losOk ? 'ON' : (inReach && !losOk ? '壁' : '-')} (${S.hitCount})` + (lock ? '' : ' (ロック外れ:画面クリック)');
  }

  // ===== 常時W / ダッシュ(キー押しっぱなし) =====
  function holdStep(now) {
    const lockEl = document.pointerLockElement;
    const ok = !S.on && panel.style.display !== 'block' && (lockEl || !isTyping(document.activeElement));
    const walk = !!(ok && (cfg.autoW || S.pvpW));
    const dash = walk && cfg.dash;
    holdKey(HOLD.dash, dash, now, K_DASH[cfg.dashKey] || K_DASH.ControlLeft);
    holdKey(HOLD.w, walk, now, K_W);
    holdKey(HOLD.space, !!(ok && cfg.pvp && S.pvpUp), now, K_SPACE);   // 敵が上にいる間だけSpace
  }

  // ===== スキン変更(自分の体だけ・自分の画面だけ) =====
  const SKIN_B64 = {
    kirby: 'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAABVUlEQVR42u2bvU6EQBSFD4aHoNGKGh9gEwtr7KxsbMyWxm5NfIG1tbaxMdmEzp7C4AP4ClptyRNgwSYbCZsBxwk/850KhuEnH3fmXk6GQAZVb5+VLBRcnAY255vub3v9I3kuAAAAAAAAgM8KbPO88wc05Hnb52cIdOkU3W2kNNk3pEnd5tMcEMUPrdtTV9ilU5wud1tl6/68AWS5Ckm6PNfm+laSVLw8SVkuZXU7WYAsMOEIMBH9Xj/+On7y8er0jdi+8b7+AHUAAPgWGHcWcJ1FGAIAAAAAAOCzwmap21fH9ysiAAAAAMB8/ICmvhZXVR8/gAgAAADmNQeYVD2/j9tVvjnDDwAAAAAAAAAc8gOapS4R4FsEjL5SMxQyRAAARuYHuF5fYPt/ABEAAAD8sx8w9PqCbUkEAAAAAAAAAP6aBof2A6zXF5AGZ+4HuPYLmAR9B/ADvFBkLDfTyhEAAAAASUVORK5CYII=',
    toad: 'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAB50lEQVR42u1bIU/DQBR+tywpUzQYEjBDEAQGQwiQQIJa+AMkyBkEHjNJJiBYBAYJQWCbKRKaQCBBYBAMsZkJDNRtrgiyhJVyt/bttaP9PrX0eu9dv/vee9e7TpEB3W7X17VPvN9q+6tyRREDJv+lUollvxi348fWBhERzVweUhro++eiQDmHiiLBPutTN24qIRDmnxsCUIDphs7qsh9kPckkaPIPBSSZA7JYBpXJQVjp+UuOSZW+UfovBB1w6qupP7ddwn+khVBaMy/pX3FjvDe9KfrQphiPEsKhBPjtxlAGZteq1Lk///WbPQPMJImlMHcChlWA2AD+kwKajktNx82WAoIXPM8bUERtd32g/dR50c5YeedRq6jnswXtgGzb1to3KTaqonKfA0BA7qtAMOajYmnvNfR6q3ZAvfnG92LqrUJz9eNY9ltHn6JVBiEgZfjnjMedfeQAEAACQAAIEEZx3AcoveGi9rcXWQuh+sWd6AAty2L1N+0oIQcQAABAnvcDuAZ0e4DtqxVluseEvg1UARAAAkAACAABIAAEjN1+gOmwFAoAARl/FwiC+33BqM//oQAQAAJkcwD3+4JJ74H3AMycgBAAASAABIAAEJBjpP59gPT5v/h+ABcn10+s/vjfIHIAD19ZH7VFB6lPFQAAAABJRU5ErkJggg==',
  };
  const SKIN_LS = 'mb-freecam-skin-custom';
  const SK = { img: {}, root: null, base: null, applied: 'default', orig: new Map(), customUrl: '', parts: [], key3: '' };
  try { SK.customUrl = localStorage.getItem(SKIN_LS) || ''; } catch (e) {}
  function skinUrl(k) {
    if (k === 'custom') return SK.customUrl;
    return SKIN_B64[k] ? 'data:image/png;base64,' + SKIN_B64[k] : '';
  }
  function skinImage(url) {
    const c = SK.img[url];
    if (c) return c.complete && c.naturalWidth ? c : null;
    const im = new Image();
    im.onerror = () => { SK.img[url] = { bad: true }; log('skin load error'); };
    SK.img[url] = im;
    im.src = url;
    return null;
  }
  // 自分のスキン = 本体(SkinnedMesh)のPhongマテリアルが持つ幅64のテクスチャ
  function skinBaseTex(root) {
    let t = null;
    root.traverse((o) => {
      if (t || !o.isSkinnedMesh) return;
      for (const m of [].concat(o.material || [])) {
        const mp = m && m.map;
        if (mp && mp.image && (mp.image.width || 0) === 64 && m.isMeshPhongMaterial) { t = mp; return; }
      }
    });
    return t;
  }
  function skinMakeTex(base, img) {
    const t = new base.constructor(img);          // cloneは元テクスチャと画像を共有するので使わない
    for (const k of ['flipY', 'magFilter', 'minFilter', 'wrapS', 'wrapT', 'generateMipmaps', 'anisotropy', 'premultiplyAlpha', 'colorSpace', 'encoding']) {
      if (base[k] !== undefined) { try { t[k] = base[k]; } catch (e) {} }
    }
    for (const k of ['offset', 'repeat', 'center']) { if (base[k] && t[k] && t[k].copy) t[k].copy(base[k]); }
    t.rotation = base.rotation || 0;
    t.needsUpdate = true;
    return t;
  }
  function skinRestore() {
    for (const [o, m] of SK.orig) o.material = m;
    SK.orig.clear();
  }
  function skinApply(root, tex) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const was = o.material, arr = Array.isArray(was);
      let hit = false;
      const list = (arr ? was : [was]).map((m) => {
        if (m && m.map === SK.base) { hit = true; const c = m.clone(); c.map = tex; c.needsUpdate = true; return c; }
        return m;
      });
      if (hit) { if (!SK.orig.has(o)) SK.orig.set(o, was); o.material = arr ? list : list[0]; }
    });
  }

  // --- 3Dパーツ(テクスチャの外側レイヤーより立体的な形を、自分のモデルに足す) ---
  // 既存のオブジェクトからクラスを借りる(THREEが公開されていなくても動く)
  function skinClasses(root) {
    let Mesh = null, Geo = null, Attr = null, mat = null;
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (!Mesh && !o.isSkinnedMesh) Mesh = o.constructor;
      const g = o.geometry;
      if (!Geo && g && g.isBufferGeometry) {
        Geo = g.constructor;
        const p = g.attributes && g.attributes.position;
        if (p && !p.isInterleavedBufferAttribute) Attr = p.constructor;
      }
      if (!mat) for (const m of [].concat(o.material || [])) if (m && m.isMeshPhongMaterial) { mat = m; break; }
    });
    const T = window.THREE;
    if (T) { Mesh = Mesh || T.Mesh; Geo = Geo || T.BufferGeometry; Attr = Attr || T.BufferAttribute; }
    return Mesh && Geo && Attr && mat ? { Mesh, Geo, Attr, mat } : null;
  }
  function skGeoSphere(C, rx, ry, rz, half) {      // 楕円体(half=trueで上半分だけのドーム)
    const W = 20, H = half ? 8 : 14, pos = [], nor = [], idx = [];
    for (let y = 0; y <= H; y++) {
      const th = y / H * (half ? Math.PI / 2 : Math.PI);
      for (let x = 0; x <= W; x++) {
        const ph = x / W * Math.PI * 2;
        const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
        pos.push(nx * rx, ny * ry, nz * rz);
        const ax = nx / rx, ay = ny / ry, az = nz / rz, l = Math.hypot(ax, ay, az) || 1;
        nor.push(ax / l, ay / l, az / l);
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = y * (W + 1) + x, b = a + W + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new C.Geo();
    const set = (g.setAttribute || g.addAttribute).bind(g);
    set('position', new C.Attr(new Float32Array(pos), 3));
    set('normal', new C.Attr(new Float32Array(nor), 3));
    g.setIndex(idx);
    return g;
  }
  // 自分のモデルの正面(モデル座標の軸)。自動 = Freecamに入った時のカメラの向きから推定
  function skFront(root) {
    const f = cfg.skinFront;
    if (f === '+z') return [0, 1];
    if (f === '-z') return [0, -1];
    if (f === '+x') return [1, 0];
    if (f === '-x') return [-1, 0];
    const e = S.real;
    if (!e) return [0, 1];
    root.updateMatrixWorld(true);
    const m = root.matrixWorld.elements, dx = -e[8], dz = -e[10];
    const lx = dx * m[0] + dz * m[2], lz = dx * m[8] + dz * m[10];
    return Math.abs(lx) > Math.abs(lz) ? [Math.sign(lx), 0] : [0, Math.sign(lz) || 1];
  }
  function sk3Clear() {
    for (const o of SK.parts) {
      if (o.parent) o.parent.remove(o);
      try { o.geometry.dispose(); o.material.dispose(); } catch (e) {}
    }
    SK.parts = [];
  }
  function sk3Build(root, want) {
    sk3Clear();
    if (!cfg.skin3d || (want !== 'kirby' && want !== 'toad')) return;
    const C = skinClasses(root);
    if (!C) { log('skin3d: クラスを取得できませんでした'); return; }
    root.updateMatrixWorld(true);
    const me = root.matrixWorld.elements, L = 1 / (Math.hypot(me[4], me[5], me[6]) || 1);
    const fr = skFront(root), fx = fr[0], fz = fr[1], alongX = Math.abs(fx) === 1;
    const at = (lat, y, fw) => [fx * fw - fz * lat, y, fz * fw + fx * lat];       // 横・高さ・前 → モデル座標
    const rad = (rl, ry, rf) => (alongX ? [rf, ry, rl] : [rl, ry, rf]);
    const add = (hex, p, r, half) => {
      const m = C.mat.clone();
      m.map = null; m.alphaMap = null; m.color.setHex(hex); m.transparent = false; m.opacity = 1; m.side = 2; m.needsUpdate = true;
      const o = new C.Mesh(skGeoSphere(C, r[0], r[1], r[2], half), m);
      o.position.set(p[0] * L, p[1] * L, p[2] * L);
      o.scale.set(L, L, L);
      o.frustumCulled = false; o.visible = false;
      root.add(o); SK.parts.push(o);
    };
    if (want === 'kirby') {
      const cy = 0.98, rl = 0.58, ry = 0.80, rf = 0.52;
      const surf = (lat, y) => rf * Math.sqrt(Math.max(0, 1 - (lat / rl) ** 2 - ((y - cy) / ry) ** 2));
      add(0xffb3d1, at(0, cy, 0), rad(rl, ry, rf));                                   // 丸い体
      for (const s of [-1, 1]) {
        const ex = s * 0.13, ey = 1.32, f0 = surf(ex, ey);
        add(0x17237a, at(ex, ey, f0), rad(0.05, 0.11, 0.05));                         // 目
        add(0xffffff, at(ex, ey + 0.05, f0 + 0.03), rad(0.022, 0.03, 0.02));          // 目のハイライト
        add(0xff6f9d, at(s * 0.30, 1.10, surf(s * 0.30, 1.10) - 0.01), rad(0.075, 0.045, 0.03));   // ほっぺ
        add(0xff9cc2, at(s * 0.64, cy, 0), rad(0.17, 0.14, 0.14));                    // 手
        add(0xe23b5a, at(s * 0.22, 0.11, 0.12), rad(0.17, 0.11, 0.27));               // 赤い足
      }
      add(0xa8123f, at(0, 1.12, surf(0, 1.12)), rad(0.045, 0.025, 0.02));             // 口
    } else {
      const cy = 1.60, R = 0.42, RY = 0.40;
      add(0xf7f7f7, at(0, cy, 0), rad(R, RY, R), true);                               // キノコの傘(ドーム)
      const spot = (thDeg, phDeg, r) => {
        const th = thDeg * Math.PI / 180, ph = phDeg * Math.PI / 180, k = 0.86;
        add(0xe53935, at(R * Math.sin(th) * Math.cos(ph) * k, cy + RY * Math.cos(th) * k, R * Math.sin(th) * Math.sin(ph) * k), rad(r, r, r));
      };
      spot(0, 0, 0.11);
      for (const ph of [0, 90, 180, 270]) spot(50, ph, 0.10);
      for (const ph of [45, 135, 225, 315]) spot(78, ph, 0.09);
    }
  }
  function skinStep() {
    const want = cfg.skin || 'default';
    const root = S.self || SK.root;                // Freecamを切ってもスキンは残す
    if (!root) return;
    if (S.self && S.self !== SK.root) {
      if (SK.root) { skinRestore(); sk3Clear(); }
      SK.root = S.self; SK.base = null; SK.applied = 'default'; SK.key3 = '';
    }
    if (SK.applied !== want) {
      if (!SK.base) SK.base = skinBaseTex(root);
      if (SK.base) {
        if (want === 'default') { skinRestore(); SK.applied = 'default'; }
        else {
          const url = skinUrl(want), img = url ? skinImage(url) : null;
          if (img) { skinRestore(); skinApply(root, skinMakeTex(SK.base, img)); SK.applied = want; }
        }
      }
    }
    const key3 = want + '|' + (cfg.skin3d ? 1 : 0) + '|' + cfg.skinFront;
    if (S.on && S.self && key3 !== SK.key3) { sk3Build(S.self, want); SK.key3 = key3; }
    const vis = !!(S.on && cfg.showSelf && cfg.skin3d);   // 一人称で視界をふさがないよう、Freecam中だけ表示
    for (const p of SK.parts) if (p.visible !== vis) p.visible = vis;
  }
  panel.addEventListener('change', (e) => {
    const f = e.target;
    if (!f || f.id !== 'fc-skin-file' || !f.files || !f.files[0]) return;
    const fr = new FileReader();
    fr.onload = () => {
      SK.customUrl = String(fr.result);
      try { localStorage.setItem(SKIN_LS, SK.customUrl); } catch (er) {}
      cfg.skin = 'custom'; save(); syncPanel();
      SK.applied = '';
      toast('スキンを読み込みました');
    };
    fr.readAsDataURL(f.files[0]);
  });

  // ===== メインループ =====
  let prev = performance.now(), lastSlow = 0, lastHpRead = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;

    const slowGap = ROT.left ? 100 : 300;           // 回転中はタグの検出を細かく
    if (now - lastSlow > slowGap) {
      lastSlow = now;
      if (!S.on) S.main = pickMain();
      try { rematch(); } catch (e) { log('rematch error', e); }
      refreshPanelInfo();
    }
    if (now - lastHpRead > 120) {
      lastHpRead = now;
      try { readTooltipHp(now); } catch (e) {}
    }
    try { rejoinStep(now); } catch (e) { log('rejoin error', e); }
    if (!S.on && cfg.pvp && cfg.pvpBotOnly && cfg.pvpBotMode === '2') { try { tabStep(now); } catch (e) { log('tab error', e); } }
    if (now - BK.t > BK.gap && ((cfg.pvp && cfg.blockAware && !S.on) || cfg.blockTest)) {
      try { probeRun(now); } catch (e) { BK.ok = false; BK.t = now; log('probe error', e); }
    }
    if (!cfg.blockTest && btEl.style.display !== 'none') btEl.style.display = 'none';

    if (S.on) {
      if (cfg.lockOn) {
        const f = getFocus();
        if (f) { const a = aimAngles(S.pos, f); S.yaw = a.yaw; S.pitch = a.pitch; }
      }
      const k = S.keys;
      const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
      const f = [-sy * cp, sp, -cy * cp], r = [cy, 0, -sy];
      const fwd = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
      const rgt = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
      const up = (k.Space ? 1 : 0) - ((k.ShiftLeft || k.ShiftRight) ? 1 : 0);
      const fast = (k.ControlLeft || k.ControlRight) ? cfg.fastMul : 1;
      const v = cfg.speed * fast * dt;
      S.pos[0] += (f[0] * fwd + r[0] * rgt) * v;
      S.pos[1] += (f[1] * fwd + up) * v;
      S.pos[2] += (f[2] * fwd + r[2] * rgt) * v;
      hud.textContent = RP.on
        ? `REPLAY ${RP.paused ? '⏸' : '▶'} ${(RP.pos / 1000).toFixed(1)}/${(rpTotal() / 1000).toFixed(1)}秒 x${RP.speed}  [${KN(K('replay'))}:停止 / ${KN(K('rpPause'))}:一時停止 / ${KN(K('rpBack'))}${KN(K('rpFwd'))}:±5秒 / ${KN(K('rpSlow'))}${KN(K('rpFast'))}:速度]`
        : `FREECAM  速度 ${cfg.speed.toFixed(1)}${cfg.tickOn ? '  TICK x' + Number(cfg.tickMul).toFixed(1) : ''}  [${KN(K('freecam'))}:解除 / ${KN(K('panel'))}:設定 / ${KN(K('lock'))}:ロック]`;
    } else if (cfg.lockOn || cfg.pvp) {
      if (!(cfg.pvp && rotStep(now))) aimStep();
    } else {
      S.aim.last = null;
    }

    try { recordStep(now); } catch (e) { log('replay rec error', e); }
    try { rpStep(now, dt); } catch (e) { log('replay error', e); }
    try { assistStep(now, dt); } catch (e) { log('assist error', e); }
    try { pvpStep(now); } catch (e) { log('pvp error', e); }
    try { holdStep(now); } catch (e) { log('hold error', e); }
    try { imStep(now); } catch (e) { log('invmove error', e); }
    try { skinStep(); } catch (e) { log('skin error', e); }
    try { oreStep(now); } catch (e) { log('ore error', e); }

    if (!S.on) {
      if (cfg.pvp) {
        hud.style.display = 'block';
        hud.textContent = `PVP BOT${cfg.dash ? ' + DASH' : ''}  ${S.pvpInfo || '対象なし'}${cfg.pvpBotOnly && cfg.pvpBotMode === '2' ? '  [Tab:' + TAB.names.size + '人]' : ''}    ${cfg.pvpReload ? '[再読込:ON]' : ''}${cfg.tickOn ? ' [TICK x' + Number(cfg.tickMul).toFixed(1) + ']' : ''}  [${KN(K('pvp'))}:解除 / ${KN(K('panel'))}:設定]`;
      } else if (cfg.tickOn) {
        hud.style.display = 'block';
        hud.textContent = `TICK x${Number(cfg.tickMul).toFixed(1)}  [${KN(K('tick'))}:解除]`;
      } else {
        hud.style.display = 'none';
      }
    }

    try { warnStep(now); } catch (e) {}
    try { distStep(); } catch (e) {}
    if (now - S.lastOverlay > 150) { S.lastOverlay = now; try { overlay(); } catch (e) {} }
    if (now - TK.rafT >= 1000) { TK.rafPs = TK.raf; TK.raf = 0; TK.rafT = now; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ===== デバッグ =====
  window.__fcDump = () => {
    const ca = canvasAspect();
    console.table([...S.cams].map((c) => ({
      id: c.id, fov: c.fov, aspect: +c.aspect.toFixed(3), moved: !!c.__fcMoved,
      score: scoreCam(c, ca), main: c === pickMain(),
    })));
  };
  window.__fcScene = () => {
    const sc = getScene();
    if (!sc) return console.log('scene未捕獲');
    console.log('scene children:', sc.children.length);
    console.table(sc.children.slice(0, 80).map((c) => ({
      type: c.type, name: c.name, kids: c.children.length, visible: c.visible,
      x: +c.matrixWorld.elements[12].toFixed(1), y: +c.matrixWorld.elements[13].toFixed(1), z: +c.matrixWorld.elements[14].toFixed(1),
    })));
  };
  window.__fcEntities = () => {
    console.table([...S.ents.values()].map((e) => ({
      name: e.name, bot: isBot(e), type: e.obj.type, kids: e.obj.children.length, visible: e.obj.visible, h: +e.h.toFixed(2),
      x: +e.obj.matrixWorld.elements[12].toFixed(1), y: +e.obj.matrixWorld.elements[13].toFixed(1), z: +e.obj.matrixWorld.elements[14].toFixed(1),
    })));
    console.log('self:', S.self);
  };
  // ネームタグ(span[data])の生の状態。名前が0件になる時の原因調査用
  window.__fcTagRaw = () => {
    console.table([...document.querySelectorAll('span[data]')].map((sp) => {
      const p = sp.parentElement, r = p.getBoundingClientRect(), cs = getComputedStyle(p);
      return {
        name: sp.textContent.slice(0, 24), pos: cs.position, display: cs.display, vis: cs.visibility,
        w: +r.width.toFixed(0), x: +(r.left + r.width / 2).toFixed(0), y: +(r.top + r.height / 2).toFixed(0),
        inLayer: tagLayer.contains(p), marked: p.hasAttribute('data-fc-tag'), style: (p.getAttribute('style') || '').slice(0, 110),
      };
    }));
  };
  window.__fcTagDebug = () => {
    const cam = S.main;
    if (!cam || !cam.__fcLast) return console.log('カメラ未捕獲');
    const real = S.on ? S.real : cam.__fcLast;
    const V = invRigid(real), P = cam.projectionMatrix.elements;
    refreshRect();
    console.table(findTags().map((el) => {
      const t = tagPos(el), name = tagName(el), ent = S.ents.get(name);
      let pr = null;
      if (ent) { const m = ent.obj.matrixWorld.elements; pr = toScreen([m[12], m[13] + ent.h, m[14]], V, P); }
      return {
        name, tagX: t && +t.x.toFixed(1), tagY: t && +t.y.toFixed(1),
        predX: pr && +pr.x.toFixed(1), predY: pr && +pr.y.toFixed(1), h: ent && +ent.h.toFixed(2),
      };
    }));
  };
  window.__fcAim = () => console.log('aim gains', S.aim.x.g, S.aim.y.g);
  // 自分のモデル(Freecam中に実行): 子要素の構成と、元々隠れていたものを表示
  // 自分のモデルの骨・パーツ一覧(Freecam中に実行): 3Dパーツの位置合わせ用
  window.__fcBones = () => {
    if (!S.self) return console.log('self=null (FreecamをONにしてから実行)');
    const rows = [];
    S.self.traverse((o) => {
      const g = o.geometry;
      if (g && !g.boundingBox && g.computeBoundingBox) g.computeBoundingBox();
      const b = g && g.boundingBox;
      rows.push({
        type: o.type, name: o.name, parent: o.parent && o.parent.name,
        x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2),
        sx: b ? +(b.max.x - b.min.x).toFixed(2) : '', sy: b ? +(b.max.y - b.min.y).toFixed(2) : '', sz: b ? +(b.max.z - b.min.z).toFixed(2) : '',
      });
    });
    console.table(rows);
  };
  window.__fcSkin = () => console.log({ applied: SK.applied, base: !!SK.base, parts: SK.parts.length, key3: SK.key3, front: S.self ? skFront(S.self) : null });
  window.__fcSelf = () => {
    if (!S.self) return console.log('self=null (FreecamをONにしてから実行)');
    console.table(S.self.children.map((c) => ({
      type: c.type, name: c.name, kids: c.children.length, wasHidden: S.selfPrev.has(c), visible: c.visible,
      x: +c.position.x.toFixed(2), y: +c.position.y.toFixed(2), z: +c.position.z.toFixed(2),
      rotX: +c.rotation.x.toFixed(2), rotY: +c.rotation.y.toFixed(2),
    })));
  };
  // 自分の周り(3m以内)にあるグループ一覧。「自分が2つ見える」原因調査用(Freecam中に実行)
  window.__fcNearSelf = () => {
    const real = S.on ? S.real : (S.main && S.main.__fcLast);
    if (!real) return console.log('カメラ未捕獲');
    const rows = collectCands().map((c) => {
      const m = c.obj.matrixWorld.elements;
      return {
        type: c.obj.type, kids: c.obj.children.length, visible: c.obj.visible,
        dh: +Math.hypot(m[12] - real[12], m[14] - real[14]).toFixed(2), dy: +(m[13] - real[13]).toFixed(2),
        isSelf: c.obj === S.self, isDup: S.dup.includes(c.obj),
        named: [...S.ents.values()].some((e) => e.obj === c.obj),
      };
    }).filter((r) => r.dh < 3).sort((a, b) => a.dh - b.dh);
    console.table(rows);
  };
  // 自分(真っ黒)と他人のマテリアル比較(Freecam中に、他のプレイヤーが見えている状態で実行)
  window.__fcSelfMat = () => {
    const dump = (root, label) => {
      const rows = [];
      root.traverse((o) => {
        if (!o.isMesh) return;
        for (const m of [].concat(o.material || [])) {
          const t = m.map;
          rows.push({
            who: label, mesh: o.name || o.type, mat: m.type,
            color: m.color ? '#' + m.color.getHexString() : '-',
            map: !!t, img: !!(t && t.image),
            imgW: t && t.image ? (t.image.width || t.image.videoWidth || 0) : 0,
            texVer: t ? t.version : 0,
            op: m.opacity, trans: m.transparent, colorWrite: m.colorWrite, depthWrite: m.depthWrite,
            side: m.side, meshVisible: o.visible, shader: !!m.isShaderMaterial,
          });
        }
      });
      return rows;
    };
    const other = [...S.ents.values()][0];
    console.table([...(S.self ? dump(S.self, 'self') : []), ...(other ? dump(other.obj, other.name) : [])]);
    if (!S.self) console.log('self=null (FreecamをONにしてから実行)');
  };
  // 体力表示(.mbh-row)の読み取り確認: プレイヤーを見ている間に実行
  window.__fcHpDebug = () => {
    const rows = [...document.querySelectorAll('.mbh-row')].map((row) => {
      const r = row.getBoundingClientRect(), info = heartInfo(row), own = hpOwner(row);
      return {
        x: +r.left.toFixed(0), y: +r.top.toFixed(0), w: +r.width.toFixed(0),
        hearts: info ? +info.hearts.toFixed(2) : null, max: info ? info.max : null,
        reds: info ? info.reds.join(',') : '', owner: own ? own.name : null,
        parentText: ((row.parentElement && row.parentElement.textContent) || '').slice(0, 40),
      };
    });
    console.table(rows);
    console.log('記録済みの体力:', [...S.hp.entries()].map(([n, v]) => `${n}: ${v.hearts.toFixed(1)}/${v.max}`));
    console.log('満タンの赤ピクセル基準:', HEART_MAX);
  };
  // プレイヤーのGroupの中身(体力などのデータの手がかり探し)
  window.__fcProbe = (name) => {
    const e = name ? findByName(name) : [...S.ents.values()][0];
    if (!e) return console.log('プレイヤー未検出');
    const o = e.obj;
    console.log('name:', e.name, 'keys:', Object.keys(o));
    try { console.log('userData:', JSON.parse(JSON.stringify(o.userData || {}))); } catch (er) { console.log('userData:', o.userData); }
    console.table(o.children.map((c) => {
      let ud = ''; try { ud = JSON.stringify(c.userData || {}).slice(0, 80); } catch (er) {}
      return { type: c.type, name: c.name, kids: c.children.length, visible: c.visible, userData: ud };
    }));
  };
  // プレイヤーのオブジェクトから health/hp などの名前のデータを深く探す
  window.__fcHpScan = (name) => {
    const e = name ? findByName(name) : [...S.ents.values()][0];
    if (!e) return console.log('プレイヤー未検出');
    const re = /health|hp|heart|life|hurt|damage|absorb/i;
    const skip = new Set(['parent', 'children', 'geometry', 'material', 'matrix', 'matrixWorld', 'matrixWorldInverse',
      'modelViewMatrix', 'normalMatrix', 'quaternion', 'rotation', 'position', 'scale', 'layers', 'up']);
    const seen = new WeakSet(), hits = [];
    let budget = 4000;
    const walk = (o, path, d) => {
      if (!o || typeof o !== 'object' || seen.has(o) || d > 4 || budget-- <= 0) return;
      seen.add(o);
      let keys = []; try { keys = Object.keys(o); } catch (er) {}
      for (const k of keys) {
        if (skip.has(k)) continue;
        let v; try { v = o[k]; } catch (er) { continue; }
        if (re.test(k)) hits.push({ path: path + '.' + k, type: typeof v, value: (v && typeof v === 'object') ? '[object]' : v });
        if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, path + '.' + k, d + 1);
      }
    };
    walk(e.obj, 'obj', 0);
    e.obj.traverse((c) => {
      if (c !== e.obj && c.userData && Object.keys(c.userData).length) walk(c.userData, 'child[' + (c.name || c.type) + '].userData', 1);
    });
    console.log('obj keys:', Object.keys(e.obj));
    console.table(hits.slice(0, 60));
    if (!hits.length) console.log('health/hp系の名前のデータは見つかりませんでした');
  };
  // 地形メッシュの構造調査(ブロック回避を精密にするための下調べ)
  window.__fcBlocks = () => {
    const sc = getScene();
    if (!sc) return console.log('scene未捕獲');
    const p = realPos();
    const rows = [];
    sc.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry, pos = g && g.attributes && g.attributes.position;
      if (!pos || pos.count < 500) return;
      let size = '-';
      try {
        if (!g.boundingBox) g.computeBoundingBox();
        const b = g.boundingBox;
        size = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v) => v.toFixed(0)).join('x');
      } catch (er) {}
      const m = o.matrixWorld.elements;
      rows.push({
        type: o.type, name: o.name, verts: pos.count, idx: g.index ? g.index.count : 0,
        attrs: Object.keys(g.attributes).join(','), inst: !!o.isInstancedMesh, size,
        x: +m[12].toFixed(0), y: +m[13].toFixed(0), z: +m[14].toFixed(0),
        dist: p ? +Math.hypot(m[12] - p[0], m[14] - p[2]).toFixed(0) : null,
      });
    });
    rows.sort((a, b) => (a.dist ?? 0) - (b.dist ?? 0));
    console.log('大きいメッシュ数:', rows.length);
    console.table(rows.slice(0, 25));
  };

  // ブロック探知のテスト: ゲーム内で実行 → 結果表を出す。ついでに画面にも線を表示
  window.__fcBlockTest = () => {
    const wasOn = cfg.blockTest;
    cfg.blockTest = true;
    TER.t = 0; probeRun(performance.now());
    console.log('[ブロック探知テスト]', BK.ok ? 'OK(地形と地面を認識)' : 'NG');
    console.log(`地形Mesh=${TER.meshes} (Instanced=${TER.inst}) 三角形=${TER.tris} 水Mesh=${TER.fl} 所要=${BK.ms.toFixed(1)}ms 水中=${BK.water} 乗り越え可=${BK.overOK}`);
    console.log(`地面までの距離=${BK.groundD === null ? '検出できず' : BK.groundD.toFixed(2) + 'm'}(立っていれば0.6〜1.0付近が目安: 足元の高さ+0.6から測るため)`);
    console.table(BK.rays.map((r) => ({ ray: r.tag, hit: r.t !== null, frac: r.t === null ? '' : +r.t.toFixed(2) })));
    if (!TER.meshes) console.log('地形Meshが見つかりません。__fcBlocks() の結果を見せてください');
    if (!wasOn) setTimeout(() => { cfg.blockTest = false; }, 6000);   // 6秒だけ画面に表示
  };
  window.__fcTab = () => {
    scanTabList(performance.now());
    console.log('Tab一覧の人数:', TAB.names.size, [...TAB.names]);
    console.table([...S.ents.values()].map((en) => ({ name: en.name, inTab: TAB.names.has(en.name.trim().toLowerCase()), bot2: isBotTab(en), bot1: (() => { try { return new RegExp(cfg.botRegex || DEF.botRegex).test(en.name); } catch (er) { return null; } })() })));
    console.log('Tabを押したまま実行すると一覧が読めます(自動更新がONなら自動で開きます)');
  };
  log('loaded');
})();