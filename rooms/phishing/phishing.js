/* Room 2 - Phishing Inbox (owner: Zark)
   6 emails stored as JS objects. The player inspects links and headers,
   then marks each one Safe or Phishing. All brands are fictional. */

const ROOM = 'phishing';
const FRAGMENT = 'K0UT';
const FLAG = 'BLACKOUT{h0v3r_b3f0r3_y0u_cl1ck}';

const HINTS = [
  'Real senders match: the From, Reply-To and Return-Path should all be the same organisation.',
  'Look at the file name of attachments closely, and read link domains from right to left.'
];

// Each email: what the player sees + the right answer + the red flag explanation
const EMAILS = [
  {
    from: 'CampusPay Support <support@campuspay.edu.pk>',
    replyTo: 'support@campuspay-verify.xyz',
    returnPath: 'bounce@campuspay-verify.xyz',
    subject: 'URGENT: Your CampusPay account is suspended',
    time: '02:41',
    body: 'Dear student,<br><br>We detected unusual activity. Your CampusPay account has been <b>suspended</b>. ' +
          'You must verify within <b>2 hours</b> or your fee record will be deleted.<br><br>' +
          '<a href="#" data-url="http://campuspay-verify.xyz/login.php?id=88412">https://campuspay.edu.pk/verify</a><br><br>CampusPay Team',
    answer: 'phishing',
    flag: 'Urgency ("2 hours") plus a link whose real destination is campuspay-verify.xyz, not the university.'
  },
  {
    from: 'Dr. Sana Malik <sana.malik@au.edu.pk>',
    replyTo: 'sana.malik@au.edu.pk',
    returnPath: 'sana.malik@au.edu.pk',
    subject: 'ICT Lab schedule for next week',
    time: '09:15',
    body: 'Assalam o Alaikum class,<br><br>Next week\'s ICT lab moves to <b>Thursday 11:30</b> in Lab 3. ' +
          'Bring your project progress. No submission needed this week.<br><br>Regards,<br>Dr. Sana Malik',
    answer: 'safe',
    flag: 'Real university domain on every header, no links, and the content is exactly what you would expect.'
  },
  {
    from: 'Lucky Draw Team <winner@prize-claims.top>',
    replyTo: 'claims.desk2026@gmail.com',
    returnPath: 'mailer@prize-claims.top',
    subject: 'Congratulations! You won Rs. 50,000',
    time: '11:02',
    body: 'Dear user,<br><br>You have been selected as the winner of <b>Rs. 50,000</b>! ' +
          'To claim your prize, enter your bank details here:<br><br>' +
          '<a href="#" data-url="http://prize-claims.top/claim?ref=AX91">Claim my prize</a><br><br>Hurry, offer ends today!',
    answer: 'phishing',
    flag: 'Too good to be true, a generic "Dear user" greeting, and it asks for bank details.'
  },
  {
    from: 'MegaBank <no-reply@megabank.com>',
    replyTo: 'no-reply@megabank.com',
    returnPath: 'bounce@megabank.com',
    subject: 'Your password reset code',
    time: '13:47',
    body: 'Hi Admin,<br><br>You asked to reset your MegaBank password at 13:45 today. ' +
          'Your one-time code is <b>482 913</b>. It expires in 10 minutes.<br><br>' +
          'If this wasn\'t you, ignore this email. We will never ask for your code by phone.<br><br>' +
          '<a href="#" data-url="https://www.megabank.com/help/security">https://www.megabank.com/help/security</a>',
    answer: 'safe',
    flag: 'It matches an action the user really took, the headers all point to megabank.com, and the link goes where it says.'
  },
  {
    from: 'Accounts <accounts@au-finance.net>',
    replyTo: 'accounts@au-finance.net',
    returnPath: 'accounts@au-finance.net',
    subject: 'Invoice attached - payment overdue',
    time: '15:20',
    body: 'Hello,<br><br>Please see the attached invoice for overdue lab equipment charges. ' +
          'Open it to avoid late fees.<br><br><span class="attachment">&#128206; invoice.pdf.exe (412 KB)</span>',
    answer: 'phishing',
    flag: 'Double extension: invoice.pdf.exe is a program pretending to be a PDF. Opening it runs malware.'
  },
  {
    from: 'MegaBank Security <alerts@megabank.com>',
    replyTo: 'megabank.alerts.team@gmail.com',
    returnPath: 'root@vps-77821.cheaphost.ru',
    subject: 'Security alert: new sign-in detected',
    time: '16:05',
    body: 'Dear Customer,<br><br>A new sign-in to your MegaBank account was detected. If this was not you, ' +
          'reply to this email with your username and password so we can secure your account.<br><br>MegaBank Security',
    answer: 'phishing',
    flag: 'The From says megabank.com but Reply-To is a Gmail address and Return-Path is another server: the sender is spoofed. Banks never ask for passwords.'
  }
];

const verdicts = {};   // index -> 'safe' | 'phishing'
let wrongOnes = [];    // indexes the player got wrong on last submit
let current = null;

// ---------- inbox list ----------
function renderInbox() {
  const inbox = document.getElementById('inbox');
  inbox.innerHTML = '';
  EMAILS.forEach((mail, i) => {
    const item = document.createElement('div');
    item.className = 'mail-item' + (i === current ? ' active' : '') + (wrongOnes.includes(i) ? ' wrong' : '');
    const v = verdicts[i];
    const tag = v ? '<span class="tag ' + (v === 'safe' ? 'safe' : 'phish') + '">' + v.toUpperCase() + '</span>' : '';
    item.innerHTML = tag + '<div class="from">' + escapeHtml(mail.from.split('<')[0]) + ' &middot; ' + mail.time + '</div>' +
                     '<div class="subject">' + mail.subject + '</div>';
    item.onclick = () => openEmail(i);
    inbox.appendChild(item);
  });
  document.getElementById('progress').textContent = Object.keys(verdicts).length + '/6 marked';
}

// ---------- reading an email ----------
function openEmail(i) {
  current = i;
  const mail = EMAILS[i];
  const reader = document.getElementById('reader');
  const v = verdicts[i];
  reader.innerHTML =
    '<div class="mail-head">' +
      '<h3>' + mail.subject + '</h3>' +
      '<div>From: <span style="color:var(--cyan)">' + escapeHtml(mail.from) + '</span></div>' +
      '<button class="ghost" id="hdr-btn" style="margin-top:8px">View headers</button>' +
      '<pre id="headers" class="hidden">' +
        'From:        ' + escapeHtml(mail.from) + '\n' +
        'Reply-To:    ' + mail.replyTo + '\n' +
        'Return-Path: ' + mail.returnPath + '</pre>' +
    '</div>' +
    '<div class="mail-body">' + mail.body + '</div>' +
    (wrongOnes.includes(i) ? '<div class="msg bad">Missed red flag: ' + mail.flag + '</div>' : '') +
    '<div class="verdict">' +
      '<button id="v-safe" class="' + (v === 'safe' ? 'picked' : '') + '">Mark Safe</button>' +
      '<button id="v-phish" class="danger ' + (v === 'phishing' ? 'picked' : '') + '">Mark Phishing</button>' +
    '</div>';

  document.getElementById('hdr-btn').onclick = () =>
    document.getElementById('headers').classList.toggle('hidden');
  document.getElementById('v-safe').onclick = () => mark(i, 'safe');
  document.getElementById('v-phish').onclick = () => mark(i, 'phishing');
  wireLinks(reader);
  renderInbox();
}

// Hover a link -> show its REAL destination in a browser-style status bar.
// Links never navigate. On phones, a tap does the same as hover.
function wireLinks(container) {
  const bar = document.getElementById('statusbar');
  container.querySelectorAll('a[data-url]').forEach(link => {
    link.addEventListener('mouseover', () => { bar.textContent = link.dataset.url; bar.classList.remove('hidden'); });
    link.addEventListener('mouseout', () => bar.classList.add('hidden'));
    link.addEventListener('click', e => {
      e.preventDefault();
      bar.textContent = link.dataset.url;
      bar.classList.remove('hidden');
    });
  });
}

function mark(i, verdict) {
  verdicts[i] = verdict;
  openEmail(i);
}

// ---------- scoring ----------
function submit() {
  const result = document.getElementById('result');
  if (Object.keys(verdicts).length < EMAILS.length) {
    result.innerHTML = '<div class="msg bad">Mark all 6 emails before submitting.</div>';
    return;
  }
  wrongOnes = EMAILS.map((m, i) => (verdicts[i] === m.answer ? -1 : i)).filter(i => i >= 0);

  if (wrongOnes.length === 0) {
    result.innerHTML = '<div class="msg ok">All 6 correct. The phishing email that let NULLSEC in has been found.</div>';
    completeRoom(ROOM, FRAGMENT);
    showFlag('flag-area', FLAG, FRAGMENT);
  } else {
    result.innerHTML = '<div class="msg bad">' + wrongOnes.length + ' wrong. The wrong emails are marked in red. Open them to see the red flag you missed.</div>';
  }
  renderInbox();
  if (current !== null) openEmail(current);
}

function escapeHtml(s) {
  return s.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

document.getElementById('submit-btn').onclick = submit;
setupHints(ROOM, HINTS);
renderInbox();
initRoom(ROOM);
if (isSolved(ROOM)) showFlag('flag-area', FLAG, FRAGMENT);
