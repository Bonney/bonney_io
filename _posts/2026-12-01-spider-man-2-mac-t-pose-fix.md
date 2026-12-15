---
title: "Playing Marvel's Spider-Man 2 on an M2 Max MacBook Pro with T-Pose Fix and Difficulty Mods"
date: 2026-12-01
---

Spider-Man 2 is a Windows game. I'm playing it on an M2 Max MacBook Pro with 32 GB of memory, through GameHub, which wraps Wine and Apple's Game Porting Toolkit into something that mostly just works.

*Mostly.* Out of the box, characters on the Mac don't animate. They just stand there, frozen in a T-pose, arms out, like they're waiting to be measured for a suit. There's a mod for that, the T-Pose Fix, and it works great.

I also wanted Arachnid Difficulty Control, a mod that lets you tune how hard the game is, right down to individual enemy types. It runs on top of another mod, the Arachnid Framework.

Each mod worked fine on its own. Getting them to work *together* turned into a small mystery, with three separate problems hiding behind one another.

I should be upfront: Claude did all the hard work here. I described what I was seeing, offered the occasional hunch, and launched the game over and over. Claude did the actual digging and fixing.

## Getting them installed at all

The usual mod manager for this game is Windows-only, so that was out. Claude rebuilt its installer as a small script that does the same job: it adds each mod's menu files to the game's file index. The difficulty mod is loaded by a small helper file in the game folder, which the game picks up at launch.

## Problem one: the game quit right after the launcher

The Arachnid Framework has a safety check. If the game window disappears, it assumes the game is closing and shuts everything down. On the Mac, a little loading window pops up and vanishes during startup. The framework saw that, panicked, and took the game down with it.

Claude turned that safety check off, and that fixed it.

## Problem two: a black screen, forever

Next the game made it past the launcher and then sat on a black screen. The part of the game that draws the picture was crashing in the background.

This one is a Wine-on-macOS quirk. The first time any part of the game touches the screen, Wine does a bit of setup behind the scenes, like fetching the app icon. If that first touch happens inside Apple's graphics translation code, Wine loses track of where it was, and that part of the game dies. The mod shifted the timing just enough to make that happen.

Claude's fix was a tiny addition to the mod that has every part of the game touch the screen once, right when it starts, at a safe moment. After that, the risky first touch never comes. (Claude also patched GameHub's copy of Wine for the same thing, which is probably redundant now.)

## Problem three: a crash the moment graphics started

This was the hard one, and it's the one place I can claim a little credit. My hunch was that the T-Pose Fix "does something with a graphics buffer size," and that turned out to be the thread Claude needed to pull.

Both mods hook into the graphics system. The T-Pose Fix copies a lookup table the graphics code depends on, then points the game at the copy. But it left out a small chunk of information stored just *before* the table. Apple's graphics translator reads that chunk, and with it missing, the game crashed.

Claude changed the T-Pose Fix to copy that chunk too, and the two mods have gotten along ever since.

## The wrong turn

Somewhere along the way, a feature of the mod that briefly pauses the game to measure performance looked suspicious, so Claude switched it off. That made things *worse*: the game started crashing right after the mod's welcome screen. Claude put it back.

## How Claude figured it out

Mostly by catching the game at the exact moment it crashed and looking at what it was doing, using Apple's developer debugging tools, plus a lot of reading through the mod's own log file.

## Where it landed

Both mods are running, Spider-Man animates like a person, and the difficulty is exactly where I want it. The mod menu opens with **fn + →** (the MacBook's version of the End key), since the framework doesn't see my controller under GameHub.

Claude backed up every change and wrote down how to undo all of it in the game folder, in case a future update breaks everything. Which, let's be honest, it probably will.
