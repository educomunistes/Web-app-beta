import { useState, useEffect, useCallback } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Dashboard } from "@/pages/Dashboard";
import { ProjectConfig } from "@/pages/ProjectConfig";
import { ItemsManager } from "@/pages/ItemsManager";
import { BlocksManager } from "@/pages/BlocksManager";
import { RecipesManager } from "@/pages/RecipesManager";
import { ExportPage } from "@/pages/ExportPage";
import { supabase, type Project } from "@/lib/supabase";
import { Menu, X } from "lucide-react";

export type Page = "dashboard" | "project" | "items" | "blocks" | "recipes" | "export";

export default function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [project, setProject] = useState<Project | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("projects").select("*").order("updated_at", { ascending: false });
    setProjects(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleSelectProject = (p: Project) => {
    setProject(p);
    setPage("dashboard");
    setSidebarOpen(false);
  };

  const handleNewProject = async () => {
    const { data, error } = await supabase
      .from("projects")
      .insert({
        mod_id: "mymod",
        display_name: "My New Mod",
        version: "1.0.0",
        author: "Modder",
        package_group: "com.example",
        description: "A new Minecraft mod",
        mc_version: "1.20.1",
      })
      .select()
      .single();
    if (error) {
      console.error(error);
      return;
    }
    await loadProjects();
    setProject(data);
    setPage("project");
    setSidebarOpen(false);
  };

  const handleUpdateProject = async (updated: Project) => {
    const { data, error } = await supabase
      .from("projects")
      .update({
        mod_id: updated.mod_id,
        display_name: updated.display_name,
        version: updated.version,
        author: updated.author,
        package_group: updated.package_group,
        description: updated.description,
        mc_version: updated.mc_version,
        updated_at: new Date().toISOString(),
      })
      .eq("id", updated.id)
      .select()
      .single();
    if (!error && data) {
      setProject(data);
      await loadProjects();
    }
  };

  const handleDeleteProject = async (id: string) => {
    await supabase.from("projects").delete().eq("id", id);
    if (project?.id === id) setProject(null);
    await loadProjects();
    setPage("dashboard");
  };

  return (
    <div className="flex h-screen bg-[#0d1117] text-gray-200 overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed lg:relative z-40 h-full transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <Sidebar
          projects={projects}
          activeProjectId={project?.id}
          activeProject={project}
          onSelectProject={handleSelectProject}
          onNewProject={handleNewProject}
          currentPage={page}
          onNavigate={(p) => {
            setPage(p);
            setSidebarOpen(false);
          }}
          loading={loading}
        />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile header */}
        <header className="lg:hidden flex items-center justify-between px-4 h-14 border-b border-gray-800 bg-[#161b22]">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-gray-400 hover:text-white"
          >
            {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <span className="font-semibold text-emerald-400">ModForge Studio</span>
          <div className="w-6" />
        </header>

        <main className="flex-1 overflow-y-auto">
          {page === "dashboard" && (
            <Dashboard
              project={project}
              projects={projects}
              onSelectProject={handleSelectProject}
              onNewProject={handleNewProject}
              onNavigate={setPage}
              onDeleteProject={handleDeleteProject}
            />
          )}
          {page === "project" && project && (
            <ProjectConfig project={project} onSave={handleUpdateProject} />
          )}
          {page === "items" && project && <ItemsManager project={project} />}
          {page === "blocks" && project && <BlocksManager project={project} />}
          {page === "recipes" && project && <RecipesManager project={project} />}
          {page === "export" && project && <ExportPage project={project} />}
          {page !== "dashboard" && !project && (
            <div className="flex items-center justify-center h-full text-gray-500">
              <div className="text-center">
                <p className="text-lg">No project selected</p>
                <p className="text-sm mt-2">Select or create a project from the sidebar.</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
