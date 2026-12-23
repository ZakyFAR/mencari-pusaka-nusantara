import { useState, useRef, useEffect, useCallback } from "react";
import {
  doc,
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  Coins,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Compass,
  Backpack,
  PenTool,
  ShieldAlert,
  Sparkles,
  Ghost,
  Eraser,
  Trash2,
  LogOut,
  Swords,
} from "lucide-react";

const PEN_COLORS = [
  { hex: "#f5ebd6", label: "Jalur" },
  { hex: "#34d399", label: "Baik" },
  { hex: "#fbbf24", label: "Toko" },
  { hex: "#fb7185", label: "Buruk" },
  { hex: "#c084fc", label: "Pusaka?" },
];

export default function PlayerController({
  roomCode,
  playerId,
  initialName = "Pemain",
  initialColor = "#e11d48",
  onLeave,
}) {
  const [tab, setTab] = useState("gerak"); // gerak | peta | tas
  const [playerData, setPlayerData] = useState({
    name: initialName,
    color: initialColor,
    gold: 2,
    inGaib: false,
    stuckCombat: false,
    items: [],
    lastMessage: "Menunggu giliran & arahan dari Room Master.",
  });
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [winnerName, setWinnerName] = useState("");
  const [moveHistory, setMoveHistory] = useState([]);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState(null);

  // Mini-Canvas Peta Tebakan
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef(null);
  const [penColor, setPenColor] = useState(PEN_COLORS[0].hex);
  const [isEraser, setIsEraser] = useState(false);
  const [hasDrawnGrid, setHasDrawnGrid] = useState(false);

  const notify = useCallback((msg) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  // Dengarkan data pemain sendiri secara real-time dari Firestore
  useEffect(() => {
    if (!roomCode || !playerId) return;
    const pRef = doc(db, "rooms", roomCode, "players", playerId);
    const unsub = onSnapshot(pRef, (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      setPlayerData((prev) => ({
        ...prev,
        ...d,
        items: Array.isArray(d.items) ? d.items : [],
      }));
    });
    return () => unsub();
  }, [roomCode, playerId]);

  // Dengarkan status room (siapa yang giliran & pemenang)
  useEffect(() => {
    if (!roomCode) return;
    const rRef = doc(db, "rooms", roomCode);
    const unsub = onSnapshot(rRef, (snap) => {
      if (!snap.exists()) return;
      const r = snap.data();
      setIsMyTurn(r.activePlayerId === playerId);
      setWinnerName(r.winnerName || "");
    });
    return () => unsub();
  }, [roomCode, playerId]);

  // Kirim perintah ke antrean actions untuk Room Master
  const sendAction = async (payload, feedbackText) => {
    if (!roomCode || !playerId || sending) return;
    setSending(true);
    try {
      await addDoc(collection(db, "rooms", roomCode, "actions"), {
        ...payload,
        playerId,
        playerName: playerData.name,
        status: "pending",
        createdAt: serverTimestamp(),
      });
      notify(feedbackText);
    } catch (err) {
      console.error(err);
      notify("Gagal mengirim perintah. Cek koneksi.");
    } finally {
      setSending(false);
    }
  };

  const handleMove = (dir, label) => {
    if (playerData.inGaib) {
      notify("Kamu masih di Alam Gaib! Minta Room Master putar Roda Gaib.");
      return;
    }
    if (playerData.stuckCombat) {
      notify("Kamu terjebak di petak Tarung!");
      return;
    }
    setMoveHistory((prev) => [label, ...prev.slice(0, 7)]);
    sendAction({ type: "MOVE", dir, label }, `Langkah "${label}" dikirim!`);
  };

  const handleUseItem = (item, idx) => {
    sendAction(
      {
        type: "USE_ITEM",
        itemId: item.id,
        itemName: item.name,
        itemIndex: idx,
      },
      `Permintaan pakai "${item.name}" dikirim!`
    );
  };

  const tolakBalaIndex = playerData.items.findIndex(
    (it) => it.id === "tolak_bala"
  );
  const hasTolakBala = tolakBalaIndex !== -1;

  // Setup Mini-Canvas Grid
  const drawCanvasGrid = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#161018";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(251,191,36,0.14)";
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "bold 10px sans-serif";
    ctx.fillStyle = "rgba(186,230,253,0.85)";
    ctx.textAlign = "center";
    ctx.fillText("START?", w / 2, h / 2 + 16);
  }, []);

  useEffect(() => {
    if (tab === "peta" && !hasDrawnGrid) {
      drawCanvasGrid();
      setHasDrawnGrid(true);
    }
  }, [tab, hasDrawnGrid, drawCanvasGrid]);

  const getCanvasPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e) => {
    if (!canvasRef.current) return;
    isDrawingRef.current = true;
    lastPtRef.current = getCanvasPoint(e);
  };

  const moveDraw = (e) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    if (e.cancelable) e.preventDefault();
    const ctx = canvasRef.current.getContext("2d");
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = isEraser ? "#161018" : penColor;
    ctx.lineWidth = isEraser ? 16 : 3.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const endDraw = () => {
    isDrawingRef.current = false;
    lastPtRef.current = null;
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-start sm:justify-center p-0 sm:p-4 text-amber-50"
      style={{
        background:
          "radial-gradient(circle at 50% 0%, #2e1a30 0%, #161018 55%, #0d090f 100%)",
      }}
    >
      <div className="relative flex w-full max-w-[420px] min-h-screen sm:min-h-[720px] sm:max-h-[820px] flex-col overflow-hidden bg-[#18111b] sm:rounded-[32px] sm:border-[3px] sm:border-amber-500/30 shadow-2xl">
        {/* Toast */}
        {toast && (
          <div className="absolute left-1/2 top-14 z-50 w-[90%] -translate-x-1/2 rounded-xl border border-amber-300/70 bg-[#261829]/95 px-3 py-2 text-center text-xs font-bold text-amber-100 shadow-xl">
            {toast}
          </div>
        )}

        {/* Header Pemain */}
        <header className="flex items-center justify-between gap-2 border-b border-amber-500/20 bg-[#130d15] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              style={{ backgroundColor: playerData.color || initialColor }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-black text-white shadow"
            >
              {(playerData.name || "P").slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-white">
                {playerData.name}
              </p>
              <p className="text-[10px] font-bold text-amber-300/75">
                ROOM {roomCode}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isMyTurn && (
              <span className="rounded-full border border-emerald-400/60 bg-emerald-600/25 px-2.5 py-0.5 text-[10px] font-black text-emerald-200 animate-pulse">
                GILIRANMU!
              </span>
            )}
            <div className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-950/50 px-2.5 py-1 text-xs font-black text-amber-300">
              <Coins className="h-3.5 w-3.5" /> {playerData.gold ?? 0}
            </div>
          </div>
        </header>

        {/* Banner Pemenang */}
        {winnerName && (
          <div className="border-b border-fuchsia-400/50 bg-fuchsia-950/75 px-4 py-2 text-center text-xs font-black text-fuchsia-100">
            Keris Pusaka ditemukan oleh {winnerName}!
          </div>
        )}

        {/* Konten Tab */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: GERAK & AKSI */}
          {tab === "gerak" && (
            <>
              {(playerData.inGaib || playerData.stuckCombat) && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-purple-400/50 bg-purple-950/60 px-3 py-2 text-xs font-extrabold text-purple-100">
                  {playerData.inGaib ? (
                    <>
                      <Ghost className="h-4 w-4 text-purple-300" />
                      KAMU SEDANG DI ALAM GAIB!
                    </>
                  ) : (
                    <>
                      <Swords className="h-4 w-4 text-red-300" />
                      TERJEBAK DI PETAK TARUNG!
                    </>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-amber-500/25 bg-[#221826] p-3.5 shadow-inner">
                <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" /> Pesan Room Master
                </p>
                <p className="text-sm font-medium leading-relaxed text-amber-50">
                  {playerData.lastMessage ||
                    "Menunggu arahan dari Room Master."}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/20 bg-black/25 p-4">
                <p className="mb-3 text-center text-[11px] font-bold uppercase tracking-wider text-amber-200/65">
                  Pilih Arah Langkah
                </p>
                <div className="grid grid-cols-3 gap-3 max-w-[260px] mx-auto">
                  <div />
                  <button
                    onClick={() => handleMove("up", "Atas")}
                    disabled={sending}
                    className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-amber-400/50 bg-[#2a1d2f] text-amber-100 active:scale-95 hover:bg-[#38263f] disabled:opacity-50 transition shadow-lg cursor-pointer"
                  >
                    <ArrowUp className="h-6 w-6" />
                    <span className="mt-0.5 text-[10px] font-extrabold">
                      ATAS
                    </span>
                  </button>
                  <div />

                  <button
                    onClick={() => handleMove("left", "Kiri")}
                    disabled={sending}
                    className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-amber-400/50 bg-[#2a1d2f] text-amber-100 active:scale-95 hover:bg-[#38263f] disabled:opacity-50 transition shadow-lg cursor-pointer"
                  >
                    <ArrowLeft className="h-6 w-6" />
                    <span className="mt-0.5 text-[10px] font-extrabold">
                      KIRI
                    </span>
                  </button>
                  <div className="flex aspect-square items-center justify-center rounded-2xl border border-dashed border-amber-500/25 text-amber-300/40">
                    <Compass className="h-6 w-6" />
                  </div>
                  <button
                    onClick={() => handleMove("right", "Kanan")}
                    disabled={sending}
                    className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-amber-400/50 bg-[#2a1d2f] text-amber-100 active:scale-95 hover:bg-[#38263f] disabled:opacity-50 transition shadow-lg cursor-pointer"
                  >
                    <ArrowRight className="h-6 w-6" />
                    <span className="mt-0.5 text-[10px] font-extrabold">
                      KANAN
                    </span>
                  </button>

                  <div />
                  <button
                    onClick={() => handleMove("down", "Bawah")}
                    disabled={sending}
                    className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-amber-400/50 bg-[#2a1d2f] text-amber-100 active:scale-95 hover:bg-[#38263f] disabled:opacity-50 transition shadow-lg cursor-pointer"
                  >
                    <ArrowDown className="h-6 w-6" />
                    <span className="mt-0.5 text-[10px] font-extrabold">
                      BAWAH
                    </span>
                  </button>
                  <div />
                </div>
              </div>

              <button
                onClick={() => {
                  if (!hasTolakBala) return;
                  handleUseItem(
                    playerData.items[tolakBalaIndex],
                    tolakBalaIndex
                  );
                }}
                disabled={!hasTolakBala || sending}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl border-2 py-3.5 text-sm font-black tracking-wide transition ${
                  hasTolakBala
                    ? "border-rose-300 bg-gradient-to-b from-rose-500 to-rose-700 text-white shadow-lg active:scale-[0.98] cursor-pointer"
                    : "border-stone-700 bg-stone-900/60 text-stone-500 cursor-not-allowed"
                }`}
              >
                <ShieldAlert className="h-5 w-5" />
                {hasTolakBala
                  ? "PAKAI TOLAK BALA!"
                  : "Tidak Punya Tolak Bala"}
              </button>

              {moveHistory.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-amber-200/65">
                  <span className="font-bold">Jejak:</span>
                  {moveHistory.map((m, i) => (
                    <span
                      key={i}
                      className="rounded-md border border-amber-500/20 bg-black/30 px-1.5 py-0.5"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          {/* TAB 2: PETA TEBAKAN */}
          {tab === "peta" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-amber-100">
                    Peta Tebakan Pribadi
                  </h2>
                  <p className="text-[11px] text-amber-200/65">
                    Corat-coret sendiri posisi petak biar nggak tersesat!
                  </p>
                </div>
                <button
                  onClick={() => {
                    drawCanvasGrid();
                    notify("Peta tebakan dibersihkan.");
                  }}
                  className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/50 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Hapus
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-black/30 p-2">
                <div className="flex items-center gap-1.5">
                  {PEN_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => {
                        setPenColor(c.hex);
                        setIsEraser(false);
                      }}
                      className={`flex flex-col items-center rounded-lg px-1.5 py-1 transition cursor-pointer ${
                        !isEraser && penColor === c.hex
                          ? "bg-white/15 ring-1 ring-amber-300"
                          : ""
                      }`}
                    >
                      <span
                        className="h-4 w-4 rounded-full border border-black/40"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="mt-0.5 text-[9px] text-amber-100/80">
                        {c.label}
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setIsEraser((v) => !v)}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold cursor-pointer ${
                    isEraser
                      ? "border-amber-300 bg-amber-500 text-black"
                      : "border-amber-500/25 bg-black/40 text-amber-200"
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border-2 border-amber-500/35 bg-[#161018] shadow-inner">
                <canvas
                  ref={canvasRef}
                  width={320}
                  height={320}
                  onMouseDown={startDraw}
                  onMouseMove={moveDraw}
                  onMouseUp={endDraw}
                  onMouseLeave={endDraw}
                  onTouchStart={startDraw}
                  onTouchMove={moveDraw}
                  onTouchEnd={endDraw}
                  className="block w-full aspect-square touch-none cursor-crosshair"
                />
              </div>
            </div>
          )}

          {/* TAB 3: TAS ITEM */}
          {tab === "tas" && (
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Isi Tas ({playerData.items.length} Item)
              </h2>

              {playerData.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-amber-500/25 bg-black/20 p-6 text-center text-xs text-amber-200/55">
                  Tas masih kosong. Kunjungi <strong>Warung Mbah</strong> atau
                  putar <strong>Roda Baik</strong> untuk dapat item!
                </div>
              ) : (
                <div className="space-y-2">
                  {playerData.items.map((it, idx) => (
                    <div
                      key={`${it.id || idx}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-[#241928] p-3"
                    >
                      <div>
                        <p className="text-sm font-extrabold text-amber-100">
                          {it.name}
                        </p>
                        <p className="text-[11px] text-amber-200/70">
                          {it.desc}
                        </p>
                      </div>
                      <button
                        onClick={() => handleUseItem(it, idx)}
                        disabled={sending}
                        className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-black text-[#1d1308] hover:bg-amber-400 cursor-pointer"
                      >
                        Pakai
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {onLeave && (
                <div className="pt-4">
                  <button
                    onClick={onLeave}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/40 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-900/40 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" /> Keluar dari Room
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Nav */}
        <nav className="grid grid-cols-3 border-t border-amber-500/20 bg-[#120c14]">
          <button
            onClick={() => setTab("gerak")}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold transition cursor-pointer ${
              tab === "gerak"
                ? "text-amber-300 bg-amber-500/10"
                : "text-amber-100/50"
            }`}
          >
            <Compass className="h-5 w-5" />
            Gerak
          </button>
          <button
            onClick={() => setTab("peta")}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold transition cursor-pointer ${
              tab === "peta"
                ? "text-amber-300 bg-amber-500/10"
                : "text-amber-100/50"
            }`}
          >
            <PenTool className="h-5 w-5" />
            Peta Tebakan
          </button>
          <button
            onClick={() => setTab("tas")}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold transition cursor-pointer ${
              tab === "tas"
                ? "text-amber-300 bg-amber-500/10"
                : "text-amber-100/50"
            }`}
          >
            <Backpack className="h-5 w-5" />
            Tas ({playerData.items.length})
          </button>
        </nav>
      </div>
    </div>
  );
}