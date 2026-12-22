'use client';

import React, { useState, useRef } from 'react';
import { Upload, FileText, X } from 'lucide-react';
import { apiClient, ApiProblemError } from '@/lib/apiClient';
import { formatBytes } from '@/components/UsagePanel';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { StepIndicator } from '@/components/ui/StepIndicator';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

interface ResumeUploadProps {
  onUploadSuccess?: (resumeId: string) => void;
  className?: string;
}

export function ResumeUpload({ onUploadSuccess, className }: ResumeUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'completing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ApiProblemError | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<(() => void) | null>(null);

  const validateFile = (file: File): string | null => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'pdf' && ext !== 'docx') {
      return 'Only PDF (.pdf) and DOCX (.docx) documents are supported.';
    }
    if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
      if (!file.name.endsWith('.pdf') && !file.name.endsWith('.docx')) {
        return 'Unsupported file MIME type. Please provide a standard PDF or DOCX resume.';
      }
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return `File exceeds maximum allowed size of 5 MB (selected file is ${formatBytes(file.size)}).`;
    }
    if (file.size <= 0) {
      return 'The selected file is empty.';
    }
    return null;
  };

  const handleFileSelect = (file: File) => {
    setErrorMessage(null);
    setErrorDetails(null);
    setUploadStatus('idle');
    setUploadProgress(null);

    const validationError = validateFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleCancel = () => {
    if (cancelRef.current) {
      cancelRef.current();
      cancelRef.current = null;
    }
    setUploadStatus('idle');
    setUploadProgress(null);
    setErrorMessage('Upload cancelled by user.');
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setErrorMessage(null);
    setErrorDetails(null);
    setUploadStatus('uploading');
    setUploadProgress(0);

    try {
      // Step 1: Request presigned upload URL from backend
      const mimeType = selectedFile.type || (selectedFile.name.endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');

      const presigned = await apiClient.resumes.requestUploadUrl({
        filename: selectedFile.name,
        mimeType,
        sizeBytes: selectedFile.size,
      });

      // Step 2: Upload directly to MinIO/R2 object storage with progress tracking
      await apiClient.resumes.uploadToStorage(
        presigned.uploadUrl,
        selectedFile,
        presigned.headers,
        (percent) => {
          setUploadProgress(percent);
        },
        cancelRef
      );

      // Step 3: Complete upload and trigger document parsing queue
      setUploadStatus('completing');
      await apiClient.resumes.completeUpload(presigned.resumeId);

      setUploadStatus('success');
      setUploadProgress(100);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      if (onUploadSuccess) {
        onUploadSuccess(presigned.resumeId);
      }
    } catch (err: unknown) {
      setUploadStatus('error');
      setUploadProgress(null);
      if (err instanceof ApiProblemError) {
        setErrorDetails(err);
        setErrorMessage(err.detail);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('An unexpected error occurred during upload.');
      }
    }
  };

  const isUploading = uploadStatus === 'uploading' || uploadStatus === 'completing';

  return (
    <div className={`panel panel-pad ${className || ''}`} data-testid="resume-upload">
      <h2 className="panel-title">Upload Resume</h2>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        data-testid="file-input"
        aria-label="Upload resume file (.pdf, .docx)"
        disabled={isUploading}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFileSelect(e.target.files[0]);
          }
        }}
      />

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        data-testid="dropzone"
        role="button"
        tabIndex={0}
        aria-disabled={isUploading}
        aria-label="Upload dropzone: click or drag and drop a resume in PDF or DOCX format"
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`focus-ring group mt-4 flex select-none items-center gap-4 rounded-2xl border-2 border-dashed p-5 transition-colors duration-200 sm:gap-6 sm:p-8 ${
          isDragging
            ? 'border-foreground bg-agree'
            : isUploading
              ? 'cursor-not-allowed border-input opacity-60'
              : 'cursor-pointer border-input bg-background hover:border-primary hover:bg-accent active:bg-agree/50'
        }`}
      >
        {/* The two inks meeting: the sheet both readers will see */}
        <span className="relative h-14 w-14 shrink-0 sm:h-16 sm:w-16" aria-hidden="true">
          <span className="absolute left-0 top-0 h-11 w-9 rounded-md bg-strict mix-blend-multiply transition-transform duration-300 group-hover:translate-x-1 sm:h-[3.25rem] sm:w-11" />
          <span className="absolute bottom-0 right-0 h-11 w-9 rounded-md bg-lenient mix-blend-multiply transition-transform duration-300 group-hover:-translate-x-1 sm:h-[3.25rem] sm:w-11" />
          <Upload className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2" strokeWidth={2.5} />
        </span>
        <span>
          <span className="block text-lg font-bold leading-snug tracking-tight">
            <span className="pointer-coarse-only">Choose your resume</span>
            <span className="pointer-fine-only">Drop your resume here, or click to choose</span>
          </span>
          <span className="mt-0.5 block text-sm text-muted-foreground">PDF or DOCX, up to 5 MB</span>
        </span>
      </div>

      {selectedFile && !isUploading && (
        <div className="rise-in mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <FileText className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <span className="block truncate font-bold">{selectedFile.name}</span>
              <span className="text-sm text-muted-foreground">{formatBytes(selectedFile.size)}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Remove selected file"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <Button onClick={handleUpload} data-testid="upload-button" className="shrink-0">
            Start Upload
          </Button>
        </div>
      )}

      {isUploading && (
        <div className="rise-in mt-5 space-y-4" data-testid="upload-progress-container">
          <div aria-live="polite" className="sr-only">
            {uploadStatus === 'uploading' ? 'Uploading' : 'Upload finished, getting your resume ready'}
          </div>
          <div className="flex min-h-[44px] items-center justify-between gap-3">
            <span className="font-bold">
              {uploadStatus === 'uploading'
                ? `Uploading ${uploadProgress ?? 0}%`
                : 'Upload finished, getting your resume ready...'}
            </span>
            {uploadStatus === 'uploading' && (
              <Button variant="ghost" size="sm" onClick={handleCancel} data-testid="cancel-upload-button">
                Cancel
              </Button>
            )}
          </div>
          <ProgressBar value={uploadProgress ?? 0} label="Upload progress" hideLabel />
          <StepIndicator
            steps={[
              { id: 'upload', name: 'Uploading', status: uploadStatus === 'uploading' ? 'current' : 'complete' },
              { id: 'process', name: 'Processing', status: uploadStatus === 'completing' ? 'current' : 'upcoming' },
              { id: 'parsed', name: 'Parsed', status: 'upcoming' },
            ]}
          />
        </div>
      )}

      {uploadStatus === 'success' && (
        <Notice
          tone="ok"
          role="status"
          data-testid="upload-success-banner"
          title="Resume successfully uploaded"
          className="rise-in mt-4"
        >
          We are reading it now. This usually takes a few seconds (scanned PDFs can take longer). The status in your list
          changes to Parsed when it is ready.
        </Notice>
      )}

      {errorMessage && (
        <Notice
          tone="error"
          role="alert"
          data-testid="upload-error-banner"
          title={errorDetails?.meter === 'resume_storage_bytes' ? 'Storage Quota Exceeded (HTTP 429)' : 'Upload Failed'}
          className="mt-4"
        >
          {errorMessage}
          {errorDetails?.meter === 'resume_storage_bytes' && errorDetails.limit && (
            <span className="mt-1 block">
              Current storage: {formatBytes(errorDetails.used ?? 0)} / {formatBytes(errorDetails.limit)}. You can delete
              older resumes on your dashboard to free up space.
            </span>
          )}
        </Notice>
      )}
    </div>
  );
}
