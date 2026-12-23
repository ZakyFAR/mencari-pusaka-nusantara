import { useState, useEffect } from "react";
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import AdminPanel from "./AdminPanel";
import PlayerController from "./PlayerController";
import {
  Crown,
  Users,
  ArrowLeft,
  Sparkles,
  BookOpen,
  X,
  Loader2,
  UserX,
  Play,
  Trash2,
} from "lucide-react";

const COLORS = [
  "#e11d48",
  "#2563eb",
  "#16a34a",
  "#d97706",
  "#9333ea",
  "#0891b2",
  "#ea580c",
];

const SESSION_KEY = "pusaka_session";

export default function App() {
  const [page, setPage] = useState("home"); // home | host | host_game | join | player_lobby | player_game
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [playerColor, setPlayerColor] = useState(COLORS[0]);
  const [players, setPlayers] = useState([]);
  const [myPlayerId, setMyPlayerId] = useState("");
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [showRules, setShowRules] = useState(false);

  // 1. Pulihkan sesi otomatis saat browser di-refresh
  useEffect(() => {
    const restoreSession = async () => {
      const saved = localStorage.getItem(SESSION_KEY);
      if (!saved) {
        setRestoring(false);
        return;
      }

      try {
        const s = JSON.parse(saved);
        if (!s?.roomCode) {
          localStorage.removeItem(SESSION_KEY);
          setRestoring(false);
          return;
        }

        const roomSnap = await getDoc(doc(db, "rooms", s.roomCode));
        if (!roomSnap.exists()) {
          localStorage.removeItem(SESSION_KEY);
          setRestoring(false);
          return;
        }

        const roomData = roomSnap.data();

        if (s.role === "host") {
          setRoomCode(s.roomCode);
          setPage(roomData.status === "playing" ? "host_game" : "host");
        } else if (s.role === "player" && s.playerId) {
          const pSnap = await getDoc(
            doc(db, "rooms", s.roomCode, "players", s.playerId)
          );
          if (pSnap.exists()) {
            const pData = pSnap.data();
            setRoomCode(s.roomCode);
            setMyPlayerId(s.playerId);
            setPlayerName(pData.name || "");
            setPlayerColor(pData.color || COLORS[0]);
            setPage(
              roomData.status === "playing" ? "player_game" : "player_lobby"
            );
          } else {
            localStorage.removeItem(SESSION_KEY);
          }
        }
      } catch (err) {
        console.error("Gagal memulihkan sesi:", err);
        localStorage.removeItem(SESSION_KEY);
      } finally {
        setRestoring(false);
      }
    };

    restoreSession();
  }, []);

  // 2. Dengarkan daftar pemain secara real-time saat di lobi/game
  useEffect(() => {
    if (
      !roomCode ||
      (page !== "host" && page !== "host_game" && page !== "player_lobby")
    ) {
      return;
    }
    const playersRef = collection(db, "rooms", roomCode, "players");
    const unsub = onSnapshot(playersRef, (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setPlayers(list);
    });
    return () => unsub();
  }, [roomCode, page]);

  // 3. Dengarkan status room (mulai game & tutup/hapus room)
  useEffect(() => {
    if (!roomCode || (page !== "player_lobby" && page !== "player_game")) {
      return;
    }
    const unsub = onSnapshot(doc(db, "rooms", roomCode), (snap) => {
      if (!snap.exists()) {
        localStorage.removeItem(SESSION_KEY);
        setRoomCode("");
        setMyPlayerId("");
        setPlayers([]);
        setErrorMsg("Room telah ditutup oleh Room Master.");
        setPage("home");
        return;
      }

      const data = snap.data();
      if (page === "player_lobby" && data.status === "playing") {
        setPage("player_game");
      }
    });
    return () => unsub();
  }, [roomCode, page]);

  // 4. Jika pemain di-kick oleh Room Master, kembalikan HP ke Home
  useEffect(() => {
    if (
      !roomCode ||
      !myPlayerId ||
      (page !== "player_lobby" && page !== "player_game")
    ) {
      return;
    }
    const unsub = onSnapshot(
      doc(db, "rooms", roomCode, "players", myPlayerId),
      (snap) => {
        if (!snap.exists()) {
          localStorage.removeItem(SESSION_KEY);
          setRoomCode("");
          setMyPlayerId("");
          setPlayers([]);
          setErrorMsg("Kamu dikeluarkan dari room oleh Room Master.");
          setPage("home");
        }
      }
    );
    return () => unsub();
  }, [roomCode, myPlayerId, page]);

  // ROOM MASTER: Buat Room baru di Firestore
  const handleCreateRoom = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let code = "";
      for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
      await setDoc(doc(db, "rooms", code), {
        code,
        status: "lobby",
        activePlayerId: null,
        winnerName: "",
        createdAt: serverTimestamp(),
      });
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ role: "host", roomCode: code })
      );
      setRoomCode(code);
      setPage("host");
    } catch (err) {
      console.error(err);
      setErrorMsg(
        "Gagal membuat room. Cek konfigurasi Firebase & aturan Firestore."
      );
    } finally {
      setLoading(false);
    }
  };

  // ROOM MASTER: Kick pemain
  const handleKickPlayer = async (targetPlayerId) => {
    try {
      await deleteDoc(doc(db, "rooms", roomCode, "players", targetPlayerId));
    } catch (err) {
      console.error("Gagal kick pemain:", err);
      setErrorMsg("Gagal mengeluarkan pemain.");
    }
  };

  // ROOM MASTER: Mulai permainan
  const handleStartGame = async () => {
    if (players.length === 0) {
      setErrorMsg("Minimal 1 pemain untuk memulai.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      await updateDoc(doc(db, "rooms", roomCode), {
        status: "playing",
        activePlayerId: players[0].id,
      });
      setPage("host_game");
    } catch (err) {
      console.error(err);
      setErrorMsg("Gagal memulai permainan.");
    } finally {
      setLoading(false);
    }
  };

  // ROOM MASTER: Kembali ke lobi
  const handleBackToLobby = async () => {
    try {
      await updateDoc(doc(db, "rooms", roomCode), {
        status: "lobby",
      });
      setPage("host");
    } catch (err) {
      console.error(err);
    }
  };

  // ROOM MASTER: Tutup & hapus room beserta seluruh pemain & actions
  const handleCloseRoom = async () => {
    if (!roomCode) return;
    setLoading(true);
    try {
      const playersSnap = await getDocs(
        collection(db, "rooms", roomCode, "players")
      );
      await Promise.all(playersSnap.docs.map((d) => deleteDoc(d.ref)));

      const actionsSnap = await getDocs(
        collection(db, "rooms", roomCode, "actions")
      );
      await Promise.all(actionsSnap.docs.map((d) => deleteDoc(d.ref)));

      await deleteDoc(doc(db, "rooms", roomCode));
    } catch (err) {
      console.error("Gagal menutup room:", err);
    } finally {
      localStorage.removeItem(SESSION_KEY);
      setRoomCode("");
      setPlayers([]);
      setLoading(false);
      setPage("home");
    }
  };

  // PEMAIN (HP): Validasi kode room & gabung
  const handleJoinSubmit = async () => {
    const cleanCode = joinCode.trim().toUpperCase();
    const cleanName = playerName.trim();
    if (!cleanCode) return setErrorMsg("Isi kode room dulu.");
    if (!cleanName) return setErrorMsg("Isi nama karakter dulu.");

    setLoading(true);
    setErrorMsg("");
    try {
      const roomSnap = await getDoc(doc(db, "rooms", cleanCode));
      if (!roomSnap.exists()) {
        setErrorMsg(`Room "${cleanCode}" tidak ditemukan.`);
        setLoading(false);
        return;
      }

      const roomData = roomSnap.data();

      const playerRef = await addDoc(
        collection(db, "rooms", cleanCode, "players"),
        {
          name: cleanName,
          color: playerColor,
          gold: 2,
          inGaib: false,
          stuckCombat: false,
          items: [],
          lastMessage: "Terhubung! Menunggu arahan Room Master.",
          joinedAt: serverTimestamp(),
        }
      );

      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          role: "player",
          roomCode: cleanCode,
          playerId: playerRef.id,
        })
      );

      setMyPlayerId(playerRef.id);
      setRoomCode(cleanCode);
      setPage(roomData.status === "playing" ? "player_game" : "player_lobby");
    } catch (err) {
      console.error(err);
      setErrorMsg("Gagal bergabung. Cek koneksi & aturan Firestore.");
    } finally {
      setLoading(false);
    }
  };

  // Keluar dari room & hapus sesi (pemain ikut dihapus dari lobi GM)
  const handleLeave = async () => {
    if (
      (page === "player_lobby" || page === "player_game") &&
      roomCode &&
      myPlayerId
    ) {
      try {
        await deleteDoc(doc(db, "rooms", roomCode, "players", myPlayerId));
      } catch (err) {
        console.error("Gagal menghapus pemain:", err);
      }
    }
    localStorage.removeItem(SESSION_KEY);
    setErrorMsg("");
    setPlayers([]);
    setRoomCode("");
    setMyPlayerId("");
    setJoinCode("");
    setPage("home");
  };

  // Layar HP Pemain saat permainan aktif
  if (page === "player_game") {
    return (
      <PlayerController
        roomCode={roomCode}
        playerId={myPlayerId}
        initialName={playerName}
        initialColor={playerColor}
        onLeave={handleLeave}
      />
    );
  }

  // Layar Room Master (Admin) saat permainan aktif
  if (page === "host_game") {
    return (
      <AdminPanel
        roomCode={roomCode}
        onBackToLobby={handleBackToLobby}
        onCloseRoom={handleCloseRoom}
      />
    );
  }

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden text-amber-50 flex flex-col"
      style={{
        backgroundImage: "url('/image/bg_home.jpeg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/35 to-black/75 pointer-events-none" />

      <header className="relative z-10 flex items-center justify-between px-5 py-4">
        <div>
          {page !== "home" && (
            <button
              onClick={handleLeave}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-black/50 px-3 py-1.5 text-xs font-bold text-amber-200 backdrop-blur-sm hover:bg-black/70 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />{" "}
              {page === "player_lobby" ? "Keluar Room" : "Kembali"}
            </button>
          )}
        </div>
        <button
          onClick={() => setShowRules(true)}
          className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-black/50 px-3 py-1.5 text-xs font-bold text-amber-200 backdrop-blur-sm hover:bg-black/70 transition cursor-pointer"
        >
          <BookOpen className="h-4 w-4" /> Aturan
        </button>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 pb-10">
        {restoring ? (
          <div className="flex items-center gap-2 rounded-2xl border border-amber-400/30 bg-black/65 px-5 py-3 text-sm font-bold text-amber-200 backdrop-blur-md">
            <Loader2 className="h-4 w-4 animate-spin" /> Memulihkan sesi...
          </div>
        ) : (
          <>
            {/* HOME */}
            {page === "home" && (
              <div className="text-center max-w-xl w-full">
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/50 bg-black/55 px-3.5 py-1 text-xs font-bold text-fuchsia-200 backdrop-blur-sm">
                  <Sparkles className="h-3.5 w-3.5" /> Blind Board Game • 2–7
                  Pemain
                </div>

                <h1 className="text-4xl sm:text-6xl font-black tracking-wide text-amber-100 drop-shadow-[0_4px_18px_rgba(0,0,0,0.9)]">
                  Mencari Pusaka
                  <span className="block text-amber-400 text-2xl sm:text-4xl mt-1 tracking-[0.18em]">
                    NUSANTARA
                  </span>
                </h1>

                <p className="mt-4 text-sm sm:text-base text-amber-100/85 drop-shadow">
                  Pemain buta, Room Master pegang peta aslinya. Putar roda
                  takdir, hadapi Alam Gaib, dan temukan Keris Pusaka!
                </p>

                {errorMsg && (
                  <p className="mt-4 rounded-xl bg-rose-950/80 border border-rose-400/50 px-3 py-2 text-xs font-bold text-rose-200">
                    {errorMsg}
                  </p>
                )}

                <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
                  <button
                    onClick={handleCreateRoom}
                    disabled={loading}
                    className="w-full sm:w-52 flex items-center justify-center gap-2 rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-amber-400 to-amber-600 px-6 py-4 text-base font-black text-[#1d1308] shadow-[0_8px_28px_rgba(217,119,6,0.45)] hover:from-amber-300 hover:to-amber-500 active:scale-[0.98] disabled:opacity-60 transition cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Crown className="h-5 w-5" />
                    )}
                    Buat Room
                  </button>

                  <button
                    onClick={() => {
                      setErrorMsg("");
                      setPage("join");
                    }}
                    className="w-full sm:w-52 flex items-center justify-center gap-2 rounded-2xl border-2 border-fuchsia-300/70 bg-black/60 backdrop-blur-md px-6 py-4 text-base font-black text-fuchsia-100 shadow-xl hover:bg-fuchsia-950/75 active:scale-[0.98] transition cursor-pointer"
                  >
                    <Users className="h-5 w-5" />
                    Join Room
                  </button>
                </div>
              </div>
            )}

            {/* HOST LOBBY */}
            {page === "host" && (
              <div className="w-full max-w-md rounded-3xl border border-amber-400/40 bg-black/75 backdrop-blur-md p-6 text-center shadow-2xl">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                  Mode Room Master
                </p>
                <h2 className="mt-2 text-4xl font-black tracking-[0.25em] text-white">
                  {roomCode}
                </h2>
                <p className="mt-2 text-xs text-amber-200/75">
                  Bagikan kode ini ke pemain agar mereka masuk dari browser HP.
                </p>

                <div className="mt-5 rounded-xl border border-amber-400/30 bg-black/45 p-4 text-left">
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Pemain Bergabung ({players.length}/7)
                  </p>
                  {players.length === 0 ? (
                    <p className="text-xs text-amber-200/55 italic">
                      Menunggu pemain pertama masuk...
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {players.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              style={{ backgroundColor: p.color }}
                              className="h-3.5 w-3.5 shrink-0 rounded-full"
                            />
                            <span className="truncate text-sm font-bold text-white">
                              {p.name}
                            </span>
                          </div>
                          <button
                            onClick={() => handleKickPlayer(p.id)}
                            className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/60 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-800/70 transition cursor-pointer"
                            title="Keluarkan pemain"
                          >
                            <UserX className="h-3.5 w-3.5" /> Kick
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {errorMsg && (
                  <p className="mt-3 text-xs font-bold text-rose-300">
                    {errorMsg}
                  </p>
                )}

                <button
                  onClick={handleStartGame}
                  disabled={players.length === 0 || loading}
                  className="mt-5 w-full flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-gradient-to-b from-amber-400 to-amber-600 py-3.5 text-sm font-black text-[#1d1308] hover:from-amber-300 hover:to-amber-500 disabled:opacity-45 transition cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                  Mulai Permainan ({players.length} Pemain)
                </button>

                <button
                  onClick={handleCloseRoom}
                  disabled={loading}
                  className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/50 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-900/60 disabled:opacity-45 transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Tutup & Hapus Room
                </button>
              </div>
            )}

            {/* JOIN FORM (HP) */}
            {page === "join" && (
              <div className="w-full max-w-sm rounded-3xl border border-fuchsia-400/45 bg-black/75 backdrop-blur-md p-6 shadow-2xl">
                <p className="text-xs font-bold uppercase tracking-widest text-fuchsia-300 text-center">
                  Gabung sebagai Pemain
                </p>
                <div className="mt-4 space-y-3">
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="KODE ROOM"
                    className="w-full rounded-xl border-2 border-amber-400/40 bg-black/50 px-4 py-3 text-center text-lg font-black tracking-[0.22em] text-amber-200 uppercase outline-none focus:border-amber-300"
                  />
                  <input
                    type="text"
                    maxLength={14}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Nama Karakter"
                    className="w-full rounded-xl border border-amber-400/30 bg-black/50 px-4 py-2.5 text-sm font-bold text-white outline-none focus:border-amber-300"
                  />

                  <div className="flex justify-center gap-2 py-1">
                    {COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setPlayerColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${
                          playerColor === hex
                            ? "border-white scale-110"
                            : "border-transparent opacity-60"
                        }`}
                      />
                    ))}
                  </div>

                  {errorMsg && (
                    <p className="text-center text-xs font-bold text-rose-300">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    onClick={handleJoinSubmit}
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-fuchsia-500 to-fuchsia-700 py-3 text-sm font-black text-white hover:from-fuchsia-400 hover:to-fuchsia-600 disabled:opacity-60 transition cursor-pointer"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    Masuk & Gabung Room →
                  </button>
                </div>
              </div>
            )}

            {/* PLAYER LOBBY (HP) */}
            {page === "player_lobby" && (
              <div className="w-full max-w-sm rounded-3xl border border-emerald-400/45 bg-black/75 backdrop-blur-md p-6 text-center shadow-2xl">
                <span
                  style={{ backgroundColor: playerColor }}
                  className="mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl font-black text-white shadow-lg"
                >
                  {playerName.slice(0, 1).toUpperCase()}
                </span>
                <h2 className="mt-3 text-xl font-black text-white">
                  {playerName}
                </h2>
                <p className="mt-1 text-xs font-bold text-emerald-300">
                  Terhubung ke Room {roomCode}
                </p>
                <p className="mt-3 text-xs text-amber-200/70">
                  Menunggu Room Master memulai permainan... ({players.length}{" "}
                  pemain di lobi)
                </p>
              </div>
            )}
          </>
        )}
      </main>

      {showRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#1e141a] p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-black text-amber-100">
                Aturan Singkat
              </h3>
              <button
                onClick={() => setShowRules(false)}
                className="text-amber-200/70 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-amber-100/85">
              Room Master memegang peta asli dan membacakan arah yang tersedia.
              Pemain berjalan secara buta, memutar Roda Baik/Buruk/Alam Gaib,
              berbelanja di Warung Mbah, dan berlomba menemukan{" "}
              <strong>Keris Pusaka</strong>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}