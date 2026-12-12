const BACKEND_AUTH_URL =
  import.meta.env.MODE === "development" ? "http://localhost:3000/api/auth" : "/api/auth";

function SocialAuthButtons() {
  return (
    <div className="mt-6">
      <div className="relative flex items-center justify-center mb-5">
        <div className="border-t border-slate-700/70 w-full" />
        <span className="bg-slate-900 px-3 text-[11px] font-medium uppercase tracking-wider text-slate-400 whitespace-nowrap">
          Or continue with
        </span>
        <div className="border-t border-slate-700/70 w-full" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* GOOGLE SIGN-IN */}
        <a
          href={`${BACKEND_AUTH_URL}/google`}
          className="flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 text-slate-200 text-sm font-medium transition-all"
        >
          <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.24 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H1.01C.37 7.43 0 8.87 0 10.39s.37 2.96 1.01 4.24l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.79 0 3.41.62 4.68 1.82l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.8 1.01 6.85l3.99 3.14c.98-2.96 3.74-5.24 7-5.24Z"
            />
          </svg>
          <span>Google</span>
        </a>

        {/* FACEBOOK SIGN-IN */}
        <a
          href={`${BACKEND_AUTH_URL}/facebook`}
          className="flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 text-slate-200 text-sm font-medium transition-all"
        >
          <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#1877F2"
              d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073Z"
            />
          </svg>
          <span>Facebook</span>
        </a>
      </div>
    </div>
  );
}

export default SocialAuthButtons;