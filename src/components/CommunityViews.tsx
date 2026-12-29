import { useState, type FormEvent } from 'react';
import { Gamepad2, Plus, RotateCcw, Users, X } from 'lucide-react';
import type { ChatRoom } from '../types';

interface GroupsViewProps {
  rooms: ChatRoom[];
  onOpenGroup: (roomId: string) => void;
  onCreateGroup: (name: string, description: string) => void;
}

export function GroupsView({ rooms, onOpenGroup, onCreateGroup }: GroupsViewProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const channels = rooms.filter((r) => r.kind === 'channel');

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateGroup(name.trim(), desc.trim());
    setName('');
    setDesc('');
    setShowCreate(false);
  };

  return (
    <div className="mx-auto max-w-[960px] px-4 py-6 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#050505]">Groups</h1>
          <p className="text-[14px] text-[#65676b]">
            Join live group chats with everyone on Youth Chat.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#1877f2] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#166fe5] whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Create group</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {channels.map((room) => (
          <div key={room.id} className="fb-card overflow-hidden flex flex-col">
            <div className="h-24 bg-gradient-to-br from-[#1877f2] to-[#0d47a1] flex items-center justify-center text-white">
              <Users className="h-10 w-10 opacity-90" />
            </div>
            <div className="p-4 flex flex-1 flex-col">
              <h2 className="text-[17px] font-bold text-[#050505]">{room.name}</h2>
              <p className="mt-1 flex-1 text-[13px] text-[#65676b]">
                {room.description || 'Community group chat.'}
              </p>
              <button
                type="button"
                onClick={() => onOpenGroup(room.id)}
                className="mt-4 w-full rounded-[6px] bg-[#e7f3ff] py-2 text-[14px] font-semibold text-[#1877f2] hover:bg-[#dbeafe] cursor-pointer"
              >
                Open group chat
              </button>
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-white/75 p-4"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-[8px] bg-white fb-login-card-shadow overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e6eb] px-4 py-3">
              <h2 className="text-[18px] font-bold text-[#050505]">Create new group</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#e4e6eb]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-4 space-y-3">
              <input
                type="text"
                autoFocus
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Group name"
                className="w-full rounded-[6px] border border-[#ced0d4] px-3 py-2 text-[15px] focus:border-[#1877f2] focus:outline-none"
              />
              <input
                type="text"
                maxLength={160}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="w-full rounded-[6px] border border-[#ced0d4] px-3 py-2 text-[15px] focus:border-[#1877f2] focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-[6px] bg-[#1877f2] py-2 text-[15px] font-semibold text-white hover:bg-[#166fe5]"
              >
                Create group
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function getWinner(board: (string | null)[]): string | null {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return null;
}

export function GamingView() {
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [xTurn, setXTurn] = useState(true);
  const winner = getWinner(board);
  const isDraw = !winner && board.every(Boolean);

  const handleCell = (i: number) => {
    if (board[i] || winner) return;
    const next = [...board];
    next[i] = xTurn ? 'X' : 'O';
    setBoard(next);
    setXTurn(!xTurn);
  };

  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 space-y-4">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1877f2] text-white">
          <Gamepad2 className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-[24px] font-bold text-[#050505]">Youth Chat Gaming</h1>
          <p className="text-[14px] text-[#65676b]">Take a quick break with Tic-Tac-Toe.</p>
        </div>
      </div>

      <div className="fb-card p-6 flex flex-col items-center">
        <div className="mb-4 text-[16px] font-semibold text-[#050505]">
          {winner
            ? `Player ${winner} wins!`
            : isDraw
              ? "It's a draw!"
              : `Turn: Player ${xTurn ? 'X' : 'O'}`}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {board.map((val, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleCell(idx)}
              className={`h-20 w-20 rounded-[8px] border border-[#ced0d4] bg-[#f0f2f5] text-[32px] font-bold transition-colors hover:bg-[#e4e6eb] cursor-pointer ${
                val === 'X' ? 'text-[#1877f2]' : 'text-[#42b72a]'
              }`}
            >
              {val}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setBoard(Array(9).fill(null));
            setXTurn(true);
          }}
          className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] bg-[#1877f2] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#166fe5] cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Restart game</span>
        </button>
      </div>
    </div>
  );
}

interface LightboxProps {
  url: string;
  alt: string;
  onClose: () => void;
}

export function ImageLightbox({ url, alt, onClose }: LightboxProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
        aria-label="Close image"
      >
        <X className="h-6 w-6" />
      </button>
      <img
        src={url}
        alt={alt}
        referrerPolicy="no-referrer"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] max-w-full rounded-[8px] object-contain"
      />
    </div>
  );
}
