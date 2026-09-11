'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, AlertCircle, Calendar, MapPin, Clock, BookOpen, Sparkles, Send } from 'lucide-react';
import { EventRepository } from '@/lib/data/event-repository';
import { EventFormat, EventPricing } from '@/types/event';
import { ImageUpload } from '@/components/ui/image-upload';

export default function SubmitEventPage() {
  // Preset Types
  const [eventType, setEventType] = useState<'quiz' | 'midterm' | 'final' | 'lab' | 'hackathon' | 'workshop' | 'meetup' | 'conference'>('midterm');
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [format, setFormat] = useState<EventFormat>('in_person');
  const [pricing, setPricing] = useState<EventPricing>('free');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [venueName, setVenueName] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [email, setEmail] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const presets = [
    { id: 'quiz', label: 'Quiz / Class Test', icon: '📝', category: 'exams', defaultDuration: 45 },
    { id: 'midterm', label: 'Midterm Exam', icon: '🎓', category: 'exams', defaultDuration: 120 },
    { id: 'final', label: 'Final Exam', icon: '🏆', category: 'exams', defaultDuration: 180 },
    { id: 'lab', label: 'Lab Test / Defense', icon: '💻', category: 'exams', defaultDuration: 120 },
    { id: 'hackathon', label: 'Hackathon / Contest', icon: '⚡', category: 'hackathons', defaultDuration: 1440 },
    { id: 'workshop', label: 'Workshop / Seminar', icon: '🛠️', category: 'workshops', defaultDuration: 180 },
    { id: 'meetup', label: 'Community Meetup', icon: '👥', category: 'meetups', defaultDuration: 150 },
    { id: 'conference', label: 'Tech Conference', icon: '🌐', category: 'conferences', defaultDuration: 480 },
  ];

  const handlePresetSelect = (id: typeof eventType) => {
    setEventType(id);
    const preset = presets.find((p) => p.id === id);
    if (!preset) return;

    if (id === 'quiz' && !title) setTitle('CSE 225: Data Structures - Quiz 2');
    else if (id === 'midterm' && !title) setTitle('CSE 311: Database Systems - Midterm Exam');
    else if (id === 'final' && !title) setTitle('MAT 120: Calculus - Final Exam');
    else if (id === 'lab' && !title) setTitle('CSE 425: Programming Languages - Lab Exam');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const fullTitle = courseCode.trim() 
      ? `${courseCode.trim()}: ${title.trim()}`
      : title.trim();

    if (!fullTitle || !startDate) {
      setErrorMessage('Please provide a Title and Start Date/Time.');
      return;
    }

    try {
      setIsSubmitting(true);

      // Determine category from preset
      const currentPreset = presets.find((p) => p.id === eventType);
      const category = currentPreset?.category || 'exams';

      // Auto compute end date if omitted
      let computedEndDate = endDate;
      if (!computedEndDate) {
        const startMs = new Date(startDate).getTime();
        const durationMinutes = currentPreset?.defaultDuration || 120;
        computedEndDate = new Date(startMs + durationMinutes * 60 * 1000).toISOString();
      } else {
        computedEndDate = new Date(computedEndDate).toISOString();
      }

      // Generate tags
      const generatedTags = [eventType, category];
      if (courseCode) generatedTags.push(courseCode.toLowerCase().replace(/[^a-z0-9]/g, ''));
      if (venueName.toLowerCase().includes('nsu')) generatedTags.push('nsu');
      if (venueName.toLowerCase().includes('buet')) generatedTags.push('buet');
      if (venueName.toLowerCase().includes('bracu')) generatedTags.push('bracu');
      if (venueName.toLowerCase().includes('aiub')) generatedTags.push('aiub');
      if (venueName.toLowerCase().includes('iut')) generatedTags.push('iut');

      const submission = await EventRepository.createSubmission(
        {
          title: fullTitle,
          description: description || `Upcoming ${currentPreset?.label || 'academic event'} in Dhaka, Bangladesh.`,
          start_time_utc: new Date(startDate).toISOString(),
          end_time_utc: computedEndDate,
          timezone: 'Asia/Dhaka',
          format,
          pricing,
          website_url: websiteUrl || 'https://northsouth.edu',
          venue_name: venueName || 'Dhaka Campus',
          city: city || 'Dhaka',
          country_code: 'BD',
          tags: generatedTags,
          category,
          banner_image_url: bannerUrl || undefined,
        },
        email || 'student@eventradar.dev'
      );

      setSubmittedId(submission.id);
    } catch (err) {
      console.error(err);
      setErrorMessage('An error occurred submitting the event. Please check your inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-text-primary p-4 sm:p-8 font-sans transition-colors">
      <div className="max-w-2xl mx-auto">
        {/* Back Link */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono text-text-muted hover:text-text-primary mb-6 transition-colors py-1.5 px-3 rounded-xl border border-border-default bg-surface hover:bg-subtle shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Radar</span>
        </Link>

        {/* Title Header */}
        <div className="mb-6 border-b border-border-default pb-4">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-accent/15 text-accent">
              <Calendar className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-text-primary">
                Add Upcoming Exam or Event
              </h1>
              <p className="text-xs text-text-secondary mt-0.5">
                Quickly log your quizzes, midterms, finals, hackathons, or local meetups in Dhaka.
              </p>
            </div>
          </div>
        </div>

        {submittedId ? (
          <div className="p-8 rounded-2xl border border-success/40 bg-success-surface text-center space-y-4 shadow-sm animate-in fade-in">
            <div className="w-12 h-12 rounded-full bg-success/20 text-success flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-text-primary">
              Event Successfully Added to Queue!
            </h2>
            <p className="text-xs text-text-secondary font-mono">
              Reference ID: <span className="text-text-primary font-bold">{submittedId}</span>
            </p>
            <p className="text-xs text-text-muted max-w-md mx-auto leading-relaxed">
              Your submission is saved in local storage and ready for public review or instant approval in the Admin dashboard.
            </p>
            <div className="pt-3 flex items-center justify-center gap-3">
              <Link
                href="/"
                className="px-5 py-2.5 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-accent/90 transition-all shadow-xs"
              >
                Go to Public Radar
              </Link>
              <button
                onClick={() => {
                  setSubmittedId(null);
                  setTitle('');
                  setCourseCode('');
                  setDescription('');
                  setBannerUrl('');
                }}
                className="px-4 py-2.5 rounded-xl border border-border-default bg-surface hover:bg-subtle text-xs font-medium text-text-secondary transition-all"
              >
                Add Another
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {errorMessage && (
              <div className="p-4 rounded-xl border border-danger/40 bg-danger-surface flex items-center gap-3 text-xs text-danger shadow-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Quick Presets Picker */}
            <div>
              <label className="block text-xs font-mono text-text-muted uppercase mb-2 font-medium">
                Select Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {presets.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => handlePresetSelect(p.id as typeof eventType)}
                    className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 text-left transition-all duration-150 ${
                      eventType === p.id
                        ? 'border-accent bg-accent/15 text-accent ring-1 ring-accent font-semibold shadow-xs'
                        : 'border-border-default bg-surface hover:bg-subtle text-text-secondary'
                    }`}
                  >
                    <span className="text-base">{p.icon}</span>
                    <span className="truncate">{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Title & Course Code */}
            <div className="p-5 rounded-2xl border border-border-default bg-surface space-y-4 shadow-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                    Course Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    placeholder="e.g. CSE 311"
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                    Title / Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Database Systems - Midterm Exam"
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all font-medium"
                  />
                </div>
              </div>

              {/* Description / Syllabus */}
              <div>
                <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                  Syllabus / Notes / Topics (Optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Chapters 1-4: ER diagrams, Normalization, SQL joins, Bring university ID..."
                  className="w-full p-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all leading-relaxed"
                />
              </div>
            </div>

            {/* Date, Time & Format */}
            <div className="p-5 rounded-2xl border border-border-default bg-surface space-y-4 shadow-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                    Start Date & Time * (Dhaka UTC+6)
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 font-mono transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                    End Date & Time (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 font-mono transition-all"
                  />
                </div>
              </div>

              {/* Venue & Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                    Room / Campus / Venue
                  </label>
                  <input
                    type="text"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder="e.g. NSU NAC 514 / BUET ECE 302"
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                    Format & Mode
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as EventFormat)}
                    className="w-full h-10 px-3 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 font-mono transition-all"
                  >
                    <option value="in_person">In-Person</option>
                    <option value="virtual">Online / Virtual</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
              </div>

              {/* Optional Link / Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-border-muted">
                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                    Course Portal / Website Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://canvas... or portal link"
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-text-muted uppercase mb-1.5 font-medium">
                    Your Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@northsouth.edu"
                    className="w-full h-10 px-3.5 rounded-xl border border-border-default bg-canvas text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Media / Routine Screenshot / Flyer Upload */}
            <div className="p-5 rounded-2xl border border-border-default bg-surface space-y-2 shadow-xs">
              <ImageUpload
                value={bannerUrl}
                onChange={setBannerUrl}
                label="Media / Routine Screenshot / Flyer (Optional)"
                helperText="Upload an exam routine screenshot, flyer, schedule, or poster (or paste an image link)"
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 rounded-xl bg-accent text-white font-semibold text-sm hover:bg-accent/90 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving...' : 'Add Event to Radar'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
