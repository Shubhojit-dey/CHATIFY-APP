import { useChatStore } from "../store/useChatStore";

function ActiveTabSwitch() {
  const { activeTab, setActiveTab, incomingRequests } = useChatStore();

  return (
    <div className="grid grid-cols-3 gap-1.5 p-2 mx-2 mt-2">
      <button
        type="button"
        onClick={() => setActiveTab("chats")}
        className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
          activeTab === "chats"
            ? "bg-cyan-500/20 text-cyan-400"
            : "text-slate-400 hover:text-slate-200"
        }`}
      >
        Chats
      </button>

      <button
        type="button"
        onClick={() => setActiveTab("contacts")}
        className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
          activeTab === "contacts"
            ? "bg-cyan-500/20 text-cyan-400"
            : "text-slate-400 hover:text-slate-200"
        }`}
      >
        Contacts
      </button>

      <button
        type="button"
        onClick={() => setActiveTab("requests")}
        className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
          activeTab === "requests"
            ? "bg-cyan-500/20 text-cyan-400"
            : "text-slate-400 hover:text-slate-200"
        }`}
      >
        <span>Requests</span>
        {incomingRequests.length > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-cyan-500 text-slate-950 leading-none">
            {incomingRequests.length}
          </span>
        )}
      </button>
    </div>
  );
}

export default ActiveTabSwitch;