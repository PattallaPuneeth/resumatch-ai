'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useBackendHealth } from '@/hooks/useHealth';
import { Button } from '@/components/ui/Button';

/** A quiet live status line for the parts the site needs to work. */
export function HealthDashboard() {
  const { data, isLoading, isFetching, refetch } = useBackendHealth();

  const services = [
    { name: 'API gateway', status: data ? data.status : undefined, latencyMs: undefined },
    { name: 'Database', ...data?.services.postgres },
    { name: 'Queue', ...data?.services.redis },
    { name: 'File storage', ...data?.services.minio },
  ];

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <h2 id="diagnostics-heading" className="text-base font-bold">
        System status
      </h2>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-8">
        {services.map(({ name, status, latencyMs }) => {
          const healthy = status === 'healthy';
          return (
            <li key={name} className="flex items-start gap-2 text-sm">
              <span
                aria-hidden="true"
                className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${
                  isLoading ? 'pulse-dot bg-input' : healthy ? 'bg-primary' : 'bg-destructive'
                }`}
              />
              <span>
                <span className="font-semibold">{name}</span>
                <span className="block text-muted-foreground sm:ml-1.5 sm:inline">
                  {isLoading ? 'Checking...' : healthy ? 'Working' : 'Not responding'}
                  {latencyMs !== undefined ? `, ${latencyMs} ms` : ''}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <Button
        variant="ghost"
        size="sm"
        className="self-start lg:self-auto"
        disabled={isFetching}
        onClick={() => refetch()}
        leftIcon={<RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />}
      >
        Refresh
      </Button>
    </div>
  );
}
