# Operation BLACKOUT

A browser-based cyber escape room. NULLSEC has locked the campus server. Clear 4 rooms, collect 4 key fragments, and open the Final Vault before the 20-minute timer runs out.

| Room | Skill | Owner | Fragment |
|---|---|---|---|
| 1. Crypto Vault | Caesar cipher, Base64, SHA-256 dictionary attack | Arooj | BL4C |
| 2. Phishing Inbox | Link inspection, email header analysis | Zark | K0UT |
| 3. Forensics Lab | Metadata, magic bytes, log analysis | Moiz | D3F3 |
| 4. Hacker Terminal | Linux commands, robots.txt, cookie tampering | Umaima | 4T3D |

Hub, Final Vault, shared theme and game engine: Umaima.

## Run it
Plain HTML/CSS/JS, no install. Open the folder in VS Code and right-click `index.html` > **Open with Live Server**.
Don't double-click the file: the forensics room (fetch) and the terminal room (cookies) need a local server.

## Folder structure
```
index.html          hub + Final Vault
css/style.css       shared theme (each room sets its colour with data-room)
js/game.js          timer, hints, progress, completeRoom()
rooms/crypto/       Room 1
rooms/phishing/     Room 2
rooms/forensics/    Room 3 (+ evidence/)
rooms/terminal/     Room 4 (+ robots.txt, admin-backup/)
```

## Safety
Everything is simulated inside this site. No real system, brand or person is targeted. CampusPay, MegaBank and NULLSEC are fictional.
