import { useState } from "react";
import { useNavigate } from "react-router";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CloudOffIcon,
  DatabaseIcon,
  EyeIcon,
  EyeOffIcon,
  LoaderIcon,
  LockIcon,
  MailIcon,
  Trash2Icon,
  UserXIcon,
} from "lucide-react";
import BorderAnimatedContainer from "../components/BorderAnimatedContainer";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";

function DeleteAccountPage() {
  const { authUser, deleteAccount, isDeletingAccount } = useAuthStore();
  const { resetChatState } = useChatStore();
  const navigate = useNavigate();

  const hasPassword = authUser?.hasPassword !== false;

  const [password, setPassword] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const isIdentityConfirmed = hasPassword
    ? password.length > 0
    : confirmEmail.trim().toLowerCase() === (authUser?.email || "").toLowerCase();

  const isConfirmed = confirmText.trim() === "DELETE" && isIdentityConfirmed;

  const handleDelete = async (e) => {
    e.preventDefault();
    if (!isConfirmed) return;

    const success = await deleteAccount({
      password: hasPassword ? password : undefined,
      email: !hasPassword ? confirmEmail : undefined,
    });
    if (success) {
      resetChatState();
      navigate("/login");
    }
  };

  return (
    <div className="relative w-full max-w-2xl">
      <BorderAnimatedContainer className="w-full bg-slate-900/90 backdrop-blur-md p-6 sm:p-8">
        {/* TOP NAVIGATION */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-cyan-400 transition cursor-pointer"
          >
            <ArrowLeftIcon className="size-4" />
            <span>Back to Chat</span>
          </button>

          <span className="text-xs text-slate-400">
            Signed in as <strong className="text-slate-200">{authUser?.email}</strong>
          </span>
        </div>

        {/* WARNING BANNER */}
        <div className="flex items-start gap-4 bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6">
          <div className="p-2.5 rounded-full bg-red-500/20 text-red-400 shrink-0">
            <AlertTriangleIcon className="size-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-red-400">
              Permanently Delete Account
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-1 leading-relaxed">
              This action is irreversible. Once deleted, your profile and all associated records
              cannot be recovered.
            </p>
          </div>
        </div>

        {/* DATA WIPE CHECKLIST */}
        <div className="space-y-3 mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Everything below will be permanently erased:
          </p>

          <div className="grid gap-2.5">
            <div className="flex items-center gap-3 bg-slate-800/60 border border-slate-700/50 rounded-lg p-3">
              <UserXIcon className="size-5 text-red-400 shrink-0" />
              <div className="text-xs sm:text-sm text-slate-300">
                <strong className="text-slate-100">User Profile & Connections:</strong> Your
                account credentials, friend connections, pending requests, and block lists.
              </div>
            </div>

            <div className="flex items-center gap-3 bg-slate-800/60 border border-slate-700/50 rounded-lg p-3">
              <DatabaseIcon className="size-5 text-red-400 shrink-0" />
              <div className="text-xs sm:text-sm text-slate-300">
                <strong className="text-slate-100">MongoDB Chat History:</strong> Every sent and
                received message, quote-reply reference, and emoji reaction.
              </div>
            </div>

            <div className="flex items-center gap-3 bg-slate-800/60 border border-slate-700/50 rounded-lg p-3">
              <CloudOffIcon className="size-5 text-red-400 shrink-0" />
              <div className="text-xs sm:text-sm text-slate-300">
                <strong className="text-slate-100">Cloudinary Media Storage:</strong> Your
                profile avatar, shared images, and recorded voice notes.
              </div>
            </div>
          </div>
        </div>

        {/* CONFIRMATION FORM */}
        <form onSubmit={handleDelete} className="space-y-4">
          {hasPassword ? (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Enter your current password to verify
              </label>
              <div className="relative flex items-center">
                <LockIcon className="size-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-lg py-2.5 pl-10 pr-10 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOffIcon className="size-4" />
                  ) : (
                    <EyeIcon className="size-4" />
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Enter your account email (<span className="text-slate-400">{authUser?.email}</span>) to verify
              </label>
              <div className="relative flex items-center">
                <MailIcon className="size-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  placeholder={authUser?.email || "you@example.com"}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-lg py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Type <span className="font-mono font-bold text-red-400">DELETE</span> to confirm
            </label>
            <input
              type="text"
              required
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full bg-slate-800/80 border border-slate-700 rounded-lg py-2.5 px-3.5 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!isConfirmed || isDeletingAccount}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isDeletingAccount ? (
                <>
                  <LoaderIcon className="size-4 animate-spin" />
                  <span>Deleting All Data...</span>
                </>
              ) : (
                <>
                  <Trash2Icon className="size-4" />
                  <span>Permanently Delete My Account</span>
                </>
              )}
            </button>
          </div>
        </form>
      </BorderAnimatedContainer>
    </div>
  );
}

export default DeleteAccountPage;