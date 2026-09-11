'use client';

import React, { useEffect } from 'react';
import { X, Keyboard } from 'lucide-react';
import { KbdBadge } from '@/components/ui/kbd-badge';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const publicShortcuts = [
    { key: '/', desc: 'Focus fuzzy search input' },
    { key: '1', desc: 'Dense List View (fast tabular scanning)' },
    { key: '2', desc: 'Visual Grid View (media cards)' },
    { key: '3', desc: 'Interactive Calendar View (month & week)' },
    { key: 'j', desc: 'Navigate to next event in list' },
    { key: 'k', desc: 'Navigate to previous event in list' },
    { key: 'Enter', desc: 'Open inspect modal for selected event' },
    { key: 's', desc: 'Bookmark / save selected event' },
    { key: 't', desc: 'Toggle local timezone vs UTC standard' },
    { key: 'Esc', desc: 'Close modals, dismiss drawer, clear search' },
    { key: '?', desc: 'Open / close this keyboard shortcuts guide' },
  ];

  const adminShortcuts = [
    { key: 'a', desc: 'Approve incoming community submission & publish' },
    { key: 'x', desc: 'Reject submission & archive' },
    { key: 'm', desc: 'Open side-by-side duplicate candidate merge modal' },
    { key: 'e', desc: 'Focus inline title editor in triage queue' },
    { key: 'u', desc: 'Undo last moderation decision via audit snapshot' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-border-default bg-surface shadow-high overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-default bg-canvas/60">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-accent" />
            <h3 className="font-semibold text-sm text-text-primary font-mono">
              Keyboard Navigation Map
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-sm border border-border-default hover:bg-subtle text-text-muted hover:text-text-primary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Public Shortcuts */}
          <div>
            <div className="font-mono text-[10px] text-accent uppercase font-semibold tracking-wider mb-2">
              Public Discovery
            </div>
            <div className="space-y-1.5">
              {publicShortcuts.map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between py-1 px-2 rounded-xs bg-canvas border border-border-muted text-xs"
                >
                  <span className="text-text-secondary">{s.desc}</span>
                  <KbdBadge>{s.key}</KbdBadge>
                </div>
              ))}
            </div>
          </div>

          {/* Admin Moderation Shortcuts */}
          <div className="pt-2 border-t border-border-muted">
            <div className="font-mono text-[10px] text-warning uppercase font-semibold tracking-wider mb-2">
              Admin Moderation Triage
            </div>
            <div className="space-y-1.5">
              {adminShortcuts.map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between py-1 px-2 rounded-xs bg-canvas border border-border-muted text-xs"
                >
                  <span className="text-text-secondary">{s.desc}</span>
                  <KbdBadge>{s.key}</KbdBadge>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
