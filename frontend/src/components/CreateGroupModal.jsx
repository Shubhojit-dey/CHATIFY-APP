import { useEffect, useRef, useState } from "react";
import {
  CameraIcon,
  CheckIcon,
  LoaderIcon,
  SearchIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import toast from "react-hot-toast";

function CreateGroupModal({ isOpen, onClose }) {
  const { allContacts, getAllContacts, blockedUsers, blockedByUsers, createGroup } =
    useChatStore();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatarPreview, setAvatarPreview] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen && allContacts.length === 0) {
      getAllContacts();
    }
  }, [isOpen, allContacts.length, getAllContacts]);

  if (!isOpen) return null;

  const eligibleContacts = allContacts.filter(
    (c) =>
      !blockedUsers.includes(c._id) &&
      !blockedByUsers.includes(c._id) &&
      c.username.toLowerCase().includes(memberSearch.trim().toLowerCase())
  );

  const toggleMember = (userId) => {
    setSelectedMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setAvatarPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleClose = () => {
    setName("");
    setDescription("");
    setAvatarPreview("");
    setSelectedMemberIds([]);
    setMemberSearch("");
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a group name");
      return;
    }
    if (selectedMemberIds.length === 0) {
      toast.error("Select at least one member");
      return;
    }

    setIsCreating(true);
    const success = await createGroup({
      name: name.trim(),
      description: description.trim(),
      avatar: avatarPreview,
      memberIds: selectedMemberIds,
    });
    setIsCreating(false);

    if (success) {
      handleClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-500/15 text-cyan-400">
              <UsersIcon className="size-5" />
            </div>
            <div>
              <h3 className="text-slate-100 font-semibold text-base">New Group Chat</h3>
              <p className="text-slate-400 text-xs">
                Create a real-time Socket.io group room
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-lg transition cursor-pointer"
          >
            <XIcon className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto pr-1 flex-1">
          {/* GROUP AVATAR & NAME */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="size-16 rounded-full bg-slate-900/80 border border-dashed border-slate-600 hover:border-cyan-400 flex items-center justify-center overflow-hidden relative group shrink-0 cursor-pointer transition"
              title="Upload group photo"
            >
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Group preview"
                  className="size-full object-cover"
                />
              ) : (
                <CameraIcon className="size-6 text-slate-400 group-hover:text-cyan-400 transition" />
              )}
            </button>
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleAvatarChange}
              className="hidden"
            />

            <div className="flex-1 space-y-2">
              <input
                type="text"
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Group name (e.g. Project Team)"
                className="w-full bg-slate-900/70 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
              />
              <input
                type="text"
                maxLength={200}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (optional)"
                className="w-full bg-slate-900/70 border border-slate-700 rounded-lg py-1.5 px-3 text-xs text-slate-300 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
              />
            </div>
          </div>

          {/* MEMBER SELECTION */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">
                Select Members ({selectedMemberIds.length} selected)
              </label>
            </div>

            <div className="relative flex items-center">
              <SearchIcon className="size-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Filter users..."
                className="w-full bg-slate-900/70 border border-slate-700 rounded-lg py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
              />
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 bg-slate-900/50 border border-slate-700/60 rounded-xl p-2">
              {eligibleContacts.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-4">
                  No matching users available
                </p>
              ) : (
                eligibleContacts.map((user) => {
                  const isChecked = selectedMemberIds.includes(user._id);
                  return (
                    <div
                      key={user._id}
                      onClick={() => toggleMember(user._id)}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition ${
                        isChecked
                          ? "bg-cyan-500/20 border border-cyan-500/40"
                          : "hover:bg-slate-800/80 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="size-8 rounded-full bg-slate-700/70 flex items-center justify-center overflow-hidden shrink-0">
                          {user.profilePicture ? (
                            <img
                              src={user.profilePicture}
                              alt={user.username}
                              className="size-full object-cover"
                            />
                          ) : (
                            <UserIcon className="size-4 text-slate-300" />
                          )}
                        </div>
                        <span className="text-xs font-medium text-slate-200 truncate">
                          {user.username}
                        </span>
                      </div>

                      <div
                        className={`size-5 rounded-md flex items-center justify-center border transition ${
                          isChecked
                            ? "bg-cyan-500 border-cyan-500 text-slate-950"
                            : "border-slate-600"
                        }`}
                      >
                        {isChecked && <CheckIcon className="size-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* FOOTER ACTIONS */}
          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-700/60">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg text-xs text-slate-400 hover:text-slate-200 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating || !name.trim() || selectedMemberIds.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white text-xs font-semibold transition disabled:opacity-40 cursor-pointer"
            >
              {isCreating && <LoaderIcon className="size-3.5 animate-spin" />}
              <span>{isCreating ? "Creating..." : "Create Group"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateGroupModal;