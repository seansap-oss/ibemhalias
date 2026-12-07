"use client";

import * as React from "react";
import {
  AtSign,
  BarChart2,
  Bell,
  Bold,
  Bookmark,
  CheckCircle2,
  Code,
  Eye,
  FileText,
  FolderOpen,
  Hash,
  Headphones,
  Home,
  Italic,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  Moon,
  Paperclip,
  Pin,
  Plus,
  Search,
  Send,
  Shield,
  Smile,
  Star,
  Sun,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { SlackMessageCard } from "./slack-message-card";
import type {
  ChatRole,
  LmsChatAttachment,
  LmsChatChannel,
  LmsChatMessage,
  LmsChatUser,
} from "./slack-types";

type NavSection = "home" | "dms" | "activity" | "later" | "files";
type RightPane = "none" | "thread" | "canvas" | "members" | "search";

const SEED_USERS: LmsChatUser[] = [
  {
    id: "stu-alex",
    realName: "Alex Rivera",
    nickname: "Alex R",
    nicknameApproved: true,
    handle: "alex",
    role: "student",
    color: "#6366f1",
    presence: "active",
  },
  {
    id: "stu-priya",
    realName: "Priya Nair",
    nickname: "Priya N",
    nicknameApproved: true,
    handle: "priya",
    role: "student",
    color: "#ec4899",
    presence: "active",
  },
  {
    id: "tea-meera",
    realName: "Dr. Meera Krishnan",
    nickname: "Dr Meera",
    nicknameApproved: true,
    handle: "meera",
    role: "instructor",
    color: "#10b981",
    presence: "active",
  },
  {
    id: "tea-vikram",
    realName: "Prof. Vikram Rathore",
    nickname: "Prof V",
    nicknameApproved: true,
    handle: "vikram",
    role: "instructor",
    color: "#f59e0b",
    presence: "away",
  },
  {
    id: "adm-moderator",
    realName: "Institute Admin",
    nickname: "Admin",
    nicknameApproved: true,
    handle: "admin",
    role: "admin",
    color: "#3b82f6",
    presence: "active",
  },
  {
    id: "dir-admin",
    realName: "Institute Director",
    nickname: "Director",
    nicknameApproved: true,
    handle: "director",
    role: "director",
    color: "#8b5cf6",
    presence: "active",
  },
];

const SEED_CHANNELS: LmsChatChannel[] = [
  {
    id: "ch-general",
    name: "general",
    kind: "topic",
    topic: "Institute announcements, daily targets & UPSC updates",
    createdById: "dir-admin",
    createdByName: "Director",
    approved: true,
    starred: true,
    unreadCount: 0,
    canvasText: "# General Study Guidelines\n- Be respectful to peers & mentors\n- Share verified notes only\n- Daily GS quiz at 8 PM IST",
  },
  {
    id: "ch-prelims",
    name: "upsc-prelims",
    kind: "topic",
    topic: "Polity, Economy, Environment & PYQ doubt clearing",
    createdById: "tea-meera",
    createdByName: "Dr Meera",
    approved: true,
    starred: true,
    unreadCount: 2,
    canvasText: "# Prelims High-Yield Topics\n1. Constitutional Bodies (Art 280, 315, 324)\n2. RBI Monetary Policy Tools\n3. National Parks & Biosphere Reserves",
  },
  {
    id: "ch-mains",
    name: "mains-answer-writing",
    kind: "topic",
    topic: "Daily GS answer reviews, essay structure & feedback",
    createdById: "stu-alex",
    createdByName: "Alex R",
    approved: true,
    unreadCount: 1,
    canvasText: "# Mains Answer Framework\nIntro (2 lines) -> Body with Flowchart -> Way Forward (2 lines).",
  },
  {
    id: "ch-current",
    name: "current-affairs",
    kind: "topic",
    topic: "The Hindu / PIB daily summaries & editorial discussion",
    createdById: "stu-priya",
    createdByName: "Priya N",
    approved: true,
    unreadCount: 0,
    canvasText: "# Daily Editorials\nPost concise 3-bullet summaries with source links.",
  },
  {
    id: "dm-alex-meera",
    name: "Alex R ↔ Dr Meera",
    kind: "dm",
    topic: "Student ↔ Teacher Direct Mentorship",
    createdById: "stu-alex",
    createdByName: "Alex R",
    approved: true,
    unreadCount: 1,
    dmParticipantIds: ["stu-alex", "tea-meera"],
    canvasText: "Direct Mentorship Notes",
  },
  {
    id: "dm-priya-vikram",
    name: "Priya N ↔ Prof V",
    kind: "dm",
    topic: "Student ↔ Teacher Optional Doubt",
    createdById: "stu-priya",
    createdByName: "Priya N",
    approved: true,
    unreadCount: 0,
    dmParticipantIds: ["stu-priya", "tea-vikram"],
    canvasText: "Direct Mentorship Notes",
  },
];

const SEED_MESSAGES: LmsChatMessage[] = [
  {
    id: "m-1",
    channelId: "ch-prelims",
    authorId: "tea-meera",
    authorName: "Dr Meera",
    authorRealName: "Dr. Meera Krishnan",
    authorRole: "instructor",
    authorColor: "#10b981",
    text: "Welcome to **#upsc-prelims**! @alex check the updated `Article 324` notes pinned here — raise your hand ✋ if you want a live doubt huddle tonight.",
    timestamp: Date.now() - 3600000,
    timeLabel: "10:15 AM",
    pinned: true,
    reactions: { "👍": ["stu-alex", "stu-priya"], "✋": ["stu-alex"], "✅": ["dir-admin"] },
    replies: [
      {
        id: "rep-1",
        authorId: "stu-alex",
        authorName: "Alex R",
        authorColor: "#6366f1",
        text: "Thank you ma'am! Count me in for tonight's revision session.",
        timestamp: Date.now() - 3000000,
        timeLabel: "10:25 AM",
      },
    ],
  },
  {
    id: "m-2",
    channelId: "ch-prelims",
    authorId: "stu-priya",
    authorName: "Priya N",
    authorRealName: "Priya Nair",
    authorRole: "student",
    authorColor: "#ec4899",
    text: "Which topic should we cover in tomorrow's peer revision poll?",
    timestamp: Date.now() - 1800000,
    timeLabel: "11:30 AM",
    poll: {
      question: "Tomorrow 7 PM Peer Revision Topic",
      options: [
        { id: "o1", label: "Indian Polity — Fundamental Rights", voterIds: ["stu-alex"] },
        { id: "o2", label: "Monetary Policy & Inflation", voterIds: ["stu-priya", "tea-meera"] },
        { id: "o3", label: "Environment & Climate Treaties", voterIds: [] },
      ],
    },
    reactions: { "🔥": ["stu-alex"] },
    replies: [],
  },
  {
    id: "m-3",
    channelId: "dm-alex-meera",
    authorId: "stu-alex",
    authorName: "Alex R",
    authorRealName: "Alex Rivera",
    authorRole: "student",
    authorColor: "#6366f1",
    text: "Hi @meera, could you review my Mains Ethics case study draft before Friday?",
    timestamp: Date.now() - 1200000,
    timeLabel: "12:10 PM",
    reactions: { "✅": ["tea-meera"] },
    replies: [],
  },
  {
    id: "m-4",
    channelId: "dm-priya-vikram",
    authorId: "stu-priya",
    authorName: "Priya N",
    authorRealName: "Priya Nair",
    authorRole: "student",
    authorColor: "#ec4899",
    text: "Sir, I had a question on question 14 from yesterday's CSAT test.",
    timestamp: Date.now() - 900000,
    timeLabel: "12:25 PM",
    reactions: {},
    replies: [],
  },
];

export function CommunityChat({
  liveClassId,
  compact = false,
  adminMode = false,
  heightClass,
}: {
  liveClassId?: string;
  compact?: boolean;
  adminMode?: boolean;
  heightClass?: string;
}) {
  const [dark, setDark] = React.useState(true);
  const [navSection, setNavSection] = React.useState<NavSection>("home");
  const [rightPane, setRightPane] = React.useState<RightPane>("none");
  const [activeThreadMsgId, setActiveThreadMsgId] = React.useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = React.useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false);
  const feedEndRef = React.useRef<HTMLDivElement | null>(null);

  const [users, setUsers] = React.useState<LmsChatUser[]>(SEED_USERS);
  const [channels, setChannels] = React.useState<LmsChatChannel[]>(SEED_CHANNELS);
  const [messages, setMessages] = React.useState<LmsChatMessage[]>(SEED_MESSAGES);
  const [activeChannelId, setActiveChannelId] = React.useState("ch-prelims");

  // Linked current user (resolved from LMS Supabase session or Admin mode)
  const [currentUserId, setCurrentUserId] = React.useState(adminMode ? "adm-moderator" : "stu-alex");
  const [huddleActive, setHuddleActive] = React.useState(false);
  const [huddleMuted, setHuddleMuted] = React.useState(false);

  // Composer & Modals
  const [draft, setDraft] = React.useState("");
  const [pendingAttachments, setPendingAttachments] = React.useState<LmsChatAttachment[]>([]);
  const [threadDraft, setThreadDraft] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showEmojiComposer, setShowEmojiComposer] = React.useState(false);
  const [showNewTopicModal, setShowNewTopicModal] = React.useState(false);
  const [newTopicName, setNewTopicName] = React.useState("");
  const [newTopicDesc, setNewTopicDesc] = React.useState("");
  const [showPollModal, setShowPollModal] = React.useState(false);
  const [pollQ, setPollQ] = React.useState("");
  const [pollOpts, setPollOpts] = React.useState("Option A\nOption B\nOption C");
  const [showNicknameModal, setShowNicknameModal] = React.useState(false);
  const [nicknameDraft, setNicknameDraft] = React.useState("");
  const [toast, setToast] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  // Hydrate persisted workspace + live LMS session/rooms
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem("ibemhal_slack_chat_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.channels)) setChannels(parsed.channels);
        if (Array.isArray(parsed.messages)) setMessages(parsed.messages);
        if (Array.isArray(parsed.users)) setUsers(parsed.users);
        if (typeof parsed.dark === "boolean") setDark(parsed.dark);
      }
    } catch {}

    // Fetch live LMS actor & rooms from Supabase if signed in
    const headers: Record<string, string> = adminMode ? { "x-ibemhal-admin": "1" } : {};
    const url = liveClassId
      ? `/api/chat/rooms?classId=${encodeURIComponent(liveClassId)}`
      : "/api/chat/rooms?includeDms=1";

    fetch(url, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.ok || !data.actor) return;
        const a = data.actor as {
          userId: string;
          fullName: string;
          username: string;
          role: ChatRole;
        };
        const linkedUser: LmsChatUser = {
          id: a.userId,
          realName: a.fullName,
          nickname: a.username || a.fullName.split(" ")[0],
          nicknameApproved: true,
          handle: (a.username || "user").toLowerCase().replace(/\s+/g, "_"),
          role: a.role,
          color: a.role === "student" ? "#6366f1" : a.role === "instructor" ? "#10b981" : "#8b5cf6",
          presence: "active",
        };
        setUsers((prev) => {
          const exists = prev.some((u) => u.id === linkedUser.id);
          return exists ? prev.map((u) => (u.id === linkedUser.id ? linkedUser : u)) : [linkedUser, ...prev];
        });
        setCurrentUserId(linkedUser.id);

        if (Array.isArray(data.rooms) && data.rooms.length > 0) {
          const dbRooms = data.rooms as Array<{
            id: string;
            slug?: string;
            name?: string;
            description?: string;
            room_type?: string;
            unread?: number;
          }>;
          setChannels((prev) => {
            const next = prev.map((ch) => {
              const chKey = ch.name.toLowerCase().replace(/^#/, "");
              const match = dbRooms.find(
                (r) =>
                  (r.slug && r.slug.toLowerCase() === chKey) ||
                  (r.name && r.name.toLowerCase().replace(/^#/, "") === chKey) ||
                  ch.dbRoomId === r.id
              );
              return match ? { ...ch, dbRoomId: match.id } : ch;
            });
            for (const r of dbRooms) {
              if (r.room_type !== "community") continue;
              const rKey = (r.slug || r.name || "").toLowerCase().replace(/^#/, "");
              const already = next.some(
                (ch) => ch.dbRoomId === r.id || ch.name.toLowerCase().replace(/^#/, "") === rKey
              );
              if (!already && r.name) {
                next.push({
                  id: `db-${r.id}`,
                  dbRoomId: r.id,
                  name: r.slug || r.name.toLowerCase().replace(/\s+/g, "-"),
                  kind: "topic",
                  topic: r.description || "Community Topic",
                  createdById: "system",
                  createdByName: "Institute",
                  approved: true,
                  unreadCount: r.unread || 0,
                  canvasText: `# ${r.name}\n${r.description || ""}`,
                });
              }
            }
            return next;
          });
        }
      })
      .catch(() => {});
  }, [adminMode, liveClassId]);

  // Persist locally
  React.useEffect(() => {
    try {
      localStorage.setItem(
        "ibemhal_slack_chat_v1",
        JSON.stringify({ channels, messages, users, dark })
      );
    } catch {}
  }, [channels, messages, users, dark]);

  const currentUser = React.useMemo(
    () => users.find((u) => u.id === currentUserId) || users[0],
    [users, currentUserId]
  );

  const canModerate =
    adminMode || ["admin", "director", "super_admin"].includes(currentUser.role);
  const canViewAllDms = ["director", "super_admin"].includes(currentUser.role);

  const activeChannel = React.useMemo(
    () => channels.find((c) => c.id === activeChannelId) || channels[0],
    [channels, activeChannelId]
  );

  // Sync live DB messages for the active room across browsers
  React.useEffect(() => {
    const dbRoomId = activeChannel?.dbRoomId;
    if (!dbRoomId) return;

    let cancelled = false;
    const headers: Record<string, string> = adminMode ? { "x-ibemhal-admin": "1" } : {};

    const syncRoomMessages = () => {
      fetch(`/api/chat/messages?roomId=${encodeURIComponent(dbRoomId)}`, { headers })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data?.ok || !Array.isArray(data.messages)) return;
          const mapped: LmsChatMessage[] = data.messages.map((row: any) => {
            const role = (row.author_role || "student") as ChatRole;
            const authorRealName = String(row.author_name || "Member");
            const authorName = String(row.author_username || row.author_name || "Member");
            const ts = row.created_at ? new Date(row.created_at).getTime() : Date.now();
            return {
              id: `db-${row.id}`,
              channelId: activeChannel.id,
              authorId: String(row.user_id || row.admin_actor || authorRealName),
              authorName,
              authorRealName,
              authorRole: role,
              authorColor: role === "student" ? "#6366f1" : role === "instructor" ? "#10b981" : "#8b5cf6",
              text: String(row.body || ""),
              timestamp: ts,
              timeLabel: new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              pinned: Boolean(row.is_pinned),
              reactions: {},
              replies: [],
            };
          });
          setMessages((prev) => {
            const sigOf = (m: LmsChatMessage) =>
              `${m.authorRole}:${m.text.trim()}:${Math.floor(m.timestamp / 60000)}`;
            const dbIds = new Set(mapped.map((m) => m.id));
            const dbSigs = new Set(mapped.map(sigOf));

            // Drop any stale optimistic local message in this channel that now has a matching DB row
            const cleaned = prev.filter((m) => {
              if (m.channelId !== activeChannel.id) return true;
              if (m.id.startsWith("db-")) return true;
              return !dbSigs.has(sigOf(m));
            });

            const existingIds = new Set(cleaned.map((m) => m.id));
            const existingSigs = new Set(
              cleaned.filter((m) => m.channelId === activeChannel.id).map(sigOf)
            );
            const additions = mapped.filter(
              (m) => !existingIds.has(m.id) && !existingSigs.has(sigOf(m))
            );

            if (cleaned.length === prev.length && additions.length === 0 && dbIds.size >= 0) {
              return prev;
            }
            return [...cleaned, ...additions];
          });
        })
        .catch(() => {});
    };

    syncRoomMessages();
    const timer = window.setInterval(syncRoomMessages, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeChannel?.id, activeChannel?.dbRoomId, adminMode]);

  const topicChannels = channels.filter((c) => c.kind === "topic");
  const myDms = channels.filter(
    (c) =>
      c.kind === "dm" &&
      (c.dmParticipantIds?.includes(currentUser.id) || canViewAllDms)
  );

  // Mention autocomplete when typing @
  const mentionMatch = draft.match(/@([a-zA-Z0-9_-]*)$/);
  const mentionSuggestions = mentionMatch
    ? users.filter((u) =>
        (u.handle + " " + u.nickname + " " + u.realName)
          .toLowerCase()
          .includes(mentionMatch[1].toLowerCase())
      )
    : [];

  const visibleMessages = React.useMemo(() => {
    if (navSection === "later") return messages.filter((m) => m.bookmarked);
    if (navSection === "files")
      return messages.filter((m) => m.attachments && m.attachments.length > 0);
    if (navSection === "activity")
      return messages.filter(
        (m) =>
          m.text.toLowerCase().includes(`@${currentUser.handle.toLowerCase()}`) ||
          m.pinned
      );
    return messages.filter((m) => m.channelId === activeChannel?.id);
  }, [messages, navSection, activeChannel?.id, currentUser.handle]);

  const activeThreadMsg = messages.find((m) => m.id === activeThreadMsgId) || null;

  function openChannel(id: string) {
    setActiveChannelId(id);
    setNavSection("home");
    setMobileDrawerOpen(false);
    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
  }

  React.useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [visibleMessages.length, activeChannelId, navSection]);

  async function handleSendMessage(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed && pendingAttachments.length === 0) return;

    if (trimmed === "/huddle") {
      setHuddleActive(true);
      setDraft("");
      return;
    }

    let finalText = trimmed;
    let pollObj: LmsChatMessage["poll"] | undefined;
    if (trimmed.startsWith("/poll ")) {
      const parts = trimmed
        .slice(6)
        .split("|")
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length >= 3) {
        pollObj = {
          question: parts[0],
          options: parts.slice(1).map((label, i) => ({
            id: `po-${Date.now()}-${i}`,
            label,
            voterIds: [],
          })),
        };
        finalText = "Created a live poll:";
      }
    } else if (trimmed === "/shrug") {
      finalText = "¯\\_(ツ)_/¯";
    }

    const newMsg: LmsChatMessage = {
      id: `m-${Date.now()}`,
      channelId: activeChannel.id,
      authorId: currentUser.id,
      authorName: currentUser.nickname,
      authorRealName: currentUser.realName,
      authorRole: currentUser.role,
      authorColor: currentUser.color,
      text: finalText || "Shared attachment:",
      timestamp: Date.now(),
      timeLabel: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      attachments: pendingAttachments.length > 0 ? pendingAttachments : undefined,
      poll: pollObj,
      reactions: {},
      replies: [],
    };

    setMessages((prev) => [...prev, newMsg]);
    setDraft("");
    setPendingAttachments([]);
    setShowEmojiComposer(false);

    // Sync to LMS backend if linked room exists
    if (activeChannel.dbRoomId) {
      fetch("/api/chat/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(adminMode ? { "x-ibemhal-admin": "1" } : {}),
        },
        body: JSON.stringify({ roomId: activeChannel.dbRoomId, body: finalText }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const savedId = data?.message?.id;
          if (!savedId) return;
          setMessages((prev) =>
            prev.map((m) => (m.id === newMsg.id ? { ...m, id: `db-${savedId}` } : m))
          );
        })
        .catch(() => {});
    }
  }

  function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();
    const slug = newTopicName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/(^-|-$)/g, "");
    if (!slug) return;
    const ch: LmsChatChannel = {
      id: `ch-${Date.now()}`,
      name: slug,
      kind: "topic",
      topic: newTopicDesc.trim() || `Topic created by ${currentUser.nickname}`,
      createdById: currentUser.id,
      createdByName: currentUser.nickname,
      approved: true,
      unreadCount: 0,
      canvasText: `# ${slug}\nStarted by ${currentUser.nickname} (${currentUser.realName}).`,
    };
    setChannels((prev) => [...prev, ch]);
    setActiveChannelId(ch.id);
    setNewTopicName("");
    setNewTopicDesc("");
    setShowNewTopicModal(false);
    notify(`Topic #${slug} started! Admin can delete anytime if needed.`);

    fetch("/api/chat/rooms", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(adminMode ? { "x-ibemhal-admin": "1" } : {}),
      },
      body: JSON.stringify({ name: slug, description: ch.topic }),
    }).catch(() => {});
  }

  function handleDeleteTopic(ch: LmsChatChannel) {
    if (!canModerate) return;
    setChannels((prev) => prev.filter((c) => c.id !== ch.id));
    if (activeChannelId === ch.id) {
      setActiveChannelId("ch-general");
    }
    notify(`Topic #${ch.name} removed by ${currentUser.nickname}.`);
    if (ch.dbRoomId) {
      fetch(`/api/chat/rooms?roomId=${encodeURIComponent(ch.dbRoomId)}`, {
        method: "DELETE",
        headers: adminMode ? { "x-ibemhal-admin": "1" } : {},
      }).catch(() => {});
    }
  }

  function handleStartDm(targetUser: LmsChatUser) {
    const existing = channels.find(
      (c) =>
        c.kind === "dm" &&
        c.dmParticipantIds?.includes(currentUser.id) &&
        c.dmParticipantIds?.includes(targetUser.id)
    );
    if (existing) {
      openChannel(existing.id);
      return;
    }
    const newDm: LmsChatChannel = {
      id: `dm-${Date.now()}`,
      name: `${currentUser.nickname} ↔ ${targetUser.nickname}`,
      kind: "dm",
      topic: `Direct chat with ${targetUser.realName}`,
      createdById: currentUser.id,
      createdByName: currentUser.nickname,
      approved: true,
      unreadCount: 0,
      dmParticipantIds: [currentUser.id, targetUser.id],
      canvasText: "Direct Message Notes",
    };
    setChannels((prev) => [...prev, newDm]);
    openChannel(newDm.id);
  }

  async function handleSaveNickname(e: React.FormEvent) {
    e.preventDefault();
    const clean = nicknameDraft.replace(/[^a-zA-Z0-9 _.-]/g, "").trim().slice(0, 12);
    if (clean.length < 2) {
      notify("Short nickname must be 2–12 characters (e.g. Alex R).");
      return;
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? { ...u, nickname: clean, nicknameApproved: true }
          : u
      )
    );
    setShowNicknameModal(false);
    notify(`Nickname updated to "${clean}" (linked to ${currentUser.realName}).`);

    fetch("/api/chat/nickname", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(adminMode ? { "x-ibemhal-admin": "1" } : {}),
      },
      body: JSON.stringify({ nickname: clean }),
    }).catch(() => {});
  }

  function handleResetNickname(target: LmsChatUser) {
    if (!canModerate) return;
    const defaultShort = target.realName
      .split(" ")
      .map((p, idx) => (idx === 0 ? p : p[0]))
      .join(" ")
      .slice(0, 10);
    setUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, nickname: defaultShort, nicknameApproved: true } : u))
    );
    notify(`Admin reset ${target.realName}'s nickname to "${defaultShort}".`);
  }

  function handleReact(msgId: string, emoji: string) {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const curr = m.reactions[emoji] || [];
        const has = curr.includes(currentUser.id);
        return {
          ...m,
          reactions: {
            ...m.reactions,
            [emoji]: has ? curr.filter((x) => x !== currentUser.id) : [...curr, currentUser.id],
          },
        };
      })
    );
  }

  function handleVotePoll(msgId: string, optionId: string) {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.poll) return m;
        return {
          ...m,
          poll: {
            ...m.poll,
            options: m.poll.options.map((o) => {
              const cleaned = o.voterIds.filter((id) => id !== currentUser.id);
              return o.id === optionId ? { ...o, voterIds: [...cleaned, currentUser.id] } : { ...o, voterIds: cleaned };
            }),
          },
        };
      })
    );
  }

  function handleFileAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPendingAttachments((prev) => [
        ...prev,
        {
          id: `att-${Date.now()}`,
          name: file.name,
          type: file.type || "application/octet-stream",
          size: file.size,
          dataUrl: String(reader.result || ""),
        },
      ]);
    };
    reader.readAsDataURL(file);
  }

  function handleCreatePollSubmit(e: React.FormEvent) {
    e.preventDefault();
    const opts = pollOpts
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!pollQ.trim() || opts.length < 2) return;
    const msg: LmsChatMessage = {
      id: `m-${Date.now()}`,
      channelId: activeChannel.id,
      authorId: currentUser.id,
      authorName: currentUser.nickname,
      authorRealName: currentUser.realName,
      authorRole: currentUser.role,
      authorColor: currentUser.color,
      text: "Created a live poll:",
      timestamp: Date.now(),
      timeLabel: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      poll: {
        question: pollQ.trim(),
        options: opts.map((label, i) => ({ id: `po-${i}`, label, voterIds: [] })),
      },
      reactions: {},
      replies: [],
    };
    setMessages((prev) => [...prev, msg]);
    setPollQ("");
    setShowPollModal(false);
  }

  function handleSendThreadReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThreadMsg || !threadDraft.trim()) return;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === activeThreadMsg.id
          ? {
              ...m,
              replies: [
                ...m.replies,
                {
                  id: `rep-${Date.now()}`,
                  authorId: currentUser.id,
                  authorName: currentUser.nickname,
                  authorColor: currentUser.color,
                  text: threadDraft.trim(),
                  timestamp: Date.now(),
                  timeLabel: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                },
              ],
            }
          : m
      )
    );
    setThreadDraft("");
  }

  const shellBg = dark ? "bg-[#0d1017] text-slate-100 border-slate-800" : "bg-white text-slate-900 border-slate-200";
  const sidebarBg = dark ? "bg-[#131722] border-slate-800" : "bg-slate-50 border-slate-200";
  const railBg = dark ? "bg-[#0b0e14] border-slate-800" : "bg-[#1e1b4b] border-indigo-950";

  return (
    <div
      className={`rounded-none md:rounded-2xl border-y md:border overflow-hidden shadow-xl flex flex-col ${shellBg} ${
        heightClass || (compact ? "h-[520px]" : "h-[calc(100dvh-56px)] md:h-[calc(100dvh-136px)] min-h-[460px]")
      }`}
    >
      {toast && (
        <div className="fixed bottom-5 right-5 z-[140] bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-indigo-500/40 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Mobile Slide-Out Drawer (Groups, Topics, DMs, Activity, Files, Huddle) */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-[130] flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div
            className={`relative z-10 w-[84vw] max-w-[320px] h-full flex flex-col border-r shadow-2xl overflow-hidden ${sidebarBg}`}
          >
            <div className={`px-4 py-3 border-b flex items-center justify-between ${railBg} text-white`}>
              <div>
                <div className="text-sm font-black tracking-tight">Ibemhal Community</div>
                <div className="text-[10px] text-slate-300">Topics, DMs &amp; Study Rooms</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                aria-label="Close chat menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mobile Quick Section Tabs */}
            <div className="grid grid-cols-5 gap-1 p-2 border-b border-slate-700/30">
              {[
                { id: "home", label: "Topics", icon: Home },
                { id: "dms", label: "DMs", icon: MessageSquare },
                { id: "activity", label: "Alerts", icon: Bell },
                { id: "later", label: "Saved", icon: Bookmark },
                { id: "files", label: "Files", icon: FolderOpen },
              ].map((item) => {
                const Icon = item.icon;
                const active = navSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setNavSection(item.id as NavSection);
                      if (item.id !== "home") setMobileDrawerOpen(false);
                    }}
                    className={`py-2 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-indigo-600 text-white"
                        : dark
                          ? "text-slate-300 hover:bg-white/5"
                          : "text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-5">
              <div>
                <div className="flex items-center justify-between px-2 mb-1.5">
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider ${dark ? "text-slate-400" : "text-slate-500"}`}>
                    Topics &amp; Subjects
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      setShowNewTopicModal(true);
                    }}
                    className="p-1 rounded hover:bg-indigo-500/20 text-indigo-400"
                    title="Create new topic / subject"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1">
                  {topicChannels.map((ch) => {
                    const active = ch.id === activeChannel?.id && navSection === "home";
                    return (
                      <div
                        key={ch.id}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                          active
                            ? "bg-indigo-600 text-white"
                            : dark
                              ? "text-slate-200 hover:bg-white/5"
                              : "text-slate-700 hover:bg-slate-200/70"
                        }`}
                        onClick={() => openChannel(ch.id)}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Hash className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          <span className="truncate">{ch.name}</span>
                        </span>
                        {ch.unreadCount > 0 && !active && (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                            {ch.unreadCount}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="px-2 mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Direct Messages
                </div>
                <div className="space-y-1">
                  {myDms.map((dm) => {
                    const active = dm.id === activeChannel?.id && navSection === "home";
                    return (
                      <button
                        key={dm.id}
                        type="button"
                        onClick={() => openChannel(dm.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold ${
                          active
                            ? "bg-indigo-600 text-white"
                            : dark
                              ? "text-slate-200 hover:bg-white/5"
                              : "text-slate-700 hover:bg-slate-200/70"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                          <span className="truncate">{dm.name}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 pt-2 border-t border-slate-700/30 space-y-1">
                  <div className="px-2 text-[10px] font-bold text-slate-500">Message Student / Teacher:</div>
                  {users
                    .filter((u) => u.id !== currentUser.id)
                    .slice(0, 6)
                    .map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleStartDm(u)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs ${
                          dark ? "text-slate-300 hover:bg-white/5" : "text-slate-700 hover:bg-slate-200/70"
                        }`}
                      >
                        <span className="truncate">+ {u.nickname}</span>
                        <span className="text-[9px] uppercase opacity-70">{u.role === "instructor" ? "Teacher" : u.role}</span>
                      </button>
                    ))}
                </div>
              </div>
            </div>

            <div className="p-3 border-t border-slate-700/40 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  setHuddleActive((v) => !v);
                  setMobileDrawerOpen(false);
                }}
                className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                  huddleActive
                    ? "bg-emerald-600 text-white"
                    : dark
                      ? "bg-white/10 text-slate-200"
                      : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                }`}
              >
                <Headphones className="w-4 h-4" />
                <span>{huddleActive ? "Huddle Live · Leave" : "Start Study Huddle"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4-Column Workspace Body (Desktop) / Full-Width PWA Chat (Mobile) */}
      <div className="flex-1 flex min-h-0">
        {/* 1. Workspace Icon Rail (Desktop only) */}
        <div className={`hidden lg:flex w-14 shrink-0 border-r py-3 flex-col items-center gap-2 ${railBg}`}>
          {[
            { id: "home", label: "Home", icon: Home },
            { id: "dms", label: "DMs", icon: MessageSquare },
            { id: "activity", label: "Activity", icon: Bell },
            { id: "later", label: "Later", icon: Bookmark },
            { id: "files", label: "Files", icon: FolderOpen },
          ].map((item) => {
            const Icon = item.icon;
            const active = navSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNavSection(item.id as NavSection)}
                className={`w-10 py-2 rounded-xl flex flex-col items-center gap-0.5 text-[9px] font-bold transition-colors ${
                  active
                    ? "bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow"
                    : "text-slate-400 hover:text-white hover:bg-white/10"
                }`}
                title={item.label}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-[38px]">{item.label.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>

        {/* 2. Channels & DMs Sidebar (Desktop only) */}
        <div className={`hidden lg:flex w-60 xl:w-64 shrink-0 border-r flex-col justify-between overflow-y-auto ${sidebarBg}`}>
          <div className="p-3 space-y-5">
            {/* Topics / Subjects */}
            <div>
              <div className="flex items-center justify-between px-2 mb-1.5">
                <span className={`text-[10px] font-extrabold uppercase tracking-wider ${dark ? "text-slate-400" : "text-slate-500"}`}>
                  Topics &amp; Subjects
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewTopicModal(true)}
                  className="p-1 rounded hover:bg-indigo-500/20 text-indigo-400"
                  title="Create new topic / subject"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-0.5">
                {topicChannels.map((ch) => {
                  const active = ch.id === activeChannel?.id && navSection === "home";
                  return (
                    <div
                      key={ch.id}
                      className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        active
                          ? "bg-indigo-600 text-white"
                          : dark
                            ? "text-slate-300 hover:bg-white/5"
                            : "text-slate-700 hover:bg-slate-200/70"
                      }`}
                      onClick={() => openChannel(ch.id)}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Hash className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        <span className="truncate">{ch.name}</span>
                      </span>
                      <div className="flex items-center gap-1">
                        {ch.unreadCount > 0 && !active && (
                          <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                            {ch.unreadCount}
                          </span>
                        )}
                        {canModerate && ch.name !== "general" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTopic(ch);
                            }}
                            className="hidden group-hover:inline-flex p-0.5 rounded hover:bg-rose-500/20 text-rose-400"
                            title="Admin Delete Topic"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Direct Messages */}
            <div>
              <div className="px-2 mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Direct Messages
              </div>
              <div className="space-y-0.5">
                {myDms.map((dm) => {
                  const active = dm.id === activeChannel?.id && navSection === "home";
                  return (
                    <button
                      key={dm.id}
                      type="button"
                      onClick={() => openChannel(dm.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                        active
                          ? "bg-indigo-600 text-white"
                          : dark
                            ? "text-slate-300 hover:bg-white/5"
                            : "text-slate-700 hover:bg-slate-200/70"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                        <span className="truncate">{dm.name}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Start DM with Teachers / Peers */}
              <div className="mt-2 pt-2 border-t border-slate-700/30 space-y-1">
                <div className="px-2 text-[10px] font-bold text-slate-500">Message Student / Teacher:</div>
                {users
                  .filter((u) => u.id !== currentUser.id)
                  .slice(0, 4)
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleStartDm(u)}
                      className={`w-full flex items-center justify-between px-2.5 py-1 rounded-lg text-[11px] ${
                        dark ? "text-slate-400 hover:bg-white/5 hover:text-white" : "text-slate-600 hover:bg-slate-200/70"
                      }`}
                    >
                      <span className="truncate">+ {u.nickname}</span>
                      <span className="text-[9px] uppercase opacity-70">{u.role === "instructor" ? "Teacher" : u.role}</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>

          {/* Live Huddle Card */}
          <div className="p-3 border-t border-slate-700/40">
            <button
              type="button"
              onClick={() => setHuddleActive((v) => !v)}
              className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                huddleActive
                  ? "bg-emerald-600 text-white"
                  : dark
                    ? "bg-white/10 hover:bg-white/15 text-slate-200"
                    : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200"
              }`}
            >
              <Headphones className="w-4 h-4" />
              <span>{huddleActive ? "Huddle Live · Leave" : "Start Study Huddle"}</span>
            </button>
          </div>
        </div>

        {/* 3. Main Feed */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Single Compact Channel Header + Burger Menu (Mobile) + Search + Controls */}
          <div
            className={`px-2.5 sm:px-3.5 py-2 border-b flex items-center justify-between gap-2 shrink-0 ${
              dark ? "border-slate-800 bg-[#10131c]" : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className={`lg:hidden p-2 rounded-xl border shrink-0 ${
                  dark ? "border-slate-700 bg-white/5 text-white" : "border-slate-200 bg-slate-50 text-slate-800"
                }`}
                aria-label="Open topics and DMs menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`font-extrabold text-sm truncate ${dark ? "text-white" : "text-slate-950"}`}>
                    {navSection === "later"
                      ? "🔖 Saved Messages"
                      : navSection === "files"
                        ? "📁 Shared Files"
                        : navSection === "activity"
                          ? "🔔 Activity"
                          : navSection === "dms"
                            ? "💬 Direct Messages"
                            : activeChannel.kind === "topic"
                              ? `# ${activeChannel.name}`
                              : activeChannel.name}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate max-w-[170px] sm:max-w-xs">{activeChannel.topic}</div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <div className="relative hidden sm:block sm:w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (e.target.value.trim()) setRightPane("search");
                  }}
                  placeholder="Search..."
                  className={`w-full pl-8 pr-2.5 py-1 rounded-lg border text-xs focus:outline-none focus:border-indigo-500 ${
                    dark
                      ? "bg-white/5 border-slate-700 text-white placeholder:text-slate-400"
                      : "bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                className={`sm:hidden p-1.5 rounded-lg border text-xs ${
                  dark ? "border-slate-700 text-slate-300" : "border-slate-200 text-slate-600"
                }`}
                title="Search messages"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setChannels((prev) =>
                    prev.map((c) => (c.id === activeChannel.id ? { ...c, starred: !c.starred } : c))
                  )
                }
                className={`p-1.5 rounded-lg border text-xs ${
                  activeChannel.starred
                    ? "border-amber-400 text-amber-400"
                    : dark
                      ? "border-slate-700 text-slate-400"
                      : "border-slate-200 text-slate-600"
                }`}
                title="Star channel"
              >
                <Star className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setRightPane((p) => (p === "canvas" ? "none" : "canvas"))}
                className={`px-2 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 ${
                  dark ? "border-slate-700 text-slate-300 hover:bg-white/5" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> <span className="hidden md:inline">Canvas</span>
              </button>
              <button
                type="button"
                onClick={() => setRightPane((p) => (p === "members" ? "none" : "members"))}
                className={`px-2 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 ${
                  dark ? "border-slate-700 text-slate-300 hover:bg-white/5" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Users className="w-3.5 h-3.5" /> <span className="hidden md:inline">Members</span>
              </button>
              <button
                type="button"
                onClick={() => setDark((d) => !d)}
                className={`px-2 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                  dark ? "border-slate-700 bg-white/5 text-slate-200 hover:bg-white/10" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
                title="Switch Dark / Light theme"
              >
                {dark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
                <span className="hidden sm:inline">{dark ? "Light" : "Dark"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNicknameDraft(currentUser.nickname);
                  setShowNicknameModal(true);
                }}
                className={`px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 ${
                  dark ? "border-slate-700 bg-white/5 text-white hover:bg-white/10" : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                }`}
                title={`Linked Account: ${currentUser.realName} — click to set short nickname`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{currentUser.nickname}</span>
              </button>
            </div>
          </div>

          {mobileSearchOpen && (
            <div className={`sm:hidden px-3 py-2 border-b flex items-center gap-2 ${dark ? "border-slate-800 bg-[#10131c]" : "border-slate-200 bg-slate-50"}`}>
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim()) setRightPane("search");
                }}
                placeholder="Search messages in this chat..."
                autoFocus
                className={`flex-1 bg-transparent text-xs focus:outline-none ${dark ? "text-white placeholder:text-slate-400" : "text-slate-900 placeholder:text-slate-400"}`}
              />
              <button type="button" onClick={() => setMobileSearchOpen(false)} className="p-1 text-slate-400">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {huddleActive && (
            <div className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Headphones className="w-4 h-4" /> Huddle Live · #{activeChannel.name}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHuddleMuted((m) => !m)}
                  className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 flex items-center gap-1"
                >
                  {huddleMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {huddleMuted ? "Unmute" : "Mic On"}
                </button>
                <button
                  type="button"
                  onClick={() => notify("Screen share ready in live session.")}
                  className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 flex items-center gap-1"
                >
                  <Monitor className="w-3.5 h-3.5" /> Share
                </button>
                <button
                  type="button"
                  onClick={() => setHuddleActive(false)}
                  className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700"
                >
                  Leave
                </button>
              </div>
            </div>
          )}

          {/* DM Directory OR Message Feed */}
          {navSection === "dms" ? (
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                {myDms.map((dm) => {
                  const dmMsgs = messages.filter((m) => m.channelId === dm.id);
                  const latest = dmMsgs[dmMsgs.length - 1];
                  return (
                    <button
                      key={dm.id}
                      type="button"
                      onClick={() => openChannel(dm.id)}
                      className={`text-left p-4 rounded-xl border transition-all ${
                        dark
                          ? "bg-[#141824] border-slate-700 hover:border-indigo-500"
                          : "bg-slate-50 border-slate-200 hover:border-indigo-400"
                      }`}
                    >
                      <div className="font-bold text-sm">{dm.name}</div>
                      <div className="text-xs text-slate-400 mt-1">
                        {dmMsgs.length} messages · {latest ? `Last: "${latest.text.slice(0, 48)}..."` : "No messages yet"}
                      </div>
                    </button>
                  );
                })}
                {myDms.length === 0 && (
                  <div className="text-xs text-slate-500">
                    No direct messages yet. Pick a student or teacher from the left sidebar to start chatting.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto py-3 divide-y divide-transparent">
              {visibleMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  No messages here yet — start the conversation below!
                </div>
              ) : (
                visibleMessages.map((msg) => (
                  <SlackMessageCard
                    key={msg.id}
                    msg={msg}
                    dark={dark}
                    currentUserId={currentUser.id}
                    canModerate={canModerate}
                    onReact={handleReact}
                    onOpenThread={(id) => {
                      setActiveThreadMsgId(id);
                      setRightPane("thread");
                    }}
                    onTogglePin={(id) =>
                      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)))
                    }
                    onToggleBookmark={(id) =>
                      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, bookmarked: !m.bookmarked } : m)))
                    }
                    onEdit={(id, txt) =>
                      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, text: txt, edited: true } : m)))
                    }
                    onDelete={(id) => setMessages((prev) => prev.filter((m) => m.id !== id))}
                    onVotePoll={handleVotePoll}
                  />
                ))
              )}
              <div ref={feedEndRef} />
            </div>
          )}

          {/* Rich Mobile-First WhatsApp/Slack Composer */}
          {navSection !== "dms" && (
            <form onSubmit={handleSendMessage} className="p-2 sm:p-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] relative">
              {/* @Mention Autocomplete */}
              {mentionSuggestions.length > 0 && (
                <div
                  className={`absolute left-4 bottom-28 z-30 w-64 rounded-xl border shadow-xl overflow-hidden ${
                    dark ? "bg-[#1a1d29] border-slate-700" : "bg-white border-slate-200"
                  }`}
                >
                  {mentionSuggestions.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        setDraft((d) => d.replace(/@[a-zA-Z0-9_-]*$/, `@${u.handle} `))
                      }
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between ${
                        dark ? "hover:bg-indigo-600/30 text-white" : "hover:bg-indigo-50 text-slate-900"
                      }`}
                    >
                      <span className="font-bold">@{u.handle}</span>
                      <span className="text-slate-400">{u.nickname} ({u.realName})</span>
                    </button>
                  ))}
                </div>
              )}

              <div
                className={`rounded-xl border ${
                  dark ? "bg-[#161a26] border-slate-700" : "bg-slate-50 border-slate-300"
                }`}
              >
                {/* Formatting Toolbar */}
                <div className="px-3 py-1.5 border-b border-slate-700/30 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraft((d) => `${d} **bold**`)}
                    className="p-1 rounded hover:bg-white/10 text-slate-400"
                    title="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((d) => `${d} *italic*`)}
                    className="p-1 rounded hover:bg-white/10 text-slate-400"
                    title="Italic"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((d) => `${d} \`code\``)}
                    className="p-1 rounded hover:bg-white/10 text-slate-400"
                    title="Code"
                  >
                    <Code className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((d) => `${d}@`)}
                    className="p-1 rounded hover:bg-white/10 text-slate-400"
                    title="Mention someone"
                  >
                    <AtSign className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPollModal(true)}
                    className="p-1 rounded hover:bg-white/10 text-indigo-400"
                    title="Create Poll"
                  >
                    <BarChart2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEmojiComposer((v) => !v)}
                    className="p-1 rounded hover:bg-white/10 text-amber-400"
                    title="Insert Emoji / Hand Raise / Tick"
                  >
                    <Smile className="w-3.5 h-3.5" />
                  </button>
                </div>

                {showEmojiComposer && (
                  <div className="px-3 py-1.5 flex flex-wrap gap-2 border-b border-slate-700/30">
                    {["👍", "❤️", "😂", "🔥", "✅", "👏", "🎯", "📚", "🙏", "💡", "✋", "⭐", "🎉", "🤔"].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setDraft((d) => d + em);
                          setShowEmojiComposer(false);
                        }}
                        className="text-base hover:scale-125 transition-transform"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                {pendingAttachments.length > 0 && (
                  <div className="px-3 pt-2 flex flex-wrap gap-2">
                    {pendingAttachments.map((att) => (
                      <span
                        key={att.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 text-xs font-semibold"
                      >
                        <Paperclip className="w-3 h-3" /> {att.name}
                        <button
                          type="button"
                          onClick={() => setPendingAttachments((p) => p.filter((x) => x.id !== att.id))}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={`Message #${activeChannel.name} (try @alex, **bold**, /poll Question | A | B, /huddle)`}
                  className={`w-full px-3 py-2 text-xs sm:text-sm bg-transparent focus:outline-none resize-none ${
                    dark ? "text-white placeholder:text-slate-500" : "text-slate-900 placeholder:text-slate-400"
                  }`}
                />

                <div className="px-3 py-1.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={handleFileAttach}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400"
                      title="Attach PDF, image or note"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>
                    <span className="text-[10px] text-slate-500 hidden sm:inline">
                      Posting as <strong>{currentUser.nickname}</strong> ({currentUser.realName})
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* 4. Right Split Drawer (Full-screen overlay on mobile, split pane on desktop) */}
        {rightPane !== "none" && (
          <div
            className={`fixed inset-0 z-[130] lg:static lg:z-auto lg:w-80 shrink-0 lg:border-l flex flex-col ${
              dark ? "bg-[#111520] border-slate-800" : "bg-slate-50 border-slate-200"
            }`}
          >
            <div className="px-4 py-3 border-b border-slate-700/40 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider">
                {rightPane === "thread"
                  ? "Thread"
                  : rightPane === "canvas"
                    ? "Channel Canvas"
                    : rightPane === "members"
                      ? "Members & Nicknames"
                      : "Search Results"}
              </span>
              <button type="button" onClick={() => setRightPane("none")} className="p-1 rounded hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            {rightPane === "thread" && activeThreadMsg && (
              <div className="flex-1 flex flex-col justify-between p-3 overflow-y-auto">
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs">
                    <div className="font-bold">{activeThreadMsg.authorName}</div>
                    <div className="mt-1 opacity-90">{activeThreadMsg.text}</div>
                  </div>
                  {activeThreadMsg.replies.map((rep) => (
                    <div key={rep.id} className="p-2.5 rounded-xl bg-white/5 border border-slate-700/40 text-xs">
                      <div className="font-bold flex items-center justify-between">
                        <span>{rep.authorName}</span>
                        <span className="text-[10px] text-slate-400">{rep.timeLabel}</span>
                      </div>
                      <div className="mt-1">{rep.text}</div>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleSendThreadReply} className="flex gap-1.5 pt-3">
                  <input
                    value={threadDraft}
                    onChange={(e) => setThreadDraft(e.target.value)}
                    placeholder="Reply in thread..."
                    className={`flex-1 px-3 py-2 rounded-lg text-xs border ${
                      dark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                    }`}
                  />
                  <button type="submit" className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                    Send
                  </button>
                </form>
              </div>
            )}

            {rightPane === "canvas" && (
              <div className="p-4 space-y-3 flex-1">
                <p className="text-[11px] text-slate-400">Shared topic notes for #{activeChannel.name}:</p>
                <textarea
                  rows={12}
                  value={activeChannel.canvasText}
                  onChange={(e) =>
                    setChannels((prev) =>
                      prev.map((c) => (c.id === activeChannel.id ? { ...c, canvasText: e.target.value } : c))
                    )
                  }
                  className={`w-full p-3 rounded-xl border text-xs font-mono ${
                    dark ? "bg-slate-900 border-slate-700 text-slate-200" : "bg-white border-slate-300 text-slate-900"
                  }`}
                />
              </div>
            )}

            {rightPane === "members" && (
              <div className="p-3 space-y-2.5 overflow-y-auto">
                <div className="text-[11px] text-slate-400 px-1">
                  All chat nicknames link to one verified LMS account (no duplicate accounts).
                </div>
                {users.map((u) => (
                  <div
                    key={u.id}
                    className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                      dark ? "bg-white/5 border-slate-700/50" : "bg-white border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <span>{u.nickname}</span>
                        <UserCheck className="w-3 h-3 text-emerald-400" />
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {u.realName} · {u.role}
                      </div>
                    </div>
                    {canModerate && u.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => handleResetNickname(u)}
                        className="px-2 py-1 rounded bg-amber-500/20 text-amber-400 text-[10px] font-bold hover:bg-amber-500/30"
                        title="Admin reset nickname"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {rightPane === "search" && (
              <div className="p-3 space-y-2 overflow-y-auto">
                {messages
                  .filter((m) => m.text.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openChannel(m.channelId)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs ${
                        dark ? "bg-white/5 border-slate-700" : "bg-white border-slate-200"
                      }`}
                    >
                      <div className="font-bold">{m.authorName}</div>
                      <div className="text-slate-400 line-clamp-2 mt-0.5">{m.text}</div>
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {showNewTopicModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTopic}
            className="bg-[#161a26] text-white border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-3"
          >
            <h3 className="text-base font-extrabold">Create New Topic / Subject Channel</h3>
            <p className="text-xs text-slate-400">
              Starts immediately for students &amp; teachers. Admin can delete inappropriate topics anytime.
            </p>
            <input
              required
              value={newTopicName}
              onChange={(e) => setNewTopicName(e.target.value)}
              placeholder="Topic name (e.g. geography-optional)"
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
            />
            <input
              value={newTopicDesc}
              onChange={(e) => setNewTopicDesc(e.target.value)}
              placeholder="Short description..."
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewTopicModal(false)} className="px-3 py-1.5 text-xs text-slate-300">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-xs font-bold">
                Start Topic
              </button>
            </div>
          </form>
        </div>
      )}

      {showPollModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePollSubmit}
            className="bg-[#161a26] text-white border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-3"
          >
            <h3 className="text-base font-extrabold">Create Live Poll</h3>
            <input
              required
              value={pollQ}
              onChange={(e) => setPollQ(e.target.value)}
              placeholder="Poll question..."
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
            />
            <textarea
              rows={4}
              value={pollOpts}
              onChange={(e) => setPollOpts(e.target.value)}
              placeholder="One option per line..."
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowPollModal(false)} className="px-3 py-1.5 text-xs text-slate-300">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-xs font-bold">
                Post Poll
              </button>
            </div>
          </form>
        </div>
      )}

      {showNicknameModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNickname}
            className="bg-[#161a26] text-white border border-slate-700 rounded-2xl max-w-sm w-full p-5 space-y-3"
          >
            <h3 className="text-base font-extrabold">Short Display Nickname</h3>
            <p className="text-xs text-slate-400">
              Linked permanently to <strong>{currentUser.realName}</strong>. Choose a short 2–12 letter name (e.g. Alex R
              or ARV). Admin can review/reset nicknames.
            </p>
            <input
              required
              minLength={2}
              maxLength={12}
              value={nicknameDraft}
              onChange={(e) => setNicknameDraft(e.target.value)}
              placeholder="e.g. Alex R"
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNicknameModal(false)} className="px-3 py-1.5 text-xs text-slate-300">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-xs font-bold">
                Save Nickname
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
