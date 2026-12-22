'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/apiClient';
import { Button } from './ui/Button';
import { Notice } from './ui/Notice';
import { buildExportModel, downloadResume, type AcceptedRewrites } from '../lib/resumeExport';

interface ResumeExportProps {
  resumeId: string;
  acceptedRewrites: AcceptedRewrites;
}

export function ResumeExport({ resumeId, acceptedRewrites }: ResumeExportProps) {
  const [busy, setBusy] = useState<'docx' | 'pdf' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['resume-detail', resumeId],
    queryFn: () => apiClient.resumes.get(resumeId),
  });

  const model = useMemo(
    () => (data?.parsedResume ? buildExportModel(data.parsedResume, acceptedRewrites) : null),
    [data, acceptedRewrites]
  );

  if (!model) return null;

  const handleDownload = async (format: 'docx' | 'pdf') => {
    setBusy(format);
    setError(null);
    try {
      await downloadResume(model, format);
    } catch {
      setError('The file could not be created. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="resume-export-heading" className="panel panel-pad">
      <h2 id="resume-export-heading" className="panel-title">
        Download Your Tailored Resume
      </h2>
      <p className="mt-2 max-w-[70ch] leading-relaxed text-muted-foreground">
        {model.appliedRewrites > 0
          ? `${model.appliedRewrites} improved bullet${model.appliedRewrites === 1 ? '' : 's'} will be included.`
          : 'Choose "Use in exported resume" on a rewrite above to include it. Without any, you get your resume as parsed.'}{' '}
        The file is a plain single-column layout that applicant tracking systems read cleanly. Check it before you send
        it, because it is rebuilt from the parsed text and your original formatting is not kept.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button variant="secondary" disabled={busy !== null} onClick={() => handleDownload('docx')}>
          {busy === 'docx' ? 'Preparing…' : 'Download Word (.docx)'}
        </Button>
        <Button variant="secondary" disabled={busy !== null} onClick={() => handleDownload('pdf')}>
          {busy === 'pdf' ? 'Preparing…' : 'Download PDF'}
        </Button>
      </div>
      {error && (
        <Notice tone="error" role="alert" className="mt-3">
          {error}
        </Notice>
      )}
    </section>
  );
}
