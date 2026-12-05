/* Operation BLACKOUT - visual effects + sound (owner: Umaima)
   Loaded on every page after game.js. Nothing here affects game logic:
   it only adds motion, graphics and sound on top.

   1. SFX       - sounds made in code with the Web Audio API (no audio files)
   2. Background - particle network on a canvas that reacts to the mouse
   3. Scramble  - headings "decode" from random characters
   4. Glitch    - h1 titles glitch every few seconds
   5. Spotlight + tilt on panels
   6. Burst     - coloured shards when a room is cleared
   7. Watcher   - plays sounds/effects when the page shows a result */

/* ================= 1. SOUND ================= */
const SFX = (() => {
  let ctx = null;
  let muted = localStorage.getItem('blackout_muted') === '1';

  // Browsers only allow audio after the user clicks or types once
  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // One beep: wave type, start + end frequency, length, volume, delay
  function tone(type, f1, f2, dur, vol = 0.12, delay = 0) {
    if (muted) return;
    const a = audio();
    const t = a.currentTime + delay;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    osc.frequency.exponentialRampToValueAtTime(f2, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // Short burst of noise (used for the "glitch" in error sounds)
  function noise(dur, vol = 0.08, delay = 0) {
    if (muted) return;
    const a = audio();
    const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = a.createBufferSource();
    const gain = a.createGain();
    gain.gain.value = vol;
    src.buffer = buf;
    src.connect(gain).connect(a.destination);
    src.start(a.currentTime + delay);
  }

  return {
    click:   () => tone('square', 900, 600, 0.05, 0.05),
    hover:   () => tone('sine', 1400, 1600, 0.04, 0.025),
    key:     () => tone('square', 1800 + Math.random() * 400, 1200, 0.025, 0.02),
    blip:    () => tone('square', 700 + Math.random() * 300, 500, 0.02, 0.018),
    tick:    () => tone('sine', 1000, 1000, 0.05, 0.06),
    success: () => { tone('triangle', 660, 660, 0.1, 0.12); tone('triangle', 990, 990, 0.18, 0.12, 0.09); },
    error:   () => { tone('sawtooth', 220, 110, 0.25, 0.09); noise(0.12, 0.05); },
    hint:    () => { tone('sine', 1200, 1200, 0.08, 0.08); tone('sine', 1600, 1600, 0.12, 0.08, 0.08); },
    cleared: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.22, 0.13, i * 0.11)),
    alarm:   () => { for (let i = 0; i < 4; i++) tone('sawtooth', 880, 440, 0.22, 0.08, i * 0.25); },
    unlock:  () => {
      [0, 0.12, 0.24, 0.36].forEach(d => tone('square', 300, 300, 0.05, 0.08, d)); // 4 lock clicks
      [392, 523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.35, 0.12, 0.55 + i * 0.12));
    },
    isMuted: () => muted,
    toggle() {
      muted = !muted;
      localStorage.setItem('blackout_muted', muted ? '1' : '0');
      if (!muted) this.success();
      return muted;
    }
  };
})();

// mute button in the top bar
function addMuteButton() {
  const timer = document.getElementById('timer');
  if (!timer) return;
  const btn = document.createElement('button');
  btn.className = 'ghost sound-btn';
  btn.title = 'Sound on/off';
  const draw = () => {
    btn.innerHTML = SFX.isMuted()
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8a5 5 0 0 1 0 8M20 5a9 9 0 0 1 0 14"/></svg>';
  };
  btn.onclick = e => { e.stopPropagation(); SFX.toggle(); draw(); };
  draw();
  timer.parentNode.insertBefore(btn, timer);
}

/* ================= 2. BACKGROUND NETWORK ================= */
function startBackground() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.id = 'fx-bg';
  document.body.prepend(canvas);
  const c = canvas.getContext('2d');
  const rgb = getComputedStyle(document.body).getPropertyValue('--accent-rgb').trim() || '177,140,255';
  const mouse = { x: -999, y: -999 };
  let W, H, dots;

  function resize() {
    W = canvas.width = innerWidth;
    H = canvas.height = innerHeight;
    const count = Math.min(70, Math.floor(W * H / 22000));
    dots = Array.from({ length: count }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35
    }));
  }
  addEventListener('resize', resize);
  addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  resize();

  (function frame() {
    c.clearRect(0, 0, W, H);
    for (const d of dots) {
      d.x += d.vx; d.y += d.vy;
      if (d.x < 0 || d.x > W) d.vx *= -1;
      if (d.y < 0 || d.y > H) d.vy *= -1;
      // dots drift gently toward the mouse
      const mx = mouse.x - d.x, my = mouse.y - d.y, md = Math.hypot(mx, my);
      if (md < 180) { d.x += mx * .004; d.y += my * .004; }
      c.fillStyle = 'rgba(' + rgb + ',.7)';
      c.fillRect(d.x - 1, d.y - 1, 2.5, 2.5);
    }
    // lines between close dots, and from dots to the mouse
    for (let i = 0; i < dots.length; i++) {
      for (let j = i + 1; j < dots.length; j++) {
        const a = dots[i], b = dots[j], dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < 130) {
          c.strokeStyle = 'rgba(' + rgb + ',' + (0.18 * (1 - dist / 130)) + ')';
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        }
      }
      const md = Math.hypot(dots[i].x - mouse.x, dots[i].y - mouse.y);
      if (md < 180) {
        c.strokeStyle = 'rgba(' + rgb + ',' + (0.4 * (1 - md / 180)) + ')';
        c.beginPath(); c.moveTo(dots[i].x, dots[i].y); c.lineTo(mouse.x, mouse.y); c.stroke();
      }
    }
    requestAnimationFrame(frame);
  })();
}

/* ================= 3. TEXT SCRAMBLE ================= */
const GLYPHS = '!<>-_\\/[]{}=+*^?#01ABCDEFX';
function scramble(el, sound = false) {
  const target = el.dataset.text || el.textContent;
  el.dataset.text = target;
  let frame = 0;
  const total = target.length * 2 + 10;
  clearInterval(el._scr);
  el._scr = setInterval(() => {
    let out = '';
    for (let i = 0; i < target.length; i++) {
      if (target[i] === ' ' || frame > i * 2 + 8) out += target[i];
      else out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    }
    el.textContent = out;
    if (sound && frame % 3 === 0) SFX.blip();
    if (++frame > total) { clearInterval(el._scr); el.textContent = target; }
  }, 30);
}

/* ================= 5. SPOTLIGHT + TILT ================= */
function wirePanels(root = document) {
  root.querySelectorAll('.panel').forEach(p => {
    if (p._fx) return;
    p._fx = true;
    p.addEventListener('mousemove', e => {
      const r = p.getBoundingClientRect();
      p.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      p.style.setProperty('--my', (e.clientY - r.top) + 'px');
      if (p.classList.contains('tilt')) {
        const rx = ((e.clientY - r.top) / r.height - .5) * -8;
        const ry = ((e.clientX - r.left) / r.width - .5) * 8;
        p.style.transform = 'perspective(800px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateY(-4px)';
      }
    });
    p.addEventListener('mouseleave', () => {
      p.style.setProperty('--my', '-200px');
      if (p.classList.contains('tilt')) p.style.transform = '';
    });
    if (p.classList.contains('tilt')) p.addEventListener('mouseenter', SFX.hover);
  });
}

/* ================= 6. SHARD BURST ================= */
function burst(x = innerWidth / 2, y = innerHeight / 2) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;z-index:190;pointer-events:none';
  canvas.width = innerWidth; canvas.height = innerHeight;
  document.body.appendChild(canvas);
  const c = canvas.getContext('2d');
  const css = getComputedStyle(document.body);
  const colours = [css.getPropertyValue('--accent'), css.getPropertyValue('--accent-2'), '#3ef0a6', '#ffffff'];
  const shards = Array.from({ length: 140 }, () => {
    const ang = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 9;
    return { x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 4, r: Math.random() * 6,
             s: 3 + Math.random() * 7, spin: (Math.random() - .5) * .4, col: colours[Math.floor(Math.random() * 4)] };
  });
  let life = 0;
  (function frame() {
    c.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of shards) {
      s.vy += .25; s.vx *= .985; s.x += s.vx; s.y += s.vy; s.r += s.spin;
      c.save(); c.translate(s.x, s.y); c.rotate(s.r);
      c.globalAlpha = Math.max(0, 1 - life / 100);
      c.fillStyle = s.col;
      c.beginPath(); c.moveTo(0, -s.s); c.lineTo(s.s * .6, s.s); c.lineTo(-s.s * .6, s.s * .4); c.fill();
      c.restore();
    }
    if (++life < 100) requestAnimationFrame(frame); else canvas.remove();
  })();
}

/* ================= 7. WATCHER ================= */
// Watches the page for new result messages and reacts with sound + effects
function watchPage() {
  new MutationObserver(muts => {
    for (const m of muts) {
      for (const node of m.addedNodes) {
        if (node.nodeType !== 1) continue;
        const msg = node.matches('.msg') ? node : node.querySelector && node.querySelector('.msg');
        if (node.closest && node.closest('#hint-box')) { SFX.hint(); continue; }
        if (msg && msg.classList.contains('bad')) {
          SFX.error();
          const panel = msg.closest('.panel') || msg.parentElement;
          if (panel) { panel.classList.remove('hit'); void panel.offsetWidth; panel.classList.add('hit'); }
          const flash = document.createElement('div');
          flash.className = 'redflash';
          document.body.appendChild(flash);
          setTimeout(() => flash.remove(), 450);
        } else if (msg && msg.classList.contains('ok') && !node.querySelector('.flag-banner')) {
          SFX.success();
        }
        const banner = node.matches('.flag-banner') ? node : node.querySelector && node.querySelector('.flag-banner');
        if (banner) {
          SFX.cleared();
          setTimeout(() => {
            const r = banner.getBoundingClientRect();
            burst(r.left + r.width / 2, Math.min(innerHeight / 2, r.top + 80));
          }, 350);
          banner.querySelectorAll('h2').forEach(h => scramble(h));
        }
        if (node.id === 'game-overlay') SFX.alarm();
        wirePanels(node.nodeType === 1 ? node.parentNode || document : document);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

/* ================= start ================= */
document.addEventListener('DOMContentLoaded', () => {
  startBackground();
  addMuteButton();
  wirePanels();
  watchPage();

  // headings decode in, h1s glitch
  document.querySelectorAll('h1, .wrap > section h2').forEach((h, i) => setTimeout(() => scramble(h), i * 120));
  document.querySelectorAll('h1').forEach(h => { h.classList.add('glitch'); h.dataset.text = h.textContent; });

  // sounds for clicks and typing
  document.addEventListener('click', e => { if (e.target.closest('button, .btn, .mail-item')) SFX.click(); });
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea') && e.key.length === 1) SFX.key();
  });
  document.addEventListener('input', e => { if (e.target.type === 'range') SFX.blip(); });

  // clock ticks during the final minute
  setInterval(() => {
    const t = document.getElementById('timer');
    if (t && t.classList.contains('danger') && !document.getElementById('game-overlay')) SFX.tick();
  }, 1000);
});
