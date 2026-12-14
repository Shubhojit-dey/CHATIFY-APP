import { useEffect, useRef, useState } from "react";
import {
  CameraIcon,
  CrownIcon,
  LoaderIcon,
  LogOutIcon,
  Trash2Icon,
  UserIcon,
  UserMinusIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";

function GroupInfoModal({ isOpen, onClose }) {
  const {
    selectedGroup,
    allContacts,
    getAllContacts,
    friends,
    blockedUsers,
    blockedByUsers,
    updateGroupInfo,
    addGroupMembers,
    removeGroupMember,
    leaveGroup,
    deleteGroup,
  } = useChatStore();
  const { authUser, onlineUsers } = useAuthStore();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatarPreview, setAvatarPreview] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [selectedNewMembers, setSelectedNewMembers] = useState([]);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (selectedGroup) {
      setName(selectedGroup.name || "");
      setDescription(selectedGroup.description || "");
      setAvatarPreview("");
      setShowAddMembers(false);
      setSelectedNewMembers([]);
    }
  }, [selectedGroup, isOpen]);

  useEffect(() => {
    if (isOpen && allContacts.length === 0) {
      getAllContacts();
    }
  }, [isOpen, allContacts.length, getAllContacts]);

  if (!isOpen || !selectedGroup) return null;

  const adminId =
    typeof selectedGroup.admin === "object"
      ? selectedGroup.admin?._id
      : selectedGroup.admin;
  const isAdmin = adminId === authUser?._id;
  const members = selectedGroup.members || [];
  const existingMemberIds = members.map((m) => (typeof m === "object" ? m._id : m));

  const addableContacts = allContacts.filter(
    (c) =>
      !existingMemberIds.includes(c._id) &&
      !blockedUsers.includes(c._id) &&
      !blockedByUsers.includes(c._id)
  );

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onloadend = () => setAvatarPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSaveInfo = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    await updateGroupInfo(selectedGroup._id, {
      name: name.trim(),
      description: description.trim(),
      avatar: avatarPreview || undefined,
    });
    setIsSaving(false);
    setAvatarPreview("");
  };

  const handleAddSelected = async () => {
    if (selectedNewMembers.length === 0) return;
    setIsSaving(true);
    const ok = await addGroupMembers(selectedGroup._id, selectedNewMembers);
    setIsSaving(false);
    if (ok) {
      setSelectedNewMembers([]);
      setShowAddMembers(false);
    }
  };

  const handleLeave = async () => {
    await leaveGroup(selectedGroup._id);
    onClose();
  };

  const handleDelete = async () => {
    await deleteGroup(selectedGroup._id);
    onClose();
  };

  const displayAvatar = avatarPreview || selectedGroup.avatar;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-5 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-3 shrink-0">
          <h3 className="text-slate-100 font-semibold text-base">Group Details</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-lg transition cursor-pointer"
          >
            <XIcon className="size-5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto pr-1 flex-1">
          {isAdmin ? (
            <form onSubmit={handleSaveInfo} className="space-y-3">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="size-16 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center overflow-hidden relative group shrink-0 cursor-pointer"
                  title="Change group photo"
                >
                  {displayAvatar ? (
                    <img
                      src={displayAvatar}
                      alt={selectedGroup.name}
                      className="size-full object-cover"
                    />
                  ) : (
                    <UsersIcon className="size-7 text-cyan-400" />
                  )}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <CameraIcon className="size-4 text-white" />
                  </div>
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
                    className="w-full bg-slate-900/70 border border-slate-700 rounded-lg py-1.5 px-3 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                  <input
                    type="text"
                    maxLength={200}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Group description"
                    className="w-full bg-slate-900/70 border border-slate-700 rounded-lg py-1.5 px-3 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              {(name.trim() !== selectedGroup.name ||
                description.trim() !== (selectedGroup.description || "") ||
                avatarPreview) && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-semibold text-xs transition cursor-pointer"
                  >
                    {isSaving && <LoaderIcon className="size-3.5 animate-spin" />}
                    Save Changes
                  </button>
                </div>
              )}
            </form>
          ) : (
            <div className="flex items-center gap-3.5">
              <div className="size-16 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                {selectedGroup.avatar ? (
                  <img
                    src={selectedGroup.avatar}
                    alt={selectedGroup.name}
                    className="size-full object-cover"
                  />
                ) : (
                  <UsersIcon className="size-7 text-cyan-400" />
                )}
              </div>
              <div className="min-w-0">
                <h4 className="text-slate-100 font-semibold text-base truncate">
                  {selectedGroup.name}
                </h4>
                {selectedGroup.description && (
                  <p className="text-slate-400 text-xs mt-0.5">
                    {selectedGroup.description}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Members ({members.length})
              </span>

              {isAdmin && addableContacts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddMembers((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
                >
                  <UserPlusIcon className="size-3.5" />
                  <span>{showAddMembers ? "Close" : "Add Members"}</span>
                </button>
              )}
            </div>

            {isAdmin && showAddMembers && (
              <div className="bg-slate-900/70 border border-cyan-500/30 rounded-xl p-3 space-y-2.5">
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {addableContacts.map((user) => {
                    const checked = selectedNewMembers.includes(user._id);
                    return (
                      <label
                        key={user._id}
                        className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-800 cursor-pointer text-xs text-slate-200"
                      >
                        <span>{user.username}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedNewMembers((prev) =>
                              checked
                                ? prev.filter((id) => id !== user._id)
                                : [...prev, user._id]
                            )
                          }
                          className="checkbox checkbox-xs checkbox-info"
                        />
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={selectedNewMembers.length === 0 || isSaving}
                  onClick={handleAddSelected}
                  className="w-full py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-semibold text-xs disabled:opacity-40 cursor-pointer"
                >
                  Add Selected ({selectedNewMembers.length})
                </button>
              </div>
            )}

            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {members.map((member) => {
                const mId = typeof member === "object" ? member._id : member;
                const mName =
                  typeof member === "object" ? member.username : "Group Member";
                const mPic =
                  typeof member === "object" ? member.profilePicture : "";
                const isMemberAdmin = mId === adminId;
                const isMe = mId === authUser?._id;
                const isFriend = friends.includes(mId);
                const isBlocked =
                  blockedUsers.includes(mId) || blockedByUsers.includes(mId);
                const isOnline =
                  isMe || (isFriend && !isBlocked && onlineUsers.includes(mId));

                return (
                  <div
                    key={mId}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-900/40 border border-slate-700/40"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`avatar ${isOnline ? "online" : ""} shrink-0`}>
                        <div className="size-9 rounded-full bg-slate-700/60 flex items-center justify-center overflow-hidden">
                          {mPic ? (
                            <img
                              src={mPic}
                              alt={mName}
                              className="size-full object-cover"
                            />
                          ) : (
                            <UserIcon className="size-4 text-slate-300" />
                          )}
                        </div>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-200 truncate">
                          {isMe ? `${mName} (You)` : mName}
                        </p>
                        {isMemberAdmin && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-400 font-medium">
                            <CrownIcon className="size-3" /> Admin
                          </span>
                        )}
                      </div>
                    </div>

                    {isAdmin && !isMemberAdmin && (
                      <button
                        type="button"
                        onClick={() => removeGroupMember(selectedGroup._id, mId)}
                        title="Remove from group"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/15 transition cursor-pointer"
                      >
                        <UserMinusIcon className="size-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-700/60 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleLeave}
              className="w-full py-2 px-4 rounded-lg bg-slate-700/70 hover:bg-red-500/20 text-slate-200 hover:text-red-400 text-xs font-medium flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <LogOutIcon className="size-4" />
              <span>Leave Group</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={handleDelete}
                className="w-full py-2 px-4 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Trash2Icon className="size-4" />
                <span>Delete Group Permanently</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default GroupInfoModal;