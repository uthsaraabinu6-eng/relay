import type { ChatRoom, YouthUser } from '../types';

export const AVATAR_COLORS = [
  '#1877f2',
  '#0f766e',
  '#b45309',
  '#7c3aed',
  '#e11d48',
  '#0284c7',
  '#334155',
  '#42b72a',
] as const;

export const FEELINGS = [
  { emoji: '😊', label: 'happy' },
  { emoji: '🥳', label: 'celebrating' },
  { emoji: '❤️', label: 'loved' },
  { emoji: '😎', label: 'cool' },
  { emoji: '🤔', label: 'thoughtful' },
  { emoji: '😴', label: 'tired' },
  { emoji: '🔥', label: 'motivated' },
  { emoji: '☕', label: 'relaxed' },
] as const;

export const STORY_GRADIENTS = [
  'linear-gradient(135deg, #1877f2 0%, #0a4fa3 100%)',
  'linear-gradient(135deg, #f3425f 0%, #b91c1c 100%)',
  'linear-gradient(135deg, #42b72a 0%, #166534 100%)',
  'linear-gradient(135deg, #7c3aed 0%, #3730a3 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
] as const;

export const EMOJI_PICKER_LIST = [
  '👍', '❤️', '😂', '😮', '😢', '😡', '🎉', '🔥',
  '😊', '🙏', '👏', '✨', '💯', '😎', '☕', '🚀',
] as const;

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Y';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRelativeTime(iso: string): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function getRoomDisplayName(
  room: ChatRoom,
  currentUserId: string,
  users: YouthUser[],
): string {
  if (room.kind === 'channel') return room.name;
  const otherId = room.memberIds.find((id) => id !== currentUserId);
  const other = otherId ? users.find((u) => u.id === otherId) : undefined;
  return other?.name || room.name || 'Conversation';
}

export function getDmPeer(
  room: ChatRoom,
  currentUserId: string,
  users: YouthUser[],
): YouthUser | undefined {
  if (room.kind !== 'dm') return undefined;
  const otherId = room.memberIds.find((id) => id !== currentUserId);
  return otherId ? users.find((u) => u.id === otherId) : undefined;
}

export function makeClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
}

export async function uploadImageFile(
  file: File,
  userId: string,
): Promise<{ url: string; name: string }> {
  const { supabase } = await import('./supabase');
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please choose a PNG, JPEG, WebP, or GIF image.');
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Image must be smaller than 4 MB.');
  }
  const ext =
    file.type === 'image/png'
      ? 'png'
      : file.type === 'image/webp'
        ? 'webp'
        : file.type === 'image/gif'
          ? 'gif'
          : 'jpg';
  const filePath = `${userId}/${makeClientId('img')}.${ext}`;
  const { error } = await supabase.storage
    .from('youth-chat-media')
    .upload(filePath, file, { contentType: file.type, upsert: false });
  if (error) {
    throw new Error(error.message || 'Image upload failed.');
  }
  const { data } = supabase.storage.from('youth-chat-media').getPublicUrl(filePath);
  return { url: data.publicUrl, name: file.name };
}
