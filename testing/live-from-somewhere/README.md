# Live From Somewhere — hosted multiplayer test

Open `?mode=host` on the TV/computer, create a room, then have three to eight players scan the QR code on their phones. The controller opens with the room code filled in; players enter their name and tap Join. The `?mode=play` address and four-letter code remain available for manual entry. Phones get private role instructions and control the live broadcast. This build contains no solo mode or simulated players.

The TV tab is the authoritative game host and must remain open in the foreground. Refreshing it restores the room from its tab session and pauses the round; click Resume after phones reconnect. Controller refreshes retain the individual tab session. A departed player is shown as reconnecting after its heartbeat stops.

PeerJS 1.5.5 (MIT, license in vendor/) provides WebRTC data channels and uses its public signaling service. Some restricted networks or NAT combinations can block direct connectivity; this test build does not configure a dedicated TURN relay. Try all devices on the same normal home Wi-Fi if a connection fails. No microphone or camera is requested. Game state stays in the TV tab, with tailored private state sent to each controller. Player credentials are separate from public player IDs. This is an experimental testing release, not an internet-scale room service.

The scene/turn cues require one tap on Enable sound or a briefing sound-test button. The host can pause, extend, or skip a scene. First round has a short untimed briefing, and later rounds rotate roles.

Source comes from the local Live From Somewhere prototype; `work/build-web.py` prepares this static build. Do not publish the solo rehearsal file as the multiplayer game.
