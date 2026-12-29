import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'youth-chat-store.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

const ALLOWED_AVATAR_COLORS = new Set([
  '#1877f2',
  '#0f766e',
  '#b45309',
  '#7c3aed',
  '#e11d48',
  '#0284c7',
  '#334155',
  '#42b72a',
]);

const ALLOWED_IMAGE_MIME = new Map<string, string>([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_MESSAGES_PER_ROOM = 200;

interface StoredUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  passwordHash: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  avatarColor: string;
  bio: string;
  location: string;
  createdAt: string;
  lastSeenAt: string;
}

type PublicUser = Omit<StoredUser, 'passwordHash'>;

interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorColor: string;
  body: string;
  imageUrl: string | null;
  feeling: string | null;
  category: 'feed' | 'marketplace' | 'watch';
  price: string | null;
  privacy: 'public' | 'friends';
  likedBy: string[];
  sharesCount: number;
  createdAt: string;
  updatedAt: string | null;
}

interface SocialComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorColor: string;
  body: string;
  createdAt: string;
}

interface SocialStory {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorColor: string;
  text: string;
  imageUrl: string | null;
  bgGradient: string;
  createdAt: string;
}

interface SocialNotification {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  actorAvatarUrl: string | null;
  actorColor: string;
  kind: 'like' | 'comment' | 'message';
  message: string;
  targetId: string | null;
  isRead: boolean;
  createdAt: string;
}

interface ChatRoom {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: 'channel' | 'dm';
  memberIds: string[];
  createdBy: string;
  createdAt: string;
}

interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  body: string;
  replyToId: string | null;
  replyToAuthor: string | null;
  replyToPreview: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  reactions: Record<string, string[]>;
  editedAt: string | null;
  deleted: boolean;
  createdAt: string;
}

interface SessionRecord {
  userId: string;
  createdAt: string;
}

interface LocalStoreData {
  users: Record<string, StoredUser>;
  sessions: Record<string, SessionRecord>;
  posts: SocialPost[];
  comments: SocialComment[];
  stories: SocialStory[];
  notifications: SocialNotification[];
  rooms: ChatRoom[];
  messages: ChatMessage[];
}

interface ClientSession {
  ws: WebSocket;
  userId: string;
  name: string;
  avatarColor: string;
  isAlive: boolean;
  msgTimestamps: number[];
}

const DEFAULT_ROOMS: ChatRoom[] = [
  {
    id: 'general',
    slug: 'general',
    name: 'Youth Chat Lounge',
    description: 'Hang out, share updates, and meet everyone in Youth Chat.',
    kind: 'channel',
    memberIds: [],
    createdBy: 'system',
    createdAt: new Date(0).toISOString(),
  },
  {
    id: 'announcements',
    slug: 'announcements',
    name: 'Announcements',
    description: 'Community updates and featured highlights.',
    kind: 'channel',
    memberIds: [],
    createdBy: 'system',
    createdAt: new Date(1000).toISOString(),
  },
  {
    id: 'study-help',
    slug: 'study-help',
    name: 'Study & Tech',
    description: 'Share notes, questions, and helpful links.',
    kind: 'channel',
    memberIds: [],
    createdBy: 'system',
    createdAt: new Date(2000).toISOString(),
  },
];

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

function sanitizeMultiline(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').replace(/\r\n/g, '\n').trimEnd().slice(0, maxLen);
}

function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^\d+]/g, '').slice(0, 20);
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().slice(0, 120);
}

function normalizeColor(raw: unknown): string {
  if (typeof raw === 'string' && ALLOWED_AVATAR_COLORS.has(raw)) return raw;
  return '#1877f2';
}

function sanitizeUploadUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url) return null;
  if (/^\/uploads\/[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(url)) return url;
  return null;
}

function slugifyRoomName(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 32);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    avatarUrl: u.avatarUrl,
    coverUrl: u.coverUrl,
    avatarColor: u.avatarColor,
    bio: u.bio,
    location: u.location,
    createdAt: u.createdAt,
    lastSeenAt: u.lastSeenAt,
  };
}

function makeDmRoomId(userA: string, userB: string): string {
  const [a, b] = [userA, userB].sort();
  return `dm_${crypto.createHash('sha256').update(`${a}:${b}`).digest('hex').slice(0, 16)}`;
}

function isValidImageBuffer(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/gif') {
    return buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function ensureDataDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

class YouthChatStore {
  private supabase: SupabaseClient | null = null;
  private usingSupabase = false;
  private saveTimer: NodeJS.Timeout | null = null;
  private local: LocalStoreData = {
    users: {},
    sessions: {},
    posts: [],
    comments: [],
    stories: [],
    notifications: [],
    rooms: DEFAULT_ROOMS.map((r) => ({ ...r, memberIds: [...r.memberIds] })),
    messages: [],
  };

  async init(): Promise<void> {
    ensureDataDirs();
    const url = (process.env.SUPABASE_URL || '').trim();
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();

    if (url && key && /^https?:\/\//i.test(url)) {
      try {
        const client = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const [roomsRes, postsRes] = await Promise.all([
          client.from('chat_rooms').select('id').limit(1),
          client.from('social_posts').select('id').limit(1),
        ]);
        if (!roomsRes.error && !postsRes.error) {
          this.supabase = client;
          this.usingSupabase = true;
          await this.seedSupabaseRooms();
          console.log('[Youth Chat] Connected to Supabase PostgreSQL.');
          return;
        }
        console.warn(
          '[Youth Chat] Supabase schema incomplete; using local store until supabase/schema.sql is executed.',
        roomsRes.error, postsRes.error);
      } catch (err) {
        console.warn(
          '[Youth Chat] Supabase init skipped; using local store.',
          err instanceof Error ? err.message : String(err),
        );
      }
    }

    this.loadLocal();
    console.log('[Youth Chat] Using local persistent store (data/youth-chat-store.json).');
  }

  private loadLocal(): void {
    try {
      if (fs.existsSync(STORE_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<LocalStoreData>;
        this.local = {
          users: parsed.users || {},
          sessions: parsed.sessions || {},
          posts: Array.isArray(parsed.posts) ? parsed.posts : [],
          comments: Array.isArray(parsed.comments) ? parsed.comments : [],
          stories: Array.isArray(parsed.stories) ? parsed.stories : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          rooms:
            Array.isArray(parsed.rooms) && parsed.rooms.length > 0
              ? parsed.rooms
              : DEFAULT_ROOMS.map((r) => ({ ...r, memberIds: [...r.memberIds] })),
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        };
        if (!this.local.rooms.some((r) => r.id === 'general')) {
          this.local.rooms.unshift({ ...DEFAULT_ROOMS[0], memberIds: [] });
        }
      } else {
        this.flushLocal();
      }
    } catch {
      this.flushLocal();
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushLocal();
    }, 250);
  }

  private flushLocal(): void {
    try {
      ensureDataDirs();
      const tmp = `${STORE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.local, null, 2), 'utf8');
      fs.renameSync(tmp, STORE_FILE);
    } catch (err) {
      console.error('[Youth Chat] Local save error:', err);
    }
  }

  private async seedSupabaseRooms(): Promise<void> {
    if (!this.supabase) return;
    await this.supabase.from('chat_rooms').upsert(
      DEFAULT_ROOMS.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        description: r.description,
        kind: r.kind,
        member_ids: r.memberIds,
        created_by: r.createdBy,
      })),
      { onConflict: 'id', ignoreDuplicates: true },
    );
  }

  private mapUser(row: Record<string, unknown>): StoredUser {
    return {
      id: String(row.id),
      name: String(row.name),
      phone: typeof row.phone === 'string' ? row.phone : '',
      email: typeof row.email === 'string' ? row.email : '',
      passwordHash: typeof row.password_hash === 'string' ? row.password_hash : '',
      avatarUrl: sanitizeUploadUrl(row.avatar_url),
      coverUrl: sanitizeUploadUrl(row.cover_url),
      avatarColor: normalizeColor(row.avatar_color),
      bio: typeof row.bio === 'string' ? row.bio : '',
      location: typeof row.location === 'string' ? row.location : '',
      createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
      lastSeenAt: typeof row.last_seen_at === 'string' ? row.last_seen_at : new Date().toISOString(),
    };
  }

  private mapPost(row: Record<string, unknown>): SocialPost {
    const category =
      row.category === 'marketplace' || row.category === 'watch' ? row.category : 'feed';
    return {
      id: String(row.id),
      authorId: String(row.author_id),
      authorName: String(row.author_name),
      authorAvatarUrl: sanitizeUploadUrl(row.author_avatar_url),
      authorColor: normalizeColor(row.author_color),
      body: typeof row.body === 'string' ? row.body : '',
      imageUrl: sanitizeUploadUrl(row.image_url),
      feeling: typeof row.feeling === 'string' ? row.feeling : null,
      category,
      price: typeof row.price === 'string' ? row.price : null,
      privacy: row.privacy === 'friends' ? 'friends' : 'public',
      likedBy: Array.isArray(row.liked_by) ? row.liked_by.map(String) : [],
      sharesCount: Number(row.shares_count || 0),
      createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    };
  }

  private mapComment(row: Record<string, unknown>): SocialComment {
    return {
      id: String(row.id),
      postId: String(row.post_id),
      authorId: String(row.author_id),
      authorName: String(row.author_name),
      authorAvatarUrl: sanitizeUploadUrl(row.author_avatar_url),
      authorColor: normalizeColor(row.author_color),
      body: String(row.body || ''),
      createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    };
  }

  private mapStory(row: Record<string, unknown>): SocialStory {
    return {
      id: String(row.id),
      authorId: String(row.author_id),
      authorName: String(row.author_name),
      authorAvatarUrl: sanitizeUploadUrl(row.author_avatar_url),
      authorColor: normalizeColor(row.author_color),
      text: String(row.text || ''),
      imageUrl: sanitizeUploadUrl(row.image_url),
      bgGradient:
        typeof row.bg_gradient === 'string'
          ? row.bg_gradient
          : 'linear-gradient(135deg, #1877f2 0%, #0a4fa3 100%)',
      createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    };
  }

  private mapNotification(row: Record<string, unknown>): SocialNotification {
    const kind =
      row.kind === 'comment' || row.kind === 'message' ? row.kind : 'like';
    return {
      id: String(row.id),
      recipientId: String(row.recipient_id),
      actorId: String(row.actor_id),
      actorName: String(row.actor_name),
      actorAvatarUrl: sanitizeUploadUrl(row.actor_avatar_url),
      actorColor: normalizeColor(row.actor_color),
      kind,
      message: String(row.message || ''),
      targetId: typeof row.target_id === 'string' ? row.target_id : null,
      isRead: Boolean(row.is_read),
      createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    };
  }

  private mapRoom(row: Record<string, unknown>): ChatRoom {
    return {
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      description: typeof row.description === 'string' ? row.description : '',
      kind: row.kind === 'dm' ? 'dm' : 'channel',
      memberIds: Array.isArray(row.member_ids) ? row.member_ids.map(String) : [],
      createdBy: typeof row.created_by === 'string' ? row.created_by : 'system',
      createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    };
  }

  private mapMessage(row: Record<string, unknown>): ChatMessage {
    const raw =
      row.reactions && typeof row.reactions === 'object' && !Array.isArray(row.reactions)
        ? (row.reactions as Record<string, unknown>)
        : {};
    const reactions: Record<string, string[]> = {};
    for (const [emoji, list] of Object.entries(raw)) {
      if (Array.isArray(list)) reactions[emoji] = list.map(String);
    }
    return {
      id: String(row.id),
      roomId: String(row.room_id),
      senderId: String(row.sender_id),
      senderName: String(row.sender_name),
      senderColor: normalizeColor(row.sender_color),
      body: typeof row.body === 'string' ? row.body : '',
      replyToId: typeof row.reply_to_id === 'string' ? row.reply_to_id : null,
      replyToAuthor: typeof row.reply_to_author === 'string' ? row.reply_to_author : null,
      replyToPreview: typeof row.reply_to_preview === 'string' ? row.reply_to_preview : null,
      attachmentUrl: sanitizeUploadUrl(row.attachment_url),
      attachmentName: typeof row.attachment_name === 'string' ? row.attachment_name : null,
      reactions,
      editedAt: typeof row.edited_at === 'string' ? row.edited_at : null,
      deleted: Boolean(row.deleted),
      createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    };
  }

  // Sessions always live in local store (fast, private, not exposed to Supabase anon)
  createSession(userId: string): string {
    const token = crypto.randomBytes(32).toString('hex');
    this.local.sessions[token] = { userId, createdAt: new Date().toISOString() };
    this.scheduleSave();
    return token;
  }

  getSessionUserId(token: string | undefined): string | null {
    if (!token) return null;
    return this.local.sessions[token]?.userId || null;
  }

  deleteSession(token: string | undefined): void {
    if (!token) return;
    delete this.local.sessions[token];
    this.scheduleSave();
  }

  // Users
  async findUserByIdentifier(identifier: string): Promise<StoredUser | null> {
    const phone = normalizePhone(identifier);
    const email = normalizeEmail(identifier);
    if (this.usingSupabase && this.supabase) {
      if (identifier.includes('@') && email) {
        const { data } = await this.supabase
          .from('chat_users')
          .select('*')
          .ilike('email', email)
          .maybeSingle();
        return data ? this.mapUser(data as Record<string, unknown>) : null;
      }
      if (phone) {
        const { data } = await this.supabase
          .from('chat_users')
          .select('*')
          .eq('phone', phone)
          .maybeSingle();
        return data ? this.mapUser(data as Record<string, unknown>) : null;
      }
      return null;
    }
    const all = Object.values(this.local.users);
    return (
      all.find(
        (u) =>
          (email && u.email && u.email.toLowerCase() === email) ||
          (phone && u.phone && u.phone === phone),
      ) || null
    );
  }

  async getUser(userId: string): Promise<StoredUser | null> {
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('chat_users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      return data ? this.mapUser(data as Record<string, unknown>) : null;
    }
    return this.local.users[userId] || null;
  }

  async saveUser(user: StoredUser): Promise<PublicUser> {
    if (this.usingSupabase && this.supabase) {
      const { error } = await this.supabase.from('chat_users').upsert({
        id: user.id,
        name: user.name,
        phone: user.phone || null,
        email: user.email || null,
        password_hash: user.passwordHash || null,
        avatar_url: user.avatarUrl,
        cover_url: user.coverUrl,
        avatar_color: user.avatarColor,
        bio: user.bio,
        location: user.location,
        created_at: user.createdAt,
        last_seen_at: user.lastSeenAt,
      });
      if (error) throw new Error(error.message);
      return toPublicUser(user);
    }
    this.local.users[user.id] = user;
    this.scheduleSave();
    return toPublicUser(user);
  }

  async listPublicUsers(): Promise<PublicUser[]> {
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('chat_users')
        .select('*')
        .order('name', { ascending: true })
        .limit(200);
      return (data || []).map((r) => toPublicUser(this.mapUser(r as Record<string, unknown>)));
    }
    return Object.values(this.local.users)
      .map(toPublicUser)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // Posts
  async listPosts(): Promise<SocialPost[]> {
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('social_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      return (data || []).map((r) => this.mapPost(r as Record<string, unknown>));
    }
    return [...this.local.posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
  }

  async getPost(postId: string): Promise<SocialPost | null> {
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('social_posts')
        .select('*')
        .eq('id', postId)
        .maybeSingle();
      return data ? this.mapPost(data as Record<string, unknown>) : null;
    }
    return this.local.posts.find((p) => p.id === postId) || null;
  }

  async createPost(post: SocialPost): Promise<SocialPost> {
    if (this.usingSupabase && this.supabase) {
      const { error } = await this.supabase.from('social_posts').insert({
        id: post.id,
        author_id: post.authorId,
        author_name: post.authorName,
        author_avatar_url: post.authorAvatarUrl,
        author_color: post.authorColor,
        body: post.body,
        image_url: post.imageUrl,
        feeling: post.feeling,
        category: post.category,
        price: post.price,
        privacy: post.privacy,
        liked_by: post.likedBy,
        shares_count: post.sharesCount,
        created_at: post.createdAt,
      });
      if (error) throw new Error(error.message);
      return post;
    }
    this.local.posts.unshift(post);
    this.scheduleSave();
    return post;
  }

  async updatePost(post: SocialPost): Promise<void> {
    if (this.usingSupabase && this.supabase) {
      const { error } = await this.supabase
        .from('social_posts')
        .update({
          body: post.body,
          liked_by: post.likedBy,
          shares_count: post.sharesCount,
          updated_at: post.updatedAt,
          author_name: post.authorName,
          author_avatar_url: post.authorAvatarUrl,
          author_color: post.authorColor,
        })
        .eq('id', post.id);
      if (error) throw new Error(error.message);
      return;
    }
    const idx = this.local.posts.findIndex((p) => p.id === post.id);
    if (idx !== -1) {
      this.local.posts[idx] = post;
      this.scheduleSave();
    }
  }

  async deletePost(postId: string): Promise<void> {
    if (this.usingSupabase && this.supabase) {
      await this.supabase.from('social_posts').delete().eq('id', postId);
      return;
    }
    this.local.posts = this.local.posts.filter((p) => p.id !== postId);
    this.local.comments = this.local.comments.filter((c) => c.postId !== postId);
    this.scheduleSave();
  }

  // Comments
  async listCommentsByPostIds(postIds: string[]): Promise<Record<string, SocialComment[]>> {
    const out: Record<string, SocialComment[]> = {};
    for (const id of postIds) out[id] = [];
    if (postIds.length === 0) return out;
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('social_comments')
        .select('*')
        .in('post_id', postIds)
        .order('created_at', { ascending: true })
        .limit(1000);
      for (const row of data || []) {
        const c = this.mapComment(row as Record<string, unknown>);
        if (!out[c.postId]) out[c.postId] = [];
        out[c.postId].push(c);
      }
      return out;
    }
    const idSet = new Set(postIds);
    for (const c of this.local.comments) {
      if (!idSet.has(c.postId)) continue;
      if (!out[c.postId]) out[c.postId] = [];
      out[c.postId].push(c);
    }
    return out;
  }

  async createComment(comment: SocialComment): Promise<SocialComment> {
    if (this.usingSupabase && this.supabase) {
      const { error } = await this.supabase.from('social_comments').insert({
        id: comment.id,
        post_id: comment.postId,
        author_id: comment.authorId,
        author_name: comment.authorName,
        author_avatar_url: comment.authorAvatarUrl,
        author_color: comment.authorColor,
        body: comment.body,
        created_at: comment.createdAt,
      });
      if (error) throw new Error(error.message);
      return comment;
    }
    this.local.comments.push(comment);
    this.scheduleSave();
    return comment;
  }

  async getComment(commentId: string): Promise<SocialComment | null> {
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('social_comments')
        .select('*')
        .eq('id', commentId)
        .maybeSingle();
      return data ? this.mapComment(data as Record<string, unknown>) : null;
    }
    return this.local.comments.find((c) => c.id === commentId) || null;
  }

  async deleteComment(commentId: string): Promise<void> {
    if (this.usingSupabase && this.supabase) {
      await this.supabase.from('social_comments').delete().eq('id', commentId);
      return;
    }
    this.local.comments = this.local.comments.filter((c) => c.id !== commentId);
    this.scheduleSave();
  }

  // Stories (show last 24h)
  async listStories(): Promise<SocialStory[]> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('social_stories')
        .select('*')
        .gte('created_at', cutoff)
        .order('created_at', { ascending: false })
        .limit(50);
      return (data || []).map((r) => this.mapStory(r as Record<string, unknown>));
    }
    return this.local.stories
      .filter((s) => s.createdAt >= cutoff)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);
  }

  async createStory(story: SocialStory): Promise<SocialStory> {
    if (this.usingSupabase && this.supabase) {
      const { error } = await this.supabase.from('social_stories').insert({
        id: story.id,
        author_id: story.authorId,
        author_name: story.authorName,
        author_avatar_url: story.authorAvatarUrl,
        author_color: story.authorColor,
        text: story.text,
        image_url: story.imageUrl,
        bg_gradient: story.bgGradient,
        created_at: story.createdAt,
      });
      if (error) throw new Error(error.message);
      return story;
    }
    this.local.stories.unshift(story);
    this.scheduleSave();
    return story;
  }

  async deleteStory(storyId: string, authorId: string): Promise<boolean> {
    if (this.usingSupabase && this.supabase) {
      const { error } = await this.supabase
        .from('social_stories')
        .delete()
        .eq('id', storyId)
        .eq('author_id', authorId);
      return !error;
    }
    const before = this.local.stories.length;
    this.local.stories = this.local.stories.filter(
      (s) => !(s.id === storyId && s.authorId === authorId),
    );
    this.scheduleSave();
    return this.local.stories.length < before;
  }

  // Notifications
  async listNotifications(userId: string): Promise<SocialNotification[]> {
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('social_notifications')
        .select('*')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(40);
      return (data || []).map((r) => this.mapNotification(r as Record<string, unknown>));
    }
    return this.local.notifications
      .filter((n) => n.recipientId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 40);
  }

  async addNotification(n: SocialNotification): Promise<SocialNotification> {
    if (this.usingSupabase && this.supabase) {
      await this.supabase.from('social_notifications').insert({
        id: n.id,
        recipient_id: n.recipientId,
        actor_id: n.actorId,
        actor_name: n.actorName,
        actor_avatar_url: n.actorAvatarUrl,
        actor_color: n.actorColor,
        kind: n.kind,
        message: n.message,
        target_id: n.targetId,
        is_read: n.isRead,
        created_at: n.createdAt,
      });
      return n;
    }
    this.local.notifications.unshift(n);
    this.scheduleSave();
    return n;
  }

  async markNotificationsRead(userId: string): Promise<void> {
    if (this.usingSupabase && this.supabase) {
      await this.supabase
        .from('social_notifications')
        .update({ is_read: true })
        .eq('recipient_id', userId);
      return;
    }
    for (const n of this.local.notifications) {
      if (n.recipientId === userId) n.isRead = true;
    }
    this.scheduleSave();
  }

  // Rooms & Messages
  async listRoomsForUser(userId: string): Promise<ChatRoom[]> {
    let all: ChatRoom[];
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('chat_rooms')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(200);
      all = (data || []).map((r) => this.mapRoom(r as Record<string, unknown>));
    } else {
      all = [...this.local.rooms];
    }
    return all.filter((r) => r.kind === 'channel' || r.memberIds.includes(userId));
  }

  async getRoom(roomId: string): Promise<ChatRoom | null> {
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('chat_rooms')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();
      return data ? this.mapRoom(data as Record<string, unknown>) : null;
    }
    return this.local.rooms.find((r) => r.id === roomId) || null;
  }

  async createRoom(room: ChatRoom): Promise<{ room: ChatRoom; existed: boolean }> {
    const existing = await this.getRoom(room.id);
    if (existing) return { room: existing, existed: true };
    if (this.usingSupabase && this.supabase) {
      const { error } = await this.supabase.from('chat_rooms').insert({
        id: room.id,
        slug: room.slug,
        name: room.name,
        description: room.description,
        kind: room.kind,
        member_ids: room.memberIds,
        created_by: room.createdBy,
        created_at: room.createdAt,
      });
      if (error) {
        const retry = await this.getRoom(room.id);
        if (retry) return { room: retry, existed: true };
        throw new Error(error.message);
      }
      return { room, existed: false };
    }
    this.local.rooms.push(room);
    this.scheduleSave();
    return { room, existed: false };
  }

  async listMessagesForRooms(roomIds: string[]): Promise<Record<string, ChatMessage[]>> {
    const out: Record<string, ChatMessage[]> = {};
    for (const id of roomIds) out[id] = [];
    if (roomIds.length === 0) return out;
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('chat_messages')
        .select('*')
        .in('room_id', roomIds)
        .eq('deleted', false)
        .order('created_at', { ascending: true })
        .limit(MAX_MESSAGES_PER_ROOM * Math.min(roomIds.length, 10));
      for (const row of data || []) {
        const msg = this.mapMessage(row as Record<string, unknown>);
        if (!out[msg.roomId]) out[msg.roomId] = [];
        out[msg.roomId].push(msg);
      }
      return out;
    }
    const set = new Set(roomIds);
    for (const msg of this.local.messages) {
      if (msg.deleted || !set.has(msg.roomId)) continue;
      if (!out[msg.roomId]) out[msg.roomId] = [];
      out[msg.roomId].push(msg);
    }
    return out;
  }

  async getMessage(id: string): Promise<ChatMessage | null> {
    if (this.usingSupabase && this.supabase) {
      const { data } = await this.supabase
        .from('chat_messages')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      return data ? this.mapMessage(data as Record<string, unknown>) : null;
    }
    return this.local.messages.find((m) => m.id === id) || null;
  }

  async insertMessage(msg: ChatMessage): Promise<{ message: ChatMessage; duplicate: boolean }> {
    const existing = await this.getMessage(msg.id);
    if (existing) return { message: existing, duplicate: true };
    if (this.usingSupabase && this.supabase) {
      const { error } = await this.supabase.from('chat_messages').insert({
        id: msg.id,
        room_id: msg.roomId,
        sender_id: msg.senderId,
        sender_name: msg.senderName,
        sender_color: msg.senderColor,
        body: msg.body,
        reply_to_id: msg.replyToId,
        reply_to_author: msg.replyToAuthor,
        reply_to_preview: msg.replyToPreview,
        attachment_url: msg.attachmentUrl,
        attachment_name: msg.attachmentName,
        reactions: msg.reactions,
        edited_at: msg.editedAt,
        deleted: msg.deleted,
        created_at: msg.createdAt,
      });
      if (error) {
        const retry = await this.getMessage(msg.id);
        if (retry) return { message: retry, duplicate: true };
        throw new Error(error.message);
      }
      return { message: msg, duplicate: false };
    }
    this.local.messages.push(msg);
    this.scheduleSave();
    return { message: msg, duplicate: false };
  }

  async updateMessage(msg: ChatMessage): Promise<void> {
    if (this.usingSupabase && this.supabase) {
      await this.supabase
        .from('chat_messages')
        .update({
          body: msg.body,
          reactions: msg.reactions,
          edited_at: msg.editedAt,
          deleted: msg.deleted,
        })
        .eq('id', msg.id);
      return;
    }
    const idx = this.local.messages.findIndex((m) => m.id === msg.id);
    if (idx !== -1) {
      this.local.messages[idx] = msg;
      this.scheduleSave();
    }
  }

  async softDeleteMessage(messageId: string): Promise<void> {
    if (this.usingSupabase && this.supabase) {
      await this.supabase
        .from('chat_messages')
        .update({ deleted: true, body: '' })
        .eq('id', messageId);
      return;
    }
    const msg = this.local.messages.find((m) => m.id === messageId);
    if (msg) {
      msg.deleted = true;
      msg.body = '';
      this.scheduleSave();
    }
  }

  async syncAuthorSnapshots(user: PublicUser): Promise<void> {
    if (this.usingSupabase && this.supabase) {
      await Promise.all([
        this.supabase
          .from('social_posts')
          .update({
            author_name: user.name,
            author_avatar_url: user.avatarUrl,
            author_color: user.avatarColor,
          })
          .eq('author_id', user.id),
        this.supabase
          .from('social_comments')
          .update({
            author_name: user.name,
            author_avatar_url: user.avatarUrl,
            author_color: user.avatarColor,
          })
          .eq('author_id', user.id),
      ]);
      return;
    }
    for (const p of this.local.posts) {
      if (p.authorId === user.id) {
        p.authorName = user.name;
        p.authorAvatarUrl = user.avatarUrl;
        p.authorColor = user.avatarColor;
      }
    }
    for (const c of this.local.comments) {
      if (c.authorId === user.id) {
        c.authorName = user.name;
        c.authorAvatarUrl = user.avatarUrl;
        c.authorColor = user.avatarColor;
      }
    }
    this.scheduleSave();
  }
}

async function start(): Promise<void> {
  const store = new YouthChatStore();
  await store.init();

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', dotfiles: 'ignore' }));

  const jsonSmall = express.json({ limit: '100kb' });

  function getAuthToken(req: express.Request): string | undefined {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
      return auth.slice(7).trim();
    }
    return undefined;
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/config', (_req, res) => {
    const hasSupabase = Boolean(
      (process.env.SUPABASE_URL || '').trim() &&
        (process.env.SUPABASE_ANON_KEY || '').trim(),
    );
    res.json({ googleOAuthConfigured: hasSupabase });
  });

  app.post('/api/auth/register', jsonSmall, async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const name = sanitizeText(body.name, 60);
      const rawIdentifier = sanitizeText(body.identifier, 120);
      const rawPhone = normalizePhone(body.phone || (rawIdentifier.includes('@') ? '' : rawIdentifier));
      const rawEmail = normalizeEmail(body.email || (rawIdentifier.includes('@') ? rawIdentifier : ''));
      const password = typeof body.password === 'string' ? body.password : '';
      const bio = sanitizeText(body.bio, 240);
      const location = sanitizeText(body.location, 80);

      if (!name) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!rawPhone && !rawEmail) {
        res.status(400).json({ error: 'Please enter a valid phone number or email address.' });
        return;
      }
      if (password.length < 4) {
        res.status(400).json({ error: 'Password must be at least 4 characters.' });
        return;
      }

      const existing = await store.findUserByIdentifier(rawEmail || rawPhone);
      if (existing) {
        res.status(409).json({ error: 'An account with that phone or email already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const user: StoredUser = {
        id: `u_${crypto.randomBytes(10).toString('hex')}`,
        name,
        phone: rawPhone,
        email: rawEmail,
        passwordHash: hashPassword(password),
        avatarUrl: null,
        coverUrl: null,
        avatarColor: '#1877f2',
        bio,
        location,
        createdAt: now,
        lastSeenAt: now,
      };
      const pub = await store.saveUser(user);
      const token = store.createSession(user.id);
      res.status(201).json({ token, user: pub });
    } catch {
      res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  app.post('/api/auth/login', jsonSmall, async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const identifier = sanitizeText(body.identifier, 120);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!identifier || !password) {
        res.status(400).json({ error: 'Enter your phone number or email and password.' });
        return;
      }
      const user = await store.findUserByIdentifier(identifier);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Incorrect phone/email or password.' });
        return;
      }
      user.lastSeenAt = new Date().toISOString();
      const pub = await store.saveUser(user);
      const token = store.createSession(user.id);
      res.json({ token, user: pub });
    } catch {
      res.status(500).json({ error: 'Unable to log in right now.' });
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    const userId = store.getSessionUserId(getAuthToken(req));
    if (!userId) {
      res.status(401).json({ error: 'Not signed in.' });
      return;
    }
    const user = await store.getUser(userId);
    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    store.deleteSession(getAuthToken(req));
    res.json({ ok: true });
  });

  app.post('/api/upload', express.json({ limit: '6mb' }), (req, res) => {
    try {
      const token = getAuthToken(req);
      if (!store.getSessionUserId(token)) {
        res.status(401).json({ error: 'Please log in to upload images.' });
        return;
      }
      const body = req.body as Record<string, unknown>;
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase() : '';
      const ext = ALLOWED_IMAGE_MIME.get(mimeType);
      if (!ext) {
        res.status(400).json({ error: 'Only PNG, JPEG, WebP, and GIF images are supported.' });
        return;
      }
      const dataBase64 = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
      if (!dataBase64) {
        res.status(400).json({ error: 'Missing image data.' });
        return;
      }
      const buffer = Buffer.from(dataBase64, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Image must be smaller than 4 MB.' });
        return;
      }
      if (!isValidImageBuffer(buffer, mimeType)) {
        res.status(400).json({ error: 'Invalid image file.' });
        return;
      }
      ensureDataDirs();
      const diskName = `${crypto.randomUUID()}${ext}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, diskName), buffer);
      const safeName =
        sanitizeText(path.basename(String(body.filename || `image${ext}`)), 80) || `image${ext}`;
      res.json({ url: `/uploads/${diskName}`, name: safeName });
    } catch {
      res.status(500).json({ error: 'Failed to upload image.' });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });

  const sessions = new Set<ClientSession>();
  const typingByRoom = new Map<string, Map<string, { name: string; timer: NodeJS.Timeout }>>();

  function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function getOnlineUserIds(): string[] {
    const ids = new Set<string>();
    for (const s of sessions) {
      if (s.userId) ids.add(s.userId);
    }
    return Array.from(ids);
  }

  function broadcastAll(payload: Record<string, unknown>): void {
    const encoded = JSON.stringify(payload);
    for (const s of sessions) {
      if (s.userId && s.ws.readyState === WebSocket.OPEN) {
        s.ws.send(encoded);
      }
    }
  }

  function sendToUser(userId: string, payload: Record<string, unknown>): void {
    const encoded = JSON.stringify(payload);
    for (const s of sessions) {
      if (s.userId === userId && s.ws.readyState === WebSocket.OPEN) {
        s.ws.send(encoded);
      }
    }
  }

  function broadcastToRoom(room: ChatRoom, payload: Record<string, unknown>): void {
    const encoded = JSON.stringify(payload);
    for (const s of sessions) {
      if (!s.userId || s.ws.readyState !== WebSocket.OPEN) continue;
      if (room.kind === 'dm' && !room.memberIds.includes(s.userId)) continue;
      s.ws.send(encoded);
    }
  }

  async function broadcastPresence(): Promise<void> {
    const users = await store.listPublicUsers();
    broadcastAll({
      type: 'presence:sync',
      onlineUserIds: getOnlineUserIds(),
      users,
    });
  }

  function emitTyping(room: ChatRoom): void {
    const map = typingByRoom.get(room.id);
    const typingUsers = map
      ? Array.from(map.entries()).map(([userId, v]) => ({ userId, name: v.name }))
      : [];
    broadcastToRoom(room, { type: 'typing:update', roomId: room.id, typingUsers });
  }

  function clearUserTyping(userId: string, roomId?: string): void {
    for (const [rid, map] of typingByRoom.entries()) {
      if (roomId && rid !== roomId) continue;
      const entry = map.get(userId);
      if (entry) {
        clearTimeout(entry.timer);
        map.delete(userId);
        void store.getRoom(rid).then((r) => {
          if (r) emitTyping(r);
        });
      }
    }
  }

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      ws,
      userId: '',
      name: '',
      avatarColor: '#1877f2',
      isAlive: true,
      msgTimestamps: [],
    };
    sessions.add(session);

    ws.on('pong', () => {
      session.isAlive = true;
    });

    ws.on('message', async (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid payload.' });
        return;
      }

      const type = typeof data.type === 'string' ? data.type : '';

      try {
        if (type === 'auth:token') {
          const token = typeof data.token === 'string' ? data.token : '';
          const userId = store.getSessionUserId(token);
          if (!userId) {
            sendJson(ws, { type: 'auth:invalid' });
            return;
          }
          const user = await store.getUser(userId);
          if (!user) {
            sendJson(ws, { type: 'auth:invalid' });
            return;
          }
          user.lastSeenAt = new Date().toISOString();
          const pub = await store.saveUser(user);
          session.userId = pub.id;
          session.name = pub.name;
          session.avatarColor = pub.avatarColor;

          const [users, posts, stories, rooms, notifications] = await Promise.all([
            store.listPublicUsers(),
            store.listPosts(),
            store.listStories(),
            store.listRoomsForUser(pub.id),
            store.listNotifications(pub.id),
          ]);
          const [commentsByPost, messagesByRoom] = await Promise.all([
            store.listCommentsByPostIds(posts.map((p) => p.id)),
            store.listMessagesForRooms(rooms.map((r) => r.id)),
          ]);

          sendJson(ws, {
            type: 'state:init',
            user: pub,
            users,
            onlineUserIds: getOnlineUserIds(),
            posts,
            commentsByPost,
            stories,
            rooms,
            messagesByRoom,
            notifications,
          });
          await broadcastPresence();
          return;
        }

        if (!session.userId) {
          sendJson(ws, { type: 'error', message: 'Please log in first.' });
          return;
        }

        if (type === 'profile:update') {
          const user = await store.getUser(session.userId);
          if (!user) return;
          const nextName = sanitizeText(data.name, 60) || user.name;
          const nextPhone = data.phone !== undefined ? normalizePhone(data.phone) : user.phone;
          const nextBio = data.bio !== undefined ? sanitizeText(data.bio, 240) : user.bio;
          const nextLocation =
            data.location !== undefined ? sanitizeText(data.location, 80) : user.location;
          const nextColor =
            data.avatarColor !== undefined ? normalizeColor(data.avatarColor) : user.avatarColor;
          const nextAvatarUrl =
            data.avatarUrl !== undefined ? sanitizeUploadUrl(data.avatarUrl) : user.avatarUrl;
          const nextCoverUrl =
            data.coverUrl !== undefined ? sanitizeUploadUrl(data.coverUrl) : user.coverUrl;

          user.name = nextName;
          user.phone = nextPhone;
          user.bio = nextBio;
          user.location = nextLocation;
          user.avatarColor = nextColor;
          user.avatarUrl = nextAvatarUrl;
          user.coverUrl = nextCoverUrl;
          user.lastSeenAt = new Date().toISOString();

          const pub = await store.saveUser(user);
          await store.syncAuthorSnapshots(pub);
          session.name = pub.name;
          session.avatarColor = pub.avatarColor;

          broadcastAll({ type: 'user:updated', user: pub });
          await broadcastPresence();
          return;
        }

        if (type === 'post:create') {
          const user = await store.getUser(session.userId);
          if (!user) return;
          const body = sanitizeMultiline(data.body, 5000);
          const imageUrl = sanitizeUploadUrl(data.imageUrl);
          if (!body && !imageUrl) return;
          const category =
            data.category === 'marketplace' || data.category === 'watch'
              ? data.category
              : 'feed';
          const post: SocialPost = {
            id: `p_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
            authorId: user.id,
            authorName: user.name,
            authorAvatarUrl: user.avatarUrl,
            authorColor: user.avatarColor,
            body,
            imageUrl,
            feeling: sanitizeText(data.feeling, 40) || null,
            category,
            price: category === 'marketplace' ? sanitizeText(data.price, 30) || null : null,
            privacy: data.privacy === 'friends' ? 'friends' : 'public',
            likedBy: [],
            sharesCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: null,
          };
          await store.createPost(post);
          broadcastAll({ type: 'post:created', post });
          return;
        }

        if (type === 'post:edit') {
          const postId = sanitizeText(data.postId, 64);
          const body = sanitizeMultiline(data.body, 5000);
          if (!postId || !body) return;
          const post = await store.getPost(postId);
          if (!post || post.authorId !== session.userId) return;
          post.body = body;
          post.updatedAt = new Date().toISOString();
          await store.updatePost(post);
          broadcastAll({ type: 'post:updated', post });
          return;
        }

        if (type === 'post:delete') {
          const postId = sanitizeText(data.postId, 64);
          const post = await store.getPost(postId);
          if (!post || post.authorId !== session.userId) return;
          await store.deletePost(postId);
          broadcastAll({ type: 'post:deleted', postId });
          return;
        }

        if (type === 'post:like') {
          const postId = sanitizeText(data.postId, 64);
          const post = await store.getPost(postId);
          if (!post) return;
          const user = await store.getUser(session.userId);
          if (!user) return;
          const set = new Set(post.likedBy);
          const adding = !set.has(user.id);
          if (adding) set.add(user.id);
          else set.delete(user.id);
          post.likedBy = Array.from(set);
          await store.updatePost(post);
          broadcastAll({ type: 'post:updated', post });

          if (adding && post.authorId !== user.id) {
            const notif = await store.addNotification({
              id: `n_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
              recipientId: post.authorId,
              actorId: user.id,
              actorName: user.name,
              actorAvatarUrl: user.avatarUrl,
              actorColor: user.avatarColor,
              kind: 'like',
              message: `${user.name} liked your post.`,
              targetId: post.id,
              isRead: false,
              createdAt: new Date().toISOString(),
            });
            sendToUser(post.authorId, { type: 'notification:created', notification: notif });
          }
          return;
        }

        if (type === 'post:share') {
          const postId = sanitizeText(data.postId, 64);
          const post = await store.getPost(postId);
          if (!post) return;
          post.sharesCount += 1;
          await store.updatePost(post);
          broadcastAll({ type: 'post:updated', post });
          return;
        }

        if (type === 'comment:create') {
          const postId = sanitizeText(data.postId, 64);
          const body = sanitizeText(data.body, 2000);
          if (!postId || !body) return;
          const post = await store.getPost(postId);
          const user = await store.getUser(session.userId);
          if (!post || !user) return;
          const comment: SocialComment = {
            id: `c_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
            postId,
            authorId: user.id,
            authorName: user.name,
            authorAvatarUrl: user.avatarUrl,
            authorColor: user.avatarColor,
            body,
            createdAt: new Date().toISOString(),
          };
          await store.createComment(comment);
          broadcastAll({ type: 'comment:created', comment });

          if (post.authorId !== user.id) {
            const notif = await store.addNotification({
              id: `n_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
              recipientId: post.authorId,
              actorId: user.id,
              actorName: user.name,
              actorAvatarUrl: user.avatarUrl,
              actorColor: user.avatarColor,
              kind: 'comment',
              message: `${user.name} commented on your post.`,
              targetId: post.id,
              isRead: false,
              createdAt: new Date().toISOString(),
            });
            sendToUser(post.authorId, { type: 'notification:created', notification: notif });
          }
          return;
        }

        if (type === 'comment:delete') {
          const commentId = sanitizeText(data.commentId, 64);
          const comment = await store.getComment(commentId);
          if (!comment || comment.authorId !== session.userId) return;
          await store.deleteComment(commentId);
          broadcastAll({ type: 'comment:deleted', postId: comment.postId, commentId });
          return;
        }

        if (type === 'story:create') {
          const user = await store.getUser(session.userId);
          if (!user) return;
          const text = sanitizeText(data.text, 280);
          const imageUrl = sanitizeUploadUrl(data.imageUrl);
          if (!text && !imageUrl) return;
          const bgGradient =
            typeof data.bgGradient === 'string' && data.bgGradient.startsWith('linear-gradient(')
              ? data.bgGradient.slice(0, 120)
              : 'linear-gradient(135deg, #1877f2 0%, #0a4fa3 100%)';
          const story: SocialStory = {
            id: `s_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
            authorId: user.id,
            authorName: user.name,
            authorAvatarUrl: user.avatarUrl,
            authorColor: user.avatarColor,
            text,
            imageUrl,
            bgGradient,
            createdAt: new Date().toISOString(),
          };
          await store.createStory(story);
          broadcastAll({ type: 'story:created', story });
          return;
        }

        if (type === 'story:delete') {
          const storyId = sanitizeText(data.storyId, 64);
          const ok = await store.deleteStory(storyId, session.userId);
          if (ok) broadcastAll({ type: 'story:deleted', storyId });
          return;
        }

        if (type === 'notifications:read') {
          await store.markNotificationsRead(session.userId);
          sendJson(ws, { type: 'notifications:cleared' });
          return;
        }

        // Messenger rooms & messages
        if (type === 'room:create') {
          const slug = slugifyRoomName(sanitizeText(data.name, 32));
          if (!slug) {
            sendJson(ws, { type: 'error', message: 'Enter a valid group name.' });
            return;
          }
          const newRoom: ChatRoom = {
            id: slug,
            slug,
            name: sanitizeText(data.name, 48) || slug,
            description: sanitizeText(data.description, 160),
            kind: 'channel',
            memberIds: [],
            createdBy: session.userId,
            createdAt: new Date().toISOString(),
          };
          const { room, existed } = await store.createRoom(newRoom);
          if (existed) {
            sendJson(ws, { type: 'error', message: 'A group with that name already exists.' });
            return;
          }
          broadcastAll({ type: 'room:created', room });
          return;
        }

        if (type === 'dm:open') {
          const targetId = sanitizeText(data.targetUserId, 64);
          if (!targetId || targetId === session.userId) return;
          const target = await store.getUser(targetId);
          if (!target) return;
          const dmId = makeDmRoomId(session.userId, targetId);
          const { room } = await store.createRoom({
            id: dmId,
            slug: dmId,
            name: `${session.name}, ${target.name}`,
            description: 'Direct conversation',
            kind: 'dm',
            memberIds: [session.userId, targetId].sort(),
            createdBy: session.userId,
            createdAt: new Date().toISOString(),
          });
          const msgs = await store.listMessagesForRooms([room.id]);
          broadcastToRoom(room, { type: 'room:created', room, messages: msgs[room.id] || [] });
          sendJson(ws, { type: 'room:focus', roomId: room.id });
          return;
        }

        if (type === 'typing:set') {
          const roomId = sanitizeText(data.roomId, 64);
          const room = await store.getRoom(roomId);
          if (!room) return;
          if (room.kind === 'dm' && !room.memberIds.includes(session.userId)) return;
          let map = typingByRoom.get(room.id);
          if (!map) {
            map = new Map();
            typingByRoom.set(room.id, map);
          }
          if (data.isTyping) {
            const prev = map.get(session.userId);
            if (prev) clearTimeout(prev.timer);
            const timer = setTimeout(() => {
              map?.delete(session.userId);
              emitTyping(room);
            }, 3500);
            map.set(session.userId, { name: session.name, timer });
          } else {
            const prev = map.get(session.userId);
            if (prev) {
              clearTimeout(prev.timer);
              map.delete(session.userId);
            }
          }
          emitTyping(room);
          return;
        }

        if (type === 'message:send') {
          const now = Date.now();
          session.msgTimestamps = session.msgTimestamps.filter((t) => now - t < 5000);
          if (session.msgTimestamps.length >= 20) {
            sendJson(ws, { type: 'error', message: 'Sending too fast. Please pause a moment.' });
            return;
          }
          session.msgTimestamps.push(now);

          const roomId = sanitizeText(data.roomId, 64);
          const room = await store.getRoom(roomId);
          if (!room) return;
          if (room.kind === 'dm' && !room.memberIds.includes(session.userId)) return;

          const body = sanitizeMultiline(data.body, 4000);
          const attachmentUrl = sanitizeUploadUrl(data.attachmentUrl);
          if (!body && !attachmentUrl) return;

          const msgId =
            typeof data.id === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(data.id)
              ? data.id
              : `m_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

          const newMsg: ChatMessage = {
            id: msgId,
            roomId: room.id,
            senderId: session.userId,
            senderName: session.name,
            senderColor: session.avatarColor,
            body,
            replyToId: null,
            replyToAuthor: null,
            replyToPreview: null,
            attachmentUrl,
            attachmentName: attachmentUrl ? sanitizeText(data.attachmentName, 80) || 'image' : null,
            reactions: {},
            editedAt: null,
            deleted: false,
            createdAt: new Date().toISOString(),
          };
          const { message, duplicate } = await store.insertMessage(newMsg);
          clearUserTyping(session.userId, room.id);
          broadcastToRoom(room, { type: 'message:created', message });

          if (!duplicate && room.kind === 'dm') {
            const peerId = room.memberIds.find((id) => id !== session.userId);
            if (peerId) {
              const sender = await store.getUser(session.userId);
              if (sender) {
                const notif = await store.addNotification({
                  id: `n_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
                  recipientId: peerId,
                  actorId: sender.id,
                  actorName: sender.name,
                  actorAvatarUrl: sender.avatarUrl,
                  actorColor: sender.avatarColor,
                  kind: 'message',
                  message: `${sender.name} sent you a message.`,
                  targetId: room.id,
                  isRead: false,
                  createdAt: new Date().toISOString(),
                });
                sendToUser(peerId, { type: 'notification:created', notification: notif });
              }
            }
          }
          return;
        }

        if (type === 'message:react') {
          const messageId = sanitizeText(data.messageId, 64);
          const emoji = sanitizeText(data.emoji, 12);
          const msg = await store.getMessage(messageId);
          if (!msg || msg.deleted || !emoji) return;
          const room = await store.getRoom(msg.roomId);
          if (!room) return;
          if (room.kind === 'dm' && !room.memberIds.includes(session.userId)) return;
          const set = new Set(msg.reactions[emoji] || []);
          if (set.has(session.userId)) set.delete(session.userId);
          else set.add(session.userId);
          if (set.size === 0) delete msg.reactions[emoji];
          else msg.reactions[emoji] = Array.from(set);
          await store.updateMessage(msg);
          broadcastToRoom(room, { type: 'message:updated', message: msg });
          return;
        }

        if (type === 'message:delete') {
          const messageId = sanitizeText(data.messageId, 64);
          const msg = await store.getMessage(messageId);
          if (!msg || msg.deleted || msg.senderId !== session.userId) return;
          const room = await store.getRoom(msg.roomId);
          if (!room) return;
          await store.softDeleteMessage(messageId);
          broadcastToRoom(room, { type: 'message:deleted', roomId: msg.roomId, messageId });
        }
      } catch (err) {
        console.error('[Youth Chat] WS error:', err);
        sendJson(ws, { type: 'error', message: 'Could not save your change. Please try again.' });
      }
    });

    ws.on('close', () => {
      sessions.delete(session);
      if (session.userId) {
        clearUserTyping(session.userId);
        void broadcastPresence();
      }
    });
  });

  const heartbeat = setInterval(() => {
    for (const s of sessions) {
      if (!s.isAlive) {
        s.ws.terminate();
        sessions.delete(s);
        continue;
      }
      s.isAlive = false;
      s.ws.ping();
    }
  }, 30000);

  server.on('close', () => clearInterval(heartbeat));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Youth Chat] Listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[Youth Chat] Fatal error:', err);
  process.exit(1);
});
