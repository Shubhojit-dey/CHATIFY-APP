import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";
import { useAuthStore } from "./useAuthStore";
import { playLoudNotificationSound } from "../lib/notificationSound";

export const useChatStore = create((set, get) => ({
  allContacts: [],
  chats: [],
  groups: [],
  messages: [],
  activeTab: "chats",
  searchQuery: "",
  selectedUser: null,
  selectedGroup: null,
  replyingTo: null,
  editingMessage: null,
  typingUsers: [],
  groupTypingUsers: {},
  lightboxImage: null,

  friends: [],
  blockedUsers: [],
  blockedByUsers: [],
  incomingRequests: [],
  outgoingRequests: [],

  isUsersLoading: false,
  isMessagesLoading: false,
  // Sound is ON by default unless explicitly muted by the user
  isSoundEnabled: localStorage.getItem("isSoundEnabled") !== "false",

  toggleSound: () => {
    const nextValue = !get().isSoundEnabled;
    localStorage.setItem("isSoundEnabled", String(nextValue));
    set({ isSoundEnabled: nextValue });
  },

  resetChatState: () =>
    set({
      allContacts: [],
      chats: [],
      groups: [],
      messages: [],
      activeTab: "chats",
      searchQuery: "",
      selectedUser: null,
      selectedGroup: null,
      replyingTo: null,
      editingMessage: null,
      typingUsers: [],
      groupTypingUsers: {},
      lightboxImage: null,
      friends: [],
      blockedUsers: [],
      blockedByUsers: [],
      incomingRequests: [],
      outgoingRequests: [],
    }),

  setActiveTab: (tab) => set({ activeTab: tab }),
  setSearchQuery: (query) => set({ searchQuery: query }),

  setSelectedUser: (selectedUser) =>
    set((state) => ({
      selectedUser,
      selectedGroup: null,
      replyingTo: null,
      editingMessage: null,
      chats: selectedUser
        ? state.chats.map((chat) =>
            chat._id === selectedUser._id ? { ...chat, unreadCount: 0 } : chat
          )
        : state.chats,
    })),

  setSelectedGroup: (selectedGroup) =>
    set((state) => ({
      selectedGroup,
      selectedUser: null,
      replyingTo: null,
      editingMessage: null,
      groups: selectedGroup
        ? state.groups.map((grp) =>
            grp._id === selectedGroup._id ? { ...grp, unreadCount: 0 } : grp
          )
        : state.groups,
    })),

  setReplyingTo: (message) => set({ replyingTo: message, editingMessage: null }),
  clearReplyingTo: () => set({ replyingTo: null }),

  setEditingMessage: (message) => set({ editingMessage: message, replyingTo: null }),
  clearEditingMessage: () => set({ editingMessage: null }),

  setLightboxImage: (imageUrl) => set({ lightboxImage: imageUrl }),

  syncSidebarPreview: (partnerId, message, incrementUnread = false) => {
    const { chats, getMyChatPartners } = get();
    const existingIndex = chats.findIndex((c) => c._id === partnerId);

    if (existingIndex === -1) {
      getMyChatPartners();
      return;
    }

    const existingChat = chats[existingIndex];
    const updatedChat = {
      ...existingChat,
      lastMessage: {
        _id: message._id,
        text: message.text || "",
        image: message.image || "",
        audio: message.audio || "",
        fileUrl: message.fileUrl || "",
        fileName: message.fileName || "",
        fileType: message.fileType || "",
        sticker: message.sticker || "",
        senderId: message.senderId,
        createdAt: message.createdAt || new Date().toISOString(),
        isDelivered: Boolean(message.isDelivered),
        isRead: Boolean(message.isRead),
        isDeletedForEveryone: Boolean(message.isDeletedForEveryone),
      },
      unreadCount: incrementUnread ? (existingChat.unreadCount || 0) + 1 : 0,
    };

    const remainingChats = chats.filter((c) => c._id !== partnerId);
    set({ chats: [updatedChat, ...remainingChats] });
  },

  syncGroupSidebarPreview: (groupId, message, incrementUnread = false) => {
    const { groups, getMyGroups } = get();
    const existingIndex = groups.findIndex((g) => g._id === groupId);

    if (existingIndex === -1) {
      getMyGroups();
      return;
    }

    const senderObj = typeof message.senderId === "object" ? message.senderId : null;
    const existingGroup = groups[existingIndex];

    const updatedGroup = {
      ...existingGroup,
      lastMessage: {
        _id: message._id,
        text: message.text || "",
        image: message.image || "",
        audio: message.audio || "",
        fileUrl: message.fileUrl || "",
        fileName: message.fileName || "",
        fileType: message.fileType || "",
        sticker: message.sticker || "",
        senderId: senderObj?._id || message.senderId,
        senderName: senderObj?.username || message.senderName || "Member",
        createdAt: message.createdAt || new Date().toISOString(),
        isDeletedForEveryone: Boolean(message.isDeletedForEveryone),
      },
      unreadCount: incrementUnread ? (existingGroup.unreadCount || 0) + 1 : 0,
    };

    const remainingGroups = groups.filter((g) => g._id !== groupId);
    set({ groups: [updatedGroup, ...remainingGroups] });
  },

  getMyGroups: async () => {
    try {
      const res = await axiosInstance.get("/groups");
      set({ groups: res.data.groups || [] });
    } catch (error) {
      console.error("Failed to load groups:", error);
    }
  },

  createGroup: async ({ name, description, avatar, memberIds }) => {
    try {
      const res = await axiosInstance.post("/groups", {
        name,
        description,
        avatar,
        memberIds,
      });
      const newGroup = res.data.group;
      set((state) => ({
        groups: [newGroup, ...state.groups.filter((g) => g._id !== newGroup._id)],
        selectedGroup: newGroup,
        selectedUser: null,
        activeTab: "chats",
      }));
      toast.success(`Group "${newGroup.name}" created!`);
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to create group");
      return false;
    }
  },

  getGroupMessages: async (groupId) => {
    set({ isMessagesLoading: true });
    try {
      const res = await axiosInstance.get(`/groups/${groupId}/messages`);
      set((state) => ({
        messages: res.data.messages || [],
        groups: state.groups.map((grp) =>
          grp._id === groupId ? { ...grp, unreadCount: 0 } : grp
        ),
      }));
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to load group messages");
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  sendGroupMessage: async (messageData) => {
    const { selectedGroup, messages, replyingTo, syncGroupSidebarPreview } = get();
    const { authUser } = useAuthStore.getState();

    if (!selectedGroup || !authUser) return;

    const isFileImage = messageData.file?.type?.startsWith("image/");
    const tempId = `temp-${Date.now()}`;
    const optimisticMessage = {
      _id: tempId,
      senderId: {
        _id: authUser._id,
        username: authUser.username,
        profilePicture: authUser.profilePicture,
      },
      groupId: selectedGroup._id,
      text: messageData.text || "",
      image: messageData.image || (isFileImage ? messageData.file?.data : ""),
      audio: messageData.audio || "",
      audioDuration: messageData.audioDuration || 0,
      fileUrl: !isFileImage && messageData.file ? messageData.file.data : "",
      fileName: messageData.file?.name || "",
      fileType: messageData.file?.type || "",
      fileSize: messageData.file?.size || 0,
      sticker: messageData.sticker || "",
      replyTo: replyingTo || null,
      reactions: [],
      isEdited: false,
      isPinned: false,
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };

    set({
      messages: [...messages, optimisticMessage],
      replyingTo: null,
    });

    try {
      const payload = {
        ...messageData,
        replyTo: replyingTo?._id || null,
      };
      const res = await axiosInstance.post(
        `/groups/${selectedGroup._id}/messages`,
        payload
      );
      const savedMessage = res.data.message;

      set((state) => ({
        messages: state.messages.map((msg) => (msg._id === tempId ? savedMessage : msg)),
      }));

      syncGroupSidebarPreview(selectedGroup._id, savedMessage, false);
    } catch (error) {
      set((state) => ({
        messages: state.messages.filter((msg) => msg._id !== tempId),
      }));
      toast.error(error.response?.data?.error || "Failed to send group message");
    }
  },

  markGroupMessagesAsRead: async (groupId) => {
    try {
      await axiosInstance.put(`/groups/${groupId}/read`);
    } catch (error) {
      console.error("Error marking group messages as read:", error);
    }
  },

  updateGroupInfo: async (groupId, data) => {
    try {
      const res = await axiosInstance.put(`/groups/${groupId}`, data);
      const updated = res.data.group;
      set((state) => ({
        groups: state.groups.map((g) =>
          g._id === groupId ? { ...g, ...updated } : g
        ),
        selectedGroup:
          state.selectedGroup?._id === groupId
            ? { ...state.selectedGroup, ...updated }
            : state.selectedGroup,
      }));
      toast.success("Group details updated");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to update group");
      return false;
    }
  },

  addGroupMembers: async (groupId, memberIds) => {
    try {
      const res = await axiosInstance.post(`/groups/${groupId}/members`, { memberIds });
      const updated = res.data.group;
      set((state) => ({
        groups: state.groups.map((g) =>
          g._id === groupId ? { ...g, ...updated } : g
        ),
        selectedGroup:
          state.selectedGroup?._id === groupId
            ? { ...state.selectedGroup, ...updated }
            : state.selectedGroup,
      }));
      toast.success("Members added to group");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to add members");
      return false;
    }
  },

  removeGroupMember: async (groupId, memberId) => {
    try {
      const res = await axiosInstance.delete(`/groups/${groupId}/members/${memberId}`);
      const updated = res.data.group;
      set((state) => ({
        groups: state.groups.map((g) =>
          g._id === groupId ? { ...g, ...updated } : g
        ),
        selectedGroup:
          state.selectedGroup?._id === groupId
            ? { ...state.selectedGroup, ...updated }
            : state.selectedGroup,
      }));
      toast.success("Member removed from group");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to remove member");
    }
  },

  leaveGroup: async (groupId) => {
    try {
      await axiosInstance.post(`/groups/${groupId}/leave`);
      set((state) => ({
        groups: state.groups.filter((g) => g._id !== groupId),
        selectedGroup:
          state.selectedGroup?._id === groupId ? null : state.selectedGroup,
        messages: state.selectedGroup?._id === groupId ? [] : state.messages,
      }));
      toast.success("You left the group");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to leave group");
    }
  },

  deleteGroup: async (groupId) => {
    try {
      await axiosInstance.delete(`/groups/${groupId}`);
      set((state) => ({
        groups: state.groups.filter((g) => g._id !== groupId),
        selectedGroup:
          state.selectedGroup?._id === groupId ? null : state.selectedGroup,
        messages: state.selectedGroup?._id === groupId ? [] : state.messages,
      }));
      toast.success("Group deleted permanently");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to delete group");
    }
  },

  getFriendOverview: async () => {
    try {
      const res = await axiosInstance.get("/friends/overview");
      set({
        friends: (res.data.friends || []).map((id) => id.toString()),
        blockedUsers: (res.data.blockedUsers || []).map((id) => id.toString()),
        blockedByUsers: (res.data.blockedByUsers || []).map((id) => id.toString()),
        incomingRequests: res.data.incomingRequests || [],
        outgoingRequests: res.data.outgoingRequests || [],
      });
    } catch (error) {
      console.error("Failed to fetch friend overview:", error);
    }
  },

  sendFriendRequest: async (receiverId) => {
    try {
      const res = await axiosInstance.post(`/friends/request/${receiverId}`);
      set({
        outgoingRequests: [res.data.request, ...get().outgoingRequests],
      });
      toast.success("Conversation request sent!");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to send request");
    }
  },

  acceptFriendRequest: async (requestId) => {
    try {
      const res = await axiosInstance.post(`/friends/accept/${requestId}`);
      const friendId = res.data.friendId;

      set({
        friends: [...new Set([...get().friends, friendId])],
        incomingRequests: get().incomingRequests.filter((r) => r._id !== requestId),
      });

      toast.success("Conversation request accepted!");
      get().getMyChatPartners();
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to accept request");
    }
  },

  rejectFriendRequest: async (requestId) => {
    try {
      await axiosInstance.post(`/friends/reject/${requestId}`);
      set({
        incomingRequests: get().incomingRequests.filter((r) => r._id !== requestId),
      });
      toast.success("Conversation request declined");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to decline request");
    }
  },

  cancelFriendRequest: async (requestId) => {
    try {
      await axiosInstance.delete(`/friends/cancel/${requestId}`);
      set({
        outgoingRequests: get().outgoingRequests.filter((r) => r._id !== requestId),
      });
      toast.success("Request cancelled");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to cancel request");
    }
  },

  blockUser: async (userId) => {
    try {
      await axiosInstance.post(`/friends/block/${userId}`);
      set({
        blockedUsers: [...new Set([...get().blockedUsers, userId])],
        incomingRequests: get().incomingRequests.filter(
          (r) => r.senderId?._id !== userId
        ),
        outgoingRequests: get().outgoingRequests.filter(
          (r) => r.receiverId?._id !== userId
        ),
      });
      toast.success("User blocked");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to block user");
    }
  },

  unblockUser: async (userId) => {
    try {
      await axiosInstance.post(`/friends/unblock/${userId}`);
      set({
        blockedUsers: get().blockedUsers.filter((id) => id !== userId),
      });
      toast.success("User unblocked");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to unblock user");
    }
  },

  getAllContacts: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/contacts");
      const contacts = res.data.contacts || [];
      set((state) => {
        const refreshedSelected = state.selectedUser
          ? contacts.find((c) => c._id === state.selectedUser._id) || state.selectedUser
          : null;
        return {
          allContacts: contacts,
          selectedUser: refreshedSelected,
        };
      });
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to load contacts");
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMyChatPartners: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/chats");
      const chatPartners = res.data.chatPartners || [];
      set((state) => {
        const refreshedSelected = state.selectedUser
          ? chatPartners.find((c) => c._id === state.selectedUser._id) ||
            state.selectedUser
          : null;
        return {
          chats: chatPartners,
          selectedUser: refreshedSelected,
        };
      });
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to load chats");
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMessagesByUserId: async (userId) => {
    set({ isMessagesLoading: true });
    try {
      const res = await axiosInstance.get(`/messages/${userId}`);
      set((state) => ({
        messages: res.data.messages || [],
        chats: state.chats.map((chat) =>
          chat._id === userId ? { ...chat, unreadCount: 0 } : chat
        ),
      }));
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to load messages");
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  sendMessage: async (messageData) => {
    const { selectedUser, messages, replyingTo, syncSidebarPreview } = get();
    const { authUser } = useAuthStore.getState();

    const isFileImage = messageData.file?.type?.startsWith("image/");
    const tempId = `temp-${Date.now()}`;
    const optimisticMessage = {
      _id: tempId,
      senderId: authUser._id,
      receiverId: selectedUser._id,
      text: messageData.text || "",
      image: messageData.image || (isFileImage ? messageData.file?.data : ""),
      audio: messageData.audio || "",
      audioDuration: messageData.audioDuration || 0,
      fileUrl: !isFileImage && messageData.file ? messageData.file.data : "",
      fileName: messageData.file?.name || "",
      fileType: messageData.file?.type || "",
      fileSize: messageData.file?.size || 0,
      sticker: messageData.sticker || "",
      replyTo: replyingTo || null,
      reactions: [],
      isDelivered: false,
      isRead: false,
      isEdited: false,
      isPinned: false,
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };

    set({
      messages: [...messages, optimisticMessage],
      replyingTo: null,
    });

    try {
      const payload = {
        ...messageData,
        replyTo: replyingTo?._id || null,
      };
      const res = await axiosInstance.post(`/messages/send/${selectedUser._id}`, payload);
      const savedMessage = res.data.message;

      set((state) => ({
        messages: state.messages.map((msg) => (msg._id === tempId ? savedMessage : msg)),
      }));

      syncSidebarPreview(selectedUser._id, savedMessage, false);
    } catch (error) {
      set((state) => ({
        messages: state.messages.filter((msg) => msg._id !== tempId),
      }));
      toast.error(error.response?.data?.error || "Failed to send message");
    }
  },

  editMessage: async (messageId, newText) => {
    const previousMessages = get().messages;
    const previousChats = get().chats;
    const previousGroups = get().groups;

    set((state) => ({
      editingMessage: null,
      messages: state.messages.map((msg) => {
        const updatedMsg =
          msg._id === messageId
            ? { ...msg, text: newText, isEdited: true, editedAt: new Date().toISOString() }
            : msg;

        if (updatedMsg.replyTo?._id === messageId) {
          return {
            ...updatedMsg,
            replyTo: { ...updatedMsg.replyTo, text: newText },
          };
        }
        return updatedMsg;
      }),
      chats: state.chats.map((chat) =>
        chat.lastMessage?._id === messageId
          ? {
              ...chat,
              lastMessage: { ...chat.lastMessage, text: newText },
            }
          : chat
      ),
      groups: state.groups.map((grp) =>
        grp.lastMessage?._id === messageId
          ? {
              ...grp,
              lastMessage: { ...grp.lastMessage, text: newText },
            }
          : grp
      ),
    }));

    try {
      const res = await axiosInstance.put(`/messages/edit/${messageId}`, {
        text: newText,
      });

      set((state) => ({
        messages: state.messages.map((msg) =>
          msg._id === messageId
            ? {
                ...msg,
                text: res.data.text,
                isEdited: res.data.isEdited,
                editedAt: res.data.editedAt,
              }
            : msg
        ),
      }));
    } catch (error) {
      set({ messages: previousMessages, chats: previousChats, groups: previousGroups });
      toast.error(error.response?.data?.error || "Failed to edit message");
    }
  },

  togglePinMessage: async (messageId) => {
    const previousMessages = get().messages;
    const { authUser } = useAuthStore.getState();

    set((state) => ({
      messages: state.messages.map((msg) => {
        if (msg._id !== messageId) return msg;
        const nextPinned = !msg.isPinned;
        return {
          ...msg,
          isPinned: nextPinned,
          pinnedBy: nextPinned ? authUser?._id : null,
          pinnedAt: nextPinned ? new Date().toISOString() : null,
        };
      }),
    }));

    try {
      const res = await axiosInstance.put(`/messages/pin/${messageId}`);
      set((state) => ({
        messages: state.messages.map((msg) =>
          msg._id === messageId
            ? {
                ...msg,
                isPinned: res.data.isPinned,
                pinnedBy: res.data.pinnedBy,
                pinnedAt: res.data.pinnedAt,
              }
            : msg
        ),
      }));
      toast.success(res.data.isPinned ? "Message pinned" : "Message unpinned");
    } catch (error) {
      set({ messages: previousMessages });
      toast.error(error.response?.data?.error || "Failed to update pin");
    }
  },

  markMessagesAsRead: async (senderId) => {
    try {
      await axiosInstance.put(`/messages/read/${senderId}`);
    } catch (error) {
      console.error("Error marking messages as read:", error);
    }
  },

  reactToMessage: async (messageId, emoji) => {
    const { authUser } = useAuthStore.getState();
    const myId = authUser._id;

    set({
      messages: get().messages.map((msg) => {
        if (msg._id !== messageId) return msg;
        const reactions = [...(msg.reactions || [])];
        const existingIndex = reactions.findIndex((r) => r.userId === myId);
        if (existingIndex > -1) {
          if (reactions[existingIndex].emoji === emoji) {
            reactions.splice(existingIndex, 1);
          } else {
            reactions[existingIndex] = { userId: myId, emoji };
          }
        } else {
          reactions.push({ userId: myId, emoji });
        }
        return { ...msg, reactions };
      }),
    });

    try {
      const res = await axiosInstance.post(`/messages/react/${messageId}`, { emoji });
      set({
        messages: get().messages.map((msg) =>
          msg._id === messageId ? { ...msg, reactions: res.data.reactions } : msg
        ),
      });
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to react");
    }
  },

  deleteMessage: async (messageId, deleteType = "me") => {
    try {
      await axiosInstance.delete(`/messages/${messageId}?type=${deleteType}`);

      if (deleteType === "everyone") {
        set((state) => ({
          editingMessage:
            state.editingMessage?._id === messageId ? null : state.editingMessage,
          messages: state.messages.map((msg) =>
            msg._id === messageId
              ? {
                  ...msg,
                  isDeletedForEveryone: true,
                  isPinned: false,
                  pinnedBy: null,
                  pinnedAt: null,
                  text: "",
                  image: "",
                  audio: "",
                  fileUrl: "",
                  fileName: "",
                  fileType: "",
                  fileSize: 0,
                  sticker: "",
                  reactions: [],
                }
              : msg
          ),
          chats: state.chats.map((chat) =>
            chat.lastMessage?._id === messageId
              ? {
                  ...chat,
                  lastMessage: {
                    ...chat.lastMessage,
                    isDeletedForEveryone: true,
                    text: "",
                    image: "",
                    audio: "",
                    fileUrl: "",
                    fileName: "",
                    sticker: "",
                  },
                }
              : chat
          ),
          groups: state.groups.map((grp) =>
            grp.lastMessage?._id === messageId
              ? {
                  ...grp,
                  lastMessage: {
                    ...grp.lastMessage,
                    isDeletedForEveryone: true,
                    text: "",
                    image: "",
                    audio: "",
                    fileUrl: "",
                    fileName: "",
                    sticker: "",
                  },
                }
              : grp
          ),
        }));
      } else {
        const wasDirectLast = get().chats.some(
          (chat) => chat.lastMessage?._id === messageId
        );
        const wasGroupLast = get().groups.some(
          (grp) => grp.lastMessage?._id === messageId
        );

        set((state) => ({
          editingMessage:
            state.editingMessage?._id === messageId ? null : state.editingMessage,
          messages: state.messages.filter((msg) => msg._id !== messageId),
        }));

        if (wasDirectLast) get().getMyChatPartners();
        if (wasGroupLast) get().getMyGroups();
      }
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to delete message");
    }
  },

  subscribeToGlobalEvents: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    socket.off("newFriendRequest");
    socket.off("friendRequestAccepted");
    socket.off("friendRequestRejected");
    socket.off("friendRequestCancelled");
    socket.off("blockStatusUpdated");
    socket.off("userProfileUpdated");
    socket.off("userLastSeenUpdated");
    socket.off("userAccountDeleted");
    socket.off("newMessage");
    socket.off("messageEdited");
    socket.off("messagePinned");
    socket.off("userTyping");
    socket.off("userStopTyping");
    socket.off("messagesDelivered");
    socket.off("messagesRead");
    socket.off("messageReaction");
    socket.off("messageDeleted");
    socket.off("groupCreated");
    socket.off("newGroupMessage");
    socket.off("groupUpdated");
    socket.off("removedFromGroup");
    socket.off("groupDeleted");
    socket.off("groupUserTyping");
    socket.off("groupUserStopTyping");

    socket.on("newFriendRequest", (request) => {
      set({
        incomingRequests: [
          request,
          ...get().incomingRequests.filter((r) => r._id !== request._id),
        ],
      });
      toast(`${request.senderId?.username || "Someone"} sent you a chat request!`, {
        icon: "👋",
      });

      if (get().isSoundEnabled) {
        playLoudNotificationSound();
      }
    });

    socket.on("friendRequestAccepted", ({ requestId, user }) => {
      set({
        friends: [...new Set([...get().friends, user._id])],
        outgoingRequests: get().outgoingRequests.filter((r) => r._id !== requestId),
      });
      toast.success(`${user.username} accepted your conversation request!`);
      get().getMyChatPartners();
    });

    socket.on("friendRequestRejected", ({ requestId, byUsername }) => {
      set({
        outgoingRequests: get().outgoingRequests.filter((r) => r._id !== requestId),
      });
      toast.error(`${byUsername} declined your conversation request`);
    });

    socket.on("friendRequestCancelled", ({ requestId }) => {
      set({
        incomingRequests: get().incomingRequests.filter((r) => r._id !== requestId),
      });
    });

    socket.on("blockStatusUpdated", () => {
      get().getFriendOverview();
    });

    socket.on("userLastSeenUpdated", ({ userId, lastSeen }) => {
      const updateLastSeen = (u) =>
        u && u._id === userId ? { ...u, lastSeen } : u;

      set((state) => ({
        chats: state.chats.map(updateLastSeen),
        allContacts: state.allContacts.map(updateLastSeen),
        selectedUser: updateLastSeen(state.selectedUser),
      }));
    });

    socket.on("userProfileUpdated", ({ userId, username, email, profilePicture }) => {
      const updateUserObj = (u) =>
        u && u._id === userId ? { ...u, username, email, profilePicture } : u;

      set({
        chats: get().chats.map(updateUserObj),
        allContacts: get().allContacts.map(updateUserObj),
        selectedUser: updateUserObj(get().selectedUser),
        groups: get().groups.map((grp) => ({
          ...grp,
          admin: updateUserObj(grp.admin),
          members: (grp.members || []).map(updateUserObj),
        })),
        selectedGroup: get().selectedGroup
          ? {
              ...get().selectedGroup,
              admin: updateUserObj(get().selectedGroup.admin),
              members: (get().selectedGroup.members || []).map(updateUserObj),
            }
          : null,
        incomingRequests: get().incomingRequests.map((req) => ({
          ...req,
          senderId: updateUserObj(req.senderId),
        })),
        outgoingRequests: get().outgoingRequests.map((req) => ({
          ...req,
          receiverId: updateUserObj(req.receiverId),
        })),
      });
    });

    socket.on("userAccountDeleted", ({ userId }) => {
      const currentSelected = get().selectedUser;
      set({
        chats: get().chats.filter((u) => u._id !== userId),
        allContacts: get().allContacts.filter((u) => u._id !== userId),
        friends: get().friends.filter((id) => id !== userId),
        blockedUsers: get().blockedUsers.filter((id) => id !== userId),
        blockedByUsers: get().blockedByUsers.filter((id) => id !== userId),
        incomingRequests: get().incomingRequests.filter((r) => r.senderId?._id !== userId),
        outgoingRequests: get().outgoingRequests.filter((r) => r.receiverId?._id !== userId),
        selectedUser: currentSelected?._id === userId ? null : currentSelected,
        messages: currentSelected?._id === userId ? [] : get().messages,
      });
    });

    socket.on("newMessage", (newMessage) => {
      const { selectedUser, isSoundEnabled, syncSidebarPreview } = get();
      const senderIdStr =
        typeof newMessage.senderId === "object"
          ? newMessage.senderId?._id?.toString()
          : newMessage.senderId?.toString();
      const isChatOpenWithSender = selectedUser?._id?.toString() === senderIdStr;

      set((state) => ({
        typingUsers: state.typingUsers.filter((id) => id?.toString() !== senderIdStr),
      }));

      if (isChatOpenWithSender) {
        set((state) => ({
          messages: state.messages.some((m) => m._id === newMessage._id)
            ? state.messages
            : [...state.messages, newMessage],
        }));
        syncSidebarPreview(senderIdStr, newMessage, false);
        get().markMessagesAsRead(senderIdStr);
      } else if (senderIdStr) {
        syncSidebarPreview(senderIdStr, newMessage, true);
      }

      if (isSoundEnabled) {
        playLoudNotificationSound();
      }
    });

    socket.on("groupCreated", (newGroup) => {
      const myId = useAuthStore.getState().authUser?._id;
      const adminId =
        typeof newGroup.admin === "object" ? newGroup.admin?._id : newGroup.admin;

      set((state) => ({
        groups: [newGroup, ...state.groups.filter((g) => g._id !== newGroup._id)],
      }));

      if (adminId !== myId) {
        toast(`You were added to group "${newGroup.name}"`, { icon: "👥" });
      }
    });

    socket.on("newGroupMessage", (newMessage) => {
      const { selectedGroup, isSoundEnabled, syncGroupSidebarPreview } = get();
      const myId = useAuthStore.getState().authUser?._id;
      const senderIdStr =
        typeof newMessage.senderId === "object"
          ? newMessage.senderId?._id
          : newMessage.senderId;

      if (senderIdStr === myId) return;

      const groupIdStr = newMessage.groupId?.toString();
      const isGroupOpen = selectedGroup?._id === groupIdStr;

      set((state) => {
        const currentGroupTyping = { ...(state.groupTypingUsers[groupIdStr] || {}) };
        delete currentGroupTyping[senderIdStr];
        return {
          groupTypingUsers: {
            ...state.groupTypingUsers,
            [groupIdStr]: currentGroupTyping,
          },
        };
      });

      if (isGroupOpen) {
        set((state) => ({
          messages: state.messages.some((m) => m._id === newMessage._id)
            ? state.messages
            : [...state.messages, newMessage],
        }));
        syncGroupSidebarPreview(groupIdStr, newMessage, false);
        get().markGroupMessagesAsRead(groupIdStr);
      } else {
        syncGroupSidebarPreview(groupIdStr, newMessage, true);
      }

      if (isSoundEnabled) {
        playLoudNotificationSound();
      }
    });

    socket.on("groupUpdated", (updatedGroup) => {
      set((state) => ({
        groups: state.groups.map((g) =>
          g._id === updatedGroup._id ? { ...g, ...updatedGroup } : g
        ),
        selectedGroup:
          state.selectedGroup?._id === updatedGroup._id
            ? { ...state.selectedGroup, ...updatedGroup }
            : state.selectedGroup,
      }));
    });

    socket.on("removedFromGroup", ({ groupId, groupName }) => {
      set((state) => ({
        groups: state.groups.filter((g) => g._id !== groupId),
        selectedGroup:
          state.selectedGroup?._id === groupId ? null : state.selectedGroup,
        messages: state.selectedGroup?._id === groupId ? [] : state.messages,
      }));
      toast.error(`You were removed from "${groupName}"`);
    });

    socket.on("groupDeleted", ({ groupId, groupName }) => {
      set((state) => ({
        groups: state.groups.filter((g) => g._id !== groupId),
        selectedGroup:
          state.selectedGroup?._id === groupId ? null : state.selectedGroup,
        messages: state.selectedGroup?._id === groupId ? [] : state.messages,
      }));
      toast(`Group "${groupName}" was deleted by admin`);
    });

    socket.on("groupUserTyping", ({ groupId, senderId, senderName }) => {
      const myId = useAuthStore.getState().authUser?._id;
      if (senderId === myId) return;

      set((state) => ({
        groupTypingUsers: {
          ...state.groupTypingUsers,
          [groupId]: {
            ...(state.groupTypingUsers[groupId] || {}),
            [senderId]: senderName,
          },
        },
      }));
    });

    socket.on("groupUserStopTyping", ({ groupId, senderId }) => {
      set((state) => {
        const currentGroupTyping = { ...(state.groupTypingUsers[groupId] || {}) };
        delete currentGroupTyping[senderId];
        return {
          groupTypingUsers: {
            ...state.groupTypingUsers,
            [groupId]: currentGroupTyping,
          },
        };
      });
    });

    socket.on("messageEdited", ({ messageId, text, isEdited, editedAt }) => {
      set((state) => ({
        messages: state.messages.map((msg) => {
          const updated =
            msg._id === messageId ? { ...msg, text, isEdited, editedAt } : msg;
          if (updated.replyTo?._id === messageId) {
            return {
              ...updated,
              replyTo: { ...updated.replyTo, text },
            };
          }
          return updated;
        }),
        chats: state.chats.map((chat) =>
          chat.lastMessage?._id === messageId
            ? {
                ...chat,
                lastMessage: { ...chat.lastMessage, text },
              }
            : chat
        ),
        groups: state.groups.map((grp) =>
          grp.lastMessage?._id === messageId
            ? {
                ...grp,
                lastMessage: { ...grp.lastMessage, text },
              }
            : grp
        ),
      }));
    });

    socket.on("messagePinned", ({ messageId, isPinned, pinnedBy, pinnedAt }) => {
      set((state) => ({
        messages: state.messages.map((msg) =>
          msg._id === messageId ? { ...msg, isPinned, pinnedBy, pinnedAt } : msg
        ),
      }));
    });

    socket.on("userTyping", ({ senderId }) => {
      const current = get().typingUsers;
      if (!current.includes(senderId)) {
        set({ typingUsers: [...current, senderId] });
      }
    });

    socket.on("userStopTyping", ({ senderId }) => {
      set({
        typingUsers: get().typingUsers.filter((id) => id !== senderId),
      });
    });

    socket.on("messagesDelivered", ({ byUserId, deliveredAt }) => {
      set((state) => ({
        messages: state.messages.map((msg) => {
          const receiverIdStr =
            typeof msg.receiverId === "object"
              ? msg.receiverId?._id?.toString()
              : msg.receiverId?.toString();
          return receiverIdStr === byUserId?.toString() && !msg.isDelivered
            ? { ...msg, isDelivered: true, deliveredAt }
            : msg;
        }),
        chats: state.chats.map((chat) =>
          chat._id?.toString() === byUserId?.toString() && chat.lastMessage
            ? {
                ...chat,
                lastMessage: { ...chat.lastMessage, isDelivered: true },
              }
            : chat
        ),
      }));
    });

    socket.on("messagesRead", ({ byUserId }) => {
      set((state) => ({
        messages: state.messages.map((msg) => {
          const receiverIdStr =
            typeof msg.receiverId === "object"
              ? msg.receiverId?._id?.toString()
              : msg.receiverId?.toString();
          return receiverIdStr === byUserId?.toString()
            ? { ...msg, isDelivered: true, isRead: true }
            : msg;
        }),
        chats: state.chats.map((chat) =>
          chat._id?.toString() === byUserId?.toString() && chat.lastMessage
            ? {
                ...chat,
                lastMessage: {
                  ...chat.lastMessage,
                  isDelivered: true,
                  isRead: true,
                },
              }
            : chat
        ),
      }));
    });

    socket.on("messageReaction", ({ messageId, reactions }) => {
      set({
        messages: get().messages.map((msg) =>
          msg._id === messageId ? { ...msg, reactions } : msg
        ),
      });
    });

    socket.on("messageDeleted", ({ messageId, deleteType }) => {
      if (deleteType === "everyone") {
        set((state) => ({
          messages: state.messages.map((msg) =>
            msg._id === messageId
              ? {
                  ...msg,
                  isDeletedForEveryone: true,
                  isPinned: false,
                  pinnedBy: null,
                  pinnedAt: null,
                  text: "",
                  image: "",
                  audio: "",
                  fileUrl: "",
                  fileName: "",
                  fileType: "",
                  fileSize: 0,
                  sticker: "",
                  reactions: [],
                }
              : msg
          ),
          chats: state.chats.map((chat) =>
            chat.lastMessage?._id === messageId
              ? {
                  ...chat,
                  lastMessage: {
                    ...chat.lastMessage,
                    isDeletedForEveryone: true,
                    text: "",
                    image: "",
                    audio: "",
                    fileUrl: "",
                    fileName: "",
                    sticker: "",
                  },
                }
              : chat
          ),
          groups: state.groups.map((grp) =>
            grp.lastMessage?._id === messageId
              ? {
                  ...grp,
                  lastMessage: {
                    ...grp.lastMessage,
                    isDeletedForEveryone: true,
                    text: "",
                    image: "",
                    audio: "",
                    fileUrl: "",
                    fileName: "",
                    sticker: "",
                  },
                }
              : grp
          ),
        }));
      }
    });
  },

  subscribeToMessages: () => {
    get().subscribeToGlobalEvents();
  },

  unsubscribeFromMessages: () => {},
}));