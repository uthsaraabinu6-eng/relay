/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import {
  Gamepad2,
  MessageCircle,
  Store,
  Tv,
  Users,
} from 'lucide-react';
import type { AppTab, SocialNotification } from './types';
import { supabase } from './lib/supabase';
import { useYouthChat } from './hooks/useYouthChat';
import { Avatar } from './components/Avatar';
import { LoginPage } from './components/LoginPage';
import { TopNav } from './components/TopNav';
import { StoriesRow } from './components/StoriesRow';
import { PostComposer } from './components/PostComposer';
import { PostCard } from './components/PostCard';
import { ProfileView } from './components/ProfileView';
import { MessengerView } from './components/MessengerView';
import { GamingView, GroupsView, ImageLightbox } from './components/CommunityViews';

export default function App() {
  const [authUser, setAuthUser] = useState<SupabaseAuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [lightbox, setLightbox] = useState<{ url: string; alt: string } | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setAuthUser(data.session?.user ?? null);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
      setAuthReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const chat = useYouthChat(authUser);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setAuthUser(null);
    setActiveTab('home');
  };

  useEffect(() => {
    if (chat.currentUser && !viewingProfileId) {
      setViewingProfileId(chat.currentUser.id);
    }
  }, [chat.currentUser, viewingProfileId]);

  const onlineSet = useMemo(() => new Set(chat.onlineUserIds), [chat.onlineUserIds]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chat.posts.filter((p) => {
      if (activeTab === 'marketplace' && p.category !== 'marketplace') return false;
      if (activeTab === 'watch' && !p.imageUrl) return false;
      if (activeTab === 'home' && p.category === 'marketplace') return false;
      if (!q) return true;
      return (
        p.body.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        (p.price || '').toLowerCase().includes(q)
      );
    });
  }, [chat.posts, activeTab, searchQuery]);

  const openProfile = (userId: string) => {
    setViewingProfileId(userId);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMessageUser = (userId: string) => {
    void chat.openDm(userId);
    setActiveTab('messenger');
  };

  const handleNotificationClick = (n: SocialNotification) => {
    if (n.kind === 'message' && n.targetId) {
      chat.setActiveRoomId(n.targetId);
      setActiveTab('messenger');
    } else if (n.targetId) {
      setActiveTab('home');
      window.setTimeout(() => {
        document.getElementById(`post-${n.targetId}`)?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f0f2f5] flex flex-col items-center justify-center gap-3">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#1877f2] text-3xl font-bold text-white">
          Y
        </span>
        <p className="text-[15px] font-medium text-[#65676b]">Loading Youth Chat...</p>
      </div>
    );
  }

  if (!authUser) {
    return (
      <LoginPage
        onSignedIn={() => {
          setActiveTab('home');
        }}
      />
    );
  }

  if (!chat.currentUser) {
    return (
      <div className="min-h-screen bg-[#f0f2f5] flex flex-col items-center justify-center gap-3">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#1877f2] text-3xl font-bold text-white">
          Y
        </span>
        <p className="text-[15px] font-medium text-[#65676b]">Connecting to Youth Chat...</p>
      </div>
    );
  }

  const user = chat.currentUser;
  const profileUser = chat.users.find((u) => u.id === viewingProfileId) || user;
  const otherContacts = chat.users.filter((u) => u.id !== user.id);

  return (
    <div className="min-h-screen bg-[#f0f2f5] text-[#050505]">
      <TopNav
        user={user}
        activeTab={activeTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectTab={setActiveTab}
        onOpenMyProfile={() => openProfile(user.id)}
        notifications={chat.notifications}
        unreadNotifications={chat.unreadNotifications}
        unreadMessages={chat.unreadMessages}
        onMarkNotificationsRead={chat.markNotificationsRead}
        onNotificationClick={handleNotificationClick}
        onLogout={handleLogout}
      />

      {activeTab === 'messenger' ? (
        <MessengerView
          currentUser={user}
          users={chat.users}
          onlineUserIds={chat.onlineUserIds}
          rooms={chat.rooms}
          messagesByRoom={chat.messagesByRoom}
          typingByRoom={chat.typingByRoom}
          activeRoomId={chat.activeRoomId}
          token={user.id}
          onSelectRoom={chat.setActiveRoomId}
          onOpenDm={(id) => void chat.openDm(id)}
          onSendMessage={chat.sendMessage}
          onDeleteMessage={chat.deleteMessage}
          onTypingChange={chat.sendTyping}
          onOpenProfile={openProfile}
          onOpenImage={(url, alt) => setLightbox({ url, alt })}
        />
      ) : activeTab === 'profile' ? (
        <ProfileView
          profileUser={profileUser}
          currentUser={user}
          isOnline={onlineSet.has(profileUser.id)}
          posts={chat.posts}
          commentsByPost={chat.commentsByPost}
          token={user.id}
          onUpdateProfile={chat.updateProfile}
          onMessageUser={openMessageUser}
          onCreatePost={chat.createPost}
          onLikePost={chat.toggleLikePost}
          onSharePost={chat.sharePost}
          onEditPost={chat.editPost}
          onDeletePost={chat.deletePost}
          onAddComment={chat.createComment}
          onDeleteComment={chat.deleteComment}
          onOpenProfile={openProfile}
          onOpenImage={(url, alt) => setLightbox({ url, alt })}
        />
      ) : activeTab === 'groups' ? (
        <GroupsView
          rooms={chat.rooms}
          onOpenGroup={(roomId) => {
            chat.setActiveRoomId(roomId);
            setActiveTab('messenger');
          }}
          onCreateGroup={chat.createGroup}
        />
      ) : activeTab === 'gaming' ? (
        <GamingView />
      ) : (
        <div className="mx-auto max-w-[1440px] flex justify-center gap-4 lg:gap-8 px-2 sm:px-4 pt-4 pb-12">
          {/* Left Shortcut Sidebar */}
          <aside className="hidden xl:block w-[280px] shrink-0 sticky top-[72px] self-start">
            <nav className="space-y-1">
              <button
                type="button"
                onClick={() => openProfile(user.id)}
                className="flex w-full items-center gap-3 rounded-[8px] px-2 py-2 text-left text-[15px] font-semibold text-[#050505] hover:bg-[#e4e6eb] transition-colors cursor-pointer"
              >
                <Avatar name={user.name} src={user.avatarUrl} color={user.avatarColor} size="md" />
                <span className="truncate">{user.name}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('messenger')}
                className="flex w-full items-center gap-3 rounded-[8px] px-2 py-2 text-left text-[15px] font-semibold text-[#050505] hover:bg-[#e4e6eb] transition-colors cursor-pointer"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e7f3ff] text-[#1877f2]">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <span>Messenger</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('watch')}
                className="flex w-full items-center gap-3 rounded-[8px] px-2 py-2 text-left text-[15px] font-semibold text-[#050505] hover:bg-[#e4e6eb] transition-colors cursor-pointer"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e7f3ff] text-[#1877f2]">
                  <Tv className="h-5 w-5" />
                </span>
                <span>Watch</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('marketplace')}
                className="flex w-full items-center gap-3 rounded-[8px] px-2 py-2 text-left text-[15px] font-semibold text-[#050505] hover:bg-[#e4e6eb] transition-colors cursor-pointer"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e7f3ff] text-[#1877f2]">
                  <Store className="h-5 w-5" />
                </span>
                <span>Marketplace</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('groups')}
                className="flex w-full items-center gap-3 rounded-[8px] px-2 py-2 text-left text-[15px] font-semibold text-[#050505] hover:bg-[#e4e6eb] transition-colors cursor-pointer"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e7f3ff] text-[#1877f2]">
                  <Users className="h-5 w-5" />
                </span>
                <span>Groups</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('gaming')}
                className="flex w-full items-center gap-3 rounded-[8px] px-2 py-2 text-left text-[15px] font-semibold text-[#050505] hover:bg-[#e4e6eb] transition-colors cursor-pointer"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e7f3ff] text-[#1877f2]">
                  <Gamepad2 className="h-5 w-5" />
                </span>
                <span>Gaming</span>
              </button>
            </nav>
            <p className="mt-6 px-2 text-[12px] text-[#65676b]">Youth Chat</p>
          </aside>

          {/* Center Feed Column */}
          <main className="w-full max-w-[680px] min-w-0 space-y-4">
            {activeTab === 'home' && (
              <StoriesRow
                currentUser={user}
                stories={chat.stories}
                token={user.id}
                onCreateStory={chat.createStory}
                onDeleteStory={chat.deleteStory}
              />
            )}

            {activeTab === 'marketplace' && (
              <div className="px-1">
                <h1 className="text-[22px] font-bold text-[#050505]">Marketplace</h1>
                <p className="text-[14px] text-[#65676b]">
                  Buy and sell items with people on Youth Chat.
                </p>
              </div>
            )}

            {activeTab === 'watch' && (
              <div className="px-1">
                <h1 className="text-[22px] font-bold text-[#050505]">Watch &amp; Photos</h1>
                <p className="text-[14px] text-[#65676b]">
                  Visual moments shared across Youth Chat.
                </p>
              </div>
            )}

            <PostComposer
              user={user}
              token={user.id}
              onCreatePost={chat.createPost}
              defaultCategory={activeTab === 'marketplace' ? 'marketplace' : 'feed'}
            />

            {filteredPosts.length === 0 ? (
              <div className="fb-card px-6 py-10 text-center">
                <h2 className="text-[19px] font-bold text-[#050505]">
                  {searchQuery
                    ? 'No matching posts found'
                    : activeTab === 'marketplace'
                      ? 'No Marketplace listings yet'
                      : activeTab === 'watch'
                        ? 'No photos shared yet'
                        : 'Welcome to Youth Chat'}
                </h2>
                <p className="mt-1.5 text-[15px] text-[#65676b]">
                  {searchQuery
                    ? `Try a different search term than "${searchQuery}".`
                    : 'Share a post above to kick off the conversation with your friends.'}
                </p>
              </div>
            ) : (
              filteredPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  comments={chat.commentsByPost[post.id] || []}
                  currentUser={user}
                  onLike={chat.toggleLikePost}
                  onShare={chat.sharePost}
                  onEdit={chat.editPost}
                  onDelete={chat.deletePost}
                  onAddComment={chat.createComment}
                  onDeleteComment={chat.deleteComment}
                  onOpenProfile={openProfile}
                  onOpenImage={(url, alt) => setLightbox({ url, alt })}
                />
              ))
            )}
          </main>

          {/* Right Contacts Sidebar */}
          <aside className="hidden lg:block w-[280px] shrink-0 sticky top-[72px] self-start">
            <div className="flex items-center justify-between px-2 mb-2">
              <h2 className="text-[17px] font-semibold text-[#65676b]">Contacts</h2>
              <span className="text-[12px] text-[#65676b] tabular-nums">
                {chat.onlineUserIds.length} online
              </span>
            </div>

            {otherContacts.length === 0 ? (
              <p className="px-2 py-2 text-[13px] leading-relaxed text-[#65676b]">
                When friends join Youth Chat, you will see them here and can message them directly.
              </p>
            ) : (
              <div className="space-y-0.5">
                {otherContacts.map((contact) => {
                  const online = onlineSet.has(contact.id);
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => openMessageUser(contact.id)}
                      className="flex w-full items-center gap-3 rounded-[8px] px-2 py-1.5 text-left hover:bg-[#e4e6eb] transition-colors cursor-pointer"
                    >
                      <Avatar
                        name={contact.name}
                        src={contact.avatarUrl}
                        color={contact.avatarColor}
                        size="sm"
                        online={online}
                        showPresence
                      />
                      <span className="truncate text-[15px] font-medium text-[#050505]">
                        {contact.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      )}

      {chat.toast && (
        <div className="fixed bottom-4 left-4 z-50 rounded-[8px] bg-[#1c1e21] px-4 py-2.5 text-[14px] font-medium text-white shadow-lg">
          {chat.toast}
        </div>
      )}

      {lightbox && (
        <ImageLightbox
          url={lightbox.url}
          alt={lightbox.alt}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
