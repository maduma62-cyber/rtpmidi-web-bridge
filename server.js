// server.js
// Node RTP-MIDI Bridge with dynamic peer management via WebSocket
import express from "express";
import { WebSocketServer } from "ws";
import { Rtpmidi } from "@somesmall.studio/rtpmidi";

const HTTP_PORT = 8080;
const RTPMIDI_NAME = "Node RTPMIDI Bridge";

const app = express();
app.use(express.static("public"));

const server = app.listen(HTTP_PORT, () => {
  console.log(`HTTP server: http://localhost:${HTTP_PORT}`);
});

const wss = new WebSocketServer({ server });

// RTP-MIDI instance
const rtpmidi = new Rtpmidi({ name: RTPMIDI_NAME });

// attempt to advertise/listen for sessions
rtpmidi.listen().then(() => {
  console.log("RTP-MIDI advertising/listening started");
}).catch(err => {
  console.warn("rtpmidi.listen error:", err);
});

// peers map: key "address:port" -> { address, port, name, connected }
const peers = new Map();

// helper to broadcast peers list to all connected web clients
function broadcastPeers() {
  const list = [];
  for (const [key, v] of peers.entries()) {
    list.push({ key, address: v.address, port: v.port, name: v.name || key, connected: !!v.connected });
  }
  const msg = JSON.stringify({ type: "peers", peers: list });
  for (const c of wss.clients) {
    if (c.readyState === c.OPEN) c.send(msg);
  }
}

// function to connect a peer
async function connectPeer(address, port, name) {
  const key = `${address}:${port}`;
  try {
    await rtpmidi.connect({ address, port });
    peers.set(key, { address, port, name, connected: true });
    console.log(`Connected to peer ${name || key}`);
  } catch (e) {
    // connect might throw or simply not be supported by the library in this environment
    peers.set(key, { address, port, name, connected: false, lastError: String(e) });
    console.warn("connectPeer error:", e);
  }
  broadcastPeers();
}

// function to disconnect a peer
async function disconnectPeer(key) {
  const p = peers.get(key);
  if (!p) return;
  const { address, port } = p;
  // try calling a disconnect method if available on the Rtpmidi instance
  if (typeof rtpmidi.disconnect === "function") {
    try {
      await rtpmidi.disconnect({ address, port });
      peers.delete(key);
      console.log(`Disconnected peer ${key}`);
    } catch (e) {
      console.warn("rtpmidi.disconnect error:", e);
      peers.delete(key);
    }
  } else {
    // if API has no disconnect, just remove from list (session may remain on network)
    peers.delete(key);
    console.log(`Removed peer ${key} (library has no disconnect method)`);
  }
  broadcastPeers();
}

// When the RTP-MIDI implementation receives data, broadcast it to browsers
rtpmidi.on("message", (data, info) => {
  const srcKey = (info && info.address && info.port) ? `${info.address}:${info.port}` : "unknown";
  const name = peers.get(srcKey)?.name || srcKey;
  const payload = {
    type: "midi",
    data: Array.from(data),
    src: srcKey,
    name,
    ts: Date.now()
  };
  const msg = JSON.stringify(payload);
  for (const c of wss.clients) {
    if (c.readyState === c.OPEN) c.send(msg);
  }
});

// session events
rtpmidi.on("session", (s) => {
  console.log("rtpmidi session event:", s);
});

// WebSocket control handlers
wss.on("connection", (ws) => {
  console.log("WS client connected");
  // send current peers list
  broadcastPeers();

  ws.on("message", async (raw) => {
    let obj;
    try { obj = JSON.parse(raw); } catch (e) { console.warn("bad ws json", e); return; }

    // Control messages:
    // { type: "addPeer", address, port, name }
    // { type: "removePeer", key }
    // { type: "listPeers" }
    // { type: "midi", data: [...] }  (forwarded to RTP-MIDI)
    if (obj.type === "addPeer" && obj.address && obj.port) {
      const key = `${obj.address}:${obj.port}`;
      if (!peers.has(key)) {
        peers.set(key, { address: obj.address, port: obj.port, name: obj.name || key, connected: false });
        // attempt connect (non-blocking)
        connectPeer(obj.address, obj.port, obj.name || key);
      }
      broadcastPeers();
    } else if (obj.type === "removePeer" && obj.key) {
      await disconnectPeer(obj.key);
      broadcastPeers();
    } else if (obj.type === "listPeers") {
      broadcastPeers();
    } else if (obj.type === "midi" && Array.isArray(obj.data)) {
      // Forward raw MIDI bytes over RTP-MIDI to all connected sessions
      try {
        rtpmidi.send(Buffer.from(obj.data));
      } catch (e) {
        console.warn("rtpmidi.send error:", e);
      }
    } else {
      // unknown message
      // ignore or extend as needed
    }
  });

  ws.on("close", () => {
    console.log("WS client disconnected");
  });
});
