# RTP-MIDI Web Bridge — demo

A Node.js RTP-MIDI (AppleMIDI) ↔ WebSocket ↔ Browser Web MIDI bridge.

Features:
- Advertises/receives RTP-MIDI sessions on LAN (Bonjour) and can connect to remote peers.
- Dynamic add/remove peers from UI; server connects/disconnects automatically.
- Browser UI to choose MIDI In/Out, per-peer and per-channel Log/Forward controls.
- Multitrack recorder (SMF Type 1): one track per peer + a track for local input.
- Persistent UI config stored in `localStorage`.

## Quick start

```bash
git clone https://github.com/yourusername/rtpmidi-web-bridge.git
cd rtpmidi-web-bridge
npm install
npm start
```

Open: http://localhost:8080

## Usage

- **Add peer:** enter IP and port (e.g. `192.168.1.10` and `5004`), give a friendly name and click Add. The server will attempt to connect.
- **Remove peer:** click Remove beside a peer to disconnect/remove it.
- **Channels:** choose which MIDI channels to log/forward.
- **Recorder:** Start → Stop → Download. Saved MIDI file is Type 1 (tempo track + one track per peer/local input).
- **Persistent config:** Save UI config button stores peers + channel filters in browser `localStorage`.

## Notes & caveats
- On Linux, ensure `avahi-daemon` is installed to allow Bonjour/mDNS discovery.
- The RTP-MIDI Node lib (used here) may expose different APIs on different versions; `connect` is used for manual connections; `disconnect` is attempted if available.
- The MIDI writer is intentionally pragmatic: it writes events with delta-times converted to ticks using a fixed tempo (120 BPM). It handles typical Note On/Off/Control messages well; for full SysEx fragmentation/reassembly or advanced meta events further parsing is needed.
- If you want server-side persistence of peers or central filter management (so multiple browser clients share the same filter state), we can extend the server to store settings in a small JSON file or DB.

## Publishing to GitHub

1. Create a new repo on GitHub (e.g. `rtpmidi-web-bridge`).
2. Push your local files:
   ```bash
   git init
   git add .
   git commit -m "Initial commit - RTP-MIDI Web Bridge demo"
   git branch -M main
   git remote add origin https://github.com/YourName/rtpmidi-web-bridge.git
   git push -u origin main
   ```

## Next improvements (suggestions)
- SysEx-safe recording (chunking/merging long SysEx)  
- Server-side central config & persistence (JSON or SQLite)  
- Better session/peer status UI and reconnection strategies  
- HTTPS + secure WebSocket for remote browser access

Enjoy — tell me if you want me to:
- create a downloadable zip of this repo contents, or  
- generate a ready-to-run GitHub Gist or GitHub repo skeleton with these files (instructions I provide), or  
- add SysEx-safe recording / server-side persistence next.
