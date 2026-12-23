import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import "./style.css";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const db = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, b => chars[b % chars.length]).join("");
}
function App() {
  const params = new URLSearchParams(location.search);
  const roomFromUrl = params.get("room") || "";
  const [namesText, setNamesText] = useState("Ali\nAbu\nAhmad\nSiti\nMuthu");
  const [roomName, setRoomName] = useState("Undian Kumpulan");
  const [room, setRoom] = useState(roomFromUrl);
  const [participants, setParticipants] = useState([]);
  const [codes, setCodes] = useState([]);
  const [participantName, setParticipantName] = useState("");
  const [participantCode, setParticipantCode] = useState("");
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [newRoomLink, setNewRoomLink] = useState("");

  const configured = Boolean(db);
  const drawn = useMemo(() => results.filter(x => x.draw_number !== null), [results]);
  const remaining = useMemo(() => results.filter(x => x.draw_number === null), [results]);

  async function loadResults(slug = room) {
    if (!db || !slug) return;
    const { data, error } = await db.rpc("get_draw_results", { p_slug: slug });
    if (!error && data) setResults(data);
  }

  useEffect(() => {
    if (!room || !db) return;
    loadResults(room);
    const timer = setInterval(() => loadResults(room), 3000);
    return () => clearInterval(timer);
  }, [room]);

  async function createRoom(e) {
    e.preventDefault();
    if (!db) return;
    const names = [...new Set(namesText.split(/\n|,/).map(x => x.trim()).filter(Boolean))];
    if (names.length < 2) return setMessage("Masukkan sekurang-kurangnya 2 nama peserta.");
    if (names.length !== namesText.split(/\n|,/).map(x => x.trim()).filter(Boolean).length)
      return setMessage("Terdapat nama berulang. Sila semak senarai nama.");
    setBusy(true); setMessage("");
    const roster = names.map(name => ({ name, code: makeCode() }));
    const { data, error } = await db.rpc("create_draw_room", {
      p_title: roomName.trim() || "Undian Kumpulan",
      p_participants: roster
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    const slug = data.slug;
    const link = `${location.origin}${location.pathname}?room=${slug}`;
    setRoom(slug); setNewRoomLink(link); setCodes(roster);
    history.replaceState({}, "", `?room=${slug}`);
    await loadResults(slug);
    setMessage("Bilik undian berjaya dicipta. Simpan kod peserta sebelum berkongsi pautan.");
  }

  async function draw(e) {
    e.preventDefault();
    if (!db || !room) return;
    setBusy(true); setMessage("");
    const { data, error } = await db.rpc("draw_number", {
      p_slug: room,
      p_name: participantName,
      p_code: participantCode.trim().toUpperCase()
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    setMessage(`Tahniah ${participantName}! Nombor giliran anda ialah ${data}.`);
    setParticipantCode("");
    await loadResults();
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); setMessage("Berjaya disalin."); }
    catch { setMessage("Tidak dapat menyalin secara automatik. Sila salin teks tersebut."); }
  }

  if (!configured) return <main className="wrap"><section className="panel"><h1>🎯 WhatsApp Group Random Draw</h1><p className="muted">Sambungkan projek Supabase untuk mengaktifkan sistem.</p><p>Lengkapkan langkah pemasangan dalam fail <b>README.md</b>, kemudian masukkan URL dan anon key Supabase ke dalam fail <code>.env</code>.</p></section></main>;

  return <main className="wrap">
    <header><div className="eyebrow">WHATSAPP GROUP</div><h1>🎯 RANDOM DRAW</h1><p>Individual Random Number Assignment</p></header>
    {!room ? <section className="panel">
      <h2>Cipta sesi undian baharu</h2>
      <form onSubmit={createRoom}>
        <label>Nama sesi undian</label>
        <input value={roomName} onChange={e=>setRoomName(e.target.value)} placeholder="Contoh: Cabutan Giliran 2027" />
        <label>Senarai nama peserta <small>(satu nama setiap baris)</small></label>
        <textarea rows="8" value={namesText} onChange={e=>setNamesText(e.target.value)} />
        <button disabled={busy}>{busy ? "Sedang mencipta..." : "CIPTA LINK UNDIAN"}</button>
      </form>
    </section> : <>
      <section className="panel">
        <div className="row"><h2>Sesi cabutan</h2><span className="live">● LIVE</span></div>
        <p className="muted">Kongsi pautan ini kepada semua peserta.</p>
        <div className="linkbox">{location.href}</div>
        <button className="secondary" onClick={()=>copy(location.href)}>Salin pautan WhatsApp</button>
        <div className="stats"><div><b>{results.length}</b><span>Peserta</span></div><div><b>{drawn.length}</b><span>Sudah cabut</span></div><div><b>{remaining.length}</b><span>Belum cabut</span></div></div>
      </section>
      <section className="panel">
        <h2>Cabutan individu</h2>
        <p className="muted">Pilih nama anda dan masukkan kod peserta yang diberikan oleh penganjur.</p>
        <form onSubmit={draw}>
          <label>Nama peserta</label>
          <select value={participantName} onChange={e=>setParticipantName(e.target.value)}>
            <option value="">-- Pilih nama --</option>
            {remaining.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}
          </select>
          <label>Kod peserta</label>
          <input value={participantCode} onChange={e=>setParticipantCode(e.target.value)} placeholder="Masukkan kod akses anda" autoComplete="off" />
          <button disabled={busy || !participantName || !participantCode}>{busy ? "Sedang membuat cabutan..." : "🎡 SPIN / RANDOM DRAW"}</button>
        </form>
      </section>
      <section className="panel">
        <div className="row"><h2>Keputusan cabutan</h2><button className="tiny secondary" onClick={()=>loadResults()}>Muat semula</button></div>
        {drawn.length ? <div className="results">{drawn.sort((a,b)=>a.draw_number-b.draw_number).map((p,i)=><div className="result" key={p.name}><span className="ordinal">{i+1}</span><b>{p.name}</b><strong>{p.draw_number}</strong></div>)}</div> : <p className="muted">Belum ada keputusan cabutan.</p>}
        <p className="muted small">Baki peserta: {remaining.map(p=>p.name).join(", ") || "Tiada"}</p>
      </section>
    </>}
    {codes.length>0 && <section className="panel warning">
      <h2>Kod akses peserta – simpan sekarang</h2>
      <p className="muted">Berikan setiap kod secara peribadi kepada nama yang betul. Kod ini tidak dipaparkan semula selepas halaman ditutup.</p>
      {codes.map(p=><div className="codeRow" key={p.name}><b>{p.name}</b><code>{p.code}</code><button className="tiny secondary" onClick={()=>copy(`${p.name}: ${p.code}`)}>Salin</button></div>)}
      <button className="secondary" onClick={()=>copy(codes.map(p=>`${p.name}: ${p.code}`).join("\n"))}>Salin semua kod</button>
    </section>}
    {message && <div className="notice">{message}</div>}
    <footer>Random Draw System · Nombor tidak berulang dalam satu sesi</footer>
  </main>;
}
createRoot(document.getElementById("root")).render(<App />);
