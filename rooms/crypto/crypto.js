/* Room 1 - Crypto Vault (owner: Arooj)
   Three layers: Caesar cipher -> Base64 -> SHA-256 hash (dictionary attack).
   No libraries: caesarShift() is written by hand, atob() decodes Base64,
   crypto.subtle.digest() makes SHA-256 hashes. */

const ROOM = 'crypto';
const FRAGMENT = 'BL4C';
const FLAG = 'BLACKOUT{w34k_p4ssw0rds_f4ll_f4st}';

// The hash the hacker left: SHA-256 of the admin's password
const TARGET_HASH = 'a941a4c4fd0c01cddef61b8be963bf4c1e2b0811c037ce3f1835fddf6ef6c223';

// Layer 1: the note, encrypted with a Caesar shift (the key is 7, so shift back by 19)
const CIPHER_TEXT =
  'HNLUA, UBSSZLJ SLMA H ZLJVUK SHFLY. KLJVKL AOPZ IHZL64 ZAYPUN: ' +
  'CNosPNaslZIwjfIvhDYrGD4nhD4nkNosPNooj2n6PNL5UKMoUNT0GtXdFgHeF2YrGDF2TDP4FtB5UqUpGqYqTDBfFqH4TAMqTKT3F2BgGqL4TgCtGNYtUtCtUtTfTqT=';

// 30 of the most common passwords - this is the "dictionary"
const WORDLIST = [
  '123456', 'password', '123456789', '12345678', '12345', 'qwerty', 'abc123',
  'football', '1234567', 'monkey', '111111', 'letmein', '1234', 'dragon',
  'baseball', 'iloveyou', 'trustno1', 'princess', 'admin', 'welcome',
  'shadow', 'master', 'superman', 'pakistan', 'qwerty123', 'login',
  'starwars', 'hello123', 'sunshine', 'passw0rd'
];

const HINTS = [
  'The first layer only moves letters along the alphabet. Try every shift until English words appear.',
  'Text ending in "=" is usually Base64. A 64-character hex string is a SHA-256 hash: hashes cannot be decoded, only guessed and compared.'
];

// ---------- Tool 1: Caesar ----------
// Moves every letter forward by `shift` places, wrapping Z back to A.
// Numbers and symbols are left alone.
function caesarShift(text, shift) {
  let out = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) {        // A-Z
      out += String.fromCharCode((code - 65 + shift) % 26 + 65);
    } else if (code >= 97 && code <= 122) { // a-z
      out += String.fromCharCode((code - 97 + shift) % 26 + 97);
    } else {
      out += ch;
    }
  }
  return out;
}

const caesarIn = document.getElementById('caesar-in');
const shiftSlider = document.getElementById('shift');

function updateCaesar() {
  const shift = Number(shiftSlider.value);
  document.getElementById('shift-value').textContent = shift;
  const out = document.getElementById('caesar-out');
  out.textContent = caesarIn.value ? caesarShift(caesarIn.value, shift) : 'Output appears here';
  out.classList.toggle('muted', !caesarIn.value);
}
shiftSlider.addEventListener('input', updateCaesar);
caesarIn.addEventListener('input', updateCaesar);

// ---------- Tool 2: Base64 ----------
// atob() turns Base64 back into normal text. It throws an error if the input is not valid Base64.
document.getElementById('b64-btn').addEventListener('click', () => {
  const out = document.getElementById('b64-out');
  try {
    out.textContent = atob(document.getElementById('b64-in').value.trim());
    out.classList.remove('muted');
  } catch (e) {
    out.textContent = 'Not valid Base64. Are you using the right tool for this layer?';
    out.classList.add('muted');
  }
});

// ---------- Tool 3: Hash cracker ----------
// Hashes text with SHA-256 and returns it as a 64-character hex string.
async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0')).join('');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Dictionary attack: we can't reverse the hash, so we hash each guess
// and compare. A weak password is found in seconds.
async function dictionaryAttack() {
  const hash = document.getElementById('hash-in').value.trim().toLowerCase();
  const log = document.getElementById('attack-log');
  const msg = document.getElementById('crack-msg');
  const btn = document.getElementById('crack-btn');
  log.innerHTML = '';
  msg.innerHTML = '';

  if (!/^[0-9a-f]{64}$/.test(hash)) {
    msg.innerHTML = '<div class="msg bad">That is not a SHA-256 hash (needs 64 hex characters).</div>';
    return;
  }
  if (!window.crypto || !crypto.subtle) {
    msg.innerHTML = '<div class="msg bad">Hashing needs https or localhost. Open the site with Live Server or GitHub Pages.</div>';
    return;
  }

  btn.disabled = true;
  for (let i = 0; i < WORDLIST.length; i++) {
    const guess = WORDLIST[i];
    const guessHash = await sha256(guess);
    const line = document.createElement('div');
    const match = guessHash === hash;
    line.className = match ? 'hit' : 'try';
    line.textContent = '[' + String(i + 1).padStart(2, '0') + '] ' + guess.padEnd(10) + ' ' + guessHash.slice(0, 24) + '... ' + (match ? 'MATCH!' : 'no');
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
    await sleep(120); // slowed down on purpose so the player can watch it work

    if (match) {
      msg.innerHTML = '<div class="msg ok">Password cracked after ' + (i + 1) + ' guesses: <b>' + guess + '</b></div>';
      btn.disabled = false;
      if (hash === TARGET_HASH) solveRoom();
      return;
    }
  }
  msg.innerHTML = '<div class="msg bad">No match in the wordlist. A strong password would survive this attack.</div>';
  btn.disabled = false;
}
document.getElementById('crack-btn').addEventListener('click', dictionaryAttack);

// ---------- room setup ----------
function solveRoom() {
  completeRoom(ROOM, FRAGMENT);
  showFlag('flag-area', FLAG, FRAGMENT);
}

document.getElementById('intercepted').textContent = CIPHER_TEXT;
setupHints(ROOM, HINTS);
initRoom(ROOM);
if (isSolved(ROOM)) showFlag('flag-area', FLAG, FRAGMENT);
