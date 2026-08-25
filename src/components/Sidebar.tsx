import { useState } from "react";
import { Boxes, FileCode2, FlaskConical, Home, Package, Plus, Hammer, Loader2, CheckCircle2, AlertCircle, Code2 } from "lucide-react";
import type { Page } from "@/App";
import type { Project } from "@/lib/supabase";
import { downloadWebsiteSource } from "@/lib/download-website-source";

interface SidebarProps {
  projects: Project[];
  activeProjectId?: string;
  activeProject?: Project | null;
  onSelectProject: (p: Project) => void;
  onNewProject: () => void;
  currentPage: Page;
  onNavigate: (p: Page) => void;
  loading: boolean;
}

const navItems: { page: Page; label: string; icon: typeof Home }[] = [
  { page: "dashboard", label: "Dashboard", icon: Home },
  { page: "project", label: "Project Config", icon: FileCode2 },
  { page: "items", label: "Items", icon: Package },
  { page: "blocks", label: "Blocks", icon: Boxes },
  { page: "recipes", label: "Recipes", icon: FlaskConical },
  { page: "export", label: "Export", icon: Hammer },
];

export function Sidebar({
  projects,
  activeProjectId,
  onSelectProject,
  onNewProject,
  currentPage,
  onNavigate,
  loading,
}: SidebarProps) {
  const [dlState, setDlState] = useState<{ status: "idle" | "loading" | "done" | "error"; msg?: string }>({ status: "idle" });

  const handleDownloadWebsite = async () => {
    setDlState({ status: "loading" });
    try {
      const result = await downloadWebsiteSource();
      setDlState({ status: "done", msg: `${result.fileCount} arquivos` });
      setTimeout(() => setDlState({ status: "idle" }), 4000);
    } catch (err) {
      setDlState({ status: "error", msg: (err as Error).message });
      setTimeout(() => setDlState({ status: "idle" }), 10000);
    }
  };

  return (
    <div className="w-72 h-full bg-[#161b22] border-r border-gray-800 flex flex-col">
      {/* Logo */}
      <div className="h-16 flex items-center gap-3 px-5 border-b border-gray-800 shrink-0">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shrink-0">
          <Hammer className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <div className="font-bold text-white leading-tight">ModForge</div>
          <div className="text-xs text-gray-500 leading-tight">Studio</div>
        </div>
      </div>

      {/* Navigation */}
      <div className="p-3 shrink-0">
        <div className="text-xs uppercase tracking-wider text-gray-500 px-3 mb-2">Navigation</div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.page;
            const disabled = item.page !== "dashboard" && !activeProjectId;
            return (
              <button
                key={item.page}
                disabled={disabled}
                onClick={() => onNavigate(item.page)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-500/15 text-emerald-400"
                    : disabled
                    ? "text-gray-600 cursor-not-allowed"
                    : "text-gray-400 hover:text-white hover:bg-gray-800/60"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Projects list */}
      <div className="flex-1 overflow-y-auto px-3 pb-3 min-h-0">
        <div className="flex items-center justify-between px-3 mb-2 mt-2">
          <span className="text-xs uppercase tracking-wider text-gray-500">Projects</span>
          <button
            onClick={onNewProject}
            className="text-gray-500 hover:text-emerald-400 transition-colors"
            title="New project"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="space-y-2 px-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-gray-800/40 animate-pulse" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="px-3 py-6 text-center">
            <p className="text-sm text-gray-600">No projects yet</p>
            <button
              onClick={onNewProject}
              className="mt-2 text-sm text-emerald-400 hover:text-emerald-300"
            >
              Create your first mod
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            {projects.map((p) => {
              const active = p.id === activeProjectId;
              return (
                <div
                  key={p.id}
                  className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                    active ? "bg-gray-800/80 text-white" : "text-gray-400 hover:bg-gray-800/40"
                  }`}
                  onClick={() => onSelectProject(p)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{p.display_name}</div>
                    <div className="text-xs text-gray-500 truncate">
                      MC {p.mc_version} · {p.mod_id}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-mono shrink-0 ${
                      active ? "bg-emerald-500/20 text-emerald-400" : "bg-gray-800 text-gray-500"
                    }`}
                  >
                    {p.mc_version}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Download website source code */}
      <div className="px-3 pb-3 shrink-0">
        <button
          onClick={handleDownloadWebsite}
          disabled={dlState.status === "loading"}
          className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
            dlState.status === "done"
              ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
              : dlState.status === "error"
              ? "bg-red-500/10 border border-red-500/20 text-red-400"
              : "bg-sky-600 hover:bg-sky-500 text-white"
          }`}
        >
          {dlState.status === "loading" ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Compactando...</>
          ) : dlState.status === "done" ? (
            <><CheckCircle2 className="w-4 h-4" /> Baixado! {dlState.msg}</>
          ) : dlState.status === "error" ? (
            <><AlertCircle className="w-4 h-4" /> Erro — tente novamente</>
          ) : (
            <><Code2 className="w-4 h-4" /> Baixar Código-Fonte da Aplicação Web (.zip)</>
          )}
        </button>
        {dlState.status === "error" && dlState.msg && (
          <pre className="text-xs text-red-400/70 mt-1.5 whitespace-pre-wrap break-words font-sans max-h-40 overflow-y-auto">{dlState.msg}</pre>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-800 shrink-0">
        <p className="text-xs text-gray-600 text-center">
          Forge 1.12.2 · 1.16.5 · 1.20.1
        </p>
      </div>
    </div>
  );
}
