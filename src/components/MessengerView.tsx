import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  ImagePlus,
  Search,
  Send,
  Smile,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { ChatMessage, ChatRoom, TypingUser, YouthUser } from '../types';
import {
  EMOJI_PICKER_LIST,
  formatTime,
  getDmPeer,
  getRoomDisplayName,
  uploadImageFile,
} from '../lib/format';
import { Avatar } from './Avatar';

interface MessengerViewProps {
  currentUser: YouthUser;
  users: YouthUser[];
  onlineUserIds: string[];
  rooms: ChatRoom[];
  messagesByRoom: Record<string, ChatMessage[]>;
  typingByRoom: Record<string, TypingUser[]>;
  activeRoomId: string;
  token: string;
  onSelectRoom: (roomId: string) => void;
  onOpenDm: (targetUserId: string) => void;
  onSendMessage: (
    roomId: string,
    body: string,
    attachmentUrl?: string | null,
    attachmentName?: string | null,
  ) => boolean;
  onDeleteMessage: (messageId: string) => void;
  onTypingChange: (roomId: string, isTyping: boolean) => void;
  onOpenProfile: (userId: string) => void;
  onOpenImage: (url: string, alt: string) => void;
}

export function MessengerView({
  currentUser,
  users,
  onlineUserIds,
  rooms,
  messagesByRoom,
  typingByRoom,
  activeRoomId,
  token,
  onSelectRoom,
  onOpenDm,
  onSendMessage,
  onDeleteMessage,
  onTypingChange,
  onOpenProfile,
  onOpenImage,
}: MessengerViewProps) {
  const [search, setSearch] = useState('');
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [attachment, setAttachment] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);

  const onlineSet = new Set(onlineUserIds);
  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0] || null;
  const messages = activeRoom ? messagesByRoom[activeRoom.id] || [] : [];
  const typingUsers = activeRoom
    ? (typingByRoom[activeRoom.id] || []).filter((t) => t.userId !== currentUser.id)
    : [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeRoom?.id, messages.length]);

  const q = search.trim().toLowerCase();
  const filteredRooms = rooms.filter((r) =>
    getRoomDisplayName(r, currentUser.id, users).toLowerCase().includes(q),
  );
  const otherPeople = users.filter(
    (u) =>
      u.id !== currentUser.id &&
      u.name.toLowerCase().includes(q) &&
      !rooms.some((r) => r.kind === 'dm' && r.memberIds.includes(u.id)),
  );

  const handleTextChange = (val: string) => {
    setText(val);
    if (!activeRoom) return;
    if (val.trim().length > 0) {
      if (!isTypingRef.current) {
        isTypingRef.current = true;
        onTypingChange(activeRoom.id, true);
      }
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => {
        isTypingRef.current = false;
        onTypingChange(activeRoom.id, false);
      }, 2200);
    } else if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingChange(activeRoom.id, false);
    }
  };

  const handleSend = (overrideBody?: string) => {
    if (!activeRoom || uploading) return;
    const payload = overrideBody ?? text.trimEnd();
    if (!payload && !attachment) return;
    const ok = onSendMessage(
      activeRoom.id,
      payload,
      overrideBody ? null : attachment?.url ?? null,
      overrideBody ? null : attachment?.name ?? null,
    );
    if (ok && !overrideBody) {
      setText('');
      setAttachment(null);
      setShowEmoji(false);
      if (isTypingRef.current) {
        isTypingRef.current = false;
        onTypingChange(activeRoom.id, false);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadImageFile(file, token);
      setAttachment(uploaded);
    } catch {
      // ignore silently
    } finally {
      setUploading(false);
    }
  };

  const activePeer = activeRoom ? getDmPeer(activeRoom, currentUser.id, users) : undefined;
  const activeTitle = activeRoom
    ? getRoomDisplayName(activeRoom, currentUser.id, users)
    : 'Chats';
  const activeOnline = activePeer ? onlineSet.has(activePeer.id) : false;

  return (
    <div className="flex h-[calc(100vh-56px)] max-h-[calc(100vh-56px)] bg-white border-t border-[#e4e6eb]">
      {/* Left Chat List */}
      <aside
        className={`${
          mobileShowChat ? 'hidden md:flex' : 'flex'
        } w-full md:w-[320px] lg:w-[360px] shrink-0 flex-col border-r border-[#e4e6eb]`}
      >
        <div className="px-4 pt-3 pb-2">
          <h1 className="text-[24px] font-bold text-[#050505]">Chats</h1>
          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#65676b]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Messenger"
              className="h-9 w-full rounded-full bg-[#f0f2f5] pl-9 pr-3 text-[15px] text-[#050505] placeholder:text-[#65676b] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto yc-scroll px-2 pb-3 space-y-0.5">
          {filteredRooms.map((room) => {
            const peer = getDmPeer(room, currentUser.id, users);
            const label = getRoomDisplayName(room, currentUser.id, users);
            const roomMsgs = messagesByRoom[room.id] || [];
            const lastMsg = roomMsgs[roomMsgs.length - 1];
            const selected = activeRoom?.id === room.id;
            const online = peer ? onlineSet.has(peer.id) : false;

            return (
              <button
                key={room.id}
                type="button"
                onClick={() => {
                  onSelectRoom(room.id);
                  setMobileShowChat(true);
                }}
                className={`flex w-full items-center gap-3 rounded-[8px] p-2 text-left transition-colors cursor-pointer ${
                  selected ? 'bg-[#e7f3ff]' : 'hover:bg-[#f0f2f5]'
                }`}
              >
                {room.kind === 'channel' ? (
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1877f2]/10 text-[#1877f2]">
                    <Users className="h-6 w-6" />
                  </span>
                ) : (
                  <Avatar
                    name={label}
                    src={peer?.avatarUrl}
                    color={peer?.avatarColor || '#1877f2'}
                    size="lg"
                    online={online}
                    showPresence
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-medium text-[#050505]">
                    {label}
                  </div>
                  <div className="flex items-center gap-1 text-[13px] text-[#65676b] truncate">
                    <span className="truncate">
                      {lastMsg
                        ? lastMsg.body || lastMsg.attachmentName || 'Sent a photo'
                        : room.description || 'Start a conversation'}
                    </span>
                    {lastMsg && (
                      <span className="shrink-0 tabular-nums">· {formatTime(lastMsg.createdAt)}</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          {otherPeople.length > 0 && (
            <div className="pt-3">
              <div className="px-2 pb-1 text-[12px] font-semibold text-[#65676b]">
                People on Youth Chat
              </div>
              {otherPeople.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    onOpenDm(u.id);
                    setMobileShowChat(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-[8px] p-2 text-left hover:bg-[#f0f2f5] cursor-pointer"
                >
                  <Avatar
                    name={u.name}
                    src={u.avatarUrl}
                    color={u.avatarColor}
                    size="lg"
                    online={onlineSet.has(u.id)}
                    showPresence
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium text-[#050505]">
                      {u.name}
                    </div>
                    <div className="text-[12px] text-[#65676b]">
                      {onlineSet.has(u.id) ? 'Active now' : 'Tap to message'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Right Active Chat Window */}
      <section
        className={`${
          mobileShowChat ? 'flex' : 'hidden md:flex'
        } min-w-0 flex-1 flex-col bg-white`}
      >
        {activeRoom ? (
          <>
            {/* Chat Header */}
            <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-[#e4e6eb] px-3 sm:px-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full text-[#1877f2] hover:bg-[#f0f2f5]"
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                {activeRoom.kind === 'channel' ? (
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1877f2]/10 text-[#1877f2]">
                    <Users className="h-5 w-5" />
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => activePeer && onOpenProfile(activePeer.id)}
                    className="cursor-pointer"
                  >
                    <Avatar
                      name={activeTitle}
                      src={activePeer?.avatarUrl}
                      color={activePeer?.avatarColor || '#1877f2'}
                      size="md"
                      online={activeOnline}
                      showPresence
                    />
                  </button>
                )}
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-semibold text-[#050505]">
                    {activeTitle}
                  </div>
                  <div className="text-[12px] text-[#65676b]">
                    {activeRoom.kind === 'dm'
                      ? activeOnline
                        ? 'Active now'
                        : 'Offline'
                      : `${onlineUserIds.length} active in Youth Chat`}
                  </div>
                </div>
              </div>
            </div>

            {/* Messages Stream (Blue & Grey Bubbles like Facebook Messenger) */}
            <div className="flex-1 overflow-y-auto yc-scroll px-3 sm:px-5 py-4 space-y-2">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center px-6">
                  {activeRoom.kind === 'dm' ? (
                    <Avatar
                      name={activeTitle}
                      src={activePeer?.avatarUrl}
                      color={activePeer?.avatarColor || '#1877f2'}
                      size="xl"
                    />
                  ) : (
                    <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#1877f2]/10 text-[#1877f2]">
                      <Users className="h-8 w-8" />
                    </span>
                  )}
                  <h2 className="mt-3 text-[18px] font-bold text-[#050505]">{activeTitle}</h2>
                  <p className="mt-1 text-[14px] text-[#65676b]">
                    Say hello to start chatting in real time.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === currentUser.id;
                  const sender = users.find((u) => u.id === msg.senderId);
                  return (
                    <div
                      key={msg.id}
                      className={`group flex items-end gap-2 ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isMine && (
                        <Avatar
                          name={msg.senderName}
                          src={sender?.avatarUrl}
                          color={msg.senderColor}
                          size="xs"
                        />
                      )}

                      {isMine && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage(msg.id)}
                          className="opacity-0 group-hover:opacity-100 inline-flex h-7 w-7 items-center justify-center rounded-full text-[#65676b] hover:bg-[#f0f2f5] transition-opacity"
                          aria-label="Delete message"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <div className={`flex flex-col max-w-[75%] sm:max-w-[65%] ${isMine ? 'items-end' : 'items-start'}`}>
                        {!isMine && activeRoom.kind === 'channel' && (
                          <span className="mb-0.5 ml-3 text-[11px] text-[#65676b]">
                            {msg.senderName}
                          </span>
                        )}
                        {msg.attachmentUrl && (
                          <button
                            type="button"
                            onClick={() => onOpenImage(msg.attachmentUrl!, msg.attachmentName || 'Photo')}
                            className="mb-1 overflow-hidden rounded-[16px] border border-[#e4e6eb] cursor-pointer"
                          >
                            <img
                              src={msg.attachmentUrl}
                              alt={msg.attachmentName || 'Sent image'}
                              referrerPolicy="no-referrer"
                              className="max-h-60 w-auto object-cover"
                            />
                          </button>
                        )}
                        {msg.body && (
                          <div
                            className={`rounded-[18px] px-3.5 py-2 text-[15px] leading-[1.35] break-words whitespace-pre-wrap ${
                              isMine
                                ? 'bg-[#0084ff] text-white'
                                : 'bg-[#e4e6eb] text-[#050505]'
                            } ${msg.pending ? 'opacity-70' : ''}`}
                          >
                            {msg.body}
                          </div>
                        )}
                        <span className="mt-0.5 px-2 text-[11px] text-[#65676b] tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                          {formatTime(msg.createdAt)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
              {typingUsers.length > 0 && (
                <div className="text-[12px] text-[#65676b] pl-9">
                  {typingUsers.map((t) => t.name).join(', ')} typing...
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <div className="shrink-0 px-3 py-2.5 border-t border-[#e4e6eb]">
              {attachment && (
                <div className="mb-2 inline-flex items-center gap-2 rounded-[8px] bg-[#f0f2f5] p-1.5 pr-2">
                  <img
                    src={attachment.url}
                    alt={attachment.name}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded object-cover"
                  />
                  <span className="text-[12px] font-medium max-w-[160px] truncate">
                    {attachment.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    className="rounded-full p-0.5 hover:bg-[#d8dadf]"
                    aria-label="Remove attachment"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="relative flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#0084ff] hover:bg-[#f0f2f5] cursor-pointer"
                  aria-label="Send photo"
                >
                  <ImagePlus className="h-5 w-5" />
                </button>

                <div className="relative flex flex-1 items-center rounded-full bg-[#f0f2f5] pl-4 pr-2">
                  <input
                    type="text"
                    maxLength={4000}
                    value={text}
                    onChange={(e) => handleTextChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Aa"
                    className="h-9 flex-1 bg-transparent text-[15px] text-[#050505] placeholder:text-[#65676b] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEmoji((v) => !v)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#0084ff] hover:bg-[#e4e6eb] cursor-pointer"
                    aria-label="Emoji"
                  >
                    <Smile className="h-5 w-5" />
                  </button>
                  {showEmoji && (
                    <div className="absolute bottom-11 right-0 z-30 grid w-60 grid-cols-8 gap-1 rounded-[12px] bg-white p-2 fb-login-card-shadow">
                      {EMOJI_PICKER_LIST.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            handleTextChange(`${text}${em}`);
                            setShowEmoji(false);
                          }}
                          className="h-7 w-7 rounded hover:bg-[#f0f2f5] text-base"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {text.trim() || attachment ? (
                  <button
                    type="button"
                    onClick={() => handleSend()}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#0084ff] hover:bg-[#f0f2f5] cursor-pointer"
                    aria-label="Send message"
                  >
                    <Send className="h-5 w-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSend('👍')}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#0084ff] hover:bg-[#f0f2f5] cursor-pointer"
                    aria-label="Send like"
                  >
                    <ThumbsUp className="h-5 w-5" fill="currentColor" />
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-[#65676b]">
            Select a conversation to start messaging.
          </div>
        )}
      </section>
    </div>
  );
}
