import React, { useEffect, useMemo, useState } from 'react';
import { Check, MessageSquare, Pencil, Plus, Send, Trash2, Vote } from 'lucide-react';
import type { ForumCategory, ForumPost, ForumReply, ForumStatus, Poll } from '../types';
import { formatDateTimeID } from '../utils/format';

interface ForumVotingViewProps {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isSignedIn: boolean;
  onRequireLogin: () => void;
  forumPosts: ForumPost[];
  repliesByPost: Record<string, ForumReply[]>;
  polls: Poll[];
  userVotes: Record<string, string>;
  onExpandedPostChange: (postId: string | null) => void;
  onCreatePost: (data: {
    category: ForumCategory;
    title: string;
    content: string;
  }) => Promise<boolean>;
  onEditPost: (
    postId: string,
    data: {
      category: ForumCategory;
      title: string;
      content: string;
      status: ForumStatus;
    },
  ) => Promise<boolean>;
  onDeletePost: (postId: string) => Promise<void>;
  onCreateReply: (postId: string, content: string) => Promise<boolean>;
  onEditReply: (postId: string, replyId: string, content: string) => Promise<boolean>;
  onDeleteReply: (postId: string, replyId: string) => Promise<void>;
  onUpdatePostStatus: (postId: string, status: ForumStatus) => Promise<void>;
  onPromotePostToPoll: (post: ForumPost) => Promise<void>;
  onCreatePoll: (data: {
    question: string;
    description: string;
    options: string[];
    deadline: string;
  }) => Promise<boolean>;
  onEditPoll: (
    pollId: string,
    data: {
      question: string;
      description: string;
      deadline: string;
      status: 'aktif' | 'ditutup';
    },
  ) => Promise<boolean>;
  onDeletePoll: (pollId: string) => Promise<void>;
  onCastVote: (poll: Poll, optionId: string) => Promise<void>;
  onTogglePollStatus: (pollId: string, nextStatus: 'aktif' | 'ditutup') => Promise<void>;
}

const FORUM_CAT_LABEL: Record<ForumCategory, string> = {
  tanya_pengurus: 'Tanya Pengurus RT',
  usulan: 'Usulan Warga',
  diskusi_umum: 'Diskusi Umum',
  keamanan: 'Keamanan & Ketertiban',
};

export const ForumVotingView: React.FC<ForumVotingViewProps> = ({
  isAdmin,
  isSuperAdmin,
  isSignedIn,
  onRequireLogin,
  forumPosts,
  repliesByPost,
  polls,
  userVotes,
  onExpandedPostChange,
  onCreatePost,
  onEditPost,
  onDeletePost,
  onCreateReply,
  onEditReply,
  onDeleteReply,
  onUpdatePostStatus,
  onPromotePostToPoll,
  onCreatePoll,
  onEditPoll,
  onDeletePoll,
  onCastVote,
  onTogglePollStatus,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | ForumCategory>('all');
  const [showPostForm, setShowPostForm] = useState(false);
  const [postCat, setPostCat] = useState<ForumCategory>('tanya_pengurus');
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editPostCat, setEditPostCat] = useState<ForumCategory>('tanya_pengurus');
  const [editPostTitle, setEditPostTitle] = useState('');
  const [editPostContent, setEditPostContent] = useState('');
  const [editPostStatus, setEditPostStatus] = useState<ForumStatus>('terbuka');

  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editReplyContent, setEditReplyContent] = useState('');

  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollDesc, setPollDesc] = useState('');
  const [pollOptionsText, setPollOptionsText] = useState('Setuju\nPerlu Diskusi Ulang\nTidak Setuju');
  const [pollDeadline, setPollDeadline] = useState('31 Des 2026');

  const [editingPollId, setEditingPollId] = useState<string | null>(null);
  const [editPollQ, setEditPollQ] = useState('');
  const [editPollDesc, setEditPollDesc] = useState('');
  const [editPollDeadline, setEditPollDeadline] = useState('');
  const [editPollStatus, setEditPollStatus] = useState<'aktif' | 'ditutup'>('aktif');

  const [busyPost, setBusyPost] = useState(false);
  const [busyPostActionId, setBusyPostActionId] = useState<string | null>(null);
  const [busyReplyPostId, setBusyReplyPostId] = useState<string | null>(null);
  const [busyReplyActionId, setBusyReplyActionId] = useState<string | null>(null);
  const [busyPoll, setBusyPoll] = useState(false);
  const [busyPollActionId, setBusyPollActionId] = useState<string | null>(null);
  const [busyVotePollId, setBusyVotePollId] = useState<string | null>(null);
  const [postFormError, setPostFormError] = useState('');
  const [editPostError, setEditPostError] = useState('');
  const [pollFormError, setPollFormError] = useState('');
  const [editPollError, setEditPollError] = useState('');

  useEffect(() => {
    if (expandedPostId && !forumPosts.some((p) => p.id === expandedPostId)) {
      setExpandedPostId(null);
      onExpandedPostChange(null);
    }
    if (editingPostId && !forumPosts.some((p) => p.id === editingPostId)) {
      setEditingPostId(null);
      setEditPostError('');
    }
  }, [forumPosts, expandedPostId, editingPostId, onExpandedPostChange]);

  useEffect(() => {
    if (editingPollId && !polls.some((p) => p.id === editingPollId)) {
      setEditingPollId(null);
      setEditPollError('');
    }
  }, [polls, editingPollId]);

  const filteredPosts = useMemo(
    () => forumPosts.filter((p) => catFilter === 'all' || p.category === catFilter),
    [forumPosts, catFilter],
  );

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    if (busyPost) return;
    if (postTitle.trim().length < 3 || postContent.trim().length < 5) {
      setPostFormError('Judul minimal 3 karakter dan isi diskusi minimal 5 karakter.');
      return;
    }
    setPostFormError('');
    setBusyPost(true);
    try {
      const ok = await onCreatePost({
        category: postCat,
        title: postTitle.trim(),
        content: postContent.trim(),
      });
      if (ok) {
        setPostTitle('');
        setPostContent('');
        setShowPostForm(false);
      }
    } finally {
      setBusyPost(false);
    }
  };

  const handleToggleThread = (postId: string) => {
    const next = expandedPostId === postId ? null : postId;
    setExpandedPostId(next);
    onExpandedPostChange(next);
  };

  const handleSendReply = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    if (replyDraft.trim().length < 2 || busyReplyPostId) return;
    setBusyReplyPostId(postId);
    try {
      const ok = await onCreateReply(postId, replyDraft.trim());
      if (ok) setReplyDraft('');
    } finally {
      setBusyReplyPostId(null);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyPoll) return;
    if (pollQuestion.trim().length < 5) {
      setPollFormError('Pertanyaan voting minimal 5 karakter.');
      return;
    }
    const lines = pollOptionsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (lines.length < 2) {
      setPollFormError('Masukkan minimal 2 pilihan jawaban (1 pilihan per baris).');
      return;
    }
    setPollFormError('');
    setBusyPoll(true);
    try {
      const ok = await onCreatePoll({
        question: pollQuestion.trim(),
        description: pollDesc.trim(),
        options: lines,
        deadline: pollDeadline.trim().slice(0, 40),
      });
      if (ok) {
        setPollQuestion('');
        setPollDesc('');
        setShowPollForm(false);
      }
    } finally {
      setBusyPoll(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6">
        <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
          Forum Diskusi &amp; Voting Keputusan Warga
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Tanya jawab langsung antara warga dan pengurus RT 32 dengan pembaruan balasan serta hasil voting secara real-time.
        </p>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Forum Diskusi & Tanya Jawab */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                Forum Diskusi &amp; Tanya Pengurus
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {filteredPosts.length} topik musyawarah tersedia
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  onRequireLogin();
                  return;
                }
                setShowPostForm((v) => !v);
              }}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] whitespace-nowrap shrink-0 leading-none"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Mulai Topik</span>
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto">
            {(
              [
                ['all', 'Semua'],
                ['tanya_pengurus', 'Tanya Pengurus'],
                ['usulan', 'Usulan'],
                ['keamanan', 'Keamanan'],
                ['diskusi_umum', 'Umum'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCatFilter(k)}
                className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 leading-none ${
                  catFilter === k
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {showPostForm && (
            <form
              onSubmit={handleCreatePost}
              className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={postCat}
                  onChange={(e) => setPostCat(e.target.value as ForumCategory)}
                  className="h-9 px-3 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  {Object.entries(FORUM_CAT_LABEL).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="Judul pertanyaan atau usulan..."
                  className="sm:col-span-2 h-9 px-3 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={2000}
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder="Tuliskan pertanyaan atau ide Anda untuk warga dan pengurus RT..."
                className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              {postFormError && <p className="text-xs text-red-600 dark:text-red-400">{postFormError}</p>}
              <button
                type="submit"
                disabled={busyPost}
                className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 leading-none"
              >
                {busyPost ? 'Menerbitkan...' : 'Terbitkan Topik Diskusi'}
              </button>
            </form>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredPosts.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Belum ada topik diskusi {catFilter === 'all' ? 'warga' : 'pada kategori ini'}.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Klik tombol &quot;Mulai Topik&quot; di atas untuk membuka musyawarah atau pertanyaan baru.
                </p>
              </div>
            ) : (
              filteredPosts.map((post) => {
              const replies = repliesByPost[post.id] || [];
              const isExpanded = expandedPostId === post.id;
              return (
                <article key={post.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                  <div className="flex items-start justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        {FORUM_CAT_LABEL[post.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{post.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num whitespace-nowrap">{formatDateTimeID(post.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-medium uppercase text-[11px] whitespace-nowrap">{post.status}</span>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingPostId === post.id) {
                                setEditingPostId(null);
                                setEditPostError('');
                              } else {
                                setEditingPostId(post.id);
                                setEditPostCat(post.category);
                                setEditPostTitle(post.title);
                                setEditPostContent(post.content);
                                setEditPostStatus(post.status);
                                setEditPostError('');
                              }
                            }}
                            title="Edit Topik"
                            className="p-1 rounded text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyPostActionId === post.id}
                            onClick={async () => {
                              if (busyPostActionId) return;
                              setBusyPostActionId(post.id);
                              try {
                                await onDeletePost(post.id);
                              } finally {
                                setBusyPostActionId(null);
                              }
                            }}
                            title="Hapus Topik"
                            className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {editingPostId === post.id ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (busyPostActionId) return;
                        if (editPostTitle.trim().length < 3 || editPostContent.trim().length < 5) {
                          setEditPostError('Judul minimal 3 karakter dan isi minimal 5 karakter.');
                          return;
                        }
                        setEditPostError('');
                        setBusyPostActionId(post.id);
                        try {
                          const ok = await onEditPost(post.id, {
                            category: editPostCat,
                            title: editPostTitle.trim(),
                            content: editPostContent.trim(),
                            status: editPostStatus,
                          });
                          if (ok) setEditingPostId(null);
                        } finally {
                          setBusyPostActionId(null);
                        }
                      }}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={editPostCat}
                          onChange={(e) => setEditPostCat(e.target.value as ForumCategory)}
                          className="h-8 px-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        >
                          {Object.entries(FORUM_CAT_LABEL).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                        <select
                          value={editPostStatus}
                          onChange={(e) => setEditPostStatus(e.target.value as ForumStatus)}
                          className="h-8 px-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        >
                          <option value="terbuka">Terbuka</option>
                          <option value="terjawab">Terjawab</option>
                          <option value="ditutup">Ditutup</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={160}
                        value={editPostTitle}
                        onChange={(e) => setEditPostTitle(e.target.value)}
                        className="w-full px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      <textarea
                        rows={3}
                        required
                        minLength={5}
                        maxLength={2000}
                        value={editPostContent}
                        onChange={(e) => setEditPostContent(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      {editPostError && <p className="text-xs text-red-600 dark:text-red-400">{editPostError}</p>}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPostId(null);
                            setEditPostError('');
                          }}
                          className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={busyPostActionId === post.id}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white disabled:opacity-60"
                        >
                          {busyPostActionId === post.id ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                        {post.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {post.content}
                      </p>
                    </>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleToggleThread(post.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {isExpanded ? 'Tutup Balasan' : `Lihat & Balas (${post.replyCount})`}
                    </button>

                    {isAdmin && (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={busyPostActionId === post.id}
                          onClick={async () => {
                            if (busyPostActionId) return;
                            setBusyPostActionId(post.id);
                            try {
                              await onPromotePostToPoll(post);
                            } finally {
                              setBusyPostActionId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline disabled:opacity-50"
                        >
                          <Vote className="w-3.5 h-3.5" />
                          Angkat Jadi Voting
                        </button>
                        {post.status !== 'ditutup' && post.status !== 'terjawab' && (
                          <button
                            type="button"
                            disabled={busyPostActionId === post.id}
                            onClick={async () => {
                              if (busyPostActionId) return;
                              setBusyPostActionId(post.id);
                              try {
                                await onUpdatePostStatus(post.id, 'terjawab');
                              } finally {
                                setBusyPostActionId(null);
                              }
                            }}
                            className="text-xs text-slate-600 dark:text-slate-300 hover:text-emerald-700 disabled:opacity-50"
                          >
                            Tandai Terjawab
                          </button>
                        )}
                        {post.status !== 'ditutup' && (
                          <button
                            type="button"
                            disabled={busyPostActionId === post.id}
                            onClick={async () => {
                              if (busyPostActionId) return;
                              setBusyPostActionId(post.id);
                              try {
                                await onUpdatePostStatus(post.id, 'ditutup');
                              } finally {
                                setBusyPostActionId(null);
                              }
                            }}
                            className="text-xs text-slate-500 hover:text-red-600 disabled:opacity-50"
                          >
                            Tutup
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="mt-3 pl-4 border-l border-slate-200 dark:border-slate-800 space-y-3">
                      {replies.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Belum ada balasan. Jadilah yang pertama menanggapi.
                        </p>
                      ) : (
                        replies.map((r) => (
                          <div key={r.id} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <div>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {r.authorName}
                                </span>
                                {r.authorRole === 'pengurus' && (
                                  <span className="text-emerald-700 dark:text-emerald-400"> · Pengurus RT</span>
                                )}
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono-num">{formatDateTimeID(r.createdAt)}</span>
                              </div>
                              {isAdmin && (
                                <div className="flex items-center gap-1 shrink-0">
                                  {isSuperAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingReplyId(r.id);
                                        setEditReplyContent(r.content);
                                      }}
                                      title="Edit Balasan"
                                      className="p-1 text-slate-400 hover:text-emerald-700"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busyReplyActionId === r.id}
                                    onClick={async () => {
                                      if (busyReplyActionId) return;
                                      setBusyReplyActionId(r.id);
                                      try {
                                        await onDeleteReply(post.id, r.id);
                                      } finally {
                                        setBusyReplyActionId(null);
                                      }
                                    }}
                                    title="Hapus Balasan"
                                    className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-50"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {editingReplyId === r.id ? (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  if (busyReplyActionId || editReplyContent.trim().length < 2) return;
                                  setBusyReplyActionId(r.id);
                                  try {
                                    const ok = await onEditReply(post.id, r.id, editReplyContent.trim());
                                    if (ok) setEditingReplyId(null);
                                  } finally {
                                    setBusyReplyActionId(null);
                                  }
                                }}
                                className="flex gap-2"
                              >
                                <input
                                  type="text"
                                  required
                                  minLength={2}
                                  maxLength={1200}
                                  value={editReplyContent}
                                  onChange={(e) => setEditReplyContent(e.target.value)}
                                  className="flex-1 h-8 px-2.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                                />
                                <button
                                  type="submit"
                                  disabled={busyReplyActionId === r.id}
                                  className="h-8 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white disabled:opacity-60"
                                >
                                  Simpan
                                </button>
                              </form>
                            ) : (
                              <p className="text-sm text-slate-700 dark:text-slate-300">{r.content}</p>
                            )}
                          </div>
                        ))
                      )}

                      {post.status !== 'ditutup' && (
                        <form onSubmit={(e) => handleSendReply(e, post.id)} className="flex gap-2 pt-1">
                          <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={1200}
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder={isSignedIn ? 'Tulis balasan...' : 'Masuk untuk membalas...'}
                            className="flex-1 min-w-0 h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                          />
                          <button
                            type="submit"
                            disabled={busyReplyPostId === post.id}
                            className="inline-flex items-center justify-center gap-1 h-9 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 whitespace-nowrap shrink-0 leading-none"
                          >
                            <Send className="w-3 h-3 shrink-0" />
                            <span>{busyReplyPostId === post.id ? 'Mengirim...' : 'Kirim'}</span>
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </article>
              );
            })
            )}
          </div>
        </div>

        {/* Voting / Jajak Pendapat Online */}
        <div className="lg:col-span-5 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                Voting Keputusan Bersama
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                1 warga terverifikasi berhak memberikan 1 suara
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowPollForm((v) => !v)}
                className="inline-flex items-center justify-center gap-1 h-9 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] whitespace-nowrap shrink-0 leading-none"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Buat Voting</span>
              </button>
            )}
          </div>

          {isAdmin && showPollForm && (
            <form
              onSubmit={handleCreatePoll}
              className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <input
                type="text"
                required
                minLength={5}
                maxLength={200}
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Pertanyaan jajak pendapat..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <input
                type="text"
                maxLength={400}
                value={pollDesc}
                onChange={(e) => setPollDesc(e.target.value)}
                placeholder="Latar belakang / keterangan (opsional)..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <textarea
                rows={3}
                required
                value={pollOptionsText}
                onChange={(e) => setPollOptionsText(e.target.value)}
                placeholder="Tulis pilihan voting (1 pilihan per baris)"
                className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={pollDeadline}
                  onChange={(e) => setPollDeadline(e.target.value)}
                  placeholder="Batas waktu"
                  className="flex-1 min-w-0 h-9 px-3 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <button
                  type="submit"
                  disabled={busyPoll}
                  className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 whitespace-nowrap shrink-0 leading-none"
                >
                  {busyPoll ? 'Menerbitkan...' : 'Terbitkan'}
                </button>
              </div>
              {pollFormError && <p className="text-xs text-red-600 dark:text-red-400">{pollFormError}</p>}
            </form>
          )}

          <div className="space-y-5">
            {polls.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg px-4">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Belum ada voting keputusan warga saat ini.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isAdmin
                    ? 'Klik "Buat Voting" di atas jika pengurus ingin membuka jajak pendapat baru.'
                    : 'Pengurus RT akan menerbitkan voting baru saat ada keputusan bersama yang perlu disepakati.'}
                </p>
              </div>
            ) : (
              polls.map((poll) => {
              const chosenOption = userVotes[poll.id];
              const total = poll.totalVotes || 0;
              return (
                <div
                  key={poll.id}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {poll.question}
                      </h3>
                      {poll.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {poll.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0 mt-0.5">
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingPollId === poll.id) {
                                setEditingPollId(null);
                                setEditPollError('');
                              } else {
                                setEditingPollId(poll.id);
                                setEditPollQ(poll.question);
                                setEditPollDesc(poll.description || '');
                                setEditPollDeadline(poll.deadline || '');
                                setEditPollStatus(poll.status);
                                setEditPollError('');
                              }
                            }}
                            title="Edit Voting"
                            className="p-1 text-slate-400 hover:text-emerald-700"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyPollActionId === poll.id}
                            onClick={async () => {
                              if (busyPollActionId) return;
                              setBusyPollActionId(poll.id);
                              try {
                                await onDeletePoll(poll.id);
                              } finally {
                                setBusyPollActionId(null);
                              }
                            }}
                            title="Hapus Voting"
                            className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <Vote className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    </div>
                  </div>

                  {editingPollId === poll.id && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (busyPollActionId) return;
                        if (editPollQ.trim().length < 5) {
                          setEditPollError('Pertanyaan voting minimal 5 karakter.');
                          return;
                        }
                        setEditPollError('');
                        setBusyPollActionId(poll.id);
                        try {
                          const ok = await onEditPoll(poll.id, {
                            question: editPollQ.trim(),
                            description: editPollDesc.trim(),
                            deadline: editPollDeadline.trim().slice(0, 40),
                            status: editPollStatus,
                          });
                          if (ok) setEditingPollId(null);
                        } finally {
                          setBusyPollActionId(null);
                        }
                      }}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <input
                        type="text"
                        required
                        minLength={5}
                        maxLength={200}
                        value={editPollQ}
                        onChange={(e) => setEditPollQ(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      <input
                        type="text"
                        maxLength={400}
                        value={editPollDesc}
                        onChange={(e) => setEditPollDesc(e.target.value)}
                        placeholder="Deskripsi"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={40}
                          value={editPollDeadline}
                          onChange={(e) => setEditPollDeadline(e.target.value)}
                          placeholder="Batas waktu"
                          className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                        <select
                          value={editPollStatus}
                          onChange={(e) => setEditPollStatus(e.target.value as 'aktif' | 'ditutup')}
                          className="px-2 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        >
                          <option value="aktif">Aktif</option>
                          <option value="ditutup">Ditutup</option>
                        </select>
                      </div>
                      {editPollError && <p className="text-xs text-red-600 dark:text-red-400">{editPollError}</p>}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPollId(null);
                            setEditPollError('');
                          }}
                          className="px-3 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={busyPollActionId === poll.id}
                          className="px-3 py-1 text-xs font-semibold rounded-lg bg-[#064E3B] text-white disabled:opacity-60"
                        >
                          {busyPollActionId === poll.id ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2">
                    {poll.options.map((opt) => {
                      const count = poll.optionCounts?.[opt.id] || 0;
                      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                      const isChosen = chosenOption === opt.id;
                      const canVote = poll.status === 'aktif' && !chosenOption;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!canVote || busyVotePollId === poll.id}
                          onClick={async () => {
                            if (!isSignedIn) {
                              onRequireLogin();
                              return;
                            }
                            if (canVote && !busyVotePollId) {
                              setBusyVotePollId(poll.id);
                              try {
                                await onCastVote(poll, opt.id);
                              } finally {
                                setBusyVotePollId(null);
                              }
                            }
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                            isChosen
                              ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                              : canVote
                                ? 'border-slate-200 dark:border-slate-800 hover:border-emerald-600/60'
                                : 'border-slate-200 dark:border-slate-800 opacity-90'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3 text-xs">
                            <span className="font-medium text-slate-900 dark:text-slate-100 inline-flex items-start gap-1.5 min-w-0 flex-1">
                              {isChosen && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />}
                              <span>{opt.label}</span>
                            </span>
                            <span className="font-mono-num text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                              {pct}% ({count})
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                    <span className="font-mono-num">
                      {total} suara · {poll.status === 'aktif' ? `Batas: ${poll.deadline || '-'}` : 'Voting Ditutup'}
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={busyPollActionId === poll.id}
                        onClick={async () => {
                          if (busyPollActionId) return;
                          setBusyPollActionId(poll.id);
                          try {
                            await onTogglePollStatus(poll.id, poll.status === 'aktif' ? 'ditutup' : 'aktif');
                          } finally {
                            setBusyPollActionId(null);
                          }
                        }}
                        className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        {poll.status === 'aktif' ? 'Tutup Voting' : 'Buka Lagi'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
