import { useEffect } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";

import BorderAnimatedContainer from "../components/BorderAnimatedContainer";
import ProfileHeader from "../components/ProfileHeader";
import ActiveTabSwitch from "../components/ActiveTabSwitch";
import ChatsList from "../components/ChatsList";
import ContactList from "../components/ContactList";
import RequestsList from "../components/RequestsList";
import ChatContainer from "../components/ChatContainer";
import NoConversationPlaceholder from "../components/NoConversationPlaceholder";

function ChatPage() {
  const {
    activeTab,
    selectedUser,
    searchQuery,
    setSearchQuery,
    getFriendOverview,
    subscribeToGlobalEvents,
  } = useChatStore();
  const { socket } = useAuthStore();

  useEffect(() => {
    getFriendOverview();
  }, [getFriendOverview]);

  useEffect(() => {
    subscribeToGlobalEvents();
  }, [socket, subscribeToGlobalEvents]);

  return (
    <div className="relative w-full max-w-6xl h-[800px] max-h-[90vh]">
      <BorderAnimatedContainer className="w-full h-full flex">
        {/* LEFT SIDE */}
        <div className="w-80 bg-slate-800/50 backdrop-blur-sm flex flex-col border-r border-slate-700/50">
          <ProfileHeader />
          <ActiveTabSwitch />

          {/* SEARCH BY NAME BAR */}
          <div className="px-4 pt-2 pb-1">
            <div className="relative flex items-center">
              <SearchIcon className="size-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name..."
                className="w-full bg-slate-900/60 border border-slate-700/60 rounded-lg py-2 pl-9 pr-8 text-sm text-slate-200 placeholder-slate-400 focus:outline-none focus:border-cyan-500 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 text-slate-400 hover:text-slate-200 cursor-pointer"
                  title="Clear search"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {activeTab === "chats" && <ChatsList />}
            {activeTab === "contacts" && <ContactList />}
            {activeTab === "requests" && <RequestsList />}
          </div>
        </div>

        {/* RIGHT SIDE */}
        <div className="flex-1 flex flex-col bg-slate-900/50 backdrop-blur-sm">
          {selectedUser ? <ChatContainer /> : <NoConversationPlaceholder />}
        </div>
      </BorderAnimatedContainer>
    </div>
  );
}

export default ChatPage;