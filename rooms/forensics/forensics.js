/* Room 3 - Forensics Lab (owner: Moiz)
   Evidence 1: text hidden in a JPEG's Comment field (added with ExifTool)
   Evidence 2: a PNG renamed to .txt, found by its magic bytes
   Evidence 3: a login log with a brute-force attack in it */

const ROOM = 'forensics';
const FRAGMENT = 'D3F3';
const FLAG = 'BLACKOUT{3xt3ns10ns_c4n_l13}';

const CODE_WORD = 'GHOST';
const REAL_TYPE = 'png';
// The attacker IP is stored in Base64 so it isn't readable at a glance in the source
const ATTACKER_IP_B64 = 'NDUuMTMzLjcuMjE=';

const HINTS = [
  'Evidence 1: search the bytes for a word like "code" or "NULLSEC". Evidence 2: compare the first 4 bytes with the signatures in the dropdown.',
  'Evidence 3: look for one IP with many "Failed password" lines close together at 3 AM, then an "Accepted".'
];

const progress = { step1: false, step2: false, step3: false };
let currentBytes = null;
let currentName = '';

// ---------- hex viewer ----------
// Reads a file as raw bytes with fetch() + Uint8Array
async function loadBytes(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error('Could not load ' + path);
  return new Uint8Array(await res.arrayBuffer());
}

// Prints 16 bytes per row: offset | hex | ASCII.
// highlightFrom/To mark a range of bytes (used by search).
function renderHex(bytes, name, highlightFrom = -1, highlightTo = -1) {
  const view = document.getElementById('hexview');
  document.getElementById('hex-file').textContent = '- ' + name + ' (' + bytes.length + ' bytes)';
  let html = '';
  for (let row = 0; row < bytes.length; row += 16) {
    let hex = '';
    let ascii = '';
    for (let i = row; i < row + 16; i++) {
      if (i >= bytes.length) { hex += '   '; continue; }
      const b = bytes[i];
      const h = b.toString(16).padStart(2, '0').toUpperCase();
      // printable ASCII is 32..126, everything else shows as a dot
      const c = b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
      const hl = i >= highlightFrom && i < highlightTo;
      hex += (hl ? '<span class="hl">' + h + '</span>' : h) + ' ';
      ascii += hl ? '<span class="hl">' + escapeChar(c) + '</span>' : escapeChar(c);
    }
    const offset = row.toString(16).padStart(8, '0').toUpperCase();
    html += '<span class="r" data-row="' + row + '"><span class="off">' + offset + '</span>  ' + hex + ' ' + ascii + '</span>';
  }
  view.innerHTML = html;
}

function escapeChar(c) {
  return c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c;
}

// Finds a text string inside the raw bytes (case-insensitive)
function searchBytes(bytes, text) {
  const needle = text.toLowerCase();
  let haystack = '';
  for (const b of bytes) haystack += String.fromCharCode(b).toLowerCase();
  return haystack.indexOf(needle);
}

// ---------- Evidence 1 ----------
document.getElementById('load-jpg').onclick = async () => {
  currentBytes = await loadBytes('evidence/suspect.jpg');
  currentName = 'suspect.jpg';
  renderHex(currentBytes, 'suspect.jpg');
};

document.getElementById('search-btn').onclick = () => {
  const msg = document.getElementById('search-msg');
  const text = document.getElementById('search').value.trim();
  if (!currentBytes) { msg.innerHTML = '<div class="msg bad">Open a file in the hex viewer first.</div>'; return; }
  if (!text) return;
  const pos = searchBytes(currentBytes, text);
  if (pos === -1) {
    msg.innerHTML = '<div class="msg bad">"' + text + '" not found in these bytes.</div>';
    return;
  }
  msg.innerHTML = '<div class="msg ok">Found at offset 0x' + pos.toString(16).toUpperCase() + '. Highlighted below.</div>';
  // highlight the match plus the rest of that readable text
  let end = pos;
  while (end < currentBytes.length && currentBytes[end] >= 32 && currentBytes[end] <= 126) end++;
  renderHex(currentBytes, currentName, pos, end);
  const rowEl = document.querySelector('#hexview [data-row="' + (pos - pos % 16) + '"]');
  if (rowEl) rowEl.scrollIntoView({ block: 'center' });
};

document.getElementById('code-btn').onclick = () => {
  const msg = document.getElementById('step1-msg');
  if (document.getElementById('code-in').value.trim().toUpperCase() === CODE_WORD) {
    msg.innerHTML = '<div class="msg ok">Correct. The hacker hid a note in the JPEG Comment metadata field.</div>';
    finishStep(1);
  } else {
    msg.innerHTML = '<div class="msg bad">Wrong code word.</div>';
  }
};

// ---------- Evidence 2 ----------
document.getElementById('load-txt').onclick = async () => {
  currentBytes = await loadBytes('evidence/notes.txt');
  currentName = 'notes.txt';
  renderHex(currentBytes, 'notes.txt', 0, 4); // highlight the first 4 bytes: the signature
};

document.getElementById('try-text').onclick = async () => {
  const bytes = await loadBytes('evidence/notes.txt');
  const box = document.getElementById('as-text');
  box.textContent = new TextDecoder().decode(bytes.slice(0, 200)) + '...';
  box.classList.remove('hidden');
};

document.getElementById('repair-btn').onclick = async () => {
  const msg = document.getElementById('step2-msg');
  const choice = document.getElementById('type-select').value;
  if (choice !== REAL_TYPE) {
    msg.innerHTML = '<div class="msg bad">Wrong type. Compare the first 4 bytes with the signatures.</div>';
    return;
  }
  // "repair" = read the same bytes again but tell the browser it's a PNG
  const bytes = await loadBytes('evidence/notes.txt');
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  document.getElementById('repaired').innerHTML = '<img src="' + url + '" alt="recovered note">';
  msg.innerHTML = '<div class="msg ok">89 50 4E 47 = PNG. The file was an image with a fake .txt extension.</div>';
  finishStep(2);
};

// ---------- Evidence 3 ----------
async function loadLog() {
  try {
    const text = await (await fetch('evidence/auth.log')).text();
    document.getElementById('logview').textContent = text;
  } catch (e) {
    document.getElementById('logview').textContent = 'Could not load the log. Run the site with Live Server or GitHub Pages.';
  }
}

document.getElementById('ip-btn').onclick = () => {
  const msg = document.getElementById('step3-msg');
  const guess = document.getElementById('ip-in').value.trim();
  if (guess === atob(ATTACKER_IP_B64)) {
    msg.innerHTML = '<div class="msg ok">Correct. 25 failed logins in about 3 minutes at 3 AM, then a success: a brute-force attack.</div>';
    finishStep(3);
  } else {
    msg.innerHTML = '<div class="msg bad">That IP is not the attacker. Look for repeated failures followed by a success.</div>';
  }
};

// ---------- step control ----------
function finishStep(n) {
  progress['step' + n] = true;
  document.getElementById('step' + n).classList.add('done');
  const next = document.getElementById('step' + (n + 1));
  if (next) next.classList.remove('locked');
  if (progress.step1 && progress.step2 && progress.step3) {
    completeRoom(ROOM, FRAGMENT);
    showFlag('flag-area', FLAG, FRAGMENT);
  }
}

setupHints(ROOM, HINTS);
loadLog();
initRoom(ROOM);
if (isSolved(ROOM)) {
  ['step1', 'step2', 'step3'].forEach(id => document.getElementById(id).classList.remove('locked'));
  showFlag('flag-area', FLAG, FRAGMENT);
}
