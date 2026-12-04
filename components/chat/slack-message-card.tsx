"use client";

import React, { useState } from "react";
import {
  Bookmark,
  Check,
  Download,
  Edit3,
  FileText,
  MessageSquare,
  Pin,
  SmilePlus,
  Trash2,
} from "lucide-react";
import type { LmsChatMessage } from "./slack-types";

const QUICK_EMOJIS = ["👍", "❤️", "✋", "✅", "🔥", "🎯", "👏"];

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

function formatRichText(text: string, dark: boolean): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|@[a-zA-Z0-9_.-]+)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code
          key={i}
          className={`px-1.5 py-0.5 rounded font-mono text-[11px] border ${
            dark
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
        <strong key={i} className={`font-bold ${dark ? "text-white" : "text-slate-950"}`}>
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return (
        <em key={i} className={`italic ${dark ? "text-slate-200" : "text-slate-700"}`}>
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith("@") && tok.length > 1) {
      return (
        <span
          key={i}
          className={`px-1.5 py-0.5 rounded font-semibold ${
            dark ? "bg-indigo-500/25 text-cyan-300" : "bg-indigo-50 text-indigo-700"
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

  return (
    <div
      className={`group relative px-4 py-2.5 transition-colors ${
        msg.pinned
          ? dark
            ? "bg-amber-500/[0.06] border-l-2 border-amber-400"
            : "bg-amber-50/70 border-l-2 border-amber-500"
          : dark
            ? "hover:bg-white/[0.03]"
            : "hover:bg-slate-50/90"
      }`}
    >
      {/* Floating Hover Action Toolbar */}
      <div
        className={`hidden group-hover:flex items-center gap-0.5 absolute right-4 -top-3 z-20 rounded-lg border px-1 py-0.5 shadow-lg ${
          dark ? "bg-[#1a1d29] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        {["👍", "✋", "✅", "❤️"].map((em) => (
          <button
            key={em}
            type="button"
            onClick={() => onReact(msg.id, em)}
            className={`px-1.5 py-1 text-xs rounded ${dark ? "hover:bg-slate-700/80" : "hover:bg-slate-100"}`}
            title={`React ${em}`}
          >
            {em}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowEmojiMenu((s) => !s)}
          className={`p-1 rounded ${dark ? "text-slate-300 hover:bg-slate-700" : "text-slate-600 hover:bg-slate-100"}`}
          title="More emojis"
        >
          <SmilePlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onOpenThread(msg.id)}
          className={`p-1 rounded ${dark ? "text-slate-300 hover:bg-slate-700" : "text-slate-600 hover:bg-slate-100"}`}
          title="Reply in thread"
        >
          <MessageSquare className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onTogglePin(msg.id)}
          className={`p-1 rounded ${
            msg.pinned ? "text-amber-500" : dark ? "text-slate-300 hover:bg-slate-700" : "text-slate-600 hover:bg-slate-100"
          }`}
          title="Pin message"
        >
          <Pin className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onToggleBookmark(msg.id)}
          className={`p-1 rounded ${
            msg.bookmarked ? "text-indigo-500" : dark ? "text-slate-300 hover:bg-slate-700" : "text-slate-600 hover:bg-slate-100"
          }`}
          title="Save for later"
        >
          <Bookmark className="w-3.5 h-3.5" />
        </button>
        {(isMine || canModerate) && (
          <>
            {isMine && (
              <button
                type="button"
                onClick={() => {
                  setEditDraft(msg.text);
                  setEditing(true);
                }}
                className={`p-1 rounded ${dark ? "text-slate-300 hover:bg-slate-700" : "text-slate-600 hover:bg-slate-100"}`}
                title="Edit"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(msg.id)}
              className="p-1 rounded text-rose-500 hover:bg-rose-500/15"
              title="Delete message"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {showEmojiMenu && (
        <div
          className={`absolute right-4 top-6 z-30 border rounded-xl p-1.5 shadow-xl flex gap-1 ${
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
              className={`px-1.5 py-1 text-sm rounded ${dark ? "hover:bg-slate-700" : "hover:bg-slate-100"}`}
            >
              {em}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-start gap-3">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5 shadow-sm"
          style={{ backgroundColor: msg.authorColor }}
          title={`Linked Account: ${msg.authorRealName}`}
        >
          {initials}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-sm font-bold ${dark ? "text-slate-100" : "text-slate-950"}`}
              title={`Registered account: ${msg.authorRealName}`}
            >
              {msg.authorName}
            </span>
            {msg.authorRole !== "student" && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                  msg.authorRole === "director" || msg.authorRole === "super_admin"
                    ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                    : "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30"
                }`}
              >
                {msg.authorRole === "instructor" ? "Teacher" : msg.authorRole.replace("_", " ")}
              </span>
            )}
            <span className={`text-[11px] ${dark ? "text-slate-500" : "text-slate-400"}`}>{msg.timeLabel}</span>
            {msg.edited && <span className="text-[10px] text-slate-400">(edited)</span>}
            {msg.pinned && <span className="text-[10px] text-amber-500 font-semibold">📌 Pinned</span>}
          </div>

          {editing ? (
            <div className="mt-1.5 flex items-center gap-2">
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
                  dark ? "bg-slate-900 border-indigo-500 text-white" : "bg-white border-indigo-500 text-slate-900"
                }`}
                autoFocus
              />
              <button
                type="button"
                onClick={() => {
                  onEdit(msg.id, editDraft);
                  setEditing(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
              >
                Save
              </button>
            </div>
          ) : (
            <div className={`mt-0.5 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words ${dark ? "text-slate-200" : "text-slate-800"}`}>
              {formatRichText(msg.text, dark)}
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
                        : "bg-slate-50 border-slate-200 text-slate-800 hover:border-indigo-400"
                    }`}
                  >
                    <FileText className="w-4 h-4 text-indigo-500" />
                    <span className="truncate max-w-[180px]">{att.name}</span>
                    <Download className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                )
              )}
            </div>
          )}

          {/* Interactive Poll */}
          {msg.poll && (
            <div
              className={`mt-2.5 max-w-md rounded-xl border p-3 space-y-2 ${
                dark ? "bg-[#0d111a] border-slate-700/80" : "bg-slate-50 border-slate-200"
              }`}
            >
              <div className={`text-xs font-bold ${dark ? "text-white" : "text-slate-900"}`}>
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
                      className={`relative w-full text-left rounded-lg border px-3 py-1.5 text-xs overflow-hidden transition-colors ${
                        voted
                          ? "border-indigo-500"
                          : dark
                            ? "border-slate-700 hover:border-slate-600"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div
                        className={`absolute inset-y-0 left-0 transition-all ${
                          voted ? "bg-indigo-500/25" : dark ? "bg-slate-700/35" : "bg-slate-200/70"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <span className={`font-semibold flex items-center gap-1.5 ${dark ? "text-slate-100" : "text-slate-900"}`}>
                          {voted && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                          {opt.label}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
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
            <div className="mt-2 flex flex-wrap gap-1.5">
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
                        ? "bg-indigo-500/20 border-indigo-400 text-indigo-400 font-bold"
                        : dark
                          ? "bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-600"
                          : "bg-slate-100 border-slate-200 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <span>{emoji}</span>
                    <span className="text-[11px]">{userIds.length}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Thread Reply Summary */}
          {msg.replies.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenThread(msg.id)}
              className={`mt-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                dark
                  ? "text-indigo-400 hover:bg-indigo-500/10"
                  : "text-indigo-700 hover:bg-indigo-50"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>
                {msg.replies.length} {msg.replies.length === 1 ? "reply" : "replies"}
              </span>
              <span className="text-[11px] text-slate-400 font-normal">
                Last reply {msg.replies[msg.replies.length - 1].timeLabel}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
