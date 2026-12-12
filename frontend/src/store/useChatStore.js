import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";
import { useAuthStore } from "./useAuthStore";

export const useChatStore = create((set, get) => ({
  allContacts: [],
  chats: [],
  messages: [],
  activeTab: "chats",
  searchQuery: "",
  selectedUser: null,
  replyingTo: null,
  typingUsers: [],

  // Friend requests & block state
  friends: [],
  blockedUsers: [],
  blockedByUsers: [],
  incomingRequests: [],
  outgoingRequests: [],

  isUsersLoading: false,
  isMessagesLoading: false,
  isSoundEnabled: JSON.parse(localStorage.getItem("isSoundEnabled")) === true,

  toggleSound: () => {
    const nextValue = !get().isSoundEnabled;
    localStorage.setItem("isSoundEnabled", nextValue);
    set({ isSoundEnabled: nextValue });
  },

  resetChatState: () =>
    set({
      allContacts: [],
      chats: [],
      messages: [],
      activeTab: "chats",
      searchQuery: "",
      selectedUser: null,
      replyingTo: null,
      typingUsers: [],
      friends: [],
      blockedUsers: [],
      blockedByUsers: [],
      incomingRequests: [],
      outgoingRequests: [],
    }),

  setActiveTab: (tab) => set({ activeTab: tab }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setSelectedUser: (selectedUser) => set({ selectedUser, replyingTo: null }),
  setReplyingTo: (message) => set({ replyingTo: message }),
  clearReplyingTo: () => set({ replyingTo: null }),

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
      set({ allContacts: res.data.contacts || [] });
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
      set({ chats: res.data.chatPartners || [] });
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
      set({ messages: res.data.messages || [] });
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to load messages");
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  sendMessage: async (messageData) => {
    const { selectedUser, messages, chats, replyingTo } = get();
    const { authUser } = useAuthStore.getState();

    const tempId = `temp-${Date.now()}`;
    const optimisticMessage = {
      _id: tempId,
      senderId: authUser._id,
      receiverId: selectedUser._id,
      text: messageData.text || "",
      image: messageData.image || "",
      audio: messageData.audio || "",
      audioDuration: messageData.audioDuration || 0,
      replyTo: replyingTo || null,
      reactions: [],
      isRead: false,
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

      const alreadyInChats = chats.some((c) => c._id === selectedUser._id);
      set({
        messages: get().messages.map((msg) => (msg._id === tempId ? savedMessage : msg)),
        chats: alreadyInChats ? chats : [selectedUser, ...chats],
      });
    } catch (error) {
      set({
        messages: get().messages.filter((msg) => msg._id !== tempId),
      });
      toast.error(error.response?.data?.error || "Failed to send message");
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
        set({
          messages: get().messages.map((msg) =>
            msg._id === messageId
              ? {
                  ...msg,
                  isDeletedForEveryone: true,
                  text: "",
                  image: "",
                  audio: "",
                  reactions: [],
                }
              : msg
          ),
        });
      } else {
        set({
          messages: get().messages.filter((msg) => msg._id !== messageId),
        });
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
    socket.off("userAccountDeleted");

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
        const notificationSound = new Audio("/sounds/notification.mp3");
        notificationSound.currentTime = 0;
        notificationSound.play().catch(() => {});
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

    socket.on("userProfileUpdated", ({ userId, username, email, profilePicture }) => {
      const updateUserObj = (u) =>
        u && u._id === userId ? { ...u, username, email, profilePicture } : u;

      set({
        chats: get().chats.map(updateUserObj),
        allContacts: get().allContacts.map(updateUserObj),
        selectedUser: updateUserObj(get().selectedUser),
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
  },

  subscribeToMessages: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    socket.off("newMessage");
    socket.off("userTyping");
    socket.off("userStopTyping");
    socket.off("messagesRead");
    socket.off("messageReaction");
    socket.off("messageDeleted");

    socket.on("newMessage", (newMessage) => {
      const { selectedUser, isSoundEnabled } = get();

      set({
        typingUsers: get().typingUsers.filter((id) => id !== newMessage.senderId),
      });

      if (!selectedUser || newMessage.senderId !== selectedUser._id) return;

      set({ messages: [...get().messages, newMessage] });
      get().markMessagesAsRead(selectedUser._id);

      if (isSoundEnabled) {
        const notificationSound = new Audio("/sounds/notification.mp3");
        notificationSound.currentTime = 0;
        notificationSound.play().catch((e) => console.log("Audio play failed:", e));
      }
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

    socket.on("messagesRead", ({ byUserId }) => {
      set({
        messages: get().messages.map((msg) =>
          msg.receiverId === byUserId ? { ...msg, isRead: true } : msg
        ),
      });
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
        set({
          messages: get().messages.map((msg) =>
            msg._id === messageId
              ? {
                  ...msg,
                  isDeletedForEveryone: true,
                  text: "",
                  image: "",
                  audio: "",
                  reactions: [],
                }
              : msg
          ),
        });
      }
    });
  },

  unsubscribeFromMessages: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;
    socket.off("newMessage");
    socket.off("userTyping");
    socket.off("userStopTyping");
    socket.off("messagesRead");
    socket.off("messageReaction");
    socket.off("messageDeleted");
  },
}));