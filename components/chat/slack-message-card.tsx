"use client";

import React, { useState } from "react";
import {
  Bookmark,
  Check,
  Download,
  Edit3,
  FileText,
  MessageSquare,
  MoreHorizontal,
  Pin,
  SmilePlus,
  Trash2,
} from "lucide-react";
import type { LmsChatMessage } from "./slack-types";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥", "✅", "👏", "🎯", "🙏"];

const SENDER_PALETTES = [
  { name: "text-sky-400", nameLight: "text-sky-700", border: "border-l-sky-400", tintDark: "bg-[#192338]", tintLight: "bg-sky-50/90" },
  { name: "text-emerald-400", nameLight: "text-emerald-700", border: "border-l-emerald-400", tintDark: "bg-[#152824]", tintLight: "bg-emerald-50/90" },
  { name: "text-amber-400", nameLight: "text-amber-700", border: "border-l-amber-400", tintDark: "bg-[#262015]", tintLight: "bg-amber-50/90" },
  { name: "text-fuchsia-400", nameLight: "text-fuchsia-700", border: "border-l-fuchsia-400", tintDark: "bg-[#26192c]", tintLight: "bg-fuchsia-50/90" },
  { name: "text-cyan-400", nameLight: "text-cyan-700", border: "border-l-cyan-400", tintDark: "bg-[#15272d]", tintLight: "bg-cyan-50/90" },
  { name: "text-rose-400", nameLight: "text-rose-700", border: "border-l-rose-400", tintDark: "bg-[#2a1920]", tintLight: "bg-rose-50/90" },
];

function paletteForSender(authorId: string) {
  let hash = 0;
  for (let i = 0; i < authorId.length; i++) {
    hash = (hash * 31 + authorId.charCodeAt(i)) >>> 0;
  }
  return SENDER_PALETTES[hash % SENDER_PALETTES.length];
}

function shortIdBadge(msg: LmsChatMessage): string | null {
  if (msg.authorCode) return msg.authorCode;
  if (msg.authorRole !== "student") return null;
  const raw = msg.authorId.replace(/^stu-/, "").toUpperCase();
  if (!raw) return null;
  return raw.length > 8 ? `ID:${raw.slice(0, 6)}` : `ID:${raw}`;
}

interface SlackMessageCardProps {
  msg: LmsChatMessage;
  dark: boolean;
  currentUserId: string;
  canModerate: boolean;
  onReact: (msgId: string, emoji: string) => void;
  onOpenThread: (msgId: string) => void;
  onTogglePin: (msgId: string) => void;
  onToggleBookmark: (msgId: string) => void;
  onEdit: (msgId: string, text: string) => void;
  onDelete: (msgId: string) => void;
  onVotePoll: (msgId: string, optionId: string) => void;
}

function formatRichText(text: string, dark: boolean, isMine: boolean): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|@[a-zA-Z0-9_.-]+)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code
          key={i}
          className={`px-1.5 py-0.5 rounded font-mono text-[11px] border ${
            isMine
              ? "bg-black/25 border-white/20 text-amber-200"
              : dark
                ? "bg-slate-800 border-slate-700 text-amber-300"
                : "bg-slate-100 border-slate-200 text-indigo-700"
          }`}
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={i} className={`font-bold ${isMine || dark ? "text-white" : "text-slate-950"}`}>
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return (
        <em key={i} className={`italic ${isMine ? "text-white/90" : dark ? "text-slate-200" : "text-slate-700"}`}>
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith("@") && tok.length > 1) {
      return (
        <span
          key={i}
          className={`px-1.5 py-0.5 rounded font-semibold ${
            isMine
              ? "bg-white/20 text-white"
              : dark
                ? "bg-indigo-500/25 text-cyan-300"
                : "bg-indigo-100 text-indigo-800"
          }`}
        >
          {tok}
        </span>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

export function SlackMessageCard({
  msg,
  dark,
  currentUserId,
  canModerate,
  onReact,
  onOpenThread,
  onTogglePin,
  onToggleBookmark,
  onEdit,
  onDelete,
  onVotePoll,
}: SlackMessageCardProps) {
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(msg.text);
  const [showMobileActions, setShowMobileActions] = useState(false);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);

  const initials = msg.authorName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const totalVotes = msg.poll
    ? msg.poll.options.reduce((sum, o) => sum + o.voterIds.length, 0)
    : 0;

  const isMine = msg.authorId === currentUserId;
  const palette = paletteForSender(msg.authorId || msg.authorName);
  const idTag = shortIdBadge(msg);

  const bubbleClasses = isMine
    ? dark
      ? "bg-[#005c4b] text-white border border-emerald-400/25 rounded-2xl rounded-br-sm"
      : "bg-indigo-600 text-white border border-indigo-500 rounded-2xl rounded-br-sm"
    : dark
      ? `${palette.tintDark} text-slate-100 border border-slate-700/80 border-l-4 ${palette.border} rounded-2xl rounded-bl-sm`
      : `${palette.tintLight} text-slate-900 border border-slate-200 border-l-4 ${palette.border} rounded-2xl rounded-bl-sm`;

  const roleBadgeLabel =
    msg.authorRole === "instructor"
      ? "Teacher"
      : msg.authorRole === "super_admin"
        ? "Super Admin"
        : msg.authorRole === "director"
          ? "Director"
          : msg.authorRole === "admin"
            ? "Admin"
            : "Student";

  const roleBadgeStyle = isMine
    ? "bg-white/15 text-white/95 border border-white/20"
    : msg.authorRole === "instructor"
      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
      : msg.authorRole === "admin" || msg.authorRole === "director" || msg.authorRole === "super_admin"
        ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
        : dark
          ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
          : "bg-indigo-100 text-indigo-700 border border-indigo-200";

  return (
    <div
      className={`group relative px-2.5 sm:px-4 py-1.5 flex ${
        isMine ? "justify-end" : "justify-start"
      } ${msg.pinned ? (dark ? "bg-amber-500/[0.04]" : "bg-amber-50/40") : ""}`}
    >
      <div className={`flex items-end gap-2 max-w-[90%] sm:max-w-[78%] ${isMine ? "flex-row-reverse" : "flex-row"}`}>
        {/* Avatar */}
        {!isMine && (
          <div
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0 mb-1 shadow-sm"
            style={{ backgroundColor: msg.authorColor }}
            title={`Linked Account: ${msg.authorRealName}`}
          >
            {initials}
          </div>
        )}

        {/* Message Bubble */}
        <div className={`relative px-3 py-2 shadow-sm min-w-[140px] ${bubbleClasses}`}>
          {/* Top Sender Header */}
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span
              className={`text-xs font-extrabold ${
                isMine ? "text-emerald-100" : dark ? palette.name : palette.nameLight
              }`}
              title={`Registered account: ${msg.authorRealName}`}
            >
              {isMine ? `You (${msg.authorName})` : msg.authorName}
            </span>
            <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${roleBadgeStyle}`}>
              {roleBadgeLabel}
            </span>
            {idTag && (
              <span
                className={`text-[9px] font-mono px-1.5 py-0.2 rounded ${
                  isMine
                    ? "bg-black/20 text-white/85"
                    : dark
                      ? "bg-black/30 text-slate-300"
                      : "bg-white/80 text-slate-600 border border-slate-200"
                }`}
              >
                {idTag}
              </span>
            )}
            {msg.pinned && <span className="text-[10px] text-amber-400 font-semibold">📌 Pinned</span>}
          </div>

          {/* Message Body or Inline Edit */}
          {editing ? (
            <div className="mt-1 flex items-center gap-2">
              <input
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    onEdit(msg.id, editDraft);
                    setEditing(false);
                  }
                  if (e.key === "Escape") setEditing(false);
                }}
                className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs border focus:outline-none ${
                  dark ? "bg-slate-900 border-indigo-400 text-white" : "bg-white border-indigo-500 text-slate-900"
                }`}
                autoFocus
              />
              <button
                type="button"
                onClick={() => {
                  onEdit(msg.id, editDraft);
                  setEditing(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
              >
                Save
              </button>
            </div>
          ) : (
            <div className={`text-[13.5px] leading-relaxed whitespace-pre-wrap break-words ${isMine ? "text-white" : dark ? "text-slate-100" : "text-slate-800"}`}>
              {formatRichText(msg.text, dark, isMine)}
            </div>
          )}

          {/* Attachments */}
          {msg.attachments && msg.attachments.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {msg.attachments.map((att) =>
                att.type.startsWith("image/") ? (
                  <a
                    key={att.id}
                    href={att.dataUrl}
                    download={att.name}
                    className={`block rounded-xl overflow-hidden border max-w-xs ${
                      dark ? "border-slate-700" : "border-slate-200"
                    }`}
                  >
                    <img src={att.dataUrl} alt={att.name} className="max-h-44 object-cover" />
                    <div className={`px-2 py-1 text-[10px] truncate ${dark ? "bg-slate-900 text-slate-400" : "bg-slate-50 text-slate-600"}`}>
                      {att.name}
                    </div>
                  </a>
                ) : (
                  <a
                    key={att.id}
                    href={att.dataUrl}
                    download={att.name}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs ${
                      dark
                        ? "bg-slate-900 border-slate-700 text-slate-200 hover:border-indigo-500"
                        : "bg-white border-slate-200 text-slate-800 hover:border-indigo-400"
                    }`}
                  >
                    <FileText className="w-4 h-4 text-indigo-500" />
                    <span className="truncate max-w-[160px]">{att.name}</span>
                    <Download className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                )
              )}
            </div>
          )}

          {/* Interactive Poll */}
          {msg.poll && (
            <div
              className={`mt-2.5 rounded-xl border p-2.5 space-y-2 ${
                isMine
                  ? "bg-black/20 border-white/20"
                  : dark
                    ? "bg-[#0d111a] border-slate-700/80"
                    : "bg-white border-slate-200"
              }`}
            >
              <div className={`text-xs font-bold ${isMine || dark ? "text-white" : "text-slate-900"}`}>
                📊 {msg.poll.question}
              </div>
              <div className="space-y-1.5">
                {msg.poll.options.map((opt) => {
                  const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                  const voted = opt.voterIds.includes(currentUserId);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onVotePoll(msg.id, opt.id)}
                      className={`relative w-full text-left rounded-lg border px-2.5 py-1.5 text-xs overflow-hidden transition-colors ${
                        voted
                          ? "border-indigo-400"
                          : isMine
                            ? "border-white/25"
                            : dark
                              ? "border-slate-700 hover:border-slate-600"
                              : "border-slate-200 hover:border-slate-300 bg-slate-50"
                      }`}
                    >
                      <div
                        className={`absolute inset-y-0 left-0 transition-all ${
                          voted ? "bg-indigo-500/35" : isMine ? "bg-white/15" : dark ? "bg-slate-700/35" : "bg-slate-200/70"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <span className={`font-semibold flex items-center gap-1.5 ${isMine || dark ? "text-slate-100" : "text-slate-900"}`}>
                          {voted && <Check className="w-3.5 h-3.5 text-emerald-300" />}
                          {opt.label}
                        </span>
                        <span className={`font-mono text-[10px] ${isMine ? "text-white/80" : "text-slate-400"}`}>
                          {opt.voterIds.length} ({pct}%)
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Emoji Reaction Pills */}
          {Object.keys(msg.reactions).length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {Object.entries(msg.reactions).map(([emoji, userIds]) => {
                if (userIds.length === 0) return null;
                const active = userIds.includes(currentUserId);
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onReact(msg.id, emoji)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${
                      active
                        ? "bg-indigo-500/30 border-indigo-300 text-white font-bold"
                        : isMine
                          ? "bg-black/20 border-white/20 text-white/90"
                          : dark
                            ? "bg-slate-800/80 border-slate-700 text-slate-300"
                            : "bg-white border-slate-200 text-slate-700"
                    }`}
                  >
                    <span>{emoji}</span>
                    <span className="text-[10px]">{userIds.length}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Footer: Time + Touch Actions + Thread Link */}
          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {msg.replies.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenThread(msg.id)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    isMine
                      ? "bg-white/15 text-white"
                      : dark
                        ? "bg-indigo-500/15 text-indigo-300"
                        : "bg-indigo-100 text-indigo-700"
                  }`}
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>{msg.replies.length} {msg.replies.length === 1 ? "reply" : "replies"}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className={`text-[10px] ${isMine ? "text-white/75" : dark ? "text-slate-400" : "text-slate-500"}`}>
                {msg.timeLabel} {msg.edited ? "(edited)" : ""}
              </span>
              <button
                type="button"
                onClick={() => setShowEmojiMenu((s) => !s)}
                className={`p-1 rounded-full ${isMine ? "hover:bg-white/15 text-white/80" : dark ? "hover:bg-white/10 text-slate-400" : "hover:bg-slate-200 text-slate-500"}`}
                title="React with emoji"
              >
                <SmilePlus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowMobileActions((s) => !s)}
                className={`p-1 rounded-full ${isMine ? "hover:bg-white/15 text-white/80" : dark ? "hover:bg-white/10 text-slate-400" : "hover:bg-slate-200 text-slate-500"}`}
                title="More actions"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Emoji Picker Popover */}
          {showEmojiMenu && (
            <div
              className={`mt-1.5 rounded-xl border p-1.5 shadow-xl flex flex-wrap gap-1 ${
                dark ? "bg-[#1a1d29] border-slate-700" : "bg-white border-slate-200"
              }`}
            >
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    onReact(msg.id, em);
                    setShowEmojiMenu(false);
                  }}
                  className={`px-2 py-1 text-sm rounded-lg ${dark ? "hover:bg-slate-700" : "hover:bg-slate-100"}`}
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          {/* Touch-Friendly Actions Bar */}
          {showMobileActions && (
            <div
              className={`mt-1.5 rounded-xl border p-1.5 shadow-xl flex flex-wrap items-center gap-1 ${
                dark ? "bg-[#1a1d29] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onOpenThread(msg.id);
                  setShowMobileActions(false);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold hover:bg-indigo-500/15"
              >
                <MessageSquare className="w-3 h-3" /> Reply
              </button>
              <button
                type="button"
                onClick={() => {
                  onTogglePin(msg.id);
                  setShowMobileActions(false);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold hover:bg-amber-500/15"
              >
                <Pin className="w-3 h-3" /> {msg.pinned ? "Unpin" : "Pin"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleBookmark(msg.id);
                  setShowMobileActions(false);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold hover:bg-indigo-500/15"
              >
                <Bookmark className="w-3 h-3" /> {msg.bookmarked ? "Saved" : "Save"}
              </button>
              {isMine && (
                <button
                  type="button"
                  onClick={() => {
                    setEditDraft(msg.text);
                    setEditing(true);
                    setShowMobileActions(false);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold hover:bg-indigo-500/15"
                >
                  <Edit3 className="w-3 h-3" /> Edit
                </button>
              )}
              {(isMine || canModerate) && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(msg.id);
                    setShowMobileActions(false);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-400 hover:bg-rose-500/15"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
