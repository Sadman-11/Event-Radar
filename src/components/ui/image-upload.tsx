'use client';

import React, { useState, useRef } from 'react';
import { Upload, Image as ImageIcon, Link as LinkIcon, X, Check, AlertCircle } from 'lucide-react';

interface ImageUploadProps {
  value?: string;
  onChange: (url: string) => void;
  label?: string;
  helperText?: string;
}

export function ImageUpload({
  value,
  onChange,
  label = 'Media / Banner / Routine Image',
  helperText = 'Upload an exam routine screenshot, flyer, or event poster (PNG, JPG, WebP)',
}: ImageUploadProps) {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [urlInput, setUrlInput] = useState(value && !value.startsWith('data:') ? value : '');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file (PNG, JPG, WebP)');
      return;
    }

    setIsProcessing(true);
    setError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDimension = 1200;

          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            onChange(event.target?.result as string);
            setIsProcessing(false);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          // Compress to JPEG 85% quality to keep under 150KB
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          onChange(compressedDataUrl);
        } catch (canvasErr) {
          console.warn('Canvas optimization failed, using raw data URL:', canvasErr);
          onChange(event.target?.result as string);
        } finally {
          setIsProcessing(false);
        }
      };

      img.onerror = () => {
        setError('Failed to load image file. Please try another image.');
        setIsProcessing(false);
      };

      img.src = event.target?.result as string;
    };

    reader.onerror = () => {
      setError('Error reading image file.');
      setIsProcessing(false);
    };

    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onChange(urlInput.trim());
  };

  const handleRemove = () => {
    onChange('');
    setUrlInput('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-mono text-text-muted uppercase font-medium">
          {label}
        </label>
        <div className="flex items-center gap-1 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`px-2 py-0.5 rounded-md transition ${
              mode === 'upload'
                ? 'bg-accent/15 text-accent font-semibold'
                : 'text-text-muted hover:text-text-secondary'
            }`}
          >
            File Upload
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`px-2 py-0.5 rounded-md transition ${
              mode === 'url'
                ? 'bg-accent/15 text-accent font-semibold'
                : 'text-text-muted hover:text-text-secondary'
            }`}
          >
            Image Link
          </button>
        </div>
      </div>

      {value ? (
        /* Image Preview Card */
        <div className="relative rounded-2xl border border-border-default bg-surface/40 overflow-hidden shadow-xs group">
          <div className="aspect-[16/9] sm:aspect-[21/9] w-full bg-slate-950/60 flex items-center justify-center overflow-hidden">
            <img
              src={value}
              alt="Media Preview"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-xl bg-black/70 hover:bg-black/90 text-white backdrop-blur-md text-[11px] font-mono font-medium flex items-center gap-1.5 transition shadow-sm"
              title="Replace image"
            >
              <Upload className="w-3 h-3" />
              <span>Change</span>
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="p-1.5 rounded-xl bg-danger/80 hover:bg-danger text-white backdrop-blur-md transition shadow-sm"
              title="Remove image"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="p-2.5 bg-surface/90 border-t border-border-muted flex items-center justify-between text-[11px] font-mono text-text-secondary">
            <span className="flex items-center gap-1 text-success">
              <Check className="w-3 h-3" />
              <span>Image attached</span>
            </span>
            <button
              type="button"
              onClick={handleRemove}
              className="text-text-muted hover:text-danger text-[10px] underline"
            >
              Remove attachment
            </button>
          </div>
        </div>
      ) : mode === 'upload' ? (
        /* Drop Zone */
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/webp, image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`p-6 rounded-2xl border-2 border-dashed cursor-pointer transition-all text-center flex flex-col items-center justify-center gap-2.5 ${
              isDragging
                ? 'border-accent bg-accent/10 scale-[1.01]'
                : 'border-border-default hover:border-accent/60 bg-surface/30 hover:bg-surface/60'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent flex items-center justify-center">
              {isProcessing ? (
                <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
              ) : (
                <Upload className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold text-text-primary">
                {isProcessing ? 'Optimizing image...' : 'Click to browse or drag & drop image'}
              </p>
              <p className="text-[11px] text-text-muted mt-0.5">{helperText}</p>
            </div>
          </div>
        </div>
      ) : (
        /* Direct URL Input */
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <LinkIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/poster.jpg"
                className="w-full h-10 pl-10 pr-3 rounded-xl border border-border-default bg-canvas text-xs font-mono focus:outline-none focus:border-accent"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyUrl}
              className="px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-accent/90 transition shadow-xs shrink-0"
            >
              Attach
            </button>
          </div>
          <p className="text-[11px] text-text-muted">{helperText}</p>
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded-xl border border-danger/30 bg-danger-surface text-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
