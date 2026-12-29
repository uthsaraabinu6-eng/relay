import { useCallback, useEffect, useRef, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import type {
  ChatMessage,
  ChatRoom,
  ConnectionState,
  SocialComment,
  SocialNotification,
  SocialPost,
  SocialStory,
  TypingUser,
  YouthUser,
} from '../types';
import { supabase } from '../lib/supabase';
import { makeClientId } from '../lib/format';

export interface CreatePostInput {
  body: string;
  imageUrl?: string | null;
  feeling?: string | null;
  privacy?: 'public' | 'friends';
  category?: 'feed' | 'marketplace' | 'watch';
  price?: string | null;
}

export interface ProfileUpdateInput {
  name?: string;
  phone?: string;
  bio?: string;
  location?: string;
  avatarColor?: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
}

function mapUser(row: Record<string, unknown>): YouthUser {
  return {
    id: String(row.id),
    name: String(row.name || 'Youth Chat User'),
    phone: typeof row.phone === 'string' ? row.phone : '',
    email: typeof row.email === 'string' ? row.email : '',
    avatarUrl: typeof row.avatar_url === 'string' ? row.avatar_url : null,
    coverUrl: typeof row.cover_url === 'string' ? row.cover_url : null,
    avatarColor: typeof row.avatar_color === 'string' ? row.avatar_color : '#1877f2',
    bio: typeof row.bio === 'string' ? row.bio : '',
    location: typeof row.location === 'string' ? row.location : '',
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    lastSeenAt: typeof row.last_seen_at === 'string' ? row.last_seen_at : new Date().toISOString(),
  };
}

function mapPost(row: Record<string, unknown>): SocialPost {
  const category =
    row.category === 'marketplace' || row.category === 'watch' ? row.category : 'feed';
  return {
    id: String(row.id),
    authorId: String(row.author_id),
    authorName: String(row.author_name || 'Member'),
    authorAvatarUrl: typeof row.author_avatar_url === 'string' ? row.author_avatar_url : null,
    authorColor: typeof row.author_color === 'string' ? row.author_color : '#1877f2',
    body: typeof row.body === 'string' ? row.body : '',
    imageUrl: typeof row.image_url === 'string' ? row.image_url : null,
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

function mapComment(row: Record<string, unknown>): SocialComment {
  return {
    id: String(row.id),
    postId: String(row.post_id),
    authorId: String(row.author_id),
    authorName: String(row.author_name || 'Member'),
    authorAvatarUrl: typeof row.author_avatar_url === 'string' ? row.author_avatar_url : null,
    authorColor: typeof row.author_color === 'string' ? row.author_color : '#1877f2',
    body: String(row.body || ''),
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

function mapStory(row: Record<string, unknown>): SocialStory {
  return {
    id: String(row.id),
    authorId: String(row.author_id),
    authorName: String(row.author_name || 'Member'),
    authorAvatarUrl: typeof row.author_avatar_url === 'string' ? row.author_avatar_url : null,
    authorColor: typeof row.author_color === 'string' ? row.author_color : '#1877f2',
    text: String(row.text || ''),
    imageUrl: typeof row.image_url === 'string' ? row.image_url : null,
    bgGradient:
      typeof row.bg_gradient === 'string'
        ? row.bg_gradient
        : 'linear-gradient(135deg, #1877f2 0%, #0a4fa3 100%)',
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

function mapNotification(row: Record<string, unknown>): SocialNotification {
  const kind = row.kind === 'comment' || row.kind === 'message' ? row.kind : 'like';
  return {
    id: String(row.id),
    recipientId: String(row.recipient_id),
    actorId: String(row.actor_id),
    actorName: String(row.actor_name || 'Member'),
    actorAvatarUrl: typeof row.actor_avatar_url === 'string' ? row.actor_avatar_url : null,
    actorColor: typeof row.actor_color === 'string' ? row.actor_color : '#1877f2',
    kind,
    message: String(row.message || ''),
    targetId: typeof row.target_id === 'string' ? row.target_id : null,
    isRead: Boolean(row.is_read),
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

function mapRoom(row: Record<string, unknown>): ChatRoom {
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

function mapMessage(row: Record<string, unknown>): ChatMessage {
  const raw =
    row.reactions && typeof row.reactions === 'object' && !Array.isArray(row.reactions)
      ? (row.reactions as Record<string, unknown>)
      : {};
  const reactions: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (Array.isArray(v)) reactions[k] = v.map(String);
  }
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    senderId: String(row.sender_id),
    senderName: String(row.sender_name || 'Member'),
    senderColor: typeof row.sender_color === 'string' ? row.sender_color : '#1877f2',
    body: typeof row.body === 'string' ? row.body : '',
    replyToId: typeof row.reply_to_id === 'string' ? row.reply_to_id : null,
    replyToAuthor: typeof row.reply_to_author === 'string' ? row.reply_to_author : null,
    replyToPreview: typeof row.reply_to_preview === 'string' ? row.reply_to_preview : null,
    attachmentUrl: typeof row.attachment_url === 'string' ? row.attachment_url : null,
    attachmentName: typeof row.attachment_name === 'string' ? row.attachment_name : null,
    reactions,
    editedAt: typeof row.edited_at === 'string' ? row.edited_at : null,
    deleted: Boolean(row.deleted),
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

async function makeDmRoomId(userA: string, userB: string): Promise<string> {
  const [first, second] = [userA, userB].sort();
  const raw = `${first}:${second}`;
  const data = new TextEncoder().encode(raw);
  const hash = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
  return `dm_${hex}`;
}

export function useYouthChat(authUser: SupabaseAuthUser | null) {
  const [connectionState, setConnectionState] = useState<ConnectionState>('offline');
  const [currentUser, setCurrentUser] = useState<YouthUser | null>(null);
  const [users, setUsers] = useState<YouthUser[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, SocialComment[]>>({});
  const [stories, setStories] = useState<SocialStory[]>([]);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messagesByRoom, setMessagesByRoom] = useState<Record<string, ChatMessage[]>>({});
  const [typingByRoom, setTypingByRoom] = useState<Record<string, TypingUser[]>>({});
  const [notifications, setNotifications] = useState<SocialNotification[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string>('general');
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    if (!authUser) {
      setCurrentUser(null);
      setUsers([]);
      setOnlineUserIds([]);
      setPosts([]);
      setCommentsByPost({});
      setStories([]);
      setRooms([]);
      setMessagesByRoom({});
      setNotifications([]);
      setConnectionState('offline');
      return;
    }

    let cancelled = false;
    setConnectionState('connecting');

    const initProfileAndData = async () => {
      const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
      const fallbackName =
        String(meta.full_name || meta.name || authUser.email?.split('@')[0] || authUser.phone || 'Youth Chat User');
      const fallbackAvatar =
        typeof meta.avatar_url === 'string'
          ? meta.avatar_url
          : typeof meta.picture === 'string'
            ? meta.picture
            : null;
      const fallbackPhone =
        authUser.phone || (typeof meta.phone === 'string' ? meta.phone : '');
      const fallbackLocation = typeof meta.location === 'string' ? meta.location : '';

      const localFallbackProfile: YouthUser = {
        id: authUser.id,
        name: fallbackName,
        phone: fallbackPhone,
        email: authUser.email || '',
        avatarUrl: fallbackAvatar,
        coverUrl: null,
        avatarColor: '#1877f2',
        bio: '',
        location: fallbackLocation,
        createdAt: authUser.created_at || new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
      };

      try {
        const { data: existingRow, error: fetchUserErr } = await supabase
          .from('chat_users')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        if (fetchUserErr) {
          if (!cancelled) {
            setCurrentUser(localFallbackProfile);
            showToast(`Database error: ${fetchUserErr.message}`);
            setConnectionState('connected');
          }
          return;
        }

        let activeProfile: YouthUser;
        if (existingRow) {
          activeProfile = mapUser(existingRow as Record<string, unknown>);
          await supabase
            .from('chat_users')
            .update({ last_seen_at: new Date().toISOString() })
            .eq('id', authUser.id);
        } else {
          const { data: inserted, error: insertErr } = await supabase
            .from('chat_users')
            .upsert({
              id: authUser.id,
              name: fallbackName,
              email: authUser.email || null,
              phone: fallbackPhone || null,
              avatar_url: fallbackAvatar,
              location: fallbackLocation,
              avatar_color: '#1877f2',
              last_seen_at: new Date().toISOString(),
            })
            .select()
            .single();
          if (insertErr) {
            showToast(`Profile sync error: ${insertErr.message}`);
            activeProfile = localFallbackProfile;
          } else {
            activeProfile = mapUser(inserted as Record<string, unknown>);
          }
        }

        if (cancelled) return;
        setCurrentUser(activeProfile);

        const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const [usersRes, postsRes, commentsRes, storiesRes, roomsRes, notifsRes] =
          await Promise.all([
            supabase.from('chat_users').select('*').order('name', { ascending: true }).limit(200),
            supabase
              .from('social_posts')
              .select('*')
              .order('created_at', { ascending: false })
              .limit(100),
            supabase
              .from('social_comments')
              .select('*')
              .order('created_at', { ascending: true })
              .limit(1000),
            supabase
              .from('social_stories')
              .select('*')
              .gte('created_at', cutoff)
              .order('created_at', { ascending: false })
              .limit(50),
            supabase.from('chat_rooms').select('*').order('created_at', { ascending: true }).limit(100),
            supabase
              .from('social_notifications')
              .select('*')
              .eq('recipient_id', authUser.id)
              .order('created_at', { ascending: false })
              .limit(40),
          ]);

        if (cancelled) return;

        setUsers((usersRes.data || []).map((r) => mapUser(r as Record<string, unknown>)));
        setPosts((postsRes.data || []).map((r) => mapPost(r as Record<string, unknown>)));

        const cMap: Record<string, SocialComment[]> = {};
        for (const r of commentsRes.data || []) {
          const c = mapComment(r as Record<string, unknown>);
          if (!cMap[c.postId]) cMap[c.postId] = [];
          cMap[c.postId].push(c);
        }
        setCommentsByPost(cMap);

        setStories((storiesRes.data || []).map((r) => mapStory(r as Record<string, unknown>)));
        setNotifications(
          (notifsRes.data || []).map((r) => mapNotification(r as Record<string, unknown>)),
        );

        const loadedRooms = (roomsRes.data || []).map((r) => mapRoom(r as Record<string, unknown>));
        setRooms(loadedRooms);
        if (loadedRooms.length > 0 && !loadedRooms.some((r) => r.id === activeRoomId)) {
          setActiveRoomId(loadedRooms[0].id);
        }

        const roomIds = loadedRooms.map((r) => r.id);
        if (roomIds.length > 0) {
          const msgsRes = await supabase
            .from('chat_messages')
            .select('*')
            .in('room_id', roomIds)
            .eq('deleted', false)
            .order('created_at', { ascending: true })
            .limit(500);
          if (!cancelled) {
            const mMap: Record<string, ChatMessage[]> = {};
            for (const id of roomIds) mMap[id] = [];
            for (const r of msgsRes.data || []) {
              const m = mapMessage(r as Record<string, unknown>);
              if (!mMap[m.roomId]) mMap[m.roomId] = [];
              mMap[m.roomId].push(m);
            }
            setMessagesByRoom(mMap);
          }
        }

        setConnectionState('connected');
      } catch (err) {
        if (!cancelled) {
          setCurrentUser(localFallbackProfile);
          showToast(err instanceof Error ? err.message : 'Unable to load Supabase data.');
          setConnectionState('connected');
        }
      }
    };

    void initProfileAndData();

    // Supabase Realtime DB subscriptions + Presence + Typing broadcast
    const dbChannel = supabase
      .channel('youth-chat-db')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'social_posts' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const p = mapPost(payload.new as Record<string, unknown>);
            setPosts((prev) => (prev.some((x) => x.id === p.id) ? prev : [p, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const p = mapPost(payload.new as Record<string, unknown>);
            setPosts((prev) => prev.map((x) => (x.id === p.id ? p : x)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = String((payload.old as Record<string, unknown>).id || '');
            setPosts((prev) => prev.filter((x) => x.id !== oldId));
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'social_comments' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const c = mapComment(payload.new as Record<string, unknown>);
            setCommentsByPost((prev) => {
              const list = prev[c.postId] || [];
              if (list.some((x) => x.id === c.id)) return prev;
              return { ...prev, [c.postId]: [...list, c] };
            });
          } else if (payload.eventType === 'DELETE') {
            const oldId = String((payload.old as Record<string, unknown>).id || '');
            const postId = String((payload.old as Record<string, unknown>).post_id || '');
            if (postId) {
              setCommentsByPost((prev) => ({
                ...prev,
                [postId]: (prev[postId] || []).filter((x) => x.id !== oldId),
              }));
            }
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'social_stories' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const s = mapStory(payload.new as Record<string, unknown>);
            setStories((prev) => (prev.some((x) => x.id === s.id) ? prev : [s, ...prev]));
          } else if (payload.eventType === 'DELETE') {
            const oldId = String((payload.old as Record<string, unknown>).id || '');
            setStories((prev) => prev.filter((x) => x.id !== oldId));
          }
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_rooms' },
        (payload) => {
          const r = mapRoom(payload.new as Record<string, unknown>);
          if (r.kind === 'dm' && !r.memberIds.includes(authUser.id)) return;
          setRooms((prev) => (prev.some((x) => x.id === r.id) ? prev : [...prev, r]));
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_messages' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const m = mapMessage(payload.new as Record<string, unknown>);
            setMessagesByRoom((prev) => {
              const list = prev[m.roomId] || [];
              if (list.some((x) => x.id === m.id)) {
                return { ...prev, [m.roomId]: list.map((x) => (x.id === m.id ? m : x)) };
              }
              return { ...prev, [m.roomId]: [...list, m] };
            });
          } else if (payload.eventType === 'UPDATE') {
            const m = mapMessage(payload.new as Record<string, unknown>);
            setMessagesByRoom((prev) => ({
              ...prev,
              [m.roomId]: m.deleted
                ? (prev[m.roomId] || []).filter((x) => x.id !== m.id)
                : (prev[m.roomId] || []).map((x) => (x.id === m.id ? m : x)),
            }));
          } else if (payload.eventType === 'DELETE') {
            const oldId = String((payload.old as Record<string, unknown>).id || '');
            const roomId = String((payload.old as Record<string, unknown>).room_id || '');
            if (roomId) {
              setMessagesByRoom((prev) => ({
                ...prev,
                [roomId]: (prev[roomId] || []).filter((x) => x.id !== oldId),
              }));
            }
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'social_notifications',
          filter: `recipient_id=eq.${authUser.id}`,
        },
        (payload) => {
          const n = mapNotification(payload.new as Record<string, unknown>);
          setNotifications((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev]));
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_users' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const u = mapUser(payload.new as Record<string, unknown>);
            setUsers((prev) => {
              const exists = prev.some((x) => x.id === u.id);
              return exists ? prev.map((x) => (x.id === u.id ? u : x)) : [...prev, u];
            });
            if (u.id === authUser.id) setCurrentUser(u);
          }
        },
      )
      .subscribe();

    const presenceChannel = supabase.channel('youth-chat-presence', {
      config: { presence: { key: authUser.id } },
    });
    presenceChannelRef.current = presenceChannel;

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        setOnlineUserIds(Object.keys(state));
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const { roomId, userId, name, isTyping } = payload as {
          roomId: string;
          userId: string;
          name: string;
          isTyping: boolean;
        };
        if (!roomId || !userId || userId === authUser.id) return;
        setTypingByRoom((prev) => {
          const list = (prev[roomId] || []).filter((t) => t.userId !== userId);
          return {
            ...prev,
            [roomId]: isTyping ? [...list, { userId, name }] : list,
          };
        });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({ user_id: authUser.id, online_at: new Date().toISOString() });
        }
      });

    return () => {
      cancelled = true;
      void supabase.removeChannel(dbChannel);
      void supabase.removeChannel(presenceChannel);
      presenceChannelRef.current = null;
    };
  }, [authUser?.id]);

  const createPost = useCallback(
    (input: CreatePostInput) => {
      if (!currentUser) return false;
      const post: SocialPost = {
        id: makeClientId('p'),
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorAvatarUrl: currentUser.avatarUrl,
        authorColor: currentUser.avatarColor,
        body: input.body,
        imageUrl: input.imageUrl ?? null,
        feeling: input.feeling ?? null,
        category: input.category ?? 'feed',
        price: input.price ?? null,
        privacy: input.privacy ?? 'public',
        likedBy: [],
        sharesCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: null,
      };
      setPosts((prev) => [post, ...prev]);

      void supabase
        .from('social_posts')
        .insert({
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
          shares_count: 0,
        })
        .then(({ error }) => {
          if (error) {
            setPosts((prev) => prev.filter((p) => p.id !== post.id));
            showToast(`Could not publish post: ${error.message}`);
          } else {
            showToast(post.category === 'marketplace' ? 'Listing posted.' : 'Post published.');
          }
        });
      return true;
    },
    [currentUser, showToast],
  );

  const editPost = useCallback(
    (postId: string, body: string) => {
      const updatedAt = new Date().toISOString();
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, body, updatedAt } : p)));
      void supabase
        .from('social_posts')
        .update({ body, updated_at: updatedAt })
        .eq('id', postId)
        .then(({ error }) => {
          if (error) showToast(`Update failed: ${error.message}`);
        });
    },
    [showToast],
  );

  const deletePost = useCallback(
    (postId: string) => {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      void supabase
        .from('social_posts')
        .delete()
        .eq('id', postId)
        .then(({ error }) => {
          if (error) showToast(`Delete failed: ${error.message}`);
        });
    },
    [showToast],
  );

  const toggleLikePost = useCallback(
    (postId: string) => {
      if (!currentUser) return;
      const target = posts.find((p) => p.id === postId);
      if (!target) return;
      const set = new Set(target.likedBy);
      const adding = !set.has(currentUser.id);
      if (adding) set.add(currentUser.id);
      else set.delete(currentUser.id);
      const nextLikedBy = Array.from(set);
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, likedBy: nextLikedBy } : p)));

      void supabase
        .from('social_posts')
        .update({ liked_by: nextLikedBy })
        .eq('id', postId)
        .then(({ error }) => {
          if (error) {
            showToast(error.message);
            return;
          }
          if (adding && target.authorId !== currentUser.id) {
            void supabase.from('social_notifications').insert({
              id: makeClientId('n'),
              recipient_id: target.authorId,
              actor_id: currentUser.id,
              actor_name: currentUser.name,
              actor_avatar_url: currentUser.avatarUrl,
              actor_color: currentUser.avatarColor,
              kind: 'like',
              message: `${currentUser.name} liked your post.`,
              target_id: postId,
              is_read: false,
            });
          }
        });
    },
    [currentUser, posts, showToast],
  );

  const sharePost = useCallback(
    async (postId: string) => {
      const target = posts.find((p) => p.id === postId);
      if (target) {
        const nextShares = target.sharesCount + 1;
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, sharesCount: nextShares } : p)),
        );
        void supabase.from('social_posts').update({ shares_count: nextShares }).eq('id', postId);
      }
      try {
        await navigator.clipboard.writeText(`${window.location.origin}#post-${postId}`);
        showToast('Post link copied.');
      } catch {
        showToast('Post shared.');
      }
    },
    [posts, showToast],
  );

  const createComment = useCallback(
    (postId: string, body: string) => {
      if (!currentUser) return;
      const comment: SocialComment = {
        id: makeClientId('c'),
        postId,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorAvatarUrl: currentUser.avatarUrl,
        authorColor: currentUser.avatarColor,
        body,
        createdAt: new Date().toISOString(),
      };
      setCommentsByPost((prev) => ({ ...prev, [postId]: [...(prev[postId] || []), comment] }));

      void supabase
        .from('social_comments')
        .insert({
          id: comment.id,
          post_id: postId,
          author_id: currentUser.id,
          author_name: currentUser.name,
          author_avatar_url: currentUser.avatarUrl,
          author_color: currentUser.avatarColor,
          body,
        })
        .then(({ error }) => {
          if (error) {
            showToast(`Comment failed: ${error.message}`);
            return;
          }
          const post = posts.find((p) => p.id === postId);
          if (post && post.authorId !== currentUser.id) {
            void supabase.from('social_notifications').insert({
              id: makeClientId('n'),
              recipient_id: post.authorId,
              actor_id: currentUser.id,
              actor_name: currentUser.name,
              actor_avatar_url: currentUser.avatarUrl,
              actor_color: currentUser.avatarColor,
              kind: 'comment',
              message: `${currentUser.name} commented on your post.`,
              target_id: postId,
              is_read: false,
            });
          }
        });
    },
    [currentUser, posts, showToast],
  );

  const deleteComment = useCallback(
    (commentId: string) => {
      setCommentsByPost((prev) => {
        const next: Record<string, SocialComment[]> = {};
        for (const [k, list] of Object.entries(prev)) {
          next[k] = list.filter((c) => c.id !== commentId);
        }
        return next;
      });
      void supabase.from('social_comments').delete().eq('id', commentId);
    },
    [],
  );

  const createStory = useCallback(
    (payload: { text: string; imageUrl?: string | null; bgGradient: string }) => {
      if (!currentUser) return false;
      const story: SocialStory = {
        id: makeClientId('s'),
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorAvatarUrl: currentUser.avatarUrl,
        authorColor: currentUser.avatarColor,
        text: payload.text,
        imageUrl: payload.imageUrl ?? null,
        bgGradient: payload.bgGradient,
        createdAt: new Date().toISOString(),
      };
      setStories((prev) => [story, ...prev]);

      void supabase
        .from('social_stories')
        .insert({
          id: story.id,
          author_id: story.authorId,
          author_name: story.authorName,
          author_avatar_url: story.authorAvatarUrl,
          author_color: story.authorColor,
          text: story.text,
          image_url: story.imageUrl,
          bg_gradient: story.bgGradient,
        })
        .then(({ error }) => {
          if (error) {
            setStories((prev) => prev.filter((s) => s.id !== story.id));
            showToast(`Story failed: ${error.message}`);
          } else {
            showToast('Story shared.');
          }
        });
      return true;
    },
    [currentUser, showToast],
  );

  const deleteStory = useCallback((storyId: string) => {
    setStories((prev) => prev.filter((s) => s.id !== storyId));
    void supabase.from('social_stories').delete().eq('id', storyId);
  }, []);

  const markNotificationsRead = useCallback(() => {
    if (!currentUser) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    void supabase
      .from('social_notifications')
      .update({ is_read: true })
      .eq('recipient_id', currentUser.id);
  }, [currentUser]);

  const updateProfile = useCallback(
    (payload: ProfileUpdateInput) => {
      if (!currentUser) return;
      const updated: YouthUser = {
        ...currentUser,
        name: payload.name ?? currentUser.name,
        phone: payload.phone ?? currentUser.phone,
        bio: payload.bio ?? currentUser.bio,
        location: payload.location ?? currentUser.location,
        avatarColor: payload.avatarColor ?? currentUser.avatarColor,
        avatarUrl: payload.avatarUrl !== undefined ? payload.avatarUrl : currentUser.avatarUrl,
        coverUrl: payload.coverUrl !== undefined ? payload.coverUrl : currentUser.coverUrl,
      };
      setCurrentUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));

      void supabase
        .from('chat_users')
        .update({
          name: updated.name,
          phone: updated.phone || null,
          bio: updated.bio,
          location: updated.location,
          avatar_color: updated.avatarColor,
          avatar_url: updated.avatarUrl,
          cover_url: updated.coverUrl,
          last_seen_at: new Date().toISOString(),
        })
        .eq('id', currentUser.id)
        .then(async ({ error }) => {
          if (error) {
            showToast(`Profile save failed: ${error.message}`);
            return;
          }
          await Promise.all([
            supabase
              .from('social_posts')
              .update({
                author_name: updated.name,
                author_avatar_url: updated.avatarUrl,
                author_color: updated.avatarColor,
              })
              .eq('author_id', currentUser.id),
            supabase
              .from('social_comments')
              .update({
                author_name: updated.name,
                author_avatar_url: updated.avatarUrl,
                author_color: updated.avatarColor,
              })
              .eq('author_id', currentUser.id),
          ]);
          showToast('Profile saved.');
        });
    },
    [currentUser, showToast],
  );

  const createGroup = useCallback(
    (name: string, description: string) => {
      if (!currentUser) return;
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .slice(0, 32);
      if (!slug) {
        showToast('Enter a valid group name.');
        return;
      }
      void supabase
        .from('chat_rooms')
        .insert({
          id: slug,
          slug,
          name,
          description,
          kind: 'channel',
          member_ids: [],
          created_by: currentUser.id,
        })
        .select()
        .single()
        .then(({ data, error }) => {
          if (error) {
            showToast(`Could not create group: ${error.message}`);
            return;
          }
          const r = mapRoom(data as Record<string, unknown>);
          setRooms((prev) => (prev.some((x) => x.id === r.id) ? prev : [...prev, r]));
          setActiveRoomId(r.id);
          showToast(`Group "${r.name}" created.`);
        });
    },
    [currentUser, showToast],
  );

  const openDm = useCallback(
    async (targetUserId: string) => {
      if (!currentUser || targetUserId === currentUser.id) return;
      const target = users.find((u) => u.id === targetUserId);
      const dmId = await makeDmRoomId(currentUser.id, targetUserId);
      const existing = rooms.find((r) => r.id === dmId);
      if (existing) {
        setActiveRoomId(existing.id);
        return;
      }
      const { data, error } = await supabase
        .from('chat_rooms')
        .upsert(
          {
            id: dmId,
            slug: dmId,
            name: `${currentUser.name}, ${target?.name || 'Member'}`,
            description: 'Direct message',
            kind: 'dm',
            member_ids: [currentUser.id, targetUserId].sort(),
            created_by: currentUser.id,
          },
          { onConflict: 'id' },
        )
        .select()
        .single();
      if (error) {
        showToast(`Could not open chat: ${error.message}`);
        return;
      }
      const room = mapRoom(data as Record<string, unknown>);
      setRooms((prev) => (prev.some((x) => x.id === room.id) ? prev : [...prev, room]));
      setActiveRoomId(room.id);
      const msgsRes = await supabase
        .from('chat_messages')
        .select('*')
        .eq('room_id', room.id)
        .eq('deleted', false)
        .order('created_at', { ascending: true });
      setMessagesByRoom((prev) => ({
        ...prev,
        [room.id]: (msgsRes.data || []).map((r) => mapMessage(r as Record<string, unknown>)),
      }));
    },
    [currentUser, rooms, showToast, users],
  );

  const sendMessage = useCallback(
    (
      roomId: string,
      body: string,
      attachmentUrl?: string | null,
      attachmentName?: string | null,
    ) => {
      if (!currentUser) return false;
      const trimmed = body.trimEnd();
      if (!trimmed && !attachmentUrl) return false;
      const msg: ChatMessage = {
        id: makeClientId('m'),
        roomId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderColor: currentUser.avatarColor,
        body: trimmed,
        replyToId: null,
        replyToAuthor: null,
        replyToPreview: null,
        attachmentUrl: attachmentUrl ?? null,
        attachmentName: attachmentName ?? null,
        reactions: {},
        editedAt: null,
        deleted: false,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      setMessagesByRoom((prev) => ({
        ...prev,
        [roomId]: [...(prev[roomId] || []), msg],
      }));

      void supabase
        .from('chat_messages')
        .insert({
          id: msg.id,
          room_id: roomId,
          sender_id: currentUser.id,
          sender_name: currentUser.name,
          sender_color: currentUser.avatarColor,
          body: trimmed,
          attachment_url: attachmentUrl ?? null,
          attachment_name: attachmentName ?? null,
        })
        .then(({ error }) => {
          if (error) {
            setMessagesByRoom((prev) => ({
              ...prev,
              [roomId]: (prev[roomId] || []).filter((x) => x.id !== msg.id),
            }));
            showToast(`Message failed: ${error.message}`);
            return;
          }
          setMessagesByRoom((prev) => ({
            ...prev,
            [roomId]: (prev[roomId] || []).map((x) =>
              x.id === msg.id ? { ...x, pending: false } : x,
            ),
          }));

          const room = rooms.find((r) => r.id === roomId);
          if (room && room.kind === 'dm') {
            const peerId = room.memberIds.find((id) => id !== currentUser.id);
            if (peerId) {
              void supabase.from('social_notifications').insert({
                id: makeClientId('n'),
                recipient_id: peerId,
                actor_id: currentUser.id,
                actor_name: currentUser.name,
                actor_avatar_url: currentUser.avatarUrl,
                actor_color: currentUser.avatarColor,
                kind: 'message',
                message: `${currentUser.name} sent you a message.`,
                target_id: roomId,
                is_read: false,
              });
            }
          }
        });
      return true;
    },
    [currentUser, rooms, showToast],
  );

  const deleteMessage = useCallback((messageId: string) => {
    setMessagesByRoom((prev) => {
      const next: Record<string, ChatMessage[]> = {};
      for (const [k, list] of Object.entries(prev)) {
        next[k] = list.filter((m) => m.id !== messageId);
      }
      return next;
    });
    void supabase.from('chat_messages').update({ deleted: true, body: '' }).eq('id', messageId);
  }, []);

  const sendTyping = useCallback(
    (roomId: string, isTyping: boolean) => {
      if (!currentUser || !presenceChannelRef.current) return;
      void presenceChannelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: {
          roomId,
          userId: currentUser.id,
          name: currentUser.name,
          isTyping,
        },
      });
    },
    [currentUser],
  );

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const unreadMessages = notifications.filter((n) => !n.isRead && n.kind === 'message').length;

  return {
    connectionState,
    currentUser,
    users,
    onlineUserIds,
    posts,
    commentsByPost,
    stories,
    rooms,
    messagesByRoom,
    typingByRoom,
    notifications,
    unreadNotifications,
    unreadMessages,
    activeRoomId,
    setActiveRoomId,
    toast,
    showToast,
    createPost,
    editPost,
    deletePost,
    toggleLikePost,
    sharePost,
    createComment,
    deleteComment,
    createStory,
    deleteStory,
    markNotificationsRead,
    updateProfile,
    createGroup,
    openDm,
    sendMessage,
    deleteMessage,
    sendTyping,
  };
}
