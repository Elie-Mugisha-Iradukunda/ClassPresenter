import React, { useState, useCallback } from 'react';
import type { Tab } from './tab-types';
import type { TabType } from './tab-types';

interface HomeTabProps {
  onOpenCohortTab: (cohortId: string, cohortName: string) => void;
  onCreateCohort: () => void;
  onOpenStandalonePresenter: () => void;
  onOpenAssignments: (cohortId?: string) => void;
  onOpenSchedule: (cohortId?: string) => void;
  onOpenPace: (cohortId?: string, deckId?: string) => void;
}

interface CardProps {
  title: string;
  subtitle: string;
  icon: React.ReactElement;
  color: string;
  onClick: () => void;
}

function Card({ title, subtitle, icon, color, onClick }: CardProps) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center justify-center p-8 rounded-2xl border border-brand-200 bg-white hover:bg-brand-50 hover:border-brand-400 hover:shadow-lg transition-all duration-200 w-full max-w-xs group"
    >
      <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-4 bg-${color}-100 text-${color}-600 group-hover:bg-${color}-600 group-hover:text-white transition-colors`}>
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-brand-900 mb-1 group-hover:text-brand-700 transition-colors">
        {title}
      </h3>
      <p className="text-sm text-brand-600 text-center leading-relaxed">
        {subtitle}
      </p>
    </button>
  );
}

export function HomeTab({
  onOpenCohortTab,
  onCreateCohort,
  onOpenStandalonePresenter,
  onOpenAssignments,
  onOpenSchedule,
  onOpenPace,
}: HomeTabProps) {
  return (
    <div className="min-h-screen bg-brand-50 p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-10">
          <h1 className="text-4xl font-bold text-brand-900 tracking-tight">Class Progress Presenter</h1>
          <p className="text-brand-600 mt-3 text-lg">
            Pick where you want to start. Everything is offline-first and saves automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1: Cohorts */}
          <Card
            title="Cohorts"
            subtitle="Manage Day, Evening, and Weekend classes. Track where each cohort stopped and resume in one click."
            icon={
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 008 0z" />
              </svg>
            }
            color="brand"
            onClick={() => {
              onOpenCohortTab('day-cohort', 'Day Cohort');
            }}
          />

          {/* Card 2: Create Cohort */}
          <Card
            title="New Cohort"
            subtitle="Create a new teaching cohort (Day, Evening, or Weekend) to start tracking progress."
            icon={
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            }
            color="accent"
            onClick={onCreateCohort}
          />

          {/* Card 3: Standalone Presenter */}
          <Card
            title="Present Document"
            subtitle="Open any PDF and present it fullscreen without tying it to a cohort. No tracking recorded."
            icon={
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            }
            color="brand"
            onClick={onOpenStandalonePresenter}
          />

          {/* Card 4: Assignments */}
          <Card
            title="Assignments"
            subtitle="Create and manage per-cohort assignments with release and due dates."
            icon={
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
              </svg>
            }
            color="brand"
            onClick={() => onOpenAssignments()}
          />

          {/* Card 5: Schedule */}
          <Card
            title="Schedule"
            subtitle="Set up your teaching schedule — days, start and end times per cohort."
            icon={
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            }
            color="accent"
            onClick={() => onOpenSchedule()}
          />

          {/* Card 6: Pace Estimator */}
          <Card
            title="Pace & Completion"
            subtitle="Estimate when your cohort will finish based on your actual slide timing."
            icon={
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            }
            color="brand"
            onClick={() => onOpenPace()}
          />
        </div>
      </div>
    </div>
  );
}
