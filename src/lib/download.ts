import JSZip from "jszip";
import { saveAs } from "file-saver";
import type { Project } from "@/lib/supabase";

export interface DownloadResult {
  filename: string;
  fileCount: number;
  files: string[];
}

export async function downloadProjectZip(project: Project): Promise<DownloadResult> {
  const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-mod-zip?projectId=${project.id}`;
  const res = await fetch(apiUrl, {
    headers: {
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    },
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Export failed (${res.status})`);
  }

  const data = await res.json();
  if (!data.zip) throw new Error("No zip data returned from server");

  const zip = await JSZip.loadAsync(data.zip, { base64: true });

  const filename = data.filename || `${project.mod_id}.zip`;
  const blob = await zip.generateAsync({ type: "blob" });
  saveAs(blob, filename);

  return {
    filename,
    fileCount: data.fileCount,
    files: data.files,
  };
}
