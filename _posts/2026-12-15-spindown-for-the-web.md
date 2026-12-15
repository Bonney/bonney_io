---
title: "Spindown: A Magic: The Gathering Life Counter for the Web"
date: 2026-12-15
---

Spindown started life as an iOS app. I'm an iOS developer; that's what I make. So I started building a *Magic* life counter in SwiftUI, and it was coming along nicely.

But a life counter is a funny kind of app. It doesn't live on *your* phone, it lives on whichever device ends up in the middle of the table. And not everyone at a Commander table has an iPhone. Some have Android phones, some have an iPad, some have a laptop, and some would just rather not install an app to keep score for one game.

The thing that runs on all of those is a web browser. So Spindown is a website now: [bonney.cc/spindown](https://bonney.cc/spindown/). No App Store, no account, nothing to install. Open it on whatever's handy, and you've got a game ready to go. *(If you do want it to feel like an app, you can add it to your Home Screen, and it'll work offline after that.)*

![A four-player game of Spindown in Safari on an iPhone Duo and an iPhone 18 Pro]({{ "/src/images/assets/spindown-web-table.webp" | relative_url }})

Each player gets a full-screen mat, turned to face their seat. Tap the left or right side to go up or down by one, or press and hold to jump by ten (or five, if you prefer). Two people sitting across from each other each read their own life total right side up, which matters more than you'd think after the third "wait, is that a 9 or a 6?"

It fits itself to whatever screen it's on, too. Here it is on the outside screen of a closed iPhone Duo, and in a two-player game on an iPhone, with each mat facing its player across the table.

![Spindown on the outer screen of a closed iPhone Duo]({{ "/src/images/assets/spindown-web-closed-duo.webp" | relative_url }})

![A two-player game of Spindown on an iPhone 18 Pro]({{ "/src/images/assets/spindown-web-two-player.webp" | relative_url }})

The glowing numbers are the "Night" theme. There's also a "Bright" theme with Spindown's more saturated colors, if you're playing somewhere with the lights on.

## Swipe up for the player menu

Slide a mat up or down and it flips over to that player's menu: counters (poison, energy, experience, commander tax), color, name, kill, the monarch, the initiative, and turning the mat 180° for whoever sat down on the wrong side.

![The player menu, open on the blue player's mat]({{ "/src/images/assets/spindown-web-player-menu.webp" | relative_url }})

Colors are picked with a hue slider, and every color sits at the same lightness and saturation, so nobody's mat ends up much brighter or much dimmer than anyone else's. On a screen that supports it, they get the extra punch of the wider P3 color range, too.

## Swipe sideways for commander damage

This is my favorite part. Slide a mat left or right and it becomes the "damage you've received" screen for that player, and *every other mat* turns into a counter for the damage that opponent's commander dealt you. The person who got hit doesn't have to find each opponent in a list; each opponent's damage lives on their own mat, right where they're sitting.

![Commander damage mode: the green player's mat in the bottom right, with each opponent's mat showing the damage they've dealt]({{ "/src/images/assets/spindown-web-commander.webp" | relative_url }})

Once you're back to the main table, the little chips on the green mat, one in each opponent's color, keep track of who's been hitting you, and they light up once you've taken a lethal 21.

![Back at the table, with commander damage chips on the green player's mat]({{ "/src/images/assets/spindown-web-chips.webp" | relative_url }})

## And the rest

The rainbow button in the middle opens the game menu: a high roll to see who goes first, dice, player count (one to six), restart, and a full history with undo, for when someone fat-fingers a life total in the middle of a combat.

![The game menu: high roll, players, restart, history, options and theme]({{ "/src/images/assets/spindown-web-game-menu.webp" | relative_url }})

[Give it a try](https://bonney.cc/spindown/) and let me know what you think!
