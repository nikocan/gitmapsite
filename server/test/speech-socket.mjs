import { createHash } from "node:crypto";

// Loopback-only test peer for Node's native WebSocket. Only short, masked text
// messages are expected from this client. No external API calls or real speech.
export function mockSpeech(server, seen, failures = new Map()) {
  server.on("upgrade", (req, socket) => {
    const auth = req.headers.authorization;
    const call = { url: req.url, auth, events: [] };
    seen.push(call);
    socket.on("error", () => socket.destroy());
    if (failures.get(auth) === 401) return socket.end("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
    const accept = createHash("sha1").update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
    socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
    const send = event => {
      const data = Buffer.from(JSON.stringify(event));
      const head = data.length < 126 ? [129, data.length] : [129, 126, data.length >> 8, data.length & 255];
      socket.write(Buffer.concat([Buffer.from(head), data]));
    };
    send({ type: "session.created" });
    let buffer = Buffer.alloc(0);
    socket.on("data", part => {
      buffer = Buffer.concat([buffer, part]);
      while (buffer.length >= 2) {
        if (buffer[0] === 136) return socket.end(Buffer.from([136, 0]));
        if (buffer[0] !== 129 || !(buffer[1] & 128) || buffer[1] === 255) return socket.destroy();
        const prefix = buffer[1] === 254 ? 4 : 2;
        if (buffer.length < prefix) return;
        const length = prefix === 4 ? buffer.readUInt16BE(2) : buffer[1] & 127;
        if (buffer.length < prefix + 4 + length) return;
        const payload = buffer.subarray(prefix + 4, prefix + 4 + length);
        for (let i = 0; i < length; i++) payload[i] ^= buffer[prefix + i % 4];
        buffer = buffer.subarray(prefix + 4 + length);
        const event = JSON.parse(payload.toString());
        call.events.push(event);
        if (failures.get(auth) === 429) {
          send({ type: "error", error: { code: "insufficient_quota", message: "private-provider-text" } });
        } else if (event.type === "session.update") {
          send({ type: "session.updated", session: event.session });
        } else if (event.type === "response.create") {
          const id = "local-response";
          send({ type: "response.created", response: { id } });
          const tone = Buffer.alloc(4800);
          for (let i = 0; i < 2400; i++) tone.writeInt16LE(Math.round(9000 * Math.sin(i * Math.PI / 24)), 2 * i);
          for (const chunk of [tone.subarray(0, 2400), tone.subarray(2400)])
            send({ type: "response.output_audio.delta", response_id: id, delta: chunk.toString("base64") });
          send({ type: "response.output_audio.done", response_id: id });
          send({ type: "response.done", response: { id, status: "completed" } });
        }
      }
    });
  });
}
