/* Room 4 - Hacker Terminal (owner: Umaima)
   A fake Linux shell. The file system is just a JS object.
   Path: ls -a -> .notes -> robots.txt -> /admin-backup -> edit the cookie in DevTools. */

const ROOM = 'terminal';

const HINTS = [
  'Some files are hidden. On Linux, files starting with a dot only show with "ls -a". Also read robots.txt.',
  'On the admin-backup page, press F12 > Application > Cookies. Change role from guest to admin, then refresh.'
];

// Fake file system: folders are objects, files are strings
const FS = {
  home: {
    nullsec: {
      '.notes': 'TODO: the dev left something in robots.txt. Delete before launch!!\n- N',
      'todo.txt': '1. lock campus server   [done]\n2. set 20 min timer     [done]\n3. hide admin panel     [kind of]',
      'readme.md': 'NULLSEC web server. Nothing to see here.'
    }
  },
  var: {
    www: {
      'robots.txt': 'User-agent: *\nDisallow: /admin-backup',
      'index.html': '<h1>NULLSEC</h1>'
    }
  }
};

let cwd = ['home', 'nullsec'];
const history = [];
let historyIndex = 0;

const output = document.getElementById('output');
const cmdInput = document.getElementById('cmd');

function pathString(parts) { return '/' + parts.join('/'); }

function prompt() {
  const p = pathString(cwd).replace('/home/nullsec', '~');
  return 'analyst@nullsec:' + p + '$';
}

// Returns the folder object for a path (array of names), or null
function getNode(parts) {
  let node = FS;
  for (const p of parts) {
    if (node && typeof node === 'object' && p in node) node = node[p];
    else return null;
  }
  return node;
}

// Turns "..", "/var/www", "www" etc into a full path array
function resolve(path) {
  if (!path || path === '~') return ['home', 'nullsec'];
  const parts = path.startsWith('/') ? [] : [...cwd];
  for (const seg of path.replace(/^~/, '/home/nullsec').split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts;
}

function print(text, cls = '') {
  const div = document.createElement('div');
  div.className = 'line ' + cls;
  div.innerHTML = text;
  output.appendChild(div);
}

function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

// ---------- commands ----------
const COMMANDS = {
  help() {
    print('Available commands:\n' +
      '  help          show this list\n' +
      '  ls [-a]       list files (-a shows hidden ones)\n' +
      '  cd &lt;dir&gt;      change directory\n' +
      '  cat &lt;file&gt;    print a file\n' +
      '  pwd           print current directory\n' +
      '  whoami        print current user\n' +
      '  open &lt;path&gt;   open a page on this web server\n' +
      '  clear         clear the screen');
  },
  ls(args) {
    const showHidden = args.includes('-a');
    const target = args.find(a => !a.startsWith('-'));
    const node = getNode(target ? resolve(target) : cwd);
    if (!node || typeof node !== 'object') return print('ls: cannot access: No such directory', 'err');
    const names = Object.keys(node).filter(n => showHidden || !n.startsWith('.'));
    const list = (showHidden ? ['.', '..'] : []).concat(names).map(n => {
      if (typeof node[n] === 'object') return '<span class="dir">' + n + '/</span>';
      if (n.startsWith('.') && n.length > 2) return '<span class="hiddenf">' + n + '</span>';
      return esc(n);
    });
    print(list.join('   '));
  },
  cd(args) {
    const parts = resolve(args[0]);
    const node = getNode(parts);
    if (!node || typeof node !== 'object') return print('cd: ' + esc(args[0] || '') + ': No such directory', 'err');
    cwd = parts;
  },
  cat(args) {
    if (!args[0]) return print('cat: missing file name', 'err');
    const node = getNode(resolve(args[0]));
    if (node === null) return print('cat: ' + esc(args[0]) + ': No such file', 'err');
    if (typeof node === 'object') return print('cat: ' + esc(args[0]) + ': Is a directory', 'err');
    print(esc(node));
  },
  pwd() { print(pathString(cwd)); },
  whoami() { print('analyst (role: guest)'); },
  clear() { output.innerHTML = ''; },
  open(args) {
    const target = (args[0] || '').replace(/^\/+|\/+$/g, '');
    if (target === 'admin-backup') {
      print('Opening /admin-backup ...', 'prompt');
      setTimeout(() => { location.href = 'admin-backup/index.html'; }, 600);
    } else {
      print('open: ' + esc(args[0] || '') + ': 404 Not Found', 'err');
    }
  }
};

function run(line) {
  print('<span class="prompt">' + prompt() + '</span> ' + esc(line));
  const [name, ...args] = line.trim().split(/\s+/);
  if (!name) return;
  if (COMMANDS[name]) COMMANDS[name](args);
  else if (name === 'sudo') print('Nice try. analyst is not in the sudoers file. This incident will be reported.', 'err');
  else print(esc(name) + ': command not found. Type "help".', 'err');
}

// ---------- input handling ----------
cmdInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const line = cmdInput.value;
    if (line.trim()) { history.push(line); historyIndex = history.length; }
    run(line);
    cmdInput.value = '';
    document.getElementById('prompt-label').textContent = prompt();
    const term = document.getElementById('term');
    term.scrollTop = term.scrollHeight;
  } else if (e.key === 'ArrowUp' && historyIndex > 0) {
    cmdInput.value = history[--historyIndex];
    e.preventDefault();
  } else if (e.key === 'ArrowDown') {
    historyIndex = Math.min(history.length, historyIndex + 1);
    cmdInput.value = history[historyIndex] || '';
  }
});
document.getElementById('term').addEventListener('click', () => cmdInput.focus());

// ---------- start ----------
print('NULLSEC OS 6.6.6 (tty1)\nLast login: Dec 04 03:06:02 from 45.133.7.21\n', 'prompt');
print('Type <b>help</b> to see commands.');
document.getElementById('prompt-label').textContent = prompt();
setupHints(ROOM, HINTS);
initRoom(ROOM);
if (isSolved(ROOM)) showFlag('flag-area', 'BLACKOUT{n3v3r_trust_th3_cl13nt}', '4T3D');
