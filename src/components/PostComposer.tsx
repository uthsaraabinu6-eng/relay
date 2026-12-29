import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Globe, Image, Smile, Users, Video, X } from 'lucide-react';
import type { YouthUser } from '../types';
import type { CreatePostInput } from '../hooks/useYouthChat';
import { FEELINGS, uploadImageFile } from '../lib/format';
import { Avatar } from './Avatar';

interface PostComposerProps {
  user: YouthUser;
  token: string;
  onCreatePost: (input: CreatePostInput) => boolean;
  defaultCategory?: 'feed' | 'marketplace' | 'watch';
  placeholder?: string;
}

export function PostComposer({
  user,
  token,
  onCreatePost,
  defaultCategory = 'feed',
  placeholder,
}: PostComposerProps) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [feeling, setFeeling] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState<'public' | 'friends'>('public');
  const [price, setPrice] = useState('');
  const [showFeelings, setShowFeelings] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const firstName = user.name.split(' ')[0] || user.name;
  const promptText =
    placeholder ||
    (defaultCategory === 'marketplace'
      ? 'What are you selling today?'
      : `What's on your mind, ${firstName}?`);

  const openModal = (focus: 'text' | 'photo' | 'feeling') => {
    setError('');
    setOpen(true);
    if (focus === 'feeling') setShowFeelings(true);
    else setShowFeelings(false);
    if (focus === 'photo') {
      window.setTimeout(() => fileRef.current?.click(), 80);
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const uploaded = await uploadImageFile(file, token);
      setImageUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim() && !imageUrl) {
      setError('Write something or attach a photo before posting.');
      return;
    }
    const ok = onCreatePost({
      body: body.trim(),
      imageUrl,
      feeling,
      privacy,
      category: defaultCategory,
      price: defaultCategory === 'marketplace' ? price.trim() || null : null,
    });
    if (ok) {
      setBody('');
      setImageUrl(null);
      setFeeling(null);
      setPrice('');
      setShowFeelings(false);
      setOpen(false);
    }
  };

  return (
    <>
      {/* Facebook Composer Card */}
      <div className="fb-card px-4 pt-3 pb-2.5">
        <div className="flex items-center gap-2.5">
          <Avatar name={user.name} src={user.avatarUrl} color={user.avatarColor} size="md" />
          <button
            type="button"
            onClick={() => openModal('text')}
            className="h-10 flex-1 rounded-full bg-[#f0f2f5] px-4 text-left text-[17px] text-[#65676b] hover:bg-[#e4e6eb] transition-colors cursor-pointer truncate"
          >
            {promptText}
          </button>
        </div>

        <div className="mt-3 border-t border-[#e4e6eb] pt-2 grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => openModal('text')}
            className="flex items-center justify-center gap-2 rounded-[8px] py-2 text-[14px] font-semibold text-[#65676b] hover:bg-[#f0f2f5] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Video className="h-5 w-5 text-[#f3425f]" />
            <span className="hidden sm:inline">Live video</span>
            <span className="sm:hidden">Live</span>
          </button>
          <button
            type="button"
            onClick={() => openModal('photo')}
            className="flex items-center justify-center gap-2 rounded-[8px] py-2 text-[14px] font-semibold text-[#65676b] hover:bg-[#f0f2f5] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Image className="h-5 w-5 text-[#45bd62]" />
            <span className="hidden sm:inline">Photo/video</span>
            <span className="sm:hidden">Photo</span>
          </button>
          <button
            type="button"
            onClick={() => openModal('feeling')}
            className="flex items-center justify-center gap-2 rounded-[8px] py-2 text-[14px] font-semibold text-[#65676b] hover:bg-[#f0f2f5] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Smile className="h-5 w-5 text-[#f7b928]" />
            <span className="hidden sm:inline">Feeling/activity</span>
            <span className="sm:hidden">Feeling</span>
          </button>
        </div>
      </div>

      {/* Create Post Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-white/75 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[500px] rounded-[8px] bg-white fb-login-card-shadow overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex h-[60px] items-center justify-center border-b border-[#e4e6eb] px-4">
              <h2 className="text-[20px] font-bold text-[#050505]">
                {defaultCategory === 'marketplace' ? 'Create listing' : 'Create post'}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e4e6eb] text-[#606770] hover:bg-[#d8dadf]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <Avatar name={user.name} src={user.avatarUrl} color={user.avatarColor} size="md" />
                <div>
                  <div className="text-[15px] font-semibold text-[#050505]">
                    {user.name}
                    {feeling && (
                      <span className="font-normal text-[#65676b]"> is feeling {feeling}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrivacy((p) => (p === 'public' ? 'friends' : 'public'))}
                    className="mt-0.5 inline-flex items-center gap-1 rounded-[6px] bg-[#e4e6eb] px-2 py-0.5 text-[12px] font-semibold text-[#050505] hover:bg-[#d8dadf]"
                  >
                    {privacy === 'public' ? (
                      <>
                        <Globe className="h-3 w-3" /> Public
                      </>
                    ) : (
                      <>
                        <Users className="h-3 w-3" /> Friends
                      </>
                    )}
                  </button>
                </div>
              </div>

              {defaultCategory === 'marketplace' && (
                <input
                  type="text"
                  maxLength={30}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Price (e.g. Rs. 4,500 or $25)"
                  className="w-full rounded-[6px] border border-[#ced0d4] px-3 py-2 text-[15px] focus:border-[#1877f2] focus:outline-none"
                />
              )}

              <textarea
                rows={4}
                autoFocus
                maxLength={5000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={promptText}
                className="w-full resize-none bg-white text-[18px] leading-snug text-[#050505] placeholder:text-[#65676b] focus:outline-none"
              />

              {imageUrl && (
                <div className="relative overflow-hidden rounded-[8px] border border-[#ced0d4]">
                  <img
                    src={imageUrl}
                    alt="Attachment preview"
                    referrerPolicy="no-referrer"
                    className="max-h-64 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl(null)}
                    className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#050505] shadow hover:bg-[#f0f2f5]"
                    aria-label="Remove photo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {showFeelings && (
                <div className="grid grid-cols-4 gap-1.5 rounded-[8px] border border-[#e4e6eb] p-2">
                  {FEELINGS.map((f) => {
                    const label = `${f.emoji} ${f.label}`;
                    const active = feeling === label;
                    return (
                      <button
                        key={f.label}
                        type="button"
                        onClick={() => {
                          setFeeling(active ? null : label);
                          setShowFeelings(false);
                        }}
                        className={`rounded-[6px] px-2 py-1.5 text-left text-[13px] hover:bg-[#f0f2f5] ${
                          active ? 'bg-[#e7f3ff] font-semibold text-[#1877f2]' : 'text-[#050505]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between rounded-[8px] border border-[#ced0d4] px-3 py-2">
                <span className="text-[14px] font-semibold text-[#050505]">Add to your post</span>
                <div className="flex items-center gap-1">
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
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#f0f2f5]"
                    title="Photo/video"
                    aria-label="Add photo"
                  >
                    <Image className="h-5 w-5 text-[#45bd62]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFeelings((v) => !v)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#f0f2f5]"
                    title="Feeling/activity"
                    aria-label="Choose feeling"
                  >
                    <Smile className="h-5 w-5 text-[#f7b928]" />
                  </button>
                </div>
              </div>

              {error && <p className="text-[13px] text-[#dc2626]">{error}</p>}

              <button
                type="submit"
                disabled={uploading || (!body.trim() && !imageUrl)}
                className="w-full rounded-[6px] bg-[#1877f2] py-2 text-[15px] font-semibold text-white hover:bg-[#166fe5] disabled:bg-[#e4e6eb] disabled:text-[#bcc0c4] transition-colors cursor-pointer"
              >
                {uploading ? 'Uploading photo...' : 'Post'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
