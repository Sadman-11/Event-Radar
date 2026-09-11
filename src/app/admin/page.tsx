'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  X,
  GitMerge,
  Edit2,
  Undo2,
  AlertTriangle,
  Shield,
  Clock,
  KeyRound,
  LogOut,
  Calendar,
  PlusCircle,
  Trash2,
  Flame,
  CheckCircle2,
  RefreshCw,
  MapPin,
  Globe,
  Tag,
  Radio,
  Rss,
  ExternalLink,
  Play,
  Pause,
  Zap,
} from 'lucide-react';
import { EventRepository } from '@/lib/data/event-repository';
import { Event, EventSubmission, IngestionSource, AuditLogEntry, EventFormat } from '@/types/event';
import { KbdBadge } from '@/components/ui/kbd-badge';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { getTimeRemaining } from '@/lib/utils/time';
import { ImageUpload } from '@/components/ui/image-upload';

const toDateTimeLocalValue = (isoString?: string): string => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const h = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${y}-${m}-${d}T${h}:${min}`;
};

export default function AdminDashboardPage() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Data State
  const [submissions, setSubmissions] = useState<EventSubmission[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [sources, setSources] = useState<IngestionSource[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Active sub-view tab: triage or events or sources or audit
  const [activeTab, setActiveTab] = useState<'triage' | 'events' | 'sources' | 'audit'>('triage');

  // Inline editing state for active submission
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editVenue, setEditVenue] = useState('');
  const [editCategory, setEditCategory] = useState('exams');
  const [editBannerUrl, setEditBannerUrl] = useState('');

  // Add Event Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('exams');
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');
  const [newVenue, setNewVenue] = useState('');
  const [newFormat, setNewFormat] = useState<EventFormat>('in_person');
  const [newDescription, setNewDescription] = useState('');
  const [newWebsiteUrl, setNewWebsiteUrl] = useState('');
  const [newBannerUrl, setNewBannerUrl] = useState('');

  // Edit Published Event Modal State
  const [isEditEventModalOpen, setIsEditEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [editEvtTitle, setEditEvtTitle] = useState('');
  const [editEvtCategory, setEditEvtCategory] = useState('exams');
  const [editEvtFormat, setEditEvtFormat] = useState<EventFormat>('in_person');
  const [editEvtStartDate, setEditEvtStartDate] = useState('');
  const [editEvtEndDate, setEditEvtEndDate] = useState('');
  const [editEvtVenue, setEditEvtVenue] = useState('');
  const [editEvtWebsite, setEditEvtWebsite] = useState('');
  const [editEvtDescription, setEditEvtDescription] = useState('');
  const [editEvtBannerUrl, setEditEvtBannerUrl] = useState('');
  const [editEvtFeatured, setEditEvtFeatured] = useState(false);

  // Add Source Modal State
  const [isAddSourceModalOpen, setIsAddSourceModalOpen] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceType, setNewSourceType] = useState<'scraper' | 'rss' | 'ical' | 'webhook' | 'manual'>('rss');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [syncingSourceId, setSyncingSourceId] = useState<string | null>(null);

  // Merge modal state
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [fieldSelections, setFieldSelections] = useState({
    title: 'canonical',
    description: 'canonical',
    banner_image_url: 'candidate',
    venue_name: 'canonical',
  });

  // Notification / Toast
  const [notification, setNotification] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  // Check existing session and tab parameter
  useEffect(() => {
    try {
      const savedAuth = sessionStorage.getItem('eventradar_admin_auth');
      if (savedAuth === 'true') {
        setIsAuthenticated(true);
      }
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab');
      if (tabParam === 'sources' || tabParam === 'events' || tabParam === 'audit' || tabParam === 'triage') {
        setActiveTab(tabParam);
      }
    } catch {
      // Ignore
    } finally {
      setAuthChecking(false);
    }
  }, []);

  const handleLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const expectedPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'admin123';

    if (passwordInput === expectedPassword) {
      setIsAuthenticated(true);
      setAuthError(null);
      try {
        sessionStorage.setItem('eventradar_admin_auth', 'true');
      } catch {}
      showToast('Admin login successful');
    } else {
      setAuthError('Invalid administrator password. Please try again.');
    }
  };

  const handleSignOut = () => {
    setIsAuthenticated(false);
    setPasswordInput('');
    try {
      sessionStorage.removeItem('eventradar_admin_auth');
    } catch {}
  };

  const loadData = async () => {
    const subs = await EventRepository.getSubmissions();
    const evts = await EventRepository.getEvents({ show_ended: true, limit: 100 });
    const srcs = await EventRepository.getSources();
    const logs = await EventRepository.getAuditLog();

    setSubmissions(subs);
    setEvents(evts.events);
    setSources(srcs);
    setAuditLogs(logs);

    if (subs.length > 0 && subs[selectedIndex]) {
      setEditTitle(subs[selectedIndex].raw_payload.title);
      setEditDescription(subs[selectedIndex].raw_payload.description);
      setEditVenue(subs[selectedIndex].raw_payload.venue_name || '');
      setEditCategory(subs[selectedIndex].raw_payload.category || 'exams');
      setEditBannerUrl(subs[selectedIndex].raw_payload.banner_image_url || '');
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated]);

  const activeSubmission = submissions[selectedIndex];

  // Sync editor with active item
  useEffect(() => {
    if (activeSubmission) {
      setEditTitle(activeSubmission.raw_payload.title);
      setEditDescription(activeSubmission.raw_payload.description);
      setEditVenue(activeSubmission.raw_payload.venue_name || '');
      setEditCategory(activeSubmission.raw_payload.category || 'exams');
      setEditBannerUrl(activeSubmission.raw_payload.banner_image_url || '');
      setIsEditing(false);
    }
  }, [selectedIndex, activeSubmission]);

  // Moderation Actions
  const handleApprove = async () => {
    if (!activeSubmission) return;
    const approved = await EventRepository.approveSubmission(activeSubmission.id);
    if (approved) {
      showToast(`Approved & Published: "${approved.title}"`);
      await loadData();
    }
  };

  const handleReject = async () => {
    if (!activeSubmission) return;
    const ok = await EventRepository.rejectSubmission(activeSubmission.id);
    if (ok) {
      showToast(`Rejected submission "${activeSubmission.raw_payload.title}"`);
      await loadData();
    }
  };

  const handleSaveEdit = async () => {
    if (!activeSubmission) return;
    const updated = await EventRepository.updateSubmission(activeSubmission.id, {
      title: editTitle,
      description: editDescription,
      venue_name: editVenue,
      category: editCategory,
      banner_image_url: editBannerUrl || undefined,
    });
    if (updated) {
      showToast('Changes saved to storage.');
      setIsEditing(false);
      await loadData();
    }
  };

  const handleDirectAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newStartDate) {
      showToast('Please provide a Title and Start Date');
      return;
    }

    const created = await EventRepository.addEvent({
      title: newTitle,
      description: newDescription || `Upcoming ${newCategory} in Dhaka, Bangladesh.`,
      start_time_utc: new Date(newStartDate).toISOString(),
      end_time_utc: newEndDate ? new Date(newEndDate).toISOString() : new Date(newStartDate).toISOString(),
      timezone: 'Asia/Dhaka',
      format: newFormat,
      pricing: 'free',
      currency: 'BDT',
      is_free: true,
      website_url: newWebsiteUrl || '',
      banner_image_url: newBannerUrl || undefined,
      category: {
        id: `cat-${newCategory}`,
        slug: newCategory,
        name: newCategory === 'exams' ? 'Exams & Quizzes' : newCategory === 'hackathons' ? 'Hackathons' : 'Meetups',
      },
      location: {
        id: `loc-${Date.now()}`,
        venue_name: newVenue || 'Dhaka Campus',
        city: 'Dhaka',
        country: 'Bangladesh',
        country_code: 'BD',
      },
    });

    if (created) {
      showToast(`Added "${created.title}" directly to Radar.`);
      setIsAddModalOpen(false);
      setNewTitle('');
      setNewStartDate('');
      setNewEndDate('');
      setNewVenue('');
      setNewDescription('');
      setNewWebsiteUrl('');
      setNewBannerUrl('');
      await loadData();
    }
  };

  const handleOpenEditEventModal = (evt: Event) => {
    setEditingEvent(evt);
    setEditEvtTitle(evt.title);
    setEditEvtCategory(evt.category?.slug || 'exams');
    setEditEvtFormat(evt.format || 'in_person');
    setEditEvtStartDate(toDateTimeLocalValue(evt.start_time_utc));
    setEditEvtEndDate(toDateTimeLocalValue(evt.end_time_utc));
    setEditEvtVenue(evt.location?.venue_name || '');
    setEditEvtWebsite(evt.website_url || '');
    setEditEvtDescription(evt.description || '');
    setEditEvtBannerUrl(evt.banner_image_url || '');
    setEditEvtFeatured(!!evt.is_featured);
    setIsEditEventModalOpen(true);
  };

  const handleSaveEventEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    if (!editEvtTitle.trim() || !editEvtStartDate) {
      showToast('Please provide a Title and Start Date');
      return;
    }

    const categoryNames: Record<string, string> = {
      exams: 'Exams & Quizzes',
      hackathons: 'Hackathons',
      meetups: 'Meetups',
      conferences: 'Conferences',
      workshops: 'Workshops',
    };

    const updated = await EventRepository.updateEvent(editingEvent.id, {
      title: editEvtTitle.trim(),
      description: editEvtDescription.trim(),
      start_time_utc: new Date(editEvtStartDate).toISOString(),
      end_time_utc: editEvtEndDate ? new Date(editEvtEndDate).toISOString() : new Date(editEvtStartDate).toISOString(),
      format: editEvtFormat,
      website_url: editEvtWebsite.trim(),
      banner_image_url: editEvtBannerUrl.trim() || undefined,
      is_featured: editEvtFeatured,
      category: {
        id: editingEvent.category?.id || `cat-${editEvtCategory}`,
        slug: editEvtCategory,
        name: categoryNames[editEvtCategory] || editEvtCategory,
      },
      location: {
        ...(editingEvent.location || {
          id: `loc-${Date.now()}`,
          city: 'Dhaka',
          country: 'Bangladesh',
          country_code: 'BD',
        }),
        venue_name: editEvtVenue.trim() || 'Dhaka Campus',
      },
    });

    if (updated) {
      showToast(`Updated event: "${updated.title}"`);
      setIsEditEventModalOpen(false);
      setEditingEvent(null);
      await loadData();
    }
  };

  const handleDeletePublishedEvent = async (id: string, title: string) => {
    if (confirm(`Are you sure you want to delete "${title}" from the radar?`)) {
      const ok = await EventRepository.deleteEvent(id);
      if (ok) {
        showToast(`Deleted "${title}"`);
        await loadData();
      }
    }
  };

  const handleToggleFeatured = async (evt: Event) => {
    const updated = await EventRepository.updateEvent(evt.id, {
      is_featured: !evt.is_featured,
    });
    if (updated) {
      showToast(`${updated.is_featured ? 'Featured' : 'Unfeatured'}: "${updated.title}"`);
      await loadData();
    }
  };

  const handleClearAllData = () => {
    if (confirm('Clear all events, submissions, sources, and audit logs? This will completely empty the database.')) {
      EventRepository.clearAllData();
      showToast('All events and sources cleared.');
      loadData();
    }
  };

  const handleResetSeeds = () => {
    if (confirm('Reset all events and submissions to default empty state?')) {
      EventRepository.resetToSeeds();
      showToast('Reset to clean state.');
      loadData();
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim()) return;
    const created = await EventRepository.addSource({
      name: newSourceName.trim(),
      type: newSourceType,
      url: newSourceUrl.trim() || undefined,
    });
    showToast(`Added source: "${created.name}"`);
    setIsAddSourceModalOpen(false);
    setNewSourceName('');
    setNewSourceUrl('');
    setNewSourceType('rss');
    await loadData();
  };

  const handleDeleteSource = async (id: string, name: string) => {
    if (confirm(`Delete ingestion source "${name}"? This source will no longer be tracked.`)) {
      const ok = await EventRepository.deleteSource(id);
      if (ok) {
        showToast(`Deleted source: "${name}"`);
        await loadData();
      }
    }
  };

  const handleToggleSource = async (id: string) => {
    const updated = await EventRepository.toggleSource(id);
    if (updated) {
      showToast(`${updated.is_active ? 'Resumed' : 'Paused'} source: "${updated.name}"`);
      await loadData();
    }
  };

  const handleSyncSource = async (id: string, name: string) => {
    setSyncingSourceId(id);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const updated = await EventRepository.syncSource(id);
      if (updated) {
        showToast(`Synced & verified feed: "${name}"`);
        await loadData();
      }
    } finally {
      setSyncingSourceId(null);
    }
  };

  const handleMerge = async () => {
    if (!activeSubmission || !activeSubmission.suggested_event) return;
    const canonicalId = activeSubmission.suggested_event.id!;
    const merged = await EventRepository.mergeEvents(
      canonicalId,
      activeSubmission.id,
      fieldSelections as Record<string, 'canonical' | 'candidate'>
    );
    if (merged) {
      setIsMergeModalOpen(false);
      showToast(`Merged duplicate into canonical: "${merged.title}"`);
      await loadData();
    }
  };

  const handleUndo = async () => {
    if (auditLogs.length === 0) return;
    const lastLog = auditLogs[0];
    const reverted = await EventRepository.revertAuditLog(lastLog.id);
    if (reverted) {
      showToast(`Reverted action on "${reverted.title}"`);
      await loadData();
    }
  };

  // Keyboard navigation listener (active only when authenticated)
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        if (e.key === 'Escape') setIsEditing(false);
        return;
      }

      if (e.key === 'j') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, Math.max(0, submissions.length - 1)));
      } else if (e.key === 'k') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'a') {
        e.preventDefault();
        handleApprove();
      } else if (e.key === 'x') {
        e.preventDefault();
        handleReject();
      } else if (e.key === 'e') {
        e.preventDefault();
        setIsEditing((prev) => !prev);
      } else if (e.key === 'u') {
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'Escape') {
        setIsMergeModalOpen(false);
        setIsEditing(false);
        setIsAddModalOpen(false);
        setIsEditEventModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAuthenticated, submissions, selectedIndex, activeSubmission, auditLogs, fieldSelections]);

  // Loading Splash
  if (authChecking) {
    return <div className="min-h-screen bg-canvas" />;
  }

  // Authentication Gate View
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-canvas text-text-primary flex flex-col font-sans transition-colors">
        {/* Top Command Bar */}
        <header className="h-16 border-b border-border-default bg-surface/60 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 text-xs font-mono text-text-secondary hover:text-text-primary transition-colors py-1.5 px-3 rounded-xl border border-border-default bg-surface hover:bg-subtle shadow-xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Radar</span>
            </Link>

            <div className="h-4 w-px bg-border-default hidden sm:block" />

            <div className="hidden sm:flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent" />
              <span className="text-xs font-mono text-text-muted font-medium">
                Admin Management Center
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
          </div>
        </header>

        {/* Login Container */}
        <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12 flex flex-col justify-center items-center">
          <div className="w-full max-w-md rounded-3xl border border-border-default bg-surface p-8 shadow-sm space-y-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent shadow-xs">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-text-primary tracking-tight">
                  Admin Sign In
                </h1>
                <p className="text-xs text-text-muted mt-0.5">
                  Enter password to access moderation console
                </p>
              </div>
            </div>

            {authError && (
              <div className="p-3.5 rounded-xl border border-danger/40 bg-danger-surface text-danger text-xs font-medium flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <div className="mb-1.5">
                  <label className="block text-xs font-mono text-text-secondary font-medium">
                    Admin Password
                  </label>
                </div>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                  <input
                    type="password"
                    autoFocus
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password..."
                    className="w-full h-11 pl-11 pr-4 rounded-xl border border-border-default bg-canvas text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-accent text-white font-semibold text-xs tracking-wide hover:bg-accent/90 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-xs"
              >
                <span>Unlock Dashboard</span>
              </button>
            </form>

            <div className="pt-4 border-t border-border-muted text-center text-xs text-text-muted">
              Dhaka Tech Events & Academic Radar Moderator Access
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="min-h-screen bg-canvas text-text-primary flex flex-col font-sans transition-colors">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-slate-950 text-white dark:bg-white dark:text-slate-950 shadow-lg font-mono text-xs flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3 border border-border-default">
          <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
          <span>{notification}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="h-16 border-b border-border-default bg-surface/80 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs font-mono text-text-secondary hover:text-text-primary transition-colors py-1.5 px-3 rounded-xl border border-border-default bg-surface hover:bg-subtle shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Radar Home</span>
          </Link>

          <div className="h-4 w-px bg-border-default" />

          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-accent/15 text-accent">
              <Shield className="w-4 h-4" />
            </span>
            <div>
              <span className="font-bold text-sm tracking-tight block">Admin Console</span>
              <span className="text-[10px] font-mono text-text-muted">Dhaka Local Events & Exams</span>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-2xl border border-border-default bg-canvas shadow-xs">
          <button
            onClick={() => setActiveTab('triage')}
            className={`px-3 py-1.5 rounded-xl font-medium text-xs transition-all ${
              activeTab === 'triage'
                ? 'bg-subtle text-text-primary font-semibold shadow-xs'
                : 'text-text-muted hover:text-text-secondary'
            }`}
          >
            Submissions ({submissions.filter((s) => s.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`px-3 py-1.5 rounded-xl font-medium text-xs transition-all ${
              activeTab === 'events'
                ? 'bg-subtle text-text-primary font-semibold shadow-xs'
                : 'text-text-muted hover:text-text-secondary'
            }`}
          >
            Published ({events.length})
          </button>
          <button
            onClick={() => setActiveTab('sources')}
            className={`px-3 py-1.5 rounded-xl font-medium text-xs transition-all ${
              activeTab === 'sources'
                ? 'bg-subtle text-text-primary font-semibold shadow-xs'
                : 'text-text-muted hover:text-text-secondary'
            }`}
          >
            Sources ({sources.length})
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`px-3 py-1.5 rounded-xl font-medium text-xs transition-all ${
              activeTab === 'audit'
                ? 'bg-subtle text-text-primary font-semibold shadow-xs'
                : 'text-text-muted hover:text-text-secondary'
            }`}
          >
            Audit Log ({auditLogs.length})
          </button>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2.5">
          {activeTab === 'sources' ? (
            <button
              onClick={() => setIsAddSourceModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition-all shadow-xs"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add Source</span>
            </button>
          ) : (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition-all shadow-xs"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add Event / Exam</span>
            </button>
          )}

          <button
            onClick={handleClearAllData}
            title="Clear all events & data"
            className="p-2 rounded-xl border border-border-default bg-surface hover:bg-danger-surface hover:text-danger hover:border-danger/30 text-text-muted transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <ThemeToggle />

          <button
            onClick={handleSignOut}
            className="p-2 rounded-xl border border-border-default bg-surface hover:bg-danger-surface hover:text-danger hover:border-danger/30 text-text-muted transition-all"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Triage Submissions View */}
      {activeTab === 'triage' && (
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: Submissions Queue */}
          <div className="w-80 md:w-96 border-r border-border-default flex flex-col bg-surface/30 shrink-0 overflow-y-auto">
            <div className="p-3.5 border-b border-border-default font-mono text-xs text-text-muted flex items-center justify-between">
              <span className="font-semibold uppercase text-text-primary">Submissions Queue</span>
              <span>{submissions.length} items</span>
            </div>

            <div className="divide-y divide-border-muted/70">
              {submissions.map((sub, idx) => {
                const isSelected = selectedIndex === idx;
                return (
                  <div
                    key={sub.id}
                    onClick={() => setSelectedIndex(idx)}
                    className={`p-4 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-subtle/90 border-l-4 border-l-accent'
                        : 'hover:bg-subtle/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold text-xs text-text-primary truncate">
                        {sub.raw_payload.title}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase ${
                          sub.status === 'approved'
                            ? 'bg-success/20 text-success'
                            : sub.status === 'rejected'
                            ? 'bg-danger/20 text-danger'
                            : 'bg-warning/20 text-warning'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-[11px] font-mono text-text-muted">
                      <span>{sub.raw_payload.category || 'exams'}</span>
                      <span>•</span>
                      <span>{sub.raw_payload.city || 'Dhaka'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Selected Submission Detail */}
          <div className="flex-1 overflow-y-auto p-8 bg-canvas">
            {activeSubmission ? (
              <div className="max-w-3xl space-y-6">
                {/* Actions Toolbar */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-border-default bg-surface shadow-xs">
                  <div className="flex items-center gap-2.5">
                    {activeSubmission.status !== 'approved' && (
                      <button
                        onClick={handleApprove}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-success text-white hover:bg-success/90 text-xs font-semibold transition-all shadow-xs"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve & Publish</span>
                      </button>
                    )}

                    {activeSubmission.status !== 'rejected' && (
                      <button
                        onClick={handleReject}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-danger text-white hover:bg-danger/90 text-xs font-semibold transition-all shadow-xs"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                  </div>

                  <button
                    onClick={() => setIsEditing((prev) => !prev)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-default hover:bg-subtle text-xs text-text-secondary transition-all"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>{isEditing ? 'Cancel Edit' : 'Edit Submission'}</span>
                  </button>
                </div>

                {/* Main Card */}
                <div className="p-6 rounded-2xl border border-border-default bg-surface space-y-5 shadow-xs">
                  {isEditing ? (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-mono text-text-muted uppercase mb-1">
                          Title
                        </label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full h-10 px-3.5 rounded-xl border border-border-focus bg-canvas text-sm font-semibold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-mono text-text-muted uppercase mb-1">
                          Description
                        </label>
                        <textarea
                          rows={4}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="w-full p-3 rounded-xl border border-border-focus bg-canvas text-xs focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-mono text-text-muted uppercase mb-1">
                            Venue / Room
                          </label>
                          <input
                            type="text"
                            value={editVenue}
                            onChange={(e) => setEditVenue(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl border border-border-focus bg-canvas text-xs focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-mono text-text-muted uppercase mb-1">
                            Category
                          </label>
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl border border-border-focus bg-canvas text-xs focus:outline-none"
                          >
                            <option value="exams">Exams & Quizzes</option>
                            <option value="hackathons">Hackathons</option>
                            <option value="meetups">Meetups</option>
                            <option value="conferences">Conferences</option>
                          </select>
                        </div>
                      </div>

                      {/* Attached Media / Routine upload */}
                      <div>
                        <ImageUpload
                          value={editBannerUrl}
                          onChange={setEditBannerUrl}
                          label="Media / Routine Screenshot / Flyer"
                          helperText="Upload or change image attachment for this submission"
                        />
                      </div>

                      <div className="pt-2 flex items-center gap-3">
                        <button
                          onClick={handleSaveEdit}
                          className="px-4 py-2 rounded-xl bg-accent text-white font-semibold text-xs flex items-center gap-1.5 hover:bg-accent/90 transition-all shadow-xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save Changes</span>
                        </button>
                        <button
                          onClick={() => setIsEditing(false)}
                          className="px-4 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle text-text-secondary text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Attached Media Preview */}
                      {activeSubmission.raw_payload.banner_image_url && (
                        <div className="aspect-[21/9] w-full rounded-2xl overflow-hidden bg-slate-950 border border-border-default shadow-xs group relative">
                          <img
                            src={activeSubmission.raw_payload.banner_image_url}
                            alt={activeSubmission.raw_payload.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-sm text-[10px] font-mono text-white">
                            Attached Media / Routine Screenshot
                          </div>
                        </div>
                      )}

                      <div>
                        <span className="text-[10px] font-mono uppercase text-text-muted font-bold block mb-1">
                          {activeSubmission.raw_payload.category || 'exams'}
                        </span>
                        <h2 className="text-xl font-bold text-text-primary tracking-tight">
                          {activeSubmission.raw_payload.title}
                        </h2>
                      </div>

                      <p className="text-xs text-text-secondary whitespace-pre-line leading-relaxed">
                        {activeSubmission.raw_payload.description}
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-border-muted font-mono text-xs">
                        <div className="p-2.5 rounded-xl bg-canvas border border-border-muted">
                          <span className="text-text-muted text-[10px] block">START TIME</span>
                          <span className="text-text-primary font-medium">
                            {new Date(activeSubmission.raw_payload.start_time_utc).toLocaleString()}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-canvas border border-border-muted">
                          <span className="text-text-muted text-[10px] block">VENUE</span>
                          <span className="text-text-primary font-medium">
                            {activeSubmission.raw_payload.venue_name || 'Dhaka'}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-canvas border border-border-muted">
                          <span className="text-text-muted text-[10px] block">FORMAT</span>
                          <span className="text-text-primary uppercase font-medium">
                            {activeSubmission.raw_payload.format}
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-border-muted flex items-center justify-between text-[11px] font-mono text-text-muted">
                        <span>Submitter: {activeSubmission.submitter_email}</span>
                        <span>Status: <strong className="uppercase">{activeSubmission.status}</strong></span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-24 text-center text-text-muted font-mono text-xs">
                Select a submission from the queue to review.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Published Events Management View */}
      {activeTab === 'events' && (
        <div className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between border-b border-border-default pb-3">
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Published Events & Exams ({events.length})
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Active entries appearing on the public EventRadar feed.
              </p>
            </div>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition-all shadow-xs"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Direct Add</span>
            </button>
          </div>

          <div className="rounded-2xl border border-border-default bg-surface/30 overflow-hidden shadow-xs divide-y divide-border-muted">
            {events.map((evt) => (
              <div
                key={evt.id}
                className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-subtle/50 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                  {evt.banner_image_url ? (
                    <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0 border border-border-default bg-slate-950">
                      <img src={evt.banner_image_url} alt="" className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-16 h-12 rounded-xl shrink-0 border border-border-default bg-canvas flex items-center justify-center text-text-muted">
                      <Calendar className="w-5 h-5 text-text-muted/60" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-text-primary truncate">
                        {evt.title}
                      </span>
                      {evt.is_featured && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-[9px] font-bold shrink-0">
                          FEATURED
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-mono text-text-muted">
                      <span>{new Date(evt.start_time_utc).toLocaleDateString()}</span>
                      <span>•</span>
                      <span>{evt.category?.name || 'Exams'}</span>
                      <span>•</span>
                      <span>{evt.location?.venue_name || 'Dhaka'}</span>
                      {evt.banner_image_url && (
                        <>
                          <span>•</span>
                          <span className="text-accent font-medium">Has Flyer/Media</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    onClick={() => handleOpenEditEventModal(evt)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-default bg-surface hover:bg-subtle text-text-secondary hover:text-text-primary text-xs font-medium transition-all"
                    title="Edit Event"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    onClick={() => handleToggleFeatured(evt)}
                    className={`p-2 rounded-xl border text-xs transition-all ${
                      evt.is_featured
                        ? 'border-amber-400 bg-amber-400/10 text-amber-500'
                        : 'border-border-default bg-surface hover:bg-subtle text-text-muted'
                    }`}
                    title="Toggle Featured"
                  >
                    <Flame className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleDeletePublishedEvent(evt.id, evt.title)}
                    className="p-2 rounded-xl border border-border-default bg-surface hover:bg-danger-surface hover:text-danger text-text-muted transition-all"
                    title="Delete Event"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sources Management View */}
      {activeTab === 'sources' && (
        <div className="flex-1 p-6 max-w-5xl mx-auto w-full space-y-6 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-default pb-4">
            <div>
              <h2 className="text-base font-bold text-text-primary flex items-center gap-2">
                <Radio className="w-4 h-4 text-accent" />
                <span>Ingestion Sources & Feeds ({sources.length})</span>
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Automated RSS feeds, iCal calendars, webhooks, and scrapers for university exams and tech events.
              </p>
            </div>
            <button
              onClick={() => setIsAddSourceModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition-all shadow-xs shrink-0 self-start sm:self-auto"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+ Add Ingestion Source</span>
            </button>
          </div>

          {sources.length === 0 ? (
            <div className="p-10 text-center rounded-3xl border border-dashed border-border-default bg-surface/30 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-accent/15 text-accent flex items-center justify-center mx-auto">
                <Rss className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h3 className="font-bold text-sm text-text-primary">No Sources Configured Yet</h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Connect RSS feeds, Google/Apple iCal links, webhooks, or departmental notices to automate ingestion.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  onClick={() => setIsAddSourceModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition shadow-xs flex items-center gap-1.5"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add First Source</span>
                </button>
                <button
                  onClick={async () => {
                    await EventRepository.addSource({
                      name: 'BUET CSE Fest Feed',
                      type: 'rss',
                      url: 'https://csefest.buet.ac.bd/feed.xml',
                    });
                    showToast('Added BUET RSS feed');
                    loadData();
                  }}
                  className="px-3 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle text-xs text-text-secondary font-mono"
                >
                  + Sample BUET RSS
                </button>
                <button
                  onClick={async () => {
                    await EventRepository.addSource({
                      name: 'PyCon Bangladesh Calendar',
                      type: 'ical',
                      url: 'https://pycon.org.bd/events.ics',
                    });
                    showToast('Added PyCon BD iCal source');
                    loadData();
                  }}
                  className="px-3 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle text-xs text-text-secondary font-mono"
                >
                  + Sample PyCon iCal
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sources.map((src) => {
                const isSyncing = syncingSourceId === src.id;
                const typeColors: Record<string, string> = {
                  rss: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
                  ical: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
                  webhook: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
                  scraper: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
                  manual: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
                };
                return (
                  <div
                    key={src.id}
                    className={`p-4 rounded-2xl border transition-all space-y-3 shadow-xs bg-surface ${
                      src.is_active ? 'border-border-default' : 'border-border-muted opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm text-text-primary">{src.name}</h3>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border ${
                              typeColors[src.type] || typeColors.manual
                            }`}
                          >
                            {src.type}
                          </span>
                        </div>
                        {src.url ? (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-mono text-text-muted hover:text-accent transition flex items-center gap-1 mt-1 truncate max-w-xs"
                            title={src.url}
                          >
                            <span className="truncate">{src.url}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <p className="text-[11px] font-mono text-text-muted mt-1">Manual submission entry</p>
                        )}
                      </div>

                      <button
                        onClick={() => handleToggleSource(src.id)}
                        title={src.is_active ? 'Click to Pause feed' : 'Click to Activate feed'}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold transition ${
                          src.is_active
                            ? 'bg-success/15 text-success hover:bg-success/25'
                            : 'bg-zinc-500/20 text-text-muted hover:bg-zinc-500/30'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            src.is_active ? 'bg-success animate-pulse' : 'bg-zinc-500'
                          }`}
                        />
                        {src.is_active ? 'ACTIVE' : 'PAUSED'}
                      </button>
                    </div>

                    <div className="pt-2 border-t border-border-muted grid grid-cols-3 gap-2 text-[10px] font-mono text-text-secondary">
                      <div>
                        <span className="block text-text-muted">Health:</span>
                        <span
                          className={`font-semibold ${
                            src.health_status === 'healthy' ? 'text-success' : 'text-warning'
                          }`}
                        >
                          {src.health_status.toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <span className="block text-text-muted">Ingested:</span>
                        <span className="font-semibold text-text-primary">{src.events_ingested_last_run} items</span>
                      </div>
                      <div>
                        <span className="block text-text-muted">Last Ping:</span>
                        <span className="text-text-primary">
                          {src.last_run_at ? new Date(src.last_run_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Never'}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border-muted flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleSyncSource(src.id, src.name)}
                        disabled={isSyncing}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border-default bg-canvas hover:bg-subtle text-[11px] font-mono text-text-secondary hover:text-text-primary transition disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-accent' : ''}`} />
                        <span>{isSyncing ? 'Testing...' : 'Test Sync'}</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleToggleSource(src.id)}
                          className="p-1.5 rounded-lg border border-border-default bg-canvas hover:bg-subtle text-text-muted hover:text-text-primary transition"
                          title={src.is_active ? 'Pause Source' : 'Resume Source'}
                        >
                          {src.is_active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => handleDeleteSource(src.id, src.name)}
                          className="p-1.5 rounded-lg border border-border-default bg-canvas hover:bg-danger-surface hover:text-danger hover:border-danger/30 text-text-muted transition"
                          title="Delete Source"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Audit Log View */}
      {activeTab === 'audit' && (
        <div className="flex-1 p-6 max-w-5xl mx-auto w-full space-y-4 overflow-y-auto">
          <div className="border-b border-border-default pb-3">
            <h2 className="text-base font-bold text-text-primary">
              Audit & Moderation History
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Permanent chronological log of moderator approvals, updates, and direct creations.
            </p>
          </div>

          <div className="rounded-2xl border border-border-default bg-surface/30 overflow-hidden divide-y divide-border-muted">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-3.5 flex items-center justify-between text-xs font-mono">
                <div className="flex items-center gap-2.5">
                  <span className="px-2 py-0.5 rounded bg-accent/15 text-accent font-bold text-[10px]">
                    {log.action}
                  </span>
                  <span className="text-text-primary font-medium truncate max-w-md">
                    {log.snapshot_json?.title || log.event_id}
                  </span>
                </div>
                <span className="text-text-muted text-[10px]">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Direct Add Event Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-3xl border border-border-default bg-surface p-6 sm:p-7 shadow-xl space-y-5 animate-in fade-in my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-default pb-3">
              <div>
                <h3 className="font-bold text-base text-text-primary">Directly Add Event or Exam</h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Publish an exam, quiz, hackathon, or meetup directly to the radar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-subtle text-text-muted hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDirectAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                  Title / Subject *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. CSE 311 Midterm Exam"
                  className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Category *
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none"
                  >
                    <option value="exams">Exams & Quizzes</option>
                    <option value="hackathons">Hackathons</option>
                    <option value="meetups">Meetups</option>
                    <option value="conferences">Conferences</option>
                    <option value="workshops">Workshops</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Format *
                  </label>
                  <select
                    value={newFormat}
                    onChange={(e) => setNewFormat(e.target.value as EventFormat)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none"
                  >
                    <option value="in_person">In-Person</option>
                    <option value="virtual">Virtual / Online</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Start Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs font-mono text-text-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    End Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs font-mono text-text-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Venue / Room / Campus
                  </label>
                  <input
                    type="text"
                    value={newVenue}
                    onChange={(e) => setNewVenue(e.target.value)}
                    placeholder="e.g. NSU NAC 514"
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Website / Portal URL
                  </label>
                  <input
                    type="url"
                    value={newWebsiteUrl}
                    onChange={(e) => setNewWebsiteUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs font-mono text-text-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                  Description / Syllabus
                </label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Topics, chapters, instructions..."
                  className="w-full p-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none leading-relaxed"
                />
              </div>

              {/* Media / Routine Flyer Upload */}
              <div className="p-4 rounded-2xl border border-border-muted bg-canvas/40 space-y-2">
                <ImageUpload
                  value={newBannerUrl}
                  onChange={setNewBannerUrl}
                  label="Media / Routine Screenshot / Flyer (Optional)"
                  helperText="Upload an exam routine screenshot, flyer, schedule, or poster"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-default">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle text-xs text-text-secondary font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition-all shadow-xs"
                >
                  Publish Immediately
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Published Event Modal */}
      {isEditEventModalOpen && editingEvent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-3xl border border-border-default bg-surface p-6 sm:p-7 shadow-xl space-y-5 animate-in fade-in my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-default pb-3">
              <div>
                <h3 className="font-bold text-base text-text-primary">Edit Published Event / Exam</h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Update event details, routine screenshot, syllabus, or featured status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditEventModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-subtle text-text-muted hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEventEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                  Title / Subject *
                </label>
                <input
                  type="text"
                  required
                  value={editEvtTitle}
                  onChange={(e) => setEditEvtTitle(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Category *
                  </label>
                  <select
                    value={editEvtCategory}
                    onChange={(e) => setEditEvtCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none"
                  >
                    <option value="exams">Exams & Quizzes</option>
                    <option value="hackathons">Hackathons</option>
                    <option value="meetups">Meetups</option>
                    <option value="conferences">Conferences</option>
                    <option value="workshops">Workshops</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Format *
                  </label>
                  <select
                    value={editEvtFormat}
                    onChange={(e) => setEditEvtFormat(e.target.value as EventFormat)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none"
                  >
                    <option value="in_person">In-Person</option>
                    <option value="virtual">Virtual / Online</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Start Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={editEvtStartDate}
                    onChange={(e) => setEditEvtStartDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs font-mono text-text-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    End Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={editEvtEndDate}
                    onChange={(e) => setEditEvtEndDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs font-mono text-text-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Venue / Room / Campus
                  </label>
                  <input
                    type="text"
                    value={editEvtVenue}
                    onChange={(e) => setEditEvtVenue(e.target.value)}
                    placeholder="e.g. NSU NAC 514"
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                    Website / Portal URL
                  </label>
                  <input
                    type="url"
                    value={editEvtWebsite}
                    onChange={(e) => setEditEvtWebsite(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs font-mono text-text-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-text-muted uppercase mb-1 font-medium">
                  Description / Syllabus
                </label>
                <textarea
                  rows={3}
                  value={editEvtDescription}
                  onChange={(e) => setEditEvtDescription(e.target.value)}
                  placeholder="Topics, chapters, instructions..."
                  className="w-full p-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none leading-relaxed"
                />
              </div>

              {/* Media / Routine Flyer Upload */}
              <div className="p-4 rounded-2xl border border-border-muted bg-canvas/40 space-y-2">
                <ImageUpload
                  value={editEvtBannerUrl}
                  onChange={setEditEvtBannerUrl}
                  label="Media / Routine Screenshot / Flyer"
                  helperText="Upload or update flyer or routine screenshot (max 1200px compressed)"
                />
              </div>

              {/* Featured Flag */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="editEvtFeatured"
                  checked={editEvtFeatured}
                  onChange={(e) => setEditEvtFeatured(e.target.checked)}
                  className="w-4 h-4 rounded border-border-default text-accent focus:ring-accent"
                />
                <label htmlFor="editEvtFeatured" className="text-xs font-medium text-text-primary cursor-pointer">
                  Feature this event (Highlighted with gold badge on Radar feed)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-default">
                <button
                  type="button"
                  onClick={() => setIsEditEventModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle text-xs text-text-secondary font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition-all shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Ingestion Source Modal */}
      {isAddSourceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl border border-border-default bg-surface p-6 shadow-xl space-y-5 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-border-default pb-3">
              <div>
                <h3 className="text-base font-bold text-text-primary">Add Ingestion Source</h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Connect an RSS feed, iCal calendar, or webhook crawler endpoint.
                </p>
              </div>
              <button
                onClick={() => setIsAddSourceModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-subtle text-text-muted hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSource} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-text-muted uppercase mb-1">
                  Source Name *
                </label>
                <input
                  type="text"
                  required
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  placeholder="e.g. BUET CSE Notice Feed or NSU Calendar"
                  className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-text-muted uppercase mb-1">
                  Source Type *
                </label>
                <select
                  value={newSourceType}
                  onChange={(e) => setNewSourceType(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs focus:outline-none focus:border-accent"
                >
                  <option value="rss">RSS / Atom XML Feed</option>
                  <option value="ical">iCal / Webcal (.ics Calendar)</option>
                  <option value="webhook">Webhook API Endpoint</option>
                  <option value="scraper">Web HTML Scraper</option>
                  <option value="manual">Manual Direct Ingestion</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-text-muted uppercase mb-1">
                  Feed / API Endpoint URL
                </label>
                <input
                  type="url"
                  value={newSourceUrl}
                  onChange={(e) => setNewSourceUrl(e.target.value)}
                  placeholder="https://example.edu/events/feed.xml"
                  className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs font-mono focus:outline-none focus:border-accent"
                />
              </div>

              {/* Quick Template Presets */}
              <div className="pt-1">
                <span className="block text-[10px] font-mono text-text-muted uppercase mb-1.5">
                  Quick Fill Templates
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNewSourceName('BUET CSE Fest RSS Feed');
                      setNewSourceType('rss');
                      setNewSourceUrl('https://csefest.buet.ac.bd/feed.xml');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-border-default bg-canvas hover:bg-subtle text-[10px] font-mono text-text-secondary"
                  >
                    BUET RSS
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewSourceName('NSU ACM Chapter Events');
                      setNewSourceType('scraper');
                      setNewSourceUrl('https://acm.northsouth.edu/events');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-border-default bg-canvas hover:bg-subtle text-[10px] font-mono text-text-secondary"
                  >
                    NSU Scraper
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewSourceName('GDG Dhaka Community Webhook');
                      setNewSourceType('webhook');
                      setNewSourceUrl('https://gdg.community.dev/api/chapter/gdg-dhaka/events/');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-border-default bg-canvas hover:bg-subtle text-[10px] font-mono text-text-secondary"
                  >
                    GDG Webhook
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-default">
                <button
                  type="button"
                  onClick={() => setIsAddSourceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle text-xs text-text-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition-all shadow-xs"
                >
                  Save Ingestion Source
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
