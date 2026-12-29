export interface YouthUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  avatarColor: string;
  bio: string;
  location: string;
  createdAt: string;
  lastSeenAt: string;
}

export interface SocialPost {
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

export interface SocialComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorColor: string;
  body: string;
  createdAt: string;
}

export interface SocialStory {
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

export interface SocialNotification {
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

export interface ChatRoom {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: 'channel' | 'dm';
  memberIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface ChatMessage {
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
  pending?: boolean;
}

export interface TypingUser {
  userId: string;
  name: string;
}

export type AppTab = 'home' | 'watch' | 'marketplace' | 'groups' | 'gaming' | 'messenger' | 'profile';
export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';
