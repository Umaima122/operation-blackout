/* Operation BLACKOUT - shared game engine (owner: Umaima)
   Every page loads this file. It keeps the whole game state in localStorage,
   so each room can be its own page and its own team member's file. */

const GAME_KEY = 'blackout_state';
const TIME_LIMIT = 20 * 60 * 1000;   // 20 minutes in ms
const HINT_PENALTY = 60 * 1000;      // each hint costs 1 minute
const ROOM_ORDER = ['crypto', 'phishing', 'forensics', 'terminal'];
const ROOM_TITLES = {
  crypto: 'Room 1 - Crypto Vault',
  phishing: 'Room 2 - Phishing Inbox',
  forensics: 'Room 3 - Forensics Lab',
  terminal: 'Room 4 - Hacker Terminal'
};

// ---------- state helpers ----------
function freshState() {
  return { startedAt: null, finishedAt: null, penalty: 0, solved: {}, hints: {} };
}

function getState() {
  try {
    const saved = JSON.parse(localStorage.getItem(GAME_KEY));
    return saved ? Object.assign(freshState(), saved) : freshState();
  } catch (e) {
    return freshState();
  }
}

function saveState(state) {
  localStorage.setItem(GAME_KEY, JSON.stringify(state));
}

function startGame() {
  const state = freshState();
  state.startedAt = Date.now();
  saveState(state);
  return state;
}

function resetGame() {
  localStorage.removeItem(GAME_KEY);
  // clear the Room 4 cookie too, so a replay starts as "guest" again
  document.cookie = 'role=; path=/; max-age=0';
}

// time left = limit - time passed - hint penalties
function timeLeft(state = getState()) {
  if (!state.startedAt) return TIME_LIMIT;
  const end = state.finishedAt || Date.now();
  return Math.max(0, TIME_LIMIT - (end - state.startedAt) - state.penalty);
}

function formatTime(ms) {
  const total = Math.ceil(ms / 1000);
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return m + ':' + s;
}

// A room is open when every room before it has been solved
function isUnlocked(room, state = getState()) {
  const i = ROOM_ORDER.indexOf(room);
  return ROOM_ORDER.slice(0, i).every(r => state.solved[r]);
}

function totalHintsUsed(state = getState()) {
  return Object.values(state.hints).reduce((a, b) => a + b, 0);
}

// ---------- called by rooms ----------

// Rooms call this when solved, e.g. completeRoom('crypto', 'BL4C')
function completeRoom(name, fragment) {
  const state = getState();
  if (!state.solved[name]) {
    state.solved[name] = fragment;
    saveState(state);
  }
  return state;
}

function isSolved(name) {
  return Boolean(getState().solved[name]);
}

// Shows the next hint in #hint-box and takes 1 minute off the clock.
// hints = array of 2 hint strings defined by the room.
function useHint(room, hints) {
  const state = getState();
  const used = state.hints[room] || 0;
  if (used >= hints.length) return;
  state.hints[room] = used + 1;
  state.penalty += HINT_PENALTY;
  saveState(state);
  renderHints(room, hints);
  tickTimer();
}

// Re-draws hints already bought (so they survive a page refresh)
function renderHints(room, hints) {
  const box = document.getElementById('hint-box');
  const btn = document.getElementById('hint-btn');
  if (!box) return;
  const used = getState().hints[room] || 0;
  box.innerHTML = hints.slice(0, used)
    .map((h, i) => '<div class="msg">HINT ' + (i + 1) + ': ' + h + '</div>').join('');
  if (btn) {
    btn.textContent = used >= hints.length ? 'No hints left' : 'Hint ' + (used + 1) + '/' + hints.length + ' (-1 min)';
    btn.disabled = used >= hints.length;
  }
}

// Wires up the hint button for a room
function setupHints(room, hints) {
  const btn = document.getElementById('hint-btn');
  if (btn) btn.addEventListener('click', () => useHint(room, hints));
  renderHints(room, hints);
}

// Draws the "room cleared" banner: flag text + the 4 fragment letters as tiles
function showFlag(containerId, flag, fragment) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const tiles = fragment.split('').map((ch, i) => '<span style="--i:' + i + '">' + ch + '</span>').join('');
  el.innerHTML =
    '<div class="flag-banner">' +
    '<h2>Room cleared</h2>' +
    '<div class="flag">' + flag + '</div>' +
    '<div class="tiles">' + tiles + '</div>' +
    '<p class="muted">Fragment added to the master key.</p>' +
    '<a class="btn" href="' + hubPath() + '">Back to mission hub</a>' +
    '</div>';
  el.classList.remove('hidden');
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- timer + page guards ----------
function hubPath() {
  return document.body.dataset.hub || 'index.html';
}

function tickTimer() {
  const el = document.getElementById('timer');
  const state = getState();
  const left = timeLeft(state);
  if (el) {
    el.textContent = formatTime(left);
    // thin bar under the top bar that shrinks as time runs out
    let bar = document.querySelector('.timebar');
    if (!bar && el.parentNode) {
      bar = document.createElement('div');
      bar.className = 'timebar';
      el.parentNode.appendChild(bar);
    }
    if (bar) bar.style.width = (left / TIME_LIMIT * 100) + '%';
    el.classList.toggle('warn', left < 5 * 60 * 1000 && left >= 60 * 1000);
    el.classList.toggle('danger', left < 60 * 1000);
  }
  if (state.startedAt && !state.finishedAt && left <= 0) showOverlay('timeout');
}

function showOverlay(kind) {
  if (document.getElementById('game-overlay')) return;
  const texts = {
    timeout: ['SYSTEM LOST', 'The 20 minutes ran out. NULLSEC keeps the campus server.', 'Restart mission'],
    notstarted: ['NO ACTIVE MISSION', 'Start the mission from the hub first.', 'Go to hub'],
    locked: ['ROOM LOCKED', 'Clear the previous room to unlock this one.', 'Back to hub']
  };
  const t = texts[kind];
  const div = document.createElement('div');
  div.id = 'game-overlay';
  div.className = 'overlay';
  div.innerHTML = '<div class="box"><h2>' + t[0] + '</h2><p>' + t[1] + '</p><button id="overlay-btn">' + t[2] + '</button></div>';
  document.body.appendChild(div);
  document.getElementById('overlay-btn').onclick = () => {
    if (kind === 'timeout') resetGame();
    location.href = hubPath();
  };
}

// Every room page calls this once: checks the game is running, the room is open,
// and starts the countdown display.
function initRoom(room) {
  const state = getState();
  if (!state.startedAt) return showOverlay('notstarted');
  if (!isUnlocked(room, state)) return showOverlay('locked');
  tickTimer();
  setInterval(tickTimer, 1000);
}
