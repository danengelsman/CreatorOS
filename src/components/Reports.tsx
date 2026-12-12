import React, { useState, useEffect } from 'react';
import { CalendarCheck, WarningCircle } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import {
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Line,
  ComposedChart,
  Legend,
} from 'recharts';
import { db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { startOfWeek, endOfWeek, subWeeks, format, isWithinInterval } from 'date-fns';

const getWeeklyGrowthData = (projectsList: any[]) => {
  const weeks: any[] = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const targetDate = subWeeks(now, i);
    const start = startOfWeek(targetDate, { weekStartsOn: 1 });
    const end = endOfWeek(targetDate, { weekStartsOn: 1 });

    const weeklyProjects = projectsList.filter((p) => {
      const pDate = p.scheduledDate || p.createdAt;
      if (!pDate) return false;
      try {
        const dateObj = pDate instanceof Date ? pDate : new Date(pDate);
        return isWithinInterval(dateObj, { start, end });
      } catch {
        return false;
      }
    });

    const drafts = weeklyProjects.filter((p) => p.status === 'Draft').length;
    const scheduled = weeklyProjects.filter((p) => p.status === 'Scheduled').length;
    const published = weeklyProjects.filter((p) => p.status === 'Published').length;

    weeks.push({
      name: `Wk ${format(start, 'd/M')}`,
      Draft: drafts,
      Scheduled: scheduled,
      Published: published,
      total: weeklyProjects.length,
    });
  }

  let cumulative = 0;
  return weeks.map((w) => {
    cumulative += w.total;
    return {
      ...w,
      Cumulative: cumulative,
    };
  });
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[var(--bg-tertiary)] border border-[var(--separator)] p-3 rounded-xl shadow-lg text-xs space-y-1.5 backdrop-blur-md">
        <p className="font-semibold text-[var(--label-primary)]">{label}</p>
        {payload.map((item: any, idx: number) => {
          const color =
            item.name === 'Published'
              ? '#0FA968'
              : item.name === 'Scheduled'
                ? 'var(--accent)'
                : item.name === 'Draft'
                  ? '#8A8175'
                  : 'var(--accent)';
          return (
            <div key={idx} className="flex items-center gap-6 justify-between">
              <span className="flex items-center gap-1.5" style={{ color }}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                {item.name}:
              </span>
              <span className="font-bold text-[var(--label-primary)]">{item.value}</span>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};

export default function Intelligence({ user }: { user: any }) {
  const [projects, setProjects] = useState<any[]>([]);
  const [isProjectsLoading, setIsProjectsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchProjects = async () => {
      try {
        const q = query(collection(db, 'projects'), where('userId', '==', user.uid));
        const snapshot = await getDocs(q);
        const fetched = snapshot.docs
          .filter((doc) => doc.data().type === 'content')
          .map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              ...data,
              scheduledDate: data.scheduledDate ? data.scheduledDate.toDate() : null,
              createdAt: data.createdAt ? data.createdAt.toDate() : null,
            };
          });
        setProjects(fetched);
      } catch (error) {
        console.error('Failed to fetch projects for reports:', error);
      } finally {
        setIsProjectsLoading(false);
      }
    };
    fetchProjects();
  }, [user]);

  const currentProjectsList = projects;
  const chartData = getWeeklyGrowthData(currentProjectsList);

  const totalPublished = currentProjectsList.filter((p) => p.status === 'Published').length;
  const totalScheduled = currentProjectsList.filter((p) => p.status === 'Scheduled').length;
  const totalDrafts = currentProjectsList.filter((p) => p.status === 'Draft').length;
  const grandTotal = currentProjectsList.length;

  return (
    <div className="space-y-8 pb-20">
      <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)] px-1 pt-4">
        Reports
      </h1>

      {/* Channel performance lives on Metrics now; this page tracks what you make. */}
      <section className="bg-[var(--bg-tertiary)] ios-card p-6">
        <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
          This page tracks the videos you are making. For your channel's views, watch time and
          subscribers, see{' '}
          <Link to="/metrics" className="font-semibold text-[var(--accent)]">
            Metrics
          </Link>
          .
        </p>
      </section>

      {/* Weekly Content Output Growth Graph */}
      <section className="bg-[var(--bg-tertiary)] ios-card overflow-hidden">
        <div className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <span className="ios-label px-0 mb-1">Production Velocity & Growth</span>
              <h2 className="text-[13px] text-[var(--label-secondary)] font-medium leading-normal">
                Weekly output compared to cumulative content library growth.
              </h2>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              <div className="bg-green-500/10 text-green-500 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5">
                <CalendarCheck size={14} weight="fill" />
                Live Velocity
              </div>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6 bg-[var(--bg-secondary)] p-4 rounded-xl border border-[var(--separator)]">
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
                Total Output
              </span>
              <span className="text-[24px] font-bold text-[var(--label-primary)]">
                {grandTotal}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
                Published
              </span>
              <span className="text-[24px] font-bold text-green-500">{totalPublished}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
                Scheduled
              </span>
              <span className="text-[24px] font-bold text-[var(--accent)]">{totalScheduled}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
                In Progress
              </span>
              <span className="text-[24px] font-bold text-[#8A8175]">{totalDrafts}</span>
            </div>
          </div>

          <div className="h-[280px] w-full bg-[var(--bg-secondary)] rounded-xl p-4 relative">
            {isProjectsLoading ? (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--label-secondary)]">
                Loading production metrics...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--label-tertiary)"
                    strokeOpacity={0.08}
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--label-secondary)' }}
                    dy={10}
                  />
                  <YAxis
                    yAxisId="left"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--label-secondary)' }}
                    dx={-5}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--label-secondary)' }}
                    dx={5}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: 11, fill: 'var(--label-secondary)' }}
                  />

                  {/* Stacked Bars representing weekly publication metrics */}
                  <Bar
                    yAxisId="left"
                    dataKey="Published"
                    name="Published"
                    stackId="a"
                    fill="#0FA968"
                    radius={[0, 0, 0, 0]}
                    barSize={24}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="Scheduled"
                    name="Scheduled"
                    stackId="a"
                    fill="var(--accent)"
                    radius={[0, 0, 0, 0]}
                    barSize={24}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="Draft"
                    name="Draft"
                    stackId="a"
                    fill="#8A8175"
                    radius={[4, 4, 0, 0]}
                    barSize={24}
                  />

                  {/* Composed Line representing cumulative content growth trajectory */}
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="Cumulative"
                    name="Library Growth (Cumulative)"
                    stroke="var(--accent)"
                    strokeWidth={2.5}
                    dot={{ r: 3, strokeWidth: 1.5, fill: 'var(--bg-tertiary)' }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>

          {projects.length === 0 && (
            <div className="mt-4 p-3 bg-amber-500/5 rounded-xl border border-amber-500/10 flex items-start gap-2.5">
              <WarningCircle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--label-primary)]">
                  Start Planning Your Content
                </p>
                <p className="text-[11px] text-[var(--label-secondary)] leading-relaxed">
                  You haven't scheduled or created any content items in your workspace yet. Head
                  over to <span className="font-semibold text-[var(--accent)]">Studio</span> to
                  start planning your videos and building your production habit.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Intelligence Insights Inset Grouped List */}
      <section>
        <span className="ios-label">AI Insights</span>
        <div className="bg-[var(--bg-tertiary)] ios-card overflow-hidden p-4">
          <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
            No insights yet. When insights appear here, they will be based on your real channel
            data.
          </p>
        </div>
      </section>
    </div>
  );
}
