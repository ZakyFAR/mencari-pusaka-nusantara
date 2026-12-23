import { useState, useEffect, useCallback, useRef } from "react";
import {
  doc,
  collection,
  onSnapshot,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  Crown,
  Eye,
  EyeOff,
  Compass,
  Coins,
  Sparkles,
  Skull,
  Store,
  Swords,
  Shuffle,
  Trash2,
  RotateCcw,
  Users,
  X,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Plus,
  Flame,
  Trophy,
  Ghost,
  LogOut,
  FlaskConical,
  Footprints,
} from "lucide-react";

const TILE_META = {
  start: {
    label: "Pendopo",
    short: "START",
    bg: "bg-sky-900/80 border-sky-400/70",
    text: "text-sky-200",
    desc: "Titik awal para pemain.",
  },
  pusaka: {
    label: "Keris Pusaka",
    short: "PUSAKA",
    bg: "bg-fuchsia-900/90 border-fuchsia-300",
    text: "text-fuchsia-100",
    desc: "TUJUAN UTAMA! Siapa menginjak petak ini langsung MENANG.",
  },
  blank: {
    label: "Kosong",
    short: "—",
    bg: "bg-[#241912] border-amber-900/40",
    text: "text-amber-200/30",
    desc: "Petak kosong, tidak terjadi apa-apa.",
  },
  gold: {
    label: "Emas",
    short: "+EMAS",
    bg: "bg-amber-900/75 border-amber-400/70",
    text: "text-amber-200",
    desc: "Pemain mendapat +2 Emas.",
  },
  good: {
    label: "Roda Baik",
    short: "BAIK",
    bg: "bg-emerald-900/80 border-emerald-400/70",
    text: "text-emerald-200",
    desc: "Putar Roda Baik untuk hadiah.",
  },
  bad: {
    label: "Roda Buruk",
    short: "BURUK",
    bg: "bg-rose-950/85 border-rose-500/75",
    text: "text-rose-200",
    desc: "Putar Roda Buruk (bahaya!).",
  },
  shop: {
    label: "Warung Mbah",
    short: "TOKO",
    bg: "bg-yellow-900/75 border-yellow-400/70",
    text: "text-yellow-100",
    desc: "Buka Warung Mbah untuk beli item.",
  },
  versus: {
    label: "Duel",
    short: "DUEL",
    bg: "bg-orange-900/80 border-orange-400/70",
    text: "text-orange-200",
    desc: "Tantang pemain lain adu tantangan kocak.",
  },
  combat: {
    label: "Tarung",
    short: "TARUNG",
    bg: "bg-red-950/85 border-red-400/70",
    text: "text-red-200",
    desc: "Terjebak sampai menang duel/bayar 3 Emas.",
  },
  gaib: {
    label: "Alam Gaib",
    short: "GAIB",
    bg: "bg-purple-950/90 border-purple-400/80",
    text: "text-purple-200",
    desc: "Masuk Alam Gaib! Wajib putar Roda Alam Gaib tiap giliran.",
  },
  trap: {
    label: "Jebakan",
    short: "TRAP",
    bg: "bg-stone-800 border-red-500/80",
    text: "text-red-300",
    desc: "Jebakan tersembunyi! Curi 2 Emas dari yang lewat.",
  },
  deleted: {
    label: "Terhapus",
    short: "✕",
    bg: "bg-black/80 border-stone-800",
    text: "text-stone-600",
    desc: "Petak sudah lenyap (Sudden Death).",
  },
};

const SHOP_ITEMS = [
  { id: "tolak_bala", name: "Tolak Bala", cost: 2, desc: "Batal / tolak efek buruk atau item lawan kapan saja." },
  { id: "kompas", name: "Kompas Gaib", cost: 2, desc: "Intip isi semua petak di sekeliling pemain." },
  { id: "panah_tukar", name: "Panah Tukar", cost: 2, desc: "Tukar posisi 2 pemain secara acak (diam-diam!)." },
  { id: "jebakan", name: "Jebakan Tuyul", cost: 2, desc: "Pasang di petak saat ini; curi 2 Emas pemain berikutnya." },
  { id: "ramuan_arah", name: "Ramuan Arah", cost: 3, desc: "Tahu arah terdekat menuju Keris Pusaka." },
  { id: "tuyul", name: "Tuyul Nakal", cost: 4, desc: "Panggil Tuyul berjalan acak mencuri Emas." },
  { id: "unicorn", name: "Mustika Bebas", cost: 5, desc: "Lakukan APA SAJA (sesuai izin Admin/Dalang!)." },
];

const INITIAL_WHEELS = {
  good: {
    title: "Roda Baik",
    color: "#16a34a",
    segments: [
      { label: "+5 Emas", color: "#15803d" },
      { label: "Dapat Kompas", color: "#0f766e" },
      { label: "Tolak Bala", color: "#047857" },
      { label: "Ganda Emas!", color: "#ca8a04" },
      { label: "Tukar Posisi", color: "#0369a1" },
      { label: "Kirim ke Gaib", color: "#7e22ce" },
    ],
  },
  bad: {
    title: "Roda Buruk",
    color: "#e11d48",
    segments: [
      { label: "Kasih 3 Emas", color: "#be123c" },
      { label: "Habis Emas!", color: "#991b1b" },
      { label: "Balik Pendopo", color: "#9a3412" },
      { label: "Tukar Acak!", color: "#b91c1c" },
      { label: "Alam Gaib!", color: "#581c87" },
      { label: "Ubah 1 Petak", color: "#7f1d1d" },
    ],
  },
  gaib: {
    title: "Roda Alam Gaib",
    color: "#9333ea",
    segments: [
      { label: "Keluar Bebas!", color: "#15803d" },
      { label: "Ajak Teman!", color: "#6b21a8" },
      { label: "-1 Emas", color: "#7e22ce" },
      { label: "Tetap Disini", color: "#4c1d95" },
      { label: "SEMUA MASUK!", color: "#be123c" },
      { label: "Keluar Acak", color: "#0369a1" },
    ],
  },
};

const SLICE_PALETTE = [
  "#15803d",
  "#0f766e",
  "#0369a1",
  "#6b21a8",
  "#be123c",
  "#ca8a04",
  "#9a3412",
  "#4c1d95",
];

const DUEL_PROMPTS = [
  "Adu Fakta Menarik — Yang faktanya lebih bikin melongo (versi Admin) MENANG.",
  "Adu Lelucon — Bikin 1 ruangan ketawa paling kencang!",
  "Tebak Jujur / Bohong — Cerita 1 kejadian, lawan wajib menebak!",
  "Lempar Koin / Suit — Cepat dan penuh keberuntungan.",
  "Yang Kalah Malah Menang — Siapa yang paling melarat / sial sekarang?",
  "Adu Alasan Ngeles — Kenapa kamu telat masuk rapat keraton?",
];

const WHEEL_STORAGE_KEY = "pusaka_wheels";

function generateBoard(size = 5) {
  const total = size * size;
  const cells = Array(total).fill("blank");
  const startR = Math.floor(size / 2);
  const startC = Math.floor(size / 2);
  const startIdx = startR * size + startC;
  cells[startIdx] = "start";

  const available = [];
  for (let i = 0; i < total; i++) {
    if (i !== startIdx) available.push(i);
  }
  for (let i = available.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [available[i], available[j]] = [available[j], available[i]];
  }

  const farCandidates = available.filter((idx) => {
    const r = Math.floor(idx / size);
    const c = idx % size;
    return Math.abs(r - startR) + Math.abs(c - startC) >= Math.max(2, size - 2);
  });
  const pusakaIdx = farCandidates[0] ?? available[0];
  cells[pusakaIdx] = "pusaka";

  const rest = available.filter((i) => i !== pusakaIdx);
  const quota =
    size === 5
      ? { gold: 4, good: 3, bad: 4, shop: 3, versus: 2, combat: 1, gaib: 1 }
      : { gold: 5, good: 4, bad: 5, shop: 4, versus: 3, combat: 2, gaib: 2 };

  let cursor = 0;
  Object.entries(quota).forEach(([type, count]) => {
    for (let k = 0; k < count && cursor < rest.length; k++) {
      cells[rest[cursor++]] = type;
    }
  });

  return { size, cells, startIdx, pusakaIdx };
}

function idxToRC(idx, size) {
  return { r: Math.floor(idx / size), c: idx % size };
}

function rcToIdx(r, c, size) {
  if (r < 0 || r >= size || c < 0 || c >= size) return -1;
  return r * size + c;
}

export default function AdminPanel({ roomCode, onBackToLobby, onCloseRoom }) {
  const [boardSize, setBoardSize] = useState(5);
  const [board, setBoard] = useState(() => generateBoard(5));
  const [players, setPlayers] = useState([]);
  const [positions, setPositions] = useState({}); // { [playerId]: cellIdx }
  const [activePlayerId, setActivePlayerId] = useState(null);
  const [hideBoard, setHideBoard] = useState(false);
  const [suddenDeath, setSuddenDeath] = useState(false);
  const [turnCounter, setTurnCounter] = useState(1);
  const [tuyulPos, setTuyulPos] = useState(null);
  const [logs, setLogs] = useState([]);
  const [winner, setWinner] = useState(null);
  const [toast, setToast] = useState(null);

  // Roda Putar (Dinamis + tersimpan di localStorage)
  const [wheels, setWheels] = useState(() => {
    try {
      const saved = localStorage.getItem(WHEEL_STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_WHEELS;
    } catch {
      return INITIAL_WHEELS;
    }
  });
  const [wheelType, setWheelType] = useState(null); // good | bad | gaib
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState(null);
  const [editWheel, setEditWheel] = useState(false);
  const [newSegLabel, setNewSegLabel] = useState("");
  const [newSegColor, setNewSegColor] = useState("#0369a1");

  // Modal lain
  const [showShop, setShowShop] = useState(false);
  const [showDuel, setShowDuel] = useState(false);
  const [duelPrompt, setDuelPrompt] = useState(DUEL_PROMPTS[0]);
  const [duelOppId, setDuelOppId] = useState("");
  const [compassText, setCompassText] = useState(null);
  const [selectedCellIdx, setSelectedCellIdx] = useState(null);

  // Refs agar listener Firestore selalu melihat state terbaru
  const boardRef = useRef(board);
  const playersRef = useRef(players);
  const positionsRef = useRef(positions);
  const activeIdRef = useRef(activePlayerId);
  const winnerRef = useRef(winner);
  const processedActionsRef = useRef(new Set());

  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { playersRef.current = players; }, [players]);
  useEffect(() => { positionsRef.current = positions; }, [positions]);
  useEffect(() => { activeIdRef.current = activePlayerId; }, [activePlayerId]);
  useEffect(() => { winnerRef.current = winner; }, [winner]);

  useEffect(() => {
    try {
      localStorage.setItem(WHEEL_STORAGE_KEY, JSON.stringify(wheels));
    } catch {
      // abaikan jika localStorage penuh
    }
  }, [wheels]);

  const pushLog = useCallback((msg) => {
    setLogs((prev) => [msg, ...prev.slice(0, 39)]);
  }, []);

  const notify = useCallback((msg) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Helper update Firestore
  const updateRoom = useCallback(
    async (data) => {
      try {
        await updateDoc(doc(db, "rooms", roomCode), data);
      } catch (err) {
        console.error("Gagal update room:", err);
      }
    },
    [roomCode]
  );

  const updatePlayerDoc = useCallback(
    async (playerId, data) => {
      try {
        await updateDoc(doc(db, "rooms", roomCode, "players", playerId), data);
      } catch (err) {
        console.error("Gagal update pemain:", err);
      }
    },
    [roomCode]
  );

  // 1. Listen daftar pemain secara real-time
  useEffect(() => {
    if (!roomCode) return;
    const unsub = onSnapshot(
      collection(db, "rooms", roomCode, "players"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.joinedAt?.seconds || 0) - (b.joinedAt?.seconds || 0));

        setPlayers(list);

        setPositions((prev) => {
          const next = { ...prev };
          const startIdx = boardRef.current.startIdx;
          list.forEach((p) => {
            if (next[p.id] === undefined) {
              next[p.id] = startIdx;
            }
          });
          return next;
        });

        setActivePlayerId((prev) => {
          if (prev && list.some((p) => p.id === prev)) return prev;
          const first = list[0]?.id || null;
          if (first) updateRoom({ activePlayerId: first });
          return first;
        });
      }
    );
    return () => unsub();
  }, [roomCode, updateRoom]);

  // Helper teks kompas & arah
  const getCompassMessage = useCallback((idx, curBoard) => {
    const { r, c } = idxToRC(idx, curBoard.size);
    const dirs = [
      { name: "Atas", dr: -1, dc: 0 },
      { name: "Bawah", dr: 1, dc: 0 },
      { name: "Kiri", dr: 0, dc: -1 },
      { name: "Kanan", dr: 0, dc: 1 },
    ];
    return dirs
      .map(({ name, dr, dc }) => {
        const t = rcToIdx(r + dr, c + dc, curBoard.size);
        if (t === -1) return `${name}: Dinding`;
        return `${name}: ${TILE_META[curBoard.cells[t]]?.label || "?"}`;
      })
      .join(" • ");
  }, []);

  const getPusakaDirection = useCallback((idx, curBoard) => {
    const pRC = idxToRC(idx, curBoard.size);
    const kRC = idxToRC(curBoard.pusakaIdx, curBoard.size);
    const dr = kRC.r - pRC.r;
    const dc = kRC.c - pRC.c;
    if (dr === 0 && dc === 0) return "Kamu sudah di petak Keris Pusaka!";
    const parts = [];
    if (dr < 0) parts.push(`Utara/Atas (${Math.abs(dr)})`);
    if (dr > 0) parts.push(`Selatan/Bawah (${dr})`);
    if (dc < 0) parts.push(`Barat/Kiri (${Math.abs(dc)})`);
    if (dc > 0) parts.push(`Timur/Kanan (${dc})`);
    return `Arah Keris Pusaka: ${parts.join(" & ")}`;
  }, []);

  // Proses perpindahan pemain
  const movePlayer = useCallback(
    async (playerId, dir) => {
      if (winnerRef.current) return;
      const p = playersRef.current.find((x) => x.id === playerId);
      if (!p) return;

      const curBoard = boardRef.current;
      const curIdx = positionsRef.current[playerId] ?? curBoard.startIdx;
      const { r, c } = idxToRC(curIdx, curBoard.size);

      let nr = r;
      let nc = c;
      if (dir === "up") nr -= 1;
      if (dir === "down") nr += 1;
      if (dir === "left") nc -= 1;
      if (dir === "right") nc += 1;

      const targetIdx = rcToIdx(nr, nc, curBoard.size);
      if (targetIdx === -1) {
        const msg = "Nabrak dinding papan! Coba arah lain.";
        notify(`${p.name}: ${msg}`);
        pushLog(`🧱 ${p.name} mentok di dinding.`);
        await updatePlayerDoc(playerId, { lastMessage: msg });
        return;
      }

      if (curBoard.cells[targetIdx] === "deleted") {
        const msg = "Petak itu sudah lenyap (Sudden Death)! Pilih arah lain.";
        notify(`${p.name}: ${msg}`);
        await updatePlayerDoc(playerId, { lastMessage: msg });
        return;
      }

      // Update posisi lokal
      setPositions((prev) => ({ ...prev, [playerId]: targetIdx }));

      const tile = curBoard.cells[targetIdx];
      let msg = `Mendarat di petak ${TILE_META[tile]?.label || tile}.`;

      if (tile === "pusaka") {
        setWinner(p);
        msg = "🎉 SELAMAT! Kamu menemukan KERIS PUSAKA dan MENANG!";
        pushLog(`🏆 ${p.name} MENEMUKAN KERIS PUSAKA & MENANG!`);
        await updateRoom({ winnerName: p.name });
        await updatePlayerDoc(playerId, { lastMessage: msg });
        return;
      }

      if (tile === "gold") {
        const newGold = (p.gold || 0) + 2;
        msg = "Menemukan petak Emas! +2 Emas.";
        await updatePlayerDoc(playerId, { gold: newGold, lastMessage: msg });
      } else if (tile === "good") {
        msg = "Mendarat di Roda Baik! Lihat layar Host untuk putaran roda.";
        setWheelResult(null);
        setEditWheel(false);
        setWheelType("good");
        await updatePlayerDoc(playerId, { lastMessage: msg });
      } else if (tile === "bad") {
        msg = "Waduh! Mendarat di Roda Buruk! Lihat layar Host.";
        setWheelResult(null);
        setEditWheel(false);
        setWheelType("bad");
        await updatePlayerDoc(playerId, { lastMessage: msg });
      } else if (tile === "shop") {
        msg = "Kamu sampai di Warung Mbah! Pilih item lewat Host.";
        setShowShop(true);
        await updatePlayerDoc(playerId, { lastMessage: msg });
      } else if (tile === "versus") {
        msg = "DUEL! Tantang pemain lain adu tantangan kocak!";
        setDuelPrompt(DUEL_PROMPTS[Math.floor(Math.random() * DUEL_PROMPTS.length)]);
        setShowDuel(true);
        await updatePlayerDoc(playerId, { lastMessage: msg });
      } else if (tile === "combat") {
        msg = "Terjebak di petak Tarung! Menangkan duel atau bayar 3 Emas.";
        await updatePlayerDoc(playerId, { stuckCombat: true, lastMessage: msg });
      } else if (tile === "gaib") {
        msg = "👻 Kamu terseret ke ALAM GAIB! Tiap giliran wajib putar Roda Alam Gaib.";
        setWheelResult(null);
        setEditWheel(false);
        setWheelType("gaib");
        await updatePlayerDoc(playerId, { inGaib: true, lastMessage: msg });
      } else if (tile === "trap") {
        const steal = Math.min(2, p.gold || 0);
        msg = `💥 Kena Jebakan Tuyul! Kehilangan ${steal} Emas.`;
        await updatePlayerDoc(playerId, {
          gold: Math.max(0, (p.gold || 0) - steal),
          lastMessage: msg,
        });
      } else {
        await updatePlayerDoc(playerId, { lastMessage: msg });
      }

      pushLog(`👣 ${p.name} ke (${nr + 1},${nc + 1}) → ${TILE_META[tile]?.label || tile}`);
      notify(`${p.name}: ${TILE_META[tile]?.label || tile}`);
    },
    [notify, pushLog, updatePlayerDoc, updateRoom]
  );

  // Swap 2 pemain acak
  const handleRandomSwap = useCallback(async () => {
    const list = playersRef.current;
    if (list.length < 2) {
      notify("Butuh minimal 2 pemain untuk tukar posisi.");
      return;
    }
    const i1 = Math.floor(Math.random() * list.length);
    let i2 = Math.floor(Math.random() * list.length);
    while (i2 === i1) i2 = Math.floor(Math.random() * list.length);

    const p1 = list[i1];
    const p2 = list[i2];
    const pos1 = positionsRef.current[p1.id] ?? boardRef.current.startIdx;
    const pos2 = positionsRef.current[p2.id] ?? boardRef.current.startIdx;

    setPositions((prev) => ({ ...prev, [p1.id]: pos2, [p2.id]: pos1 }));
    pushLog(`🔀 Posisi ${p1.name} & ${p2.name} ditukar acak!`);
    notify(`Posisi ${p1.name} ↔ ${p2.name} ditukar!`);
    await updatePlayerDoc(p1.id, { lastMessage: "🔀 Posisimu baru saja ditukar secara gaib!" });
    await updatePlayerDoc(p2.id, { lastMessage: "🔀 Posisimu baru saja ditukar secara gaib!" });
  }, [notify, pushLog, updatePlayerDoc]);

  // Proses aksi USE_ITEM dari HP pemain
  const handleUseItemAction = useCallback(
    async (action) => {
      const p = playersRef.current.find((x) => x.id === action.playerId);
      if (!p) return;

      const curBoard = boardRef.current;
      const curIdx = positionsRef.current[p.id] ?? curBoard.startIdx;
      let msg = `Menggunakan item ${action.itemName}.`;

      if (action.itemId === "kompas") {
        msg = `🧭 ${getCompassMessage(curIdx, curBoard)}`;
        setCompassText(`${p.name}: ${msg}`);
      } else if (action.itemId === "ramuan_arah") {
        msg = `🧪 ${getPusakaDirection(curIdx, curBoard)}`;
        setCompassText(`${p.name}: ${msg}`);
      } else if (action.itemId === "panah_tukar") {
        await handleRandomSwap();
        msg = "Panah Tukar aktif! Posisi 2 pemain telah ditukar.";
      } else if (action.itemId === "jebakan") {
        setBoard((prev) => {
          const nextCells = [...prev.cells];
          if (nextCells[curIdx] !== "pusaka" && nextCells[curIdx] !== "start") {
            nextCells[curIdx] = "trap";
          }
          return { ...prev, cells: nextCells };
        });
        msg = "Jebakan Tuyul dipasang diam-diam di petakmu!";
      } else if (action.itemId === "tuyul") {
        const randIdx = Math.floor(Math.random() * curBoard.cells.length);
        setTuyulPos(randIdx);
        msg = "👻 Tuyul Nakal dilepas ke papan!";
      } else if (action.itemId === "tolak_bala") {
        msg = "🛡️ Tolak Bala diaktifkan! Dalang batalkan efek buruk terakhir.";
        notify(`🛡️ ${p.name} MEMAKAI TOLAK BALA!`);
      } else if (action.itemId === "unicorn") {
        msg = "🦄 Mustika Bebas aktif! Sebutkan permintaanmu pada Dalang!";
        notify(`🦄 ${p.name} MEMAKAI MUSTIKA BEBAS!`);
      }

      // Hapus item dari tas jika index valid
      const nextItems = Array.isArray(p.items) ? [...p.items] : [];
      if (typeof action.itemIndex === "number" && nextItems[action.itemIndex]) {
        nextItems.splice(action.itemIndex, 1);
      }

      await updatePlayerDoc(p.id, { items: nextItems, lastMessage: msg });
      pushLog(`✨ ${p.name} memakai ${action.itemName}`);
    },
    [getCompassMessage, getPusakaDirection, handleRandomSwap, notify, pushLog, updatePlayerDoc]
  );

  // 2. Listen aksi masuk dari HP pemain (rooms/{roomCode}/actions)
  useEffect(() => {
    if (!roomCode) return;
    const unsub = onSnapshot(
      collection(db, "rooms", roomCode, "actions"),
      (snap) => {
        snap.docChanges().forEach(async (change) => {
          if (change.type !== "added") return;
          const actionId = change.doc.id;
          if (processedActionsRef.current.has(actionId)) return;
          processedActionsRef.current.add(actionId);

          const action = change.doc.data();
          try {
            if (action.type === "MOVE") {
              await movePlayer(action.playerId, action.dir);
            } else if (action.type === "USE_ITEM") {
              await handleUseItemAction(action);
            }
          } catch (err) {
            console.error("Gagal memproses aksi:", err);
          } finally {
            // Bersihkan dokumen aksi supaya Firestore tetap rapi
            try {
              await deleteDoc(doc(db, "rooms", roomCode, "actions", actionId));
            } catch {
              // abaikan
            }
          }
        });
      }
    );
    return () => unsub();
  }, [roomCode, movePlayer, handleUseItemAction]);

  const activePlayer = players.find((p) => p.id === activePlayerId) || null;

  const nextTurn = async () => {
    if (players.length === 0) return;
    const idx = players.findIndex((p) => p.id === activePlayerId);
    const nextIdx = (idx + 1) % players.length;
    const nextP = players[nextIdx];

    setActivePlayerId(nextP.id);
    await updateRoom({ activePlayerId: nextP.id });

    // Jika kembali ke pemain pertama, naikkan ronde (+ Sudden Death jika aktif)
    if (nextIdx === 0) {
      setTurnCounter((c) => c + 1);
      if (suddenDeath) {
        setBoard((prev) => {
          const candidates = prev.cells
            .map((t, i) => ({ t, i }))
            .filter(
              ({ t, i }) =>
                t !== "pusaka" &&
                t !== "start" &&
                t !== "deleted" &&
                !Object.values(positionsRef.current).includes(i)
            );
          if (candidates.length === 0) return prev;
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          const nextCells = [...prev.cells];
          nextCells[pick.i] = "deleted";
          pushLog(`🔥 Sudden Death! 1 petak lenyap.`);
          return { ...prev, cells: nextCells };
        });
      }
    }
    notify(`Giliran: ${nextP.name}`);
  };

  // Gerakkan Tuyul acak
  const moveTuyul = async () => {
    const curBoard = boardRef.current;
    const randIdx = Math.floor(Math.random() * curBoard.cells.length);
    setTuyulPos(randIdx);

    const victims = playersRef.current.filter(
      (p) => (positionsRef.current[p.id] ?? curBoard.startIdx) === randIdx
    );
    if (victims.length > 0) {
      for (const v of victims) {
        const stolen = Math.min(2, v.gold || 0);
        await updatePlayerDoc(v.id, {
          gold: Math.max(0, (v.gold || 0) - stolen),
          lastMessage: `👻 Tuyul lewat di petakmu dan mencuri ${stolen} Emas!`,
        });
        pushLog(`👻 Tuyul mencuri ${stolen} Emas dari ${v.name}!`);
      }
    } else {
      pushLog(`👻 Tuyul berpindah ke petak lain.`);
    }
  };

  // Acak ulang papan
  const regenerateBoard = (size = boardSize) => {
    const newB = generateBoard(size);
    setBoardSize(size);
    setBoard(newB);
    const resetPos = {};
    players.forEach((p) => {
      resetPos[p.id] = newB.startIdx;
    });
    setPositions(resetPos);
    setTuyulPos(null);
    setWinner(null);
    setTurnCounter(1);
    updateRoom({ winnerName: null });
    pushLog(`🔄 Papan ${size}×${size} diacak ulang.`);
    notify(`Papan ${size}×${size} siap!`);
  };

  // Ubah tipe 1 petak dari modal
  const changeCellType = (idx, newType) => {
    setBoard((prev) => {
      const nextCells = [...prev.cells];
      nextCells[idx] = newType;
      const nextPusaka = newType === "pusaka" ? idx : prev.pusakaIdx;
      return { ...prev, cells: nextCells, pusakaIdx: nextPusaka };
    });
    setSelectedCellIdx(null);
    pushLog(`✏️ Petak #${idx + 1} diubah menjadi ${TILE_META[newType].label}.`);
  };

  // Beli item di Warung Mbah untuk pemain aktif
  const buyItem = async (item) => {
    if (!activePlayer) return;
    if ((activePlayer.gold || 0) < item.cost) {
      notify(`Emas ${activePlayer.name} tidak cukup!`);
      return;
    }
    const nextGold = (activePlayer.gold || 0) - item.cost;
    const nextItems = [
      ...(activePlayer.items || []),
      { id: item.id, name: item.name, desc: item.desc },
    ];
    await updatePlayerDoc(activePlayer.id, {
      gold: nextGold,
      items: nextItems,
      lastMessage: `Kamu membeli ${item.name} dari Warung Mbah!`,
    });
    pushLog(`🛒 ${activePlayer.name} membeli ${item.name} (-${item.cost} Emas).`);
    notify(`${activePlayer.name} dapat ${item.name}!`);
  };

  // Adjust emas manual
  const adjustGold = async (p, delta) => {
    const nextGold = Math.max(0, (p.gold || 0) + delta);
    await updatePlayerDoc(p.id, { gold: nextGold });
  };

  // ===== LOGIKA RODA DINAMIS =====
  const spinWheel = () => {
    if (!wheelType || wheelSpinning) return;
    const wheel = wheels[wheelType];
    const segCount = wheel.segments.length;
    if (segCount < 2) return;

    const winSeg = Math.floor(Math.random() * segCount);
    const sliceAngle = 360 / segCount;
    const targetMod = 360 - (winSeg * sliceAngle + sliceAngle / 2);
    const extraSpins = 360 * (4 + Math.floor(Math.random() * 2));
    const nextAngle =
      wheelAngle + extraSpins + ((targetMod - (wheelAngle % 360) + 360) % 360);

    setWheelSpinning(true);
    setWheelResult(null);
    setWheelAngle(nextAngle);

    setTimeout(() => {
      setWheelSpinning(false);
      const outcome = wheel.segments[winSeg];
      setWheelResult(outcome);
      pushLog(`🎡 ${wheel.title} (${activePlayer?.name || "Pemain"}): ${outcome.label}`);
      if (activePlayer) {
        updatePlayerDoc(activePlayer.id, {
          lastMessage: `🎡 Hasil ${wheel.title}: ${outcome.label}`,
        });
      }
    }, 2400);
  };

  const addWheelSegment = () => {
    const label = newSegLabel.trim();
    if (!wheelType || !label || wheelSpinning) return;

    setWheels((prev) => {
      const current = prev[wheelType];
      const color =
        newSegColor || SLICE_PALETTE[current.segments.length % SLICE_PALETTE.length];
      return {
        ...prev,
        [wheelType]: {
          ...current,
          segments: [...current.segments, { label, color }],
        },
      };
    });

    setNewSegLabel("");
    setWheelResult(null);
  };

  const removeWheelSegment = (index) => {
    if (!wheelType || wheelSpinning) return;
    setWheels((prev) => {
      const current = prev[wheelType];
      if (current.segments.length <= 2) return prev;
      return {
        ...prev,
        [wheelType]: {
          ...current,
          segments: current.segments.filter((_, i) => i !== index),
        },
      };
    });
    setWheelResult(null);
  };

  const resetCurrentWheel = () => {
    if (!wheelType || wheelSpinning) return;
    setWheels((prev) => ({
      ...prev,
      [wheelType]: INITIAL_WHEELS[wheelType],
    }));
    setWheelResult(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#120b16] via-[#1c121f] to-[#0f0a12] text-amber-50 p-3 md:p-4">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-300/60 bg-[#23162a]/95 px-5 py-2 text-sm font-bold text-amber-100 shadow-2xl">
          {toast}
        </div>
      )}

      {/* HEADER */}
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/25 bg-[#1b121e]/90 px-4 py-2.5 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/40">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-black tracking-wide text-amber-100">
              MENCARI PUSAKA NUSANTARA — DALANG
            </h1>
            <p className="text-[11px] text-amber-200/60">
              Room: <span className="font-mono font-bold text-amber-300">{roomCode}</span> • Ronde {turnCounter} • {players.length} Pemain
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setHideBoard((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
          >
            {hideBoard ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            {hideBoard ? "Tampilkan Peta" : "Sembunyikan (Proyektor)"}
          </button>

          <button
            onClick={() => regenerateBoard(boardSize === 5 ? 6 : 5)}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Papan {boardSize === 5 ? "6×6" : "5×5"}
          </button>

          <button
            onClick={onBackToLobby}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-white/10"
          >
            <Users className="h-3.5 w-3.5" />
            Lobi
          </button>

          {onCloseRoom && (
            <button
              onClick={onCloseRoom}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
            >
              <LogOut className="h-3.5 w-3.5" />
              Tutup Room
            </button>
          )}
        </div>
      </header>

      {/* Banner Pemenang */}
      {winner && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fuchsia-300/70 bg-gradient-to-r from-fuchsia-900/70 via-amber-700/50 to-fuchsia-900/70 p-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <Trophy className="h-8 w-8 text-amber-300" />
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-200">
                Keris Pusaka Ditemukan!
              </p>
              <p className="text-2xl font-black text-white">{winner.name} MENANG!</p>
            </div>
          </div>
          <button
            onClick={() => regenerateBoard(boardSize)}
            className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1c1208] hover:bg-amber-300"
          >
            Main Ronde Baru
          </button>
        </div>
      )}

      {/* LAYOUT UTAMA */}
      <main className="grid gap-3 lg:grid-cols-12">
        {/* KIRI: Papan Permainan */}
        <section className="lg:col-span-6 rounded-2xl border border-amber-400/20 bg-[#1a111d]/90 p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-black text-amber-200">
              Papan Rahasia ({board.size}×{board.size})
            </h2>
            <button
              onClick={() => setSuddenDeath((v) => !v)}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border ${
                suddenDeath
                  ? "border-red-400 bg-red-600/30 text-red-200"
                  : "border-white/15 bg-white/5 text-amber-200/60"
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Sudden Death: {suddenDeath ? "ON" : "OFF"}
            </button>
          </div>

          <div
            className="grid gap-1.5"
            style={{
              gridTemplateColumns: `repeat(${board.size}, minmax(0, 1fr))`,
            }}
          >
            {board.cells.map((type, idx) => {
              const meta = TILE_META[type] || TILE_META.blank;
              const occupants = players.filter(
                (p) => (positions[p.id] ?? board.startIdx) === idx
              );
              const hasTuyul = tuyulPos === idx;

              return (
                <button
                  key={idx}
                  onClick={() => setSelectedCellIdx(idx)}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border p-1 transition hover:scale-[1.02] ${
                    hideBoard
                      ? "bg-[#221826] border-amber-900/40 text-amber-200/20"
                      : `${meta.bg} ${meta.text}`
                  }`}
                >
                  <span className="text-[10px] font-black tracking-tight sm:text-xs">
                    {hideBoard ? "?" : meta.short}
                  </span>

                  {/* Token pemain */}
                  <div className="mt-1 flex flex-wrap items-center justify-center gap-0.5">
                    {occupants.map((p) => (
                      <span
                        key={p.id}
                        title={p.name}
                        className="flex h-4 w-4 items-center justify-center rounded-full border border-white text-[8px] font-black text-white shadow sm:h-5 sm:w-5 sm:text-[9px]"
                        style={{ backgroundColor: p.color }}
                      >
                        {p.name.slice(0, 1).toUpperCase()}
                      </span>
                    ))}
                    {hasTuyul && (
                      <span
                        title="Tuyul Nakal"
                        className="flex h-4 w-4 items-center justify-center rounded-full bg-stone-900 border border-emerald-400 text-[9px]"
                      >
                        <Ghost className="h-3 w-3 text-emerald-300" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {compassText && (
            <div className="mt-2 rounded-xl border border-cyan-400/40 bg-cyan-950/50 px-3 py-2 text-xs text-cyan-100 flex items-start justify-between gap-2">
              <span>{compassText}</span>
              <button onClick={() => setCompassText(null)} className="text-cyan-300 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Tombol Cepat Dalang */}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              onClick={() => {
                setWheelResult(null);
                setEditWheel(false);
                setWheelType("good");
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-900/50 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-800/60"
            >
              <Sparkles className="h-3.5 w-3.5" /> Roda Baik
            </button>
            <button
              onClick={() => {
                setWheelResult(null);
                setEditWheel(false);
                setWheelType("bad");
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-rose-400/40 bg-rose-900/50 py-2 text-xs font-bold text-rose-100 hover:bg-rose-800/60"
            >
              <Skull className="h-3.5 w-3.5" /> Roda Buruk
            </button>
            <button
              onClick={() => {
                setWheelResult(null);
                setEditWheel(false);
                setWheelType("gaib");
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-purple-400/40 bg-purple-900/50 py-2 text-xs font-bold text-purple-100 hover:bg-purple-800/60"
            >
              <Ghost className="h-3.5 w-3.5" /> Roda Gaib
            </button>
            <button
              onClick={() => setShowShop(true)}
              className="flex items-center justify-center gap-1 rounded-xl border border-yellow-400/40 bg-yellow-900/50 py-2 text-xs font-bold text-yellow-100 hover:bg-yellow-800/60"
            >
              <Store className="h-3.5 w-3.5" /> Warung
            </button>
          </div>
        </section>

        {/* KANAN: Kontrol Pemain, D-Pad & Log */}
        <section className="lg:col-span-6 flex flex-col gap-3">
          {/* Panel Pemain */}
          <div className="rounded-2xl border border-amber-400/20 bg-[#1a111d]/90 p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-black text-amber-200">Daftar Pemain</h2>
              <button
                onClick={nextTurn}
                disabled={players.length === 0}
                className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-[#1d1208] hover:bg-amber-300 disabled:opacity-40"
              >
                Giliran Berikutnya →
              </button>
            </div>

            {players.length === 0 ? (
              <p className="py-4 text-center text-xs text-amber-200/50">
                Belum ada pemain bergabung.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {players.map((p) => {
                  const isActive = p.id === activePlayerId;
                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setActivePlayerId(p.id);
                        updateRoom({ activePlayerId: p.id });
                      }}
                      className={`cursor-pointer rounded-xl border p-2.5 transition ${
                        isActive
                          ? "border-amber-300 bg-amber-500/15 shadow-lg"
                          : "border-white/10 bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-4 w-4 rounded-full border border-white/60"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="text-xs font-black text-white">
                            {p.name}
                          </span>
                          {p.inGaib && (
                            <span className="rounded bg-purple-700/80 px-1 py-0.5 text-[9px] font-bold text-purple-100">
                              GAIB
                            </span>
                          )}
                        </div>
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => adjustGold(p, -1)}
                            className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] hover:bg-white/20"
                          >
                            -
                          </button>
                          <span className="flex items-center gap-0.5 text-xs font-bold text-amber-300">
                            <Coins className="h-3 w-3" /> {p.gold || 0}
                          </span>
                          <button
                            onClick={() => adjustGold(p, 1)}
                            className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] hover:bg-white/20"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      {p.items?.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {p.items.map((it, idx) => (
                            <span
                              key={idx}
                              className="rounded bg-black/40 border border-amber-400/20 px-1.5 py-0.5 text-[9px] text-amber-200"
                            >
                              {it.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Kontrol Gerak Manual + Aksi Khusus */}
          <div className="grid gap-3 sm:grid-cols-2">
            {/* D-Pad Cadangan Dalang */}
            <div className="rounded-2xl border border-amber-400/20 bg-[#1a111d]/90 p-3 shadow-xl">
              <p className="mb-2 text-center text-xs font-bold text-amber-200">
                Gerak Manual ({activePlayer?.name || "—"})
              </p>
              <div className="mx-auto grid w-36 grid-cols-3 gap-1.5">
                <div />
                <button
                  onClick={() => activePlayer && movePlayer(activePlayer.id, "up")}
                  className="flex h-10 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/30 hover:bg-amber-500/35"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <div />
                <button
                  onClick={() => activePlayer && movePlayer(activePlayer.id, "left")}
                  className="flex h-10 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/30 hover:bg-amber-500/35"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="flex h-10 items-center justify-center rounded-xl bg-black/30">
                  <Footprints className="h-4 w-4 text-amber-200/40" />
                </div>
                <button
                  onClick={() => activePlayer && movePlayer(activePlayer.id, "right")}
                  className="flex h-10 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/30 hover:bg-amber-500/35"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <div />
                <button
                  onClick={() => activePlayer && movePlayer(activePlayer.id, "down")}
                  className="flex h-10 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/30 hover:bg-amber-500/35"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <div />
              </div>
            </div>

            {/* Aksi Khusus */}
            <div className="rounded-2xl border border-amber-400/20 bg-[#1a111d]/90 p-3 shadow-xl flex flex-col justify-between gap-2">
              <p className="text-xs font-bold text-amber-200">Aksi Khusus</p>
              <button
                onClick={() => {
                  if (!activePlayer) return;
                  const idx = positions[activePlayer.id] ?? board.startIdx;
                  const msg = getCompassMessage(idx, board);
                  setCompassText(`${activePlayer.name}: 🧭 ${msg}`);
                  updatePlayerDoc(activePlayer.id, { lastMessage: `🧭 ${msg}` });
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-900/40 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-800/50"
              >
                <Compass className="h-3.5 w-3.5" /> Kompas Gaib
              </button>
              <button
                onClick={() => {
                  if (!activePlayer) return;
                  const idx = positions[activePlayer.id] ?? board.startIdx;
                  const msg = getPusakaDirection(idx, board);
                  setCompassText(`${activePlayer.name}: 🧪 ${msg}`);
                  updatePlayerDoc(activePlayer.id, { lastMessage: `🧪 ${msg}` });
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-400/30 bg-fuchsia-900/40 py-2 text-xs font-bold text-fuchsia-100 hover:bg-fuchsia-800/50"
              >
                <FlaskConical className="h-3.5 w-3.5" /> Ramuan Arah
              </button>
              <button
                onClick={handleRandomSwap}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-900/40 py-2 text-xs font-bold text-sky-100 hover:bg-sky-800/50"
              >
                <Shuffle className="h-3.5 w-3.5" /> Swap Acak
              </button>
              <button
                onClick={moveTuyul}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-900/40 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-800/50"
              >
                <Ghost className="h-3.5 w-3.5" /> Gerakkan Tuyul
              </button>
              <button
                onClick={() => {
                  setDuelPrompt(DUEL_PROMPTS[Math.floor(Math.random() * DUEL_PROMPTS.length)]);
                  setShowDuel(true);
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-orange-400/30 bg-orange-900/40 py-2 text-xs font-bold text-orange-100 hover:bg-orange-800/50"
              >
                <Swords className="h-3.5 w-3.5" /> Arena Duel
              </button>
            </div>
          </div>

          {/* Log Kejadian */}
          <div className="rounded-2xl border border-amber-400/20 bg-[#1a111d]/90 p-3 shadow-xl">
            <h3 className="mb-1.5 text-xs font-black text-amber-200">Catatan Dalang</h3>
            <div className="max-h-40 space-y-1 overflow-y-auto pr-1 text-[11px] text-amber-100/80">
              {logs.length === 0 ? (
                <p className="text-amber-200/40">Belum ada kejadian...</p>
              ) : (
                logs.map((l, i) => (
                  <div key={i} className="rounded-lg bg-white/5 px-2.5 py-1">
                    {l}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>

      {/* MODAL RODA PUTAR (DENGAN EDITOR) */}
      {wheelType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-amber-400/40 bg-[#1e1422] p-5 text-center shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-black text-amber-100">
                {wheels[wheelType].title}
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setEditWheel((v) => !v)}
                  disabled={wheelSpinning}
                  className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
                >
                  {editWheel ? "Selesai" : "Edit Isi"}
                </button>
                <button
                  onClick={() => {
                    setEditWheel(false);
                    setWheelType(null);
                  }}
                  className="rounded-lg p-1 text-amber-200/70 hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Wheel SVG */}
            <div className="relative mx-auto my-4 h-64 w-64">
              <div className="absolute left-1/2 -top-2 z-20 -translate-x-1/2 h-0 w-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow" />
              <svg
                viewBox="0 0 200 200"
                className="h-full w-full rounded-full border-4 border-amber-300/80 shadow-2xl"
                style={{
                  transform: `rotate(${wheelAngle}deg)`,
                  transition: wheelSpinning
                    ? "transform 2.4s cubic-bezier(0.17, 0.67, 0.12, 0.99)"
                    : "none",
                }}
              >
                {wheels[wheelType].segments.map((seg, i, arr) => {
                  const angle = 360 / arr.length;
                  const start = (i * angle - 90) * (Math.PI / 180);
                  const end = ((i + 1) * angle - 90) * (Math.PI / 180);
                  const x1 = 100 + 100 * Math.cos(start);
                  const y1 = 100 + 100 * Math.sin(start);
                  const x2 = 100 + 100 * Math.cos(end);
                  const y2 = 100 + 100 * Math.sin(end);
                  const largeArc = angle > 180 ? 1 : 0;
                  const mid = ((i + 0.5) * angle - 90) * (Math.PI / 180);
                  const tx = 100 + 62 * Math.cos(mid);
                  const ty = 100 + 62 * Math.sin(mid);
                  const fontSize =
                    arr.length > 10 ? "6.2" : arr.length > 7 ? "7.2" : "8.5";

                  return (
                    <g key={i}>
                      <path
                        d={`M100,100 L${x1},${y1} A100,100 0 ${largeArc},1 ${x2},${y2} Z`}
                        fill={seg.color}
                        stroke="#140c16"
                        strokeWidth="1.5"
                      />
                      <text
                        x={tx}
                        y={ty}
                        fill="#fff"
                        fontSize={fontSize}
                        fontWeight="800"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${(i + 0.5) * angle}, ${tx}, ${ty})`}
                      >
                        {seg.label}
                      </text>
                    </g>
                  );
                })}
                <circle
                  cx="100"
                  cy="100"
                  r="14"
                  fill="#1e1422"
                  stroke="#fcd34d"
                  strokeWidth="2.5"
                />
              </svg>
            </div>

            {wheelResult && (
              <div className="mb-4 rounded-xl border border-amber-300/60 bg-amber-500/20 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Hasil Putaran
                </p>
                <p className="text-xl font-black text-white">{wheelResult.label}</p>
              </div>
            )}

            <button
              onClick={spinWheel}
              disabled={wheelSpinning || wheels[wheelType].segments.length < 2}
              className="w-full rounded-xl border border-amber-300 bg-gradient-to-b from-amber-400 to-amber-600 py-3 text-base font-black text-[#1d1308] hover:from-amber-300 hover:to-amber-500 disabled:opacity-50"
            >
              {wheelSpinning ? "Berputar..." : "PUTAR RODA!"}
            </button>

            {/* Panel Edit Isi Roda */}
            {editWheel && (
              <div className="mt-4 rounded-xl border border-amber-400/25 bg-black/30 p-3 text-left">
                <div className="mb-2 flex gap-2">
                  <input
                    type="text"
                    value={newSegLabel}
                    onChange={(e) => setNewSegLabel(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addWheelSegment()}
                    placeholder="Isi baru, mis: +10 Emas"
                    maxLength={22}
                    className="flex-1 rounded-lg border border-amber-400/30 bg-[#140c16] px-2.5 py-1.5 text-xs text-white placeholder:text-amber-200/40 focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="color"
                    value={newSegColor}
                    onChange={(e) => setNewSegColor(e.target.value)}
                    className="h-8 w-8 cursor-pointer rounded border border-amber-400/30 bg-transparent p-0.5"
                    title="Pilih warna juring"
                  />
                  <button
                    onClick={addWheelSegment}
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah
                  </button>
                </div>

                <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                  {wheels[wheelType].segments.map((seg, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1 text-xs"
                    >
                      <span className="flex items-center gap-2 text-amber-50">
                        <span
                          className="h-3 w-3 rounded-full border border-white/20"
                          style={{ backgroundColor: seg.color }}
                        />
                        {seg.label}
                      </span>
                      <button
                        onClick={() => removeWheelSegment(i)}
                        disabled={wheels[wheelType].segments.length <= 2}
                        className="text-rose-400 hover:text-rose-300 disabled:opacity-30"
                        title="Hapus juring"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  onClick={resetCurrentWheel}
                  className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-white/10 py-1 text-[11px] font-semibold text-amber-200/70 hover:bg-white/5 hover:text-amber-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset ke isi bawaan
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL WARUNG MBAH */}
      {showShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-yellow-400/40 bg-[#201614] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-yellow-200">Warung Mbah</h3>
                <p className="text-xs text-amber-200/70">
                  Pembeli: <b>{activePlayer?.name || "Belum dipilih"}</b> (Emas:{" "}
                  {activePlayer?.gold || 0})
                </p>
              </div>
              <button
                onClick={() => setShowShop(false)}
                className="rounded-lg p-1 text-amber-200/70 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2">
              {SHOP_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
                >
                  <div>
                    <p className="text-sm font-bold text-amber-100">{item.name}</p>
                    <p className="text-[11px] text-amber-200/70">{item.desc}</p>
                  </div>
                  <button
                    onClick={() => buyItem(item)}
                    disabled={!activePlayer || (activePlayer.gold || 0) < item.cost}
                    className="shrink-0 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-black text-[#1d1208] hover:bg-amber-400 disabled:opacity-40"
                  >
                    {item.cost} Emas
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL ARENA DUEL */}
      {showDuel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-orange-400/40 bg-[#221412] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-black text-orange-200">Arena Duel</h3>
              <button
                onClick={() => setShowDuel(false)}
                className="rounded-lg p-1 text-amber-200/70 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-3 rounded-xl border border-orange-400/30 bg-orange-950/40 p-3 text-sm font-semibold text-orange-100">
              {duelPrompt}
            </div>

            <label className="mb-2 block text-xs text-amber-200/70">
              Pilih lawan untuk {activePlayer?.name || "pemain aktif"}:
            </label>
            <select
              value={duelOppId}
              onChange={(e) => setDuelOppId(e.target.value)}
              className="mb-3 w-full rounded-xl border border-white/15 bg-[#140c12] px-3 py-2 text-xs text-white"
            >
              <option value="">— Pilih Lawan —</option>
              {players
                .filter((p) => p.id !== activePlayerId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>

            <button
              onClick={() =>
                setDuelPrompt(
                  DUEL_PROMPTS[Math.floor(Math.random() * DUEL_PROMPTS.length)]
                )
              }
              className="w-full rounded-xl bg-orange-500 py-2.5 text-xs font-black text-[#1d1208] hover:bg-orange-400"
            >
              Acak Tantangan Lain
            </button>
          </div>
        </div>
      )}

      {/* MODAL EDIT PETAK */}
      {selectedCellIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#1e1422] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-100">
                Ubah Petak #{selectedCellIdx + 1}
              </h3>
              <button
                onClick={() => setSelectedCellIdx(null)}
                className="rounded-lg p-1 text-amber-200/70 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.entries(TILE_META).map(([key, meta]) => (
                <button
                  key={key}
                  onClick={() => changeCellType(selectedCellIdx, key)}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-bold ${meta.bg} ${meta.text}`}
                >
                  {meta.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}