export type ChatRole = "student" | "instructor" | "admin" | "director" | "super_admin";

export interface LmsChatUser {
  id: string;
  realName: string; // Linked LMS account name (cannot create duplicate accounts)
  nickname: string; // Short 2-12 char display name (e.g. "Alex R")
  nicknameApproved: boolean;
  handle: string; // @handle for mentions
  role: ChatRole;
  color: string;
  presence: "active" | "away" | "dnd";
  code?: string; // Student ID / Staff code
}

export interface LmsChatChannel {
  id: string;
  dbRoomId?: string;
  name: string;
  kind: "topic" | "dm";
  topic: string;
  createdById: string;
  createdByName: string;
  approved: boolean;
  starred?: boolean;
  unreadCount: number;
  dmParticipantIds?: string[]; // For DMs (Director/SuperAdmin can inspect all)
  canvasText: string;
}

export interface LmsChatAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export interface LmsChatPoll {
  question: string;
  options: { id: string; label: string; voterIds: string[] }[];
}

export interface LmsChatReply {
  id: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  text: string;
  timestamp: number;
  timeLabel: string;
}

export interface LmsChatMessage {
  id: string;
  channelId: string;
  authorId: string;
  authorName: string;
  authorRealName: string;
  authorRole: ChatRole;
  authorColor: string;
  authorCode?: string;
  text: string;
  timestamp: number;
  timeLabel: string;
  edited?: boolean;
  pinned?: boolean;
  bookmarked?: boolean;
  attachments?: LmsChatAttachment[];
  poll?: LmsChatPoll;
  reactions: Record<string, string[]>;
  replies: LmsChatReply[];
}
