import { CommunityChat } from "@/components/chat/community-chat";

export default function TeacherCommunityChatPage() {
  return (
    <div className="space-y-4">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
          TEACHER COMMUNITY
        </div>
        <h1 className="mt-1 text-2xl font-black text-slate-900">Group Chat</h1>
        <p className="mt-1 text-xs text-slate-500">
          Join subject discussions, run live polls, reply in threads, and message students directly.
        </p>
      </div>
      <CommunityChat />
    </div>
  );
}
