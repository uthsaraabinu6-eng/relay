import { useRef, useState, type FormEvent } from 'react';
import {
  Globe,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Send,
  Share2,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react';
import type { SocialComment, SocialPost, YouthUser } from '../types';
import { formatRelativeTime } from '../lib/format';
import { Avatar } from './Avatar';

interface PostCardProps {
  post: SocialPost;
  comments: SocialComment[];
  currentUser: YouthUser;
  onLike: (postId: string) => void;
  onShare: (postId: string) => void;
  onEdit: (postId: string, body: string) => void;
  onDelete: (postId: string) => void;
  onAddComment: (postId: string, body: string) => void;
  onDeleteComment: (commentId: string) => void;
  onOpenProfile: (userId: string) => void;
  onOpenImage: (url: string, alt: string) => void;
}

export function PostCard({
  post,
  comments,
  currentUser,
  onLike,
  onShare,
  onEdit,
  onDelete,
  onAddComment,
  onDeleteComment,
  onOpenProfile,
  onOpenImage,
}: PostCardProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(post.body);
  const [showComments, setShowComments] = useState(comments.length > 0);
  const [commentText, setCommentText] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const isLiked = post.likedBy.includes(currentUser.id);
  const isOwner = post.authorId === currentUser.id;

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editBody.trim()) return;
    onEdit(post.id, editBody.trim());
    setEditing(false);
  };

  const handleCommentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = commentText.trim();
    if (!cleaned) return;
    onAddComment(post.id, cleaned);
    setCommentText('');
    setShowComments(true);
  };

  const handleFocusComment = () => {
    setShowComments(true);
    window.setTimeout(() => commentInputRef.current?.focus(), 30);
  };

  return (
    <article id={`post-${post.id}`} className="fb-card overflow-visible">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onOpenProfile(post.authorId)}
            className="shrink-0 cursor-pointer"
          >
            <Avatar
              name={post.authorName}
              src={post.authorAvatarUrl}
              color={post.authorColor}
              size="md"
            />
          </button>
          <div className="min-w-0">
            <div className="text-[15px] leading-snug text-[#050505]">
              <button
                type="button"
                onClick={() => onOpenProfile(post.authorId)}
                className="font-semibold hover:underline cursor-pointer"
              >
                {post.authorName}
              </button>
              {post.feeling && (
                <span className="font-normal text-[#65676b]"> is feeling {post.feeling}</span>
              )}
              {post.category === 'marketplace' && post.price && (
                <span className="font-semibold text-[#1877f2]"> · {post.price}</span>
              )}
            </div>
            <div className="flex items-center gap-1 text-[13px] text-[#65676b]">
              <span>{formatRelativeTime(post.createdAt)}</span>
              <span aria-hidden="true">·</span>
              {post.privacy === 'friends' ? (
                <Users className="h-3.5 w-3.5" aria-label="Friends" />
              ) : (
                <Globe className="h-3.5 w-3.5" aria-label="Public" />
              )}
              {post.updatedAt && <span>· Edited</span>}
            </div>
          </div>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowMenu((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#65676b] hover:bg-[#f0f2f5] transition-colors cursor-pointer"
            aria-label="Post options"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
          {showMenu && (
            <div className="absolute right-0 top-10 z-20 w-44 rounded-[8px] bg-white p-1.5 fb-login-card-shadow">
              <button
                type="button"
                onClick={() => {
                  onShare(post.id);
                  setShowMenu(false);
                }}
                className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[14px] font-medium text-[#050505] hover:bg-[#f0f2f5]"
              >
                <Share2 className="h-4 w-4" /> Copy link
              </button>
              {isOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditBody(post.body);
                      setEditing(true);
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[14px] font-medium text-[#050505] hover:bg-[#f0f2f5]"
                  >
                    <Pencil className="h-4 w-4" /> Edit post
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(post.id);
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[14px] font-medium text-[#dc2626] hover:bg-[#fef2f2]"
                  >
                    <Trash2 className="h-4 w-4" /> Delete post
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Body text */}
      {editing ? (
        <form onSubmit={handleSaveEdit} className="px-4 pb-3 space-y-2">
          <textarea
            rows={3}
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            className="w-full rounded-[6px] border border-[#ced0d4] p-2.5 text-[15px] focus:border-[#1877f2] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-[6px] bg-[#e4e6eb] px-3 py-1.5 text-[13px] font-semibold text-[#050505]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-[6px] bg-[#1877f2] px-3 py-1.5 text-[13px] font-semibold text-white"
            >
              Save
            </button>
          </div>
        </form>
      ) : (
        post.body && (
          <p className="whitespace-pre-wrap break-words px-4 pb-2.5 text-[15px] leading-[1.4] text-[#050505]">
            {post.body}
          </p>
        )
      )}

      {/* Full-width photo */}
      {post.imageUrl && !imgFailed && (
        <button
          type="button"
          onClick={() => onOpenImage(post.imageUrl!, `${post.authorName}'s photo`)}
          className="block w-full bg-black/5 cursor-pointer"
        >
          <img
            src={post.imageUrl}
            alt={`${post.authorName}'s post`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full max-h-[560px] object-cover"
          />
        </button>
      )}

      {/* Like / comment / share counts row */}
      {(post.likedBy.length > 0 || comments.length > 0 || post.sharesCount > 0) && (
        <div className="flex items-center justify-between px-4 py-2 text-[14px] text-[#65676b]">
          <div className="flex items-center gap-1.5 tabular-nums">
            {post.likedBy.length > 0 && (
              <>
                <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#1877f2] text-white">
                  <ThumbsUp className="h-[10px] w-[10px]" fill="currentColor" />
                </span>
                <span>{post.likedBy.length}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 tabular-nums">
            {comments.length > 0 && (
              <button
                type="button"
                onClick={() => setShowComments((v) => !v)}
                className="hover:underline cursor-pointer"
              >
                {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
              </button>
            )}
            {post.sharesCount > 0 && (
              <span>
                {post.sharesCount} {post.sharesCount === 1 ? 'share' : 'shares'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Action buttons row with top & bottom hairline borders */}
      <div className="mx-4 border-t border-b border-[#ced0d4] py-1 grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => onLike(post.id)}
          className={`flex items-center justify-center gap-2 rounded-[6px] py-1.5 text-[14px] font-semibold transition-colors cursor-pointer ${
            isLiked ? 'text-[#1877f2]' : 'text-[#65676b] hover:bg-[#f0f2f5]'
          }`}
        >
          <ThumbsUp className="h-[18px] w-[18px]" fill={isLiked ? 'currentColor' : 'none'} />
          <span>Like</span>
        </button>
        <button
          type="button"
          onClick={handleFocusComment}
          className="flex items-center justify-center gap-2 rounded-[6px] py-1.5 text-[14px] font-semibold text-[#65676b] hover:bg-[#f0f2f5] transition-colors cursor-pointer"
        >
          <MessageSquare className="h-[18px] w-[18px]" />
          <span>Comment</span>
        </button>
        <button
          type="button"
          onClick={() => onShare(post.id)}
          className="flex items-center justify-center gap-2 rounded-[6px] py-1.5 text-[14px] font-semibold text-[#65676b] hover:bg-[#f0f2f5] transition-colors cursor-pointer"
        >
          <Share2 className="h-[18px] w-[18px]" />
          <span>Share</span>
        </button>
      </div>

      {/* Comments with grey rounded bubbles */}
      <div className="px-4 py-2.5 space-y-2">
        {showComments && comments.length > 0 && (
          <div className="space-y-2 pb-1">
            {comments.map((c) => (
              <div key={c.id} className="group flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => onOpenProfile(c.authorId)}
                  className="shrink-0 mt-0.5 cursor-pointer"
                >
                  <Avatar
                    name={c.authorName}
                    src={c.authorAvatarUrl}
                    color={c.authorColor}
                    size="sm"
                  />
                </button>
                <div className="min-w-0 max-w-[calc(100%-40px)]">
                  <div className="inline-block rounded-[18px] bg-[#f0f2f5] px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(c.authorId)}
                      className="block text-[13px] font-semibold text-[#050505] hover:underline leading-tight cursor-pointer"
                    >
                      {c.authorName}
                    </button>
                    <p className="mt-0.5 text-[14px] leading-snug text-[#050505] break-words">
                      {c.body}
                    </p>
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 px-3 text-[12px] text-[#65676b]">
                    <span>{formatRelativeTime(c.createdAt)}</span>
                    {c.authorId === currentUser.id && (
                      <button
                        type="button"
                        onClick={() => onDeleteComment(c.id)}
                        className="font-semibold hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
          <Avatar
            name={currentUser.name}
            src={currentUser.avatarUrl}
            color={currentUser.avatarColor}
            size="sm"
          />
          <div className="flex flex-1 items-center rounded-full bg-[#f0f2f5] pl-3.5 pr-1.5">
            <input
              ref={commentInputRef}
              type="text"
              maxLength={2000}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment..."
              className="h-9 flex-1 bg-transparent text-[14px] text-[#050505] placeholder:text-[#65676b] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#1877f2] disabled:text-[#bcc0c4] hover:bg-[#e4e6eb] transition-colors cursor-pointer"
              aria-label="Send comment"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </article>
  );
}
