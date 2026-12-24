# Slipshot

A fast one-on-one shooter that runs in the browser. Slide, dash, grapple, and break the yellow walls. First to five rounds.

**Play:** https://crafty2041.github.io/slipshot/

Press *Create a match*, send the link to a friend, and click in. There is also a practice bot and a free run mode.

There is nothing to build. Open `index.html`, or serve the folder. Movement numbers are at the top of `js/move.js`, gun numbers are in `js/weapons.js`, and the arena is in `js/world.js`.

Players connect directly to each other with WebRTC. The public PeerJS service only introduces them. Each browser reports its own hits and health, so this is for games between friends, not for ranked play.

Uses [three.js](https://threejs.org) and [PeerJS](https://peerjs.com). All models, textures and sounds are made in code.
