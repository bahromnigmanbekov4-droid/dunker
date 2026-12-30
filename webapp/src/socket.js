import { io } from "socket.io-client";

export const socket = io({ autoConnect: true, transports: ["polling", "websocket"] });

export function emitAck(event, payload) {
  return new Promise((resolve) => {
    socket.timeout(8000).emit(event, payload, (err, response) => {
      if (err) resolve({ ok: false, error: "TIMEOUT" });
      else resolve(response || { ok: false, error: "NO_RESPONSE" });
    });
  });
}
