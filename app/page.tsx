"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  EcashProvider,
  useWallet,
  useMint,
  createLocalStorageAdapter,
} from "@wavlake/ecash";

// ============================================================================
// Types
// ============================================================================

interface Track {
  id: string;
  name: string;
  artist: string;
  artworkUrl: string;
  liveUrl: string;
  duration: number;
  albumTitle: string;
}

// ============================================================================
// Constants
// ============================================================================

const MINT_URL = "https://mint.minibits.cash/Bitcoin";
const storage = typeof window !== "undefined" ? createLocalStorageAdapter() : null;

// ============================================================================
// Wavlake API
// ============================================================================

async function searchTracks(term: string): Promise<Track[]> {
  const res = await fetch(
    `https://catalog.wavlake.com/v1/search?term=${encodeURIComponent(term)}`
  );
  const json = await res.json();
  if (!json.success) return [];
  return json.data
    .filter((item: any) => item.type === "track")
    .map((t: any) => ({
      id: t.id,
      name: t.name,
      artist: t.artist,
      artworkUrl: t.artworkUrl,
      liveUrl: t.liveUrl,
      duration: t.duration,
      albumTitle: t.albumTitle,
    }));
}

// ============================================================================
// Nostr Key Management
// ============================================================================

function generatePrivateKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function useNostrAuth() {
  const [privkey, setPrivkey] = useState<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("nostr_privkey");
    if (stored) {
      setPrivkey(stored);
    }
  }, []);

  const generate = () => {
    const key = generatePrivateKey();
    localStorage.setItem("nostr_privkey", key);
    setPrivkey(key);
  };

  const importKey = (key: string) => {
    localStorage.setItem("nostr_privkey", key);
    setPrivkey(key);
  };

  const logout = () => {
    localStorage.removeItem("nostr_privkey");
    setPrivkey(null);
  };

  return { privkey, generate, importKey, logout };
}

// ============================================================================
// Components
// ============================================================================

function AuthScreen({
  onGenerate,
  onImport,
}: {
  onGenerate: () => void;
  onImport: (key: string) => void;
}) {
  const [importValue, setImportValue] = useState("");

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-6 p-8">
      <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
        🎵 Wavlake Client
      </h1>
      <p className="text-zinc-400 text-center max-w-md">
        A minimal music streaming client with ecash credits. Generate or import
        a Nostr keypair to get started.
      </p>
      <button
        onClick={onGenerate}
        className="px-6 py-3 bg-purple-600 hover:bg-purple-500 rounded-lg font-medium transition-colors"
      >
        Generate New Keypair
      </button>
      <div className="flex gap-2 w-full max-w-md">
        <input
          type="text"
          placeholder="Or paste a hex private key..."
          value={importValue}
          onChange={(e) => setImportValue(e.target.value)}
          className="flex-1 px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-sm font-mono focus:outline-none focus:border-purple-500"
        />
        <button
          onClick={() => importValue.length === 64 && onImport(importValue)}
          className="px-4 py-3 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm transition-colors"
        >
          Import
        </button>
      </div>
    </div>
  );
}

function WalletPanel() {
  const { balance } = useWallet();
  const { createQuote, checkQuoteStatus, mintProofs, bolt11, isPaid, isLoading, error, reset } = useMint();
  const [depositAmount, setDepositAmount] = useState("21");
  const [polling, setPolling] = useState(false);

  // Poll for payment
  useEffect(() => {
    if (!bolt11 || isPaid || !polling) return;
    const interval = setInterval(async () => {
      const paid = await checkQuoteStatus();
      if (paid) {
        setPolling(false);
        await mintProofs();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [bolt11, isPaid, polling, checkQuoteStatus, mintProofs]);

  const handleDeposit = async () => {
    const amount = parseInt(depositAmount);
    if (isNaN(amount) || amount <= 0) return;
    await createQuote(amount);
    setPolling(true);
  };

  return (
    <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
      <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
        💰 Wallet
      </h2>
      <div className="text-3xl font-bold text-purple-400 mb-4">
        {balance} <span className="text-sm text-zinc-500">sats</span>
      </div>

      {!bolt11 ? (
        <div className="flex gap-2">
          <input
            type="number"
            value={depositAmount}
            onChange={(e) => setDepositAmount(e.target.value)}
            className="w-24 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:outline-none focus:border-purple-500"
            min="1"
          />
          <button
            onClick={handleDeposit}
            disabled={isLoading}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 rounded-lg text-sm transition-colors"
          >
            {isLoading ? "..." : "Deposit"}
          </button>
        </div>
      ) : !isPaid ? (
        <div className="space-y-3">
          <p className="text-sm text-zinc-400">Pay this Lightning invoice:</p>
          <div className="p-3 bg-zinc-800 rounded-lg break-all text-xs font-mono text-zinc-300 max-h-24 overflow-auto">
            {bolt11}
          </div>
          <div className="flex items-center gap-2 text-sm text-yellow-400">
            <span className="animate-pulse">⏳</span> Waiting for payment...
          </div>
          <button
            onClick={() => { reset(); setPolling(false); }}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-green-400">✅ Payment received! Proofs minted.</p>
          <button
            onClick={() => reset()}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Done
          </button>
        </div>
      )}

      {error && (
        <p className="mt-2 text-sm text-red-400">{error}</p>
      )}
    </div>
  );
}

function TrackCard({
  track,
  isPlaying,
  onPlay,
}: {
  track: Track;
  isPlaying: boolean;
  onPlay: () => void;
}) {
  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div
      className={`flex items-center gap-4 p-3 rounded-lg transition-colors cursor-pointer ${
        isPlaying
          ? "bg-purple-900/30 border border-purple-700/50"
          : "hover:bg-zinc-800/50"
      }`}
      onClick={onPlay}
    >
      <img
        src={track.artworkUrl}
        alt={track.name}
        className="w-12 h-12 rounded-md object-cover"
      />
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{track.name}</p>
        <p className="text-sm text-zinc-400 truncate">{track.artist}</p>
      </div>
      <span className="text-xs text-zinc-500">
        {formatDuration(track.duration)}
      </span>
      <button className="text-purple-400 text-xl">
        {isPlaying ? "⏸" : "▶"}
      </button>
    </div>
  );
}

function Player({
  track,
  onEnded,
}: {
  track: Track | null;
  onEnded: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const { balance } = useWallet();

  useEffect(() => {
    if (track && audioRef.current) {
      audioRef.current.src = track.liveUrl;
      audioRef.current.play().catch(() => {});
    }
  }, [track]);

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const { currentTime, duration } = audioRef.current;
    setProgress(duration ? (currentTime / duration) * 100 : 0);
    setCurrentTime(currentTime);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  if (!track) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-zinc-900 border-t border-zinc-800 p-4">
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={onEnded}
      />
      <div className="max-w-4xl mx-auto flex items-center gap-4">
        <img
          src={track.artworkUrl}
          alt={track.name}
          className="w-10 h-10 rounded"
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{track.name}</p>
          <p className="text-xs text-zinc-400 truncate">{track.artist}</p>
        </div>
        <div className="flex-1 hidden sm:block">
          <div className="h-1 bg-zinc-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-purple-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between mt-1">
            <span className="text-xs text-zinc-500">
              {formatTime(currentTime)}
            </span>
            <span className="text-xs text-zinc-500">
              {formatTime(track.duration)}
            </span>
          </div>
        </div>
        <button
          onClick={() => {
            if (audioRef.current?.paused) {
              audioRef.current.play();
            } else {
              audioRef.current?.pause();
            }
          }}
          className="w-10 h-10 flex items-center justify-center bg-purple-600 rounded-full hover:bg-purple-500 transition-colors"
        >
          ⏯
        </button>
      </div>
    </div>
  );
}

function MusicApp({ onLogout }: { onLogout: () => void }) {
  const [searchTerm, setSearchTerm] = useState("music");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const { balance } = useWallet();

  const doSearch = useCallback(async (term: string) => {
    if (!term.trim()) return;
    setLoading(true);
    const results = await searchTracks(term);
    setTracks(results);
    setLoading(false);
  }, []);

  useEffect(() => {
    doSearch("music");
  }, [doSearch]);

  return (
    <div className="max-w-4xl mx-auto p-6 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
          🎵 Wavlake Client
        </h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-zinc-400">
            💰 {balance} sats
          </span>
          <button
            onClick={onLogout}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sidebar: Wallet */}
        <div className="lg:col-span-1">
          <WalletPanel />
        </div>

        {/* Main: Search + Tracks */}
        <div className="lg:col-span-2">
          {/* Search */}
          <div className="flex gap-2 mb-6">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doSearch(searchTerm)}
              placeholder="Search tracks..."
              className="flex-1 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:outline-none focus:border-purple-500"
            />
            <button
              onClick={() => doSearch(searchTerm)}
              disabled={loading}
              className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm transition-colors"
            >
              {loading ? "..." : "Search"}
            </button>
          </div>

          {/* Track List */}
          <div className="space-y-1">
            {tracks.length === 0 && !loading && (
              <p className="text-zinc-500 text-center py-8">
                No tracks found. Try a different search term.
              </p>
            )}
            {tracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                isPlaying={currentTrack?.id === track.id}
                onPlay={() => setCurrentTrack(track)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Player */}
      <Player track={currentTrack} onEnded={() => setCurrentTrack(null)} />
    </div>
  );
}

// ============================================================================
// App Root
// ============================================================================

export default function Home() {
  const auth = useNostrAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted || !storage) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-zinc-500">Loading...</div>
      </div>
    );
  }

  if (!auth.privkey) {
    return (
      <AuthScreen onGenerate={auth.generate} onImport={auth.importKey} />
    );
  }

  return (
    <EcashProvider mintUrl={MINT_URL} storage={storage}>
      <MusicApp onLogout={auth.logout} />
    </EcashProvider>
  );
}
