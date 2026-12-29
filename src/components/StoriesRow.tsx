import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import type { SocialStory, YouthUser } from '../types';
import { STORY_GRADIENTS, formatRelativeTime, uploadImageFile } from '../lib/format';
import { Avatar } from './Avatar';

interface StoriesRowProps {
  currentUser: YouthUser;
  stories: SocialStory[];
  token: string;
  onCreateStory: (payload: { text: string; imageUrl?: string | null; bgGradient: string }) => boolean;
  onDeleteStory: (storyId: string) => void;
}

export function StoriesRow({
  currentUser,
  stories,
  token,
  onCreateStory,
  onDeleteStory,
}: StoriesRowProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [viewing, setViewing] = useState<SocialStory | null>(null);
  const [text, setText] = useState('');
  const [bgGradient, setBgGradient] = useState<string>(STORY_GRADIENTS[0]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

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
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !imageUrl) {
      setError('Write a short message or upload a photo.');
      return;
    }
    const ok = onCreateStory({ text: text.trim(), imageUrl, bgGradient });
    if (ok) {
      setText('');
      setImageUrl(null);
      setShowCreate(false);
      setError('');
    }
  };

  return (
    <>
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {/* Create Story Card */}
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="group relative flex h-[200px] w-[112px] shrink-0 flex-col overflow-hidden rounded-[12px] bg-white fb-card text-center cursor-pointer"
        >
          <div className="relative h-[142px] w-full overflow-hidden bg-[#e4e6eb]">
            {currentUser.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
            ) : (
              <div
                style={{ backgroundColor: currentUser.avatarColor }}
                className="flex h-full w-full items-center justify-center text-3xl font-bold text-white transition-transform duration-200 group-hover:scale-105"
              >
                {currentUser.name.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="relative flex flex-1 items-end justify-center pb-2.5 px-1">
            <span className="absolute -top-5 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1877f2] text-white ring-4 ring-white">
              <Plus className="h-5 w-5" strokeWidth={2.8} />
            </span>
            <span className="text-[12px] font-semibold text-[#050505] leading-tight">
              Create story
            </span>
          </div>
        </button>

        {/* Active Stories */}
        {stories.map((story) => (
          <button
            key={story.id}
            type="button"
            onClick={() => setViewing(story)}
            className="group relative h-[200px] w-[112px] shrink-0 overflow-hidden rounded-[12px] fb-card text-left cursor-pointer"
            style={!story.imageUrl ? { background: story.bgGradient } : undefined}
          >
            {story.imageUrl && (
              <img
                src={story.imageUrl}
                alt={story.authorName}
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/25" />

            <div className="absolute left-2.5 top-2.5 rounded-full p-[2px] ring-[3px] ring-[#1877f2]">
              <Avatar
                name={story.authorName}
                src={story.authorAvatarUrl}
                color={story.authorColor}
                size="sm"
              />
            </div>

            {!story.imageUrl && story.text && (
              <p className="absolute inset-x-2 top-16 line-clamp-4 text-[12px] font-semibold text-white leading-snug">
                {story.text}
              </p>
            )}

            <span className="absolute inset-x-2.5 bottom-2.5 truncate text-[12px] font-semibold text-white">
              {story.authorName}
            </span>
          </button>
        ))}
      </div>

      {/* Create Story Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowCreate(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[440px] rounded-[8px] bg-white fb-login-card-shadow overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e6eb] px-4 py-3">
              <h2 className="text-[20px] font-bold text-[#050505]">Create story</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e4e6eb] text-[#606770] hover:bg-[#d8dadf]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div
                className="relative flex h-64 w-full items-center justify-center overflow-hidden rounded-[12px] p-5 text-center"
                style={{ background: bgGradient }}
              >
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Story preview"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                {imageUrl && <div className="absolute inset-0 bg-black/30" />}
                <textarea
                  rows={3}
                  maxLength={280}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Share a thought..."
                  className="relative z-10 w-full resize-none bg-transparent text-center text-[22px] font-bold text-white placeholder:text-white/75 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {STORY_GRADIENTS.map((grad) => (
                    <button
                      key={grad}
                      type="button"
                      onClick={() => {
                        setBgGradient(grad);
                        setImageUrl(null);
                      }}
                      style={{ background: grad }}
                      className={`h-7 w-7 rounded-full cursor-pointer ${
                        bgGradient === grad && !imageUrl ? 'ring-2 ring-offset-2 ring-[#1877f2]' : ''
                      }`}
                      aria-label="Choose story background"
                    />
                  ))}
                </div>

                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#e4e6eb] px-3 py-1.5 text-[13px] font-semibold text-[#050505] hover:bg-[#d8dadf]"
                  >
                    <ImagePlus className="h-4 w-4 text-[#45bd62]" />
                    <span>{uploading ? 'Uploading...' : 'Photo'}</span>
                  </button>
                </div>
              </div>

              {error && <p className="text-[13px] text-[#dc2626]">{error}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-[6px] bg-[#e4e6eb] px-4 py-2 text-[14px] font-semibold text-[#050505] hover:bg-[#d8dadf]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="rounded-[6px] bg-[#1877f2] px-5 py-2 text-[14px] font-semibold text-white hover:bg-[#166fe5] disabled:opacity-60"
                >
                  Share to story
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Story Viewer */}
      {viewing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setViewing(null)}
        >
          <div
            className="relative flex h-[min(82vh,640px)] w-full max-w-[380px] flex-col justify-between overflow-hidden rounded-[12px]"
            style={!viewing.imageUrl ? { background: viewing.bgGradient } : undefined}
            onClick={(e) => e.stopPropagation()}
          >
            {viewing.imageUrl && (
              <img
                src={viewing.imageUrl}
                alt={viewing.authorName}
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/70" />

            <div className="relative z-10 flex items-center justify-between p-4">
              <div className="flex items-center gap-2.5">
                <Avatar
                  name={viewing.authorName}
                  src={viewing.authorAvatarUrl}
                  color={viewing.authorColor}
                  size="md"
                />
                <div>
                  <div className="text-[14px] font-semibold text-white">{viewing.authorName}</div>
                  <div className="text-[12px] text-white/80">
                    {formatRelativeTime(viewing.createdAt)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {viewing.authorId === currentUser.id && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteStory(viewing.id);
                      setViewing(null);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60"
                    aria-label="Delete story"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewing(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60"
                  aria-label="Close story"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {viewing.text && (
              <div className="relative z-10 p-6 text-center">
                <p className="text-[22px] font-bold leading-snug text-white drop-shadow">
                  {viewing.text}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
