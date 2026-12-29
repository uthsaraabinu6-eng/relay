import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  Check,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  X,
} from 'lucide-react';
import type { SocialComment, SocialPost, YouthUser } from '../types';
import type { CreatePostInput, ProfileUpdateInput } from '../hooks/useYouthChat';
import { AVATAR_COLORS, uploadImageFile } from '../lib/format';
import { Avatar } from './Avatar';
import { PostComposer } from './PostComposer';
import { PostCard } from './PostCard';

interface ProfileViewProps {
  profileUser: YouthUser;
  currentUser: YouthUser;
  isOnline: boolean;
  posts: SocialPost[];
  commentsByPost: Record<string, SocialComment[]>;
  token: string;
  onUpdateProfile: (payload: ProfileUpdateInput) => void;
  onMessageUser: (userId: string) => void;
  onCreatePost: (input: CreatePostInput) => boolean;
  onLikePost: (postId: string) => void;
  onSharePost: (postId: string) => void;
  onEditPost: (postId: string, body: string) => void;
  onDeletePost: (postId: string) => void;
  onAddComment: (postId: string, body: string) => void;
  onDeleteComment: (commentId: string) => void;
  onOpenProfile: (userId: string) => void;
  onOpenImage: (url: string, alt: string) => void;
}

export function ProfileView({
  profileUser,
  currentUser,
  isOnline,
  posts,
  commentsByPost,
  token,
  onUpdateProfile,
  onMessageUser,
  onCreatePost,
  onLikePost,
  onSharePost,
  onEditPost,
  onDeletePost,
  onAddComment,
  onDeleteComment,
  onOpenProfile,
  onOpenImage,
}: ProfileViewProps) {
  const isMe = profileUser.id === currentUser.id;
  const [tab, setTab] = useState<'posts' | 'about' | 'photos'>('posts');
  const [showEditModal, setShowEditModal] = useState(false);
  const [name, setName] = useState(profileUser.name);
  const [phone, setPhone] = useState(profileUser.phone);
  const [bio, setBio] = useState(profileUser.bio);
  const [location, setLocation] = useState(profileUser.location);
  const [avatarColor, setAvatarColor] = useState(profileUser.avatarColor);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const userPosts = posts.filter((p) => p.authorId === profileUser.id);
  const photoPosts = userPosts.filter((p) => Boolean(p.imageUrl));

  const openEditModal = () => {
    setName(profileUser.name);
    setPhone(profileUser.phone);
    setBio(profileUser.bio);
    setLocation(profileUser.location);
    setAvatarColor(profileUser.avatarColor);
    setUploadError('');
    setShowEditModal(true);
  };

  const handleUploadCover = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const uploaded = await uploadImageFile(file, token);
      onUpdateProfile({ coverUrl: uploaded.url });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Cover upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleUploadAvatar = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const uploaded = await uploadImageFile(file, token);
      onUpdateProfile({ avatarUrl: uploaded.url });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateProfile({
      name: name.trim(),
      phone: phone.trim(),
      bio: bio.trim(),
      location: location.trim(),
      avatarColor,
    });
    setShowEditModal(false);
  };

  const joinedLabel = new Date(profileUser.createdAt).toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="min-h-[calc(100vh-56px)] pb-12">
      {/* White Header Section (Cover + Overlapping Avatar + Tabs) */}
      <div className="bg-white shadow-[0_1px_2px_rgba(0,0,0,0.1)]">
        <div className="mx-auto max-w-[1095px]">
          {/* Wide Cover Photo */}
          <div className="relative h-[180px] sm:h-[310px] lg:h-[360px] w-full overflow-hidden sm:rounded-b-[8px] bg-gradient-to-br from-[#1877f2] via-[#1b5ec2] to-[#0d3b80]">
            {profileUser.coverUrl && (
              <img
                src={profileUser.coverUrl}
                alt={`${profileUser.name} cover`}
                referrerPolicy="no-referrer"
                onClick={() => onOpenImage(profileUser.coverUrl!, `${profileUser.name} cover`)}
                className="h-full w-full object-cover cursor-pointer"
              />
            )}
            {isMe && (
              <>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadCover}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => coverInputRef.current?.click()}
                  className="absolute bottom-3 right-3 sm:bottom-4 sm:right-6 inline-flex items-center gap-2 rounded-[6px] bg-white px-3 py-2 text-[14px] font-semibold text-[#050505] shadow hover:bg-[#f0f2f5] cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {uploading ? 'Uploading...' : 'Edit cover photo'}
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Avatar + Name + Action buttons */}
          <div className="px-4 sm:px-8 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-[68px] sm:-mt-[34px]">
              <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 text-center sm:text-left">
                <div className="relative shrink-0">
                  <Avatar
                    name={profileUser.name}
                    src={profileUser.avatarUrl}
                    color={profileUser.avatarColor}
                    size="profile"
                    ring
                  />
                  {isMe && (
                    <>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleUploadAvatar}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => avatarInputRef.current?.click()}
                        className="absolute bottom-2 right-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e4e6eb] text-[#050505] ring-2 ring-white hover:bg-[#d8dadf] cursor-pointer"
                        title="Update profile picture"
                        aria-label="Update profile picture"
                      >
                        <Camera className="h-5 w-5" />
                      </button>
                    </>
                  )}
                </div>

                <div className="sm:pb-2">
                  <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-[#050505]">
                    {profileUser.name}
                  </h1>
                  <p className="mt-0.5 text-[15px] text-[#65676b]">
                    {isOnline ? 'Active now' : `Joined ${joinedLabel}`} · {userPosts.length}{' '}
                    {userPosts.length === 1 ? 'post' : 'posts'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-center sm:justify-end gap-2 sm:pb-3">
                {isMe ? (
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4e6eb] px-4 py-2 text-[15px] font-semibold text-[#050505] hover:bg-[#d8dadf] transition-colors cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>Edit profile</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onMessageUser(profileUser.id)}
                    className="inline-flex items-center gap-2 rounded-[6px] bg-[#1877f2] px-4 py-2 text-[15px] font-semibold text-white hover:bg-[#166fe5] transition-colors cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Message</span>
                  </button>
                )}
              </div>
            </div>

            {uploadError && (
              <p className="mt-2 text-[13px] text-[#dc2626]">{uploadError}</p>
            )}

            {/* Profile Tabs */}
            <div className="mt-4 flex items-center gap-1 border-t border-[#e4e6eb] pt-1">
              {(['posts', 'about', 'photos'] as const).map((t) => {
                const active = tab === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`relative px-4 py-3 text-[15px] font-semibold capitalize rounded-[6px] transition-colors cursor-pointer ${
                      active
                        ? 'text-[#1877f2]'
                        : 'text-[#65676b] hover:bg-[#f0f2f5]'
                    }`}
                  >
                    {t}
                    {active && (
                      <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#1877f2]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto mt-4 max-w-[1095px] px-2 sm:px-8">
        {tab === 'posts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Intro Card */}
            <div className="lg:col-span-5 fb-card p-4 space-y-3">
              <h2 className="text-[20px] font-bold text-[#050505]">Intro</h2>
              {profileUser.bio ? (
                <p className="text-center text-[15px] text-[#050505] leading-snug">
                  {profileUser.bio}
                </p>
              ) : (
                <p className="text-center text-[14px] text-[#65676b]">
                  No bio added yet.
                </p>
              )}
              {isMe && (
                <button
                  type="button"
                  onClick={openEditModal}
                  className="w-full rounded-[6px] bg-[#e4e6eb] py-2 text-[14px] font-semibold text-[#050505] hover:bg-[#d8dadf] cursor-pointer"
                >
                  Edit bio
                </button>
              )}
              <div className="space-y-2.5 pt-2 border-t border-[#e4e6eb] text-[15px] text-[#050505]">
                {profileUser.phone && (
                  <div className="flex items-center gap-2.5">
                    <Phone className="h-5 w-5 text-[#65676b] shrink-0" />
                    <span className="tabular-nums">{profileUser.phone}</span>
                  </div>
                )}
                {profileUser.location && (
                  <div className="flex items-center gap-2.5">
                    <MapPin className="h-5 w-5 text-[#65676b] shrink-0" />
                    <span>Lives in <strong>{profileUser.location}</strong></span>
                  </div>
                )}
              </div>
            </div>

            {/* Right Feed */}
            <div className="lg:col-span-7 space-y-4">
              {isMe && (
                <PostComposer
                  user={currentUser}
                  token={token}
                  onCreatePost={onCreatePost}
                />
              )}
              {userPosts.length === 0 ? (
                <div className="fb-card p-8 text-center">
                  <h3 className="text-[18px] font-bold text-[#050505]">No posts yet</h3>
                  <p className="mt-1 text-[14px] text-[#65676b]">
                    {isMe
                      ? 'Share your first update with friends on Youth Chat.'
                      : `${profileUser.name} hasn't posted yet.`}
                  </p>
                </div>
              ) : (
                userPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    comments={commentsByPost[post.id] || []}
                    currentUser={currentUser}
                    onLike={onLikePost}
                    onShare={onSharePost}
                    onEdit={onEditPost}
                    onDelete={onDeletePost}
                    onAddComment={onAddComment}
                    onDeleteComment={onDeleteComment}
                    onOpenProfile={onOpenProfile}
                    onOpenImage={onOpenImage}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'about' && (
          <div className="fb-card p-6 space-y-4 max-w-2xl">
            <h2 className="text-[20px] font-bold text-[#050505]">About {profileUser.name}</h2>
            <dl className="divide-y divide-[#e4e6eb] text-[15px]">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#65676b]">Bio</dt>
                <dd className="text-[#050505] text-right">{profileUser.bio || 'Not added'}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#65676b]">Phone number</dt>
                <dd className="text-[#050505] tabular-nums">{profileUser.phone || 'Not added'}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#65676b]">Email</dt>
                <dd className="text-[#050505]">{profileUser.email || 'Not added'}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#65676b]">City</dt>
                <dd className="text-[#050505]">{profileUser.location || 'Not added'}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#65676b]">Joined Youth Chat</dt>
                <dd className="text-[#050505]">{joinedLabel}</dd>
              </div>
            </dl>
          </div>
        )}

        {tab === 'photos' && (
          <div className="fb-card p-4">
            <h2 className="text-[20px] font-bold text-[#050505] mb-3">Photos</h2>
            {photoPosts.length === 0 ? (
              <p className="py-8 text-center text-[15px] text-[#65676b]">
                No photos shared yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {photoPosts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenImage(p.imageUrl!, `${p.authorName}'s photo`)}
                    className="aspect-square overflow-hidden rounded-[8px] bg-[#e4e6eb] cursor-pointer"
                  >
                    <img
                      src={p.imageUrl!}
                      alt="Uploaded photo"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover hover:opacity-90 transition-opacity"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-white/75 p-4"
          onClick={() => setShowEditModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[500px] rounded-[8px] bg-white fb-login-card-shadow overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex h-[60px] items-center justify-center border-b border-[#e4e6eb] px-4">
              <h2 className="text-[20px] font-bold text-[#050505]">Edit profile</h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="absolute right-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e4e6eb] text-[#606770] hover:bg-[#d8dadf]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-4 space-y-3.5">
              <div>
                <label className="block text-[13px] font-semibold text-[#65676b] mb-1">
                  Full name
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-[6px] border border-[#ced0d4] px-3 py-2 text-[15px] focus:border-[#1877f2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#65676b] mb-1">
                  Phone number
                </label>
                <input
                  type="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 77 123 4567"
                  className="w-full rounded-[6px] border border-[#ced0d4] px-3 py-2 text-[15px] focus:border-[#1877f2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#65676b] mb-1">
                  Bio
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Describe yourself..."
                  className="w-full rounded-[6px] border border-[#ced0d4] px-3 py-2 text-[15px] focus:border-[#1877f2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#65676b] mb-1">
                  City
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Colombo"
                  className="w-full rounded-[6px] border border-[#ced0d4] px-3 py-2 text-[15px] focus:border-[#1877f2] focus:outline-none"
                />
              </div>
              <div>
                <span className="block text-[13px] font-semibold text-[#65676b] mb-1.5">
                  Avatar color (when no photo is set)
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAvatarColor(c)}
                      style={{ backgroundColor: c }}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-white cursor-pointer ${
                        avatarColor === c ? 'ring-2 ring-offset-2 ring-[#1877f2]' : ''
                      }`}
                      aria-label={`Color ${c}`}
                    >
                      {avatarColor === c && <Check className="h-4 w-4" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#e4e6eb]">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="rounded-[6px] bg-[#e4e6eb] px-4 py-2 text-[14px] font-semibold text-[#050505]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-[6px] bg-[#1877f2] px-5 py-2 text-[14px] font-semibold text-white hover:bg-[#166fe5]"
                >
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
