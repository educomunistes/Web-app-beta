import { useEffect, useState } from "react";
import type { Page } from "@/App";
import type { Project } from "@/lib/supabase";
import { supabase } from "@/lib/supabase";
import { PageHeader } from "@/components/PageHeader";
import { Hammer, Package, Boxes, FlaskConical, Plus, Trash2, ArrowRight, Sparkles } from "lucide-react";

interface DashboardProps {
  project: Project | null;
  projects: Project[];
  onSelectProject: (p: Project) => void;
  onNewProject: () => void;
  onNavigate: (p: Page) => void;
  onDeleteProject: (id: string) => void;
}

export function Dashboard({
  project,
  projects,
  onSelectProject,
  onNewProject,
  onNavigate,
  onDeleteProject,
}: DashboardProps) {
  const [counts, setCounts] = useState({ items: 0, blocks: 0, recipes: 0 });
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!project) {
      setCounts({ items: 0, blocks: 0, recipes: 0 });
      return;
    }
    (async () => {
      const [i, b, r] = await Promise.all([
        supabase.from("items").select("id", { count: "exact", head: true }).eq("project_id", project.id),
        supabase.from("blocks").select("id", { count: "exact", head: true }).eq("project_id", project.id),
        supabase.from("recipes").select("id", { count: "exact", head: true }).eq("project_id", project.id),
      ]);
      setCounts({
        items: i.count || 0,
        blocks: b.count || 0,
        recipes: r.count || 0,
      });
    })();
  }, [project]);

  if (!project) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-10">
        <PageHeader
          title="Welcome to ModForge Studio"
          subtitle="A visual platform for creating Minecraft Forge mods"
          icon={<Hammer className="w-6 h-6" />}
        />

        {/* Hero */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/10 via-[#161b22] to-[#161b22] border border-emerald-500/20 p-8 mb-10">
          <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl -translate-y-1/3 translate-x-1/3" />
          <div className="relative">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 mb-4">
              <Sparkles className="w-3 h-3" />
              Visual mod builder
            </div>
            <h2 className="text-3xl font-bold text-white mb-3 max-w-xl">
              Build Minecraft mods without writing code
            </h2>
            <p className="text-gray-400 max-w-lg mb-6">
              Create items, blocks, and recipes through an intuitive dashboard, then export a complete
              Forge project ready to compile. Supports Minecraft Forge 1.12.2, 1.16.5, and 1.20.1.
            </p>
            <button
              onClick={onNewProject}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white font-semibold transition-colors shadow-lg shadow-emerald-500/20"
            >
              <Plus className="w-4 h-4" />
              Create a new mod project
            </button>
          </div>
        </div>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          {[
            { icon: Package, title: "Custom Items", desc: "Define items with stack sizes, food properties, and textures." },
            { icon: Boxes, title: "Custom Blocks", desc: "Configure hardness, resistance, materials, and light emission." },
            { icon: FlaskConical, title: "Crafting Recipes", desc: "Shaped, shapeless, and smelting recipes with a visual grid." },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-xl bg-[#161b22] border border-gray-800 p-6 hover:border-emerald-500/30 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-white mb-1">{f.title}</h3>
                <p className="text-sm text-gray-400">{f.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Existing projects */}
        <div>
          <h3 className="text-lg font-semibold text-white mb-4">Your projects</h3>
          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-700 p-10 text-center">
              <p className="text-gray-500">No projects yet. Create one to get started.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="group rounded-xl bg-[#161b22] border border-gray-800 p-5 hover:border-emerald-500/30 transition-colors cursor-pointer"
                  onClick={() => onSelectProject(p)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 flex items-center justify-center">
                      <Hammer className="w-5 h-5 text-emerald-400" />
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDelete(p.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <h4 className="font-semibold text-white truncate">{p.display_name}</h4>
                  <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
                    <span className="font-mono px-1.5 py-0.5 rounded bg-gray-800 text-emerald-400">
                      MC {p.mc_version}
                    </span>
                    <span className="truncate">{p.mod_id}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Delete confirmation */}
        {confirmDelete && (
          <div
            className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
            onClick={() => setConfirmDelete(null)}
          >
            <div
              className="bg-[#161b22] border border-gray-700 rounded-xl p-6 max-w-sm w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-semibold text-white mb-2">Delete project?</h3>
              <p className="text-sm text-gray-400 mb-6">
                This will permanently delete the project and all its items, blocks, and recipes.
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setConfirmDelete(null)}
                  className="px-4 py-2 rounded-lg text-sm text-gray-300 hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    onDeleteProject(confirmDelete);
                    setConfirmDelete(null);
                  }}
                  className="px-4 py-2 rounded-lg text-sm bg-red-500 hover:bg-red-600 text-white transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Project overview
  const cards = [
    { label: "Items", value: counts.items, icon: Package, page: "items" as Page },
    { label: "Blocks", value: counts.blocks, icon: Boxes, page: "blocks" as Page },
    { label: "Recipes", value: counts.recipes, icon: FlaskConical, page: "recipes" as Page },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <PageHeader
        title={project.display_name}
        subtitle={`${project.mod_id} · v${project.version} · Minecraft Forge ${project.mc_version}`}
        icon={<Hammer className="w-6 h-6" />}
        actions={
          <button
            onClick={() => onNavigate("project")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#21262d] border border-gray-700 text-sm text-gray-200 hover:border-gray-600 transition-colors"
          >
            Settings
            <ArrowRight className="w-4 h-4" />
          </button>
        }
      />

      {project.description && (
        <p className="text-gray-400 mb-8 max-w-2xl">{project.description}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              onClick={() => onNavigate(c.page)}
              className="group rounded-xl bg-[#161b22] border border-gray-800 p-6 text-left hover:border-emerald-500/30 transition-colors"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <Icon className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="text-3xl font-bold text-white">{c.value}</div>
              <div className="text-sm text-gray-400 mt-1">{c.label}</div>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-[#161b22] border border-gray-800 p-6">
        <h3 className="font-semibold text-white mb-4">Quick actions</h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => onNavigate("items")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#21262d] border border-gray-700 text-sm text-gray-200 hover:border-emerald-500/40 transition-colors"
          >
            <Package className="w-4 h-4 text-emerald-400" />
            Add an item
          </button>
          <button
            onClick={() => onNavigate("blocks")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#21262d] border border-gray-700 text-sm text-gray-200 hover:border-emerald-500/40 transition-colors"
          >
            <Boxes className="w-4 h-4 text-emerald-400" />
            Add a block
          </button>
          <button
            onClick={() => onNavigate("recipes")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#21262d] border border-gray-700 text-sm text-gray-200 hover:border-emerald-500/40 transition-colors"
          >
            <FlaskConical className="w-4 h-4 text-emerald-400" />
            Add a recipe
          </button>
          <button
            onClick={() => onNavigate("export")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-sm text-emerald-400 hover:bg-emerald-500/20 transition-colors"
          >
            <Hammer className="w-4 h-4" />
            Export mod
          </button>
        </div>
      </div>
    </div>
  );
}
