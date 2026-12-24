# Slipshot

A fast shooter that runs in the browser. Slide, dash, grapple, and break the yellow walls.

**Play:** https://crafty2041.github.io/slipshot/

| Mode | Players | Wins |
| --- | --- | --- |
| 1v1 | 2 | first to five rounds |
| 2v2 | 4 | first to five rounds, a round ends when a team is down |
| Free-for-all | 2 to 6 | first to 20 kills, or the most after five minutes |

Pick a mode, press *Create a match* and send the link to your friends. Bots can fill any empty place. *Play the bots* starts the same modes alone, and there is a free run to learn the arena.

There is nothing to build. Open `index.html`, or serve the folder.

| File | What is in it |
| --- | --- |
| `js/match.js` | rules, phases and score of every mode |
| `js/game.js` | input, guns, messages, camera |
| `js/net.js` | connections |
| `js/ui.js` | menu, lobby, heads-up display |
| `js/move.js` | movement, with its numbers at the top |
| `js/weapons.js` | gun numbers |
| `js/world.js` | the arena and where players appear |
| `js/bot.js` | bots |
| `js/view.js`, `js/people.js`, `js/guns.js`, `js/sfx.js` | everything seen and heard |

Players connect with WebRTC to whoever made the match, and that browser passes messages on, runs the bots and keeps the score. The public PeerJS service only introduces them. Each browser reports its own hits and health, so this is for games between friends, not for ranked play. After changing a script, raise the `?v=` number in `index.html`, `data-v` on its first line and `BUILD` in `js/game.js`, so that nobody mixes old and new files.

Uses [three.js](https://threejs.org) and [PeerJS](https://peerjs.com). All models, textures and sounds are made in code.
