import { emitAck } from "./socket.js";

export class VoiceChat {
  constructor(socket, iceServers = []) {
    this.socket = socket;
    this.iceServers = iceServers || [];
    this.localStream = null;
    this.pcs = new Map();
    this.audios = new Map();
    this.pendingIce = new Map();
    this.joined = false;
    this.muted = false;
    this._onSignal = ({ from, data }) => {
      this.#handleSignal(from, data).catch(() => {});
    };
    this.socket.on("rtc:signal", this._onSignal);
  }

  async join() {
    if (this.joined) return { ok: true, peers: [] };
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    this.localStream = stream;
    this.muted = false;
    const ack = await emitAck("voice:join", {});
    if (!ack.ok) {
      stream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
      throw new Error(ack.error || "VOICE_JOIN_FAILED");
    }
    this.joined = true;
    for (const peerId of ack.peers || []) {
      this.#offer(peerId).catch(() => {});
    }
    return ack;
  }

  leave(announce = true) {
    if (announce && this.joined) this.socket.emit("voice:leave");
    this.joined = false;
    this.muted = false;
    for (const peerId of [...this.pcs.keys()]) this.#closePeer(peerId);
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    for (const t of this.localStream?.getAudioTracks() || []) t.enabled = !this.muted;
    if (this.joined) this.socket.emit("voice:mute", { muted: this.muted });
  }

  sync(participantIds) {
    const ids = new Set(participantIds);
    for (const peerId of [...this.pcs.keys()]) {
      if (!ids.has(peerId)) this.#closePeer(peerId);
    }
  }

  #ensurePc(peerId) {
    let pc = this.pcs.get(peerId);
    if (pc) return pc;
    pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pcs.set(peerId, pc);
    for (const track of this.localStream?.getTracks() || []) {
      pc.addTrack(track, this.localStream);
    }
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.socket.emit("rtc:signal", { to: peerId, data: { type: "ice", candidate: e.candidate } });
      }
    };
    pc.ontrack = (e) => {
      let audio = this.audios.get(peerId);
      if (!audio) {
        audio = document.createElement("audio");
        audio.autoplay = true;
        audio.playsInline = true;
        audio.setAttribute("playsinline", "");
        audio.style.display = "none";
        document.body.appendChild(audio);
        this.audios.set(peerId, audio);
      }
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      audio.play().catch(() => {});
    };
    return pc;
  }

  #closePeer(peerId) {
    const pc = this.pcs.get(peerId);
    if (pc) {
      try {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.close();
      } catch {
        // ignore
      }
      this.pcs.delete(peerId);
    }
    const audio = this.audios.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      this.audios.delete(peerId);
    }
    this.pendingIce.delete(peerId);
  }

  async #offer(peerId) {
    const pc = this.#ensurePc(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.socket.emit("rtc:signal", { to: peerId, data: { type: "offer", sdp: offer.sdp } });
  }

  async #flushIce(peerId, pc) {
    const list = this.pendingIce.get(peerId);
    if (!list) return;
    this.pendingIce.delete(peerId);
    for (const c of list) {
      await pc.addIceCandidate(c).catch(() => {});
    }
  }

  async #handleSignal(from, data) {
    if (!this.joined || !data) return;
    if (data.type === "offer") {
      const pc = this.#ensurePc(from);
      await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
      await this.#flushIce(from, pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.socket.emit("rtc:signal", { to: from, data: { type: "answer", sdp: answer.sdp } });
    } else if (data.type === "answer") {
      const pc = this.pcs.get(from);
      if (!pc) return;
      await pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
      await this.#flushIce(from, pc);
    } else if (data.type === "ice") {
      const pc = this.pcs.get(from);
      if (pc?.remoteDescription) {
        await pc.addIceCandidate(data.candidate).catch(() => {});
      } else {
        const list = this.pendingIce.get(from) || [];
        list.push(data.candidate);
        this.pendingIce.set(from, list);
      }
    }
  }
}
