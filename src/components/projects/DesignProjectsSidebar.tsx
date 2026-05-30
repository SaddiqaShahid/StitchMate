import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderOpen,
  Plus,
  Pencil,
  Copy,
  Trash2,
  Check,
  X,
  Loader2,
  History,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { ProjectRow } from '@/lib/projectsApi';

type Props = {
  projects: ProjectRow[];
  activeProjectId: string | null;
  latestVersionNumber: number | null;
  saving: boolean;
  onSelect: (id: string) => void;
  onNewProject: () => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  newProjectLoading?: boolean;
};

function formatUpdated(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const DesignProjectsSidebar: React.FC<Props> = ({
  projects,
  activeProjectId,
  latestVersionNumber,
  saving,
  onSelect,
  onNewProject,
  onRename,
  onDuplicate,
  onDelete,
  newProjectLoading,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const startRename = (p: ProjectRow) => {
    setEditingId(p.id);
    setEditName(p.name);
  };

  const commitRename = () => {
    if (editingId && editName.trim()) onRename(editingId, editName.trim());
    setEditingId(null);
  };

  return (
    <aside className="relative flex flex-col w-full md:w-[300px] shrink-0 border-r border-[#FFD700]/20 bg-gradient-to-b from-[#6B0F2D] to-[#5A0A1F] md:min-h-[calc(100vh-4rem)] rounded-2xl md:rounded-none md:rounded-l-2xl overflow-hidden shadow-xl">
      <div className="p-4 border-b border-[#FFD700]/15">
        <div className="flex items-center gap-2 text-[#FFE8A3] mb-3">
          <History className="w-5 h-5" />
          <span className="font-bold text-sm tracking-wide">Design projects</span>
        </div>
        <Button
          type="button"
          className="w-full bg-[#D4A017] hover:bg-[#C49010] text-[#5A0A1F] font-semibold rounded-xl"
          onClick={onNewProject}
          disabled={newProjectLoading}
        >
          {newProjectLoading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Plus className="w-4 h-4 mr-2" />
          )}
          New project
        </Button>
        <p className="text-[10px] text-white/45 mt-2 leading-snug">
          Starting new saves your current workspace as a version — nothing is lost.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <AnimatePresence initial={false}>
          {projects.map((p) => (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              className={cn(
                'rounded-xl border transition-all',
                p.id === activeProjectId
                  ? 'border-[#D4A017] bg-[#8B1538]/80 shadow-[0_0_20px_rgba(212,160,23,0.2)]'
                  : 'border-transparent bg-black/15 hover:bg-black/25'
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(p.id)}
                className="w-full text-left p-3 flex gap-3 items-start"
              >
                <div className="w-12 h-12 rounded-lg bg-black/30 overflow-hidden shrink-0 border border-white/10">
                  {p.thumbnail ? (
                    <img src={p.thumbnail} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <FolderOpen className="w-5 h-5 text-white/30" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {editingId === p.id ? (
                    <div className="flex gap-1 items-center" onClick={(e) => e.stopPropagation()}>
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-8 text-xs bg-white/90 text-[#5A0A1F]"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                      />
                      <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-green-400" onClick={commitRename}>
                        <Check className="w-4 h-4" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-white/60" onClick={() => setEditingId(null)}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <p className="font-semibold text-white text-sm truncate">{p.name}</p>
                      <p className="text-[10px] text-white/45 mt-0.5">{formatUpdated(p.updated_at)}</p>
                      {p.id === activeProjectId && latestVersionNumber !== null && (
                        <span className="inline-block mt-1 text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#D4A017]/20 text-[#FFE8A3]">
                          v{latestVersionNumber}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </button>
              {editingId !== p.id && (
                <div className="flex justify-end gap-0.5 px-2 pb-2">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-white/50 hover:text-white"
                    title="Rename"
                    onClick={(e) => {
                      e.stopPropagation();
                      startRename(p);
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-white/50 hover:text-white"
                    title="Duplicate"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicate(p.id);
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-white/50 hover:text-red-300"
                    title="Delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteId(p.id);
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="p-3 border-t border-[#FFD700]/15 text-center">
        {saving ? (
          <span className="text-[10px] text-[#D4A017] flex items-center justify-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" /> Saving version…
          </span>
        ) : (
          <span className="text-[10px] text-white/35">Versions are never overwritten</span>
        )}
      </div>

      <AnimatePresence>
        {deleteId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70"
          >
            <div className="bg-[#5A0A1F] border border-[#D4A017]/40 rounded-xl p-4 max-w-xs shadow-2xl">
              <p className="text-white text-sm font-semibold">Delete this project?</p>
              <p className="text-white/60 text-xs mt-1">Version history for this project will be removed. Fabric files in storage are not deleted.</p>
              <div className="flex gap-2 mt-4">
                <Button variant="outline" className="flex-1 border-white/30 text-white" onClick={() => setDeleteId(null)}>
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                  onClick={() => {
                    onDelete(deleteId);
                    setDeleteId(null);
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
};
