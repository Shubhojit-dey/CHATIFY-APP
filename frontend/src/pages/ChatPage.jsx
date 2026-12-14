import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { SearchIcon, UsersIcon, XIcon } from "lucide-react";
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
import ImageLightbox from "../components/ImageLightbox";
import CreateGroupModal from "../components/CreateGroupModal";

function ChatPage() {
  const {
    activeTab,
    setActiveTab,
    chats,
    groups,
    allContacts,
    getAllContacts,
    getMyChatPartners,
    setSelectedUser,
    setSelectedGroup,
    selectedUser,
    selectedGroup,
    searchQuery,
    setSearchQuery,
    getFriendOverview,
    getMyGroups,
    subscribeToGlobalEvents,
  } = useChatStore();
  const { socket } = useAuthStore();
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [pendingTarget, setPendingTarget] = useState(null);
  const fetchedTargetRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    getFriendOverview();
    getMyGroups();
  }, [getFriendOverview, getMyGroups]);

  useEffect(() => {
    subscribeToGlobalEvents();
  }, [socket, subscribeToGlobalEvents]);

  // Capture ?chat=, ?group=, or ?tab=requests when opened from a notification
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    const chatUserId = searchParams.get("chat");
    const groupId = searchParams.get("group");

    if (tabParam === "requests") {
      setActiveTab("requests");
      getFriendOverview();
      setSearchParams({}, { replace: true });
      return;
    }

    if (groupId) {
      fetchedTargetRef.current = null;
      setPendingTarget({ type: "group", id: String(groupId) });
      setSearchParams({}, { replace: true });
      return;
    }

    if (chatUserId) {
      fetchedTargetRef.current = null;
      setPendingTarget({ type: "chat", id: String(chatUserId) });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, setActiveTab, getFriendOverview]);

  // Capture notification clicks when the app is already open in the background
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const handleServiceWorkerMessage = (event) => {
      if (event.data?.type !== "CHATIFY_NOTIFICATION_CLICK") return;
      const { type, senderId, groupId } = event.data.data || {};

      if (type === "friend_request") {
        setActiveTab("requests");
        getFriendOverview();
      } else if (groupId) {
        fetchedTargetRef.current = null;
        setPendingTarget({ type: "group", id: String(groupId) });
      } else if (senderId) {
        fetchedTargetRef.current = null;
        setPendingTarget({ type: "chat", id: String(senderId) });
      }
    };

    navigator.serviceWorker.addEventListener("message", handleServiceWorkerMessage);
    return () =>
      navigator.serviceWorker.removeEventListener("message", handleServiceWorkerMessage);
  }, [setActiveTab, getFriendOverview]);

  // Resolve and open the target chat or group once user/group data is loaded
  useEffect(() => {
    if (!pendingTarget) return;

    if (pendingTarget.type === "chat") {
      const targetUser =
        chats.find((c) => String(c._id) === pendingTarget.id) ||
        allContacts.find((c) => String(c._id) === pendingTarget.id);

      if (targetUser) {
        setActiveTab("chats");
        setSelectedUser(targetUser);
        setPendingTarget(null);
      } else if (fetchedTargetRef.current !== `chat-${pendingTarget.id}`) {
        fetchedTargetRef.current = `chat-${pendingTarget.id}`;
        getAllContacts();
        getMyChatPartners();
      }
      return;
    }

    if (pendingTarget.type === "group") {
      const targetGroup = groups.find((g) => String(g._id) === pendingTarget.id);

      if (targetGroup) {
        setActiveTab("chats");
        setSelectedGroup(targetGroup);
        setPendingTarget(null);
      } else if (fetchedTargetRef.current !== `group-${pendingTarget.id}`) {
        fetchedTargetRef.current = `group-${pendingTarget.id}`;
        getMyGroups();
      }
    }
  }, [
    pendingTarget,
    chats,
    allContacts,
    groups,
    setActiveTab,
    setSelectedUser,
    setSelectedGroup,
    getAllContacts,
    getMyChatPartners,
    getMyGroups,
  ]);

  const hasActiveConversation = Boolean(selectedUser || selectedGroup);

  return (
    <div className="relative w-full max-w-6xl h-full md:h-[800px] md:max-h-[90vh]">
      <BorderAnimatedContainer className="w-full h-full flex">
        {/* LEFT SIDEBAR: Full width on mobile when no chat is open; fixed 320px on desktop */}
        <div
          className={`${
            hasActiveConversation ? "hidden md:flex" : "flex"
          } w-full md:w-80 bg-slate-800/50 backdrop-blur-sm flex-col border-r border-slate-700/50 h-full`}
        >
          <ProfileHeader />
          <ActiveTabSwitch />

          {/* SEARCH BAR + NEW GROUP BUTTON */}
          <div className="px-3 sm:px-4 pt-2 pb-1 flex items-center gap-2">
            <div className="relative flex items-center flex-1">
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

            <button
              type="button"
              onClick={() => setIsCreateGroupOpen(true)}
              title="Create new group chat"
              className="p-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 transition cursor-pointer shrink-0"
            >
              <UsersIcon className="size-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 safe-bottom">
            {activeTab === "chats" && (
              <ChatsList onOpenCreateGroup={() => setIsCreateGroupOpen(true)} />
            )}
            {activeTab === "contacts" && <ContactList />}
            {activeTab === "requests" && <RequestsList />}
          </div>
        </div>

        {/* RIGHT CHAT AREA: Full width on mobile when a chat or group is selected */}
        <div
          className={`${
            !hasActiveConversation ? "hidden md:flex" : "flex"
          } flex-1 flex-col bg-slate-900/50 backdrop-blur-sm min-w-0 h-full`}
        >
          {hasActiveConversation ? <ChatContainer /> : <NoConversationPlaceholder />}
        </div>
      </BorderAnimatedContainer>

      {/* FULL-SCREEN IMAGE LIGHTBOX MODAL */}
      <ImageLightbox />

      {/* CREATE GROUP MODAL */}
      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
      />
    </div>
  );
}

export default ChatPage;