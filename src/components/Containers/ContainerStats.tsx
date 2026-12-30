import React, { useEffect, useState } from 'react';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { Activity, CircleAlert, Cpu, HardDrive, MemoryStick, Network } from 'lucide-react';
import type { ChartData } from 'chart.js';
import StatsChart from '../StatsChart';

const MAX_STATS_POINTS = 60;
const CHART_FONT = 'RedHatTextVF, RedHatText, ui-sans-serif, sans-serif';

interface CpuStats {
  cpu_usage?: {
    total_usage?: number;
    percpu_usage?: number[];
  };
  system_cpu_usage?: number;
  online_cpus?: number;
}

interface MemoryStats {
  usage?: number;
  limit?: number;
  stats?: Record<string, number> | null;
}

interface BlockIoEntry {
  op?: string;
  value?: number;
}

interface NetworkStats {
  rx_bytes?: number;
  tx_bytes?: number;
}

interface RawContainerStats {
  id?: string;
  read: string;
  cpu_stats?: CpuStats;
  precpu_stats?: CpuStats;
  memory_stats?: MemoryStats;
  blkio_stats?: {
    io_service_bytes_recursive?: BlockIoEntry[] | null;
  } | null;
  networks?: Record<string, NetworkStats> | null;
}

interface ContainerInfo {
  Id: string;
  State?: string;
}

interface ContainerStatsProps {
  selectedContainer: ContainerInfo | null;
}

interface ChartPalette {
  cpu: string;
  cpuFill: string;
  memory: string;
  memoryFill: string;
  blockWrite: string;
  blockWriteFill: string;
  blockRead: string;
  blockReadFill: string;
  networkSent: string;
  networkSentFill: string;
  networkReceived: string;
  networkReceivedFill: string;
  text: string;
  grid: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipTitle: string;
  tooltipBody: string;
}

interface ResolvedColor {
  r: number;
  g: number;
  b: number;
  rgb: string;
  rgba: (alpha: number) => string;
}

function makeColor(r: number, g: number, b: number): ResolvedColor {
  return {
    r,
    g,
    b,
    rgb: `rgb(${r}, ${g}, ${b})`,
    rgba: (alpha: number) => `rgba(${r}, ${g}, ${b}, ${alpha})`,
  };
}

function parseHex(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '');
  const full = normalized.length === 3 ? normalized.split('').map((c) => c + c).join('') : normalized;
  const numeric = Number.parseInt(full, 16);
  return [(numeric >> 16) & 255, (numeric >> 8) & 255, numeric & 255];
}

function mixColors(first: ResolvedColor, second: ResolvedColor, firstWeight: number): ResolvedColor {
  const secondWeight = 1 - firstWeight;
  return makeColor(
    Math.round(first.r * firstWeight + second.r * secondWeight),
    Math.round(first.g * firstWeight + second.g * secondWeight),
    Math.round(first.b * firstWeight + second.b * secondWeight),
  );
}

function resolveCssColor(cssValue: string, fallbackHex: string): ResolvedColor {
  let computed = fallbackHex;

  if (typeof document !== 'undefined') {
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden;pointer-events:none;';
    probe.style.color = cssValue;
    document.body.appendChild(probe);
    computed = getComputedStyle(probe).color || fallbackHex;
    probe.remove();

    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.fillStyle = '#010203';
      ctx.fillStyle = computed;
      if (ctx.fillStyle !== '#010203') {
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return makeColor(r, g, b);
      }
    }
  }

  const [r, g, b] = parseHex(fallbackHex);
  return makeColor(r, g, b);
}

function readChartPalette(): ChartPalette {
  const primary = resolveCssColor('var(--color-primary)', '#3b8fd9');
  const success = resolveCssColor('var(--color-success)', '#2fa37c');
  const warning = resolveCssColor('var(--color-warning)', '#d99a36');
  const info = resolveCssColor('var(--color-info)', '#3b8fd9');
  const secondary = resolveCssColor('var(--color-secondary)', '#7c8ea6');
  const content = resolveCssColor('var(--color-base-content)', '#334155');
  const base100 = resolveCssColor('var(--color-base-100)', '#ffffff');
  const base300 = resolveCssColor('var(--color-base-300)', '#cbd5e1');
  const blockWrite = mixColors(warning, content, 0.72);

  return {
    cpu: primary.rgb,
    cpuFill: primary.rgba(0.12),
    memory: success.rgb,
    memoryFill: success.rgba(0.12),
    blockWrite: blockWrite.rgb,
    blockWriteFill: blockWrite.rgba(0.12),
    blockRead: secondary.rgb,
    blockReadFill: secondary.rgba(0.12),
    networkSent: info.rgb,
    networkSentFill: info.rgba(0.12),
    networkReceived: success.rgb,
    networkReceivedFill: success.rgba(0.12),
    text: content.rgba(0.55),
    grid: content.rgba(0.09),
    tooltipBg: base100.rgb,
    tooltipBorder: base300.rgb,
    tooltipTitle: content.rgb,
    tooltipBody: content.rgba(0.8),
  };
}

function useChartPalette(): ChartPalette {
  const [palette, setPalette] = useState<ChartPalette>(() => readChartPalette());

  useEffect(() => {
    const update = () => setPalette(readChartPalette());
    update();

    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class', 'style'],
    });

    return () => observer.disconnect();
  }, []);

  return palette;
}

function getCpuPercent(stat: RawContainerStats): number {
  const cpu = stat.cpu_stats ?? {};
  const previous = stat.precpu_stats ?? {};
  const cpuDelta = (cpu.cpu_usage?.total_usage ?? 0) - (previous.cpu_usage?.total_usage ?? 0);
  const systemDelta = (cpu.system_cpu_usage ?? 0) - (previous.system_cpu_usage ?? 0);

  if (cpuDelta <= 0 || systemDelta <= 0) {
    return 0;
  }

  const cores = cpu.online_cpus || cpu.cpu_usage?.percpu_usage?.length || 1;
  return (cpuDelta / systemDelta) * cores * 100;
}

function getMemoryUsageBytes(stat: RawContainerStats): number {
  const memory = stat.memory_stats;
  if (!memory) {
    return 0;
  }

  const usage = memory.usage ?? 0;
  const cache = memory.stats?.inactive_file ?? memory.stats?.total_inactive_file ?? memory.stats?.cache ?? 0;
  return Math.max(usage - cache, 0);
}

function getMemoryLimitBytes(stat: RawContainerStats): number {
  const limit = stat.memory_stats?.limit ?? 0;
  return Number.isFinite(limit) && limit > 0 ? limit : 0;
}

function getIoBytes(stat: RawContainerStats, op: 'read' | 'write'): number {
  const entries = stat.blkio_stats?.io_service_bytes_recursive;
  if (!entries) {
    return 0;
  }

  return entries
    .filter((entry) => entry.op?.toLowerCase() === op)
    .reduce((total, entry) => total + (entry.value ?? 0), 0);
}

function getNetworkBytes(stat: RawContainerStats, direction: 'rx' | 'tx'): number {
  const networks = stat.networks ?? {};
  return Object.values(networks).reduce((total, network) => {
    return total + (direction === 'rx' ? (network.rx_bytes ?? 0) : (network.tx_bytes ?? 0));
  }, 0);
}

function toMegabytes(bytes: number): number {
  return bytes / (1024 * 1024);
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  const digits = exponent === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[exponent]}`;
}

function toErrorMessage(error: unknown): string {
  if (typeof error === 'string') {
    return error;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function createChartOptions(
  palette: ChartPalette,
  showLegend: boolean,
  formatValue: (value: number) => string,
) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 180 },
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: {
        display: showLegend,
        position: 'top' as const,
        align: 'end' as const,
        labels: {
          usePointStyle: true,
          pointStyle: 'circle' as const,
          boxWidth: 6,
          boxHeight: 6,
          padding: 14,
          color: palette.tooltipBody,
          font: { family: CHART_FONT, size: 12 },
        },
      },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipTitle,
        bodyColor: palette.tooltipTitle,
        borderColor: palette.tooltipBorder,
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
        boxWidth: 8,
        boxHeight: 8,
        usePointStyle: true,
        callbacks: {
          label: (context: any) => {
            const value = Number(context.parsed.y) || 0;
            return `${context.dataset.label}: ${formatValue(value)}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: palette.text,
          maxTicksLimit: 4,
          maxRotation: 0,
          autoSkip: true,
          font: { family: CHART_FONT, size: 11 },
        },
      },
      y: {
        beginAtZero: true,
        grid: { color: palette.grid, drawTicks: false },
        border: { display: false },
        ticks: {
          color: palette.text,
          maxTicksLimit: 4,
          padding: 6,
          font: { family: CHART_FONT, size: 11 },
          callback: (value: string | number) => {
            const numeric = Number(value);
            if (!Number.isFinite(numeric)) {
              return String(value);
            }
            if (Math.abs(numeric) >= 100) {
              return numeric.toFixed(0);
            }
            if (Math.abs(numeric) >= 10) {
              return numeric.toFixed(1).replace(/\.0$/, '');
            }
            return numeric.toFixed(2).replace(/\.?0+$/, '');
          },
        },
      },
    },
  };
}

function StatsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading container stats">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-xl border border-base-300 bg-base-200/40 p-3.5">
            <div className="flex items-center gap-2">
              <div className="size-7 animate-pulse rounded-md bg-base-300/60" />
              <div className="h-3 w-14 animate-pulse rounded bg-base-300/60" />
            </div>
            <div className="mt-4 h-7 w-20 animate-pulse rounded bg-base-300/60" />
            <div className="mt-2 h-3 w-24 animate-pulse rounded bg-base-300/40" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <div className="h-3 w-16 animate-pulse rounded bg-base-300/60" />
        <div className="h-3 w-24 animate-pulse rounded bg-base-300/40" />
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex h-60 flex-col rounded-xl border border-base-300 bg-base-200/40 p-4">
            <div className="h-4 w-24 animate-pulse rounded bg-base-300/60" />
            <div className="mt-4 min-h-0 flex-1 animate-pulse rounded-lg bg-base-300/30" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ContainerStats({ selectedContainer }: ContainerStatsProps) {
  const [stats, setStats] = useState<RawContainerStats[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const palette = useChartPalette();

  const containerId = selectedContainer?.Id;
  const isRunning =
    selectedContainer?.State == null || selectedContainer.State.toLowerCase() === 'running';

  useEffect(() => {
    setStats([]);
    setError(null);

    if (!containerId || !isRunning) {
      return;
    }

    let disposed = false;
    let receivedSample = false;
    let unlisten: UnlistenFn | undefined;

    const start = async () => {
      try {
        const stopListening = await listen<RawContainerStats>('stats', (event) => {
          if (disposed) {
            return;
          }

          const payload = event.payload;
          if (!payload || (payload.id && payload.id !== containerId)) {
            return;
          }

          receivedSample = true;
          setStats((previous) => [...previous, payload].slice(-MAX_STATS_POINTS));
        });

        if (disposed) {
          stopListening();
          return;
        }

        unlisten = stopListening;
        await invoke('container_stats', { cId: containerId });

        if (!disposed && !receivedSample) {
          setError('The stats stream ended before any samples arrived.');
        }
      } catch (err) {
        if (!disposed) {
          setError(toErrorMessage(err));
        }
      }
    };

    void start();

    return () => {
      disposed = true;
      unlisten?.();
      invoke('cancel_stream', { streamType: 'stats' }).catch(() => {});
    };
  }, [containerId, isRunning, reloadKey]);

  if (!isRunning) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-xl border border-base-300 bg-base-200/40 px-6 py-12 text-center">
        <div className="grid size-12 place-items-center rounded-xl border border-base-300 bg-base-100 text-base-content/40">
          <Activity className="size-5" />
        </div>
        <p className="mt-3 text-sm font-medium text-base-content">Container is not running</p>
        <p className="mt-1 max-w-xs text-[13px] leading-5 text-base-content/50">
          Start the container to see live CPU, memory, network and block I/O activity.
        </p>
      </div>
    );
  }

  if (error && stats.length === 0) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-xl border border-base-300 bg-base-200/40 px-6 py-12 text-center">
        <div className="grid size-12 place-items-center rounded-xl border border-error/20 bg-error/10 text-error">
          <CircleAlert className="size-5" />
        </div>
        <p className="mt-3 text-sm font-medium text-base-content">Could not load container stats</p>
        <p className="mt-1 max-w-sm break-words text-[13px] leading-5 text-base-content/50">{error}</p>
        <button
          type="button"
          className="btn btn-primary btn-sm mt-4 h-9"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          Try again
        </button>
      </div>
    );
  }

  if (stats.length === 0) {
    return <StatsSkeleton />;
  }

  const latest = stats[stats.length - 1];
  const labels = stats.map((stat) =>
    new Date(stat.read).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }),
  );

  const cpuPercent = getCpuPercent(latest);
  const memoryUsed = getMemoryUsageBytes(latest);
  const memoryLimit = getMemoryLimitBytes(latest);
  const memoryPercent = memoryLimit > 0 ? Math.min(100, (memoryUsed / memoryLimit) * 100) : 0;
  const blockWrite = getIoBytes(latest, 'write');
  const blockRead = getIoBytes(latest, 'read');
  const networkReceived = getNetworkBytes(latest, 'rx');
  const networkSent = getNetworkBytes(latest, 'tx');
  const memoryBarTone =
    memoryPercent >= 90 ? 'bg-error' : memoryPercent >= 75 ? 'bg-warning' : 'bg-success';
  const pointRadius = stats.length < 3 ? 2.5 : 0;

  const cpuData: ChartData<'line'> = {
    labels,
    datasets: [
      {
        label: 'CPU',
        data: stats.map(getCpuPercent),
        borderColor: palette.cpu,
        backgroundColor: palette.cpuFill,
        pointBackgroundColor: palette.cpu,
        pointHoverBackgroundColor: palette.cpu,
        pointHoverBorderColor: palette.cpu,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius,
        pointHoverRadius: 3,
      },
    ],
  };

  const memoryData: ChartData<'line'> = {
    labels,
    datasets: [
      {
        label: 'Memory',
        data: stats.map((stat) => toMegabytes(getMemoryUsageBytes(stat))),
        borderColor: palette.memory,
        backgroundColor: palette.memoryFill,
        pointBackgroundColor: palette.memory,
        pointHoverBackgroundColor: palette.memory,
        pointHoverBorderColor: palette.memory,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius,
        pointHoverRadius: 3,
      },
    ],
  };

  const blockIoData: ChartData<'line'> = {
    labels,
    datasets: [
      {
        label: 'Written',
        data: stats.map((stat) => toMegabytes(getIoBytes(stat, 'write'))),
        borderColor: palette.blockWrite,
        backgroundColor: palette.blockWriteFill,
        pointBackgroundColor: palette.blockWrite,
        pointHoverBackgroundColor: palette.blockWrite,
        pointHoverBorderColor: palette.blockWrite,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius,
        pointHoverRadius: 3,
      },
      {
        label: 'Read',
        data: stats.map((stat) => toMegabytes(getIoBytes(stat, 'read'))),
        borderColor: palette.blockRead,
        backgroundColor: palette.blockReadFill,
        pointBackgroundColor: palette.blockRead,
        pointHoverBackgroundColor: palette.blockRead,
        pointHoverBorderColor: palette.blockRead,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius,
        pointHoverRadius: 3,
      },
    ],
  };

  const networkData: ChartData<'line'> = {
    labels,
    datasets: [
      {
        label: 'Sent',
        data: stats.map((stat) => toMegabytes(getNetworkBytes(stat, 'tx'))),
        borderColor: palette.networkSent,
        backgroundColor: palette.networkSentFill,
        pointBackgroundColor: palette.networkSent,
        pointHoverBackgroundColor: palette.networkSent,
        pointHoverBorderColor: palette.networkSent,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius,
        pointHoverRadius: 3,
      },
      {
        label: 'Received',
        data: stats.map((stat) => toMegabytes(getNetworkBytes(stat, 'rx'))),
        borderColor: palette.networkReceived,
        backgroundColor: palette.networkReceivedFill,
        pointBackgroundColor: palette.networkReceived,
        pointHoverBackgroundColor: palette.networkReceived,
        pointHoverBorderColor: palette.networkReceived,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius,
        pointHoverRadius: 3,
      },
    ],
  };

  const percentOptions = createChartOptions(palette, false, (value) => `${value.toFixed(1)}%`);
  const bytesOptions = createChartOptions(palette, false, (value) => formatBytes(value * 1024 * 1024));
  const multiSeriesOptions = createChartOptions(palette, true, (value) => formatBytes(value * 1024 * 1024));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
        <div className="rounded-xl border border-base-300 bg-base-200/40 p-3.5">
          <div className="flex items-center gap-2 text-base-content/55">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Cpu className="size-3.5" />
            </span>
            <span className="text-[13px] font-medium">CPU</span>
          </div>
          <div className="mt-3 flex items-baseline gap-0.5 font-display text-2xl font-medium leading-none tracking-tight text-base-content">
            <span className="tabular-nums">{cpuPercent.toFixed(1)}</span>
            <span className="text-sm font-normal text-base-content/45">%</span>
          </div>
          <p className="mt-2 text-[13px] leading-4 text-base-content/45">Live usage</p>
        </div>

        <div className="rounded-xl border border-base-300 bg-base-200/40 p-3.5">
          <div className="flex items-center gap-2 text-base-content/55">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-success/10 text-success">
              <MemoryStick className="size-3.5" />
            </span>
            <span className="text-[13px] font-medium">Memory</span>
          </div>
          <div className="mt-3 font-display text-2xl font-medium leading-none tracking-tight tabular-nums text-base-content">
            {formatBytes(memoryUsed)}
          </div>
          <p className="mt-2 truncate text-[13px] leading-4 text-base-content/45">
            {memoryLimit > 0
              ? `of ${formatBytes(memoryLimit)} · ${memoryPercent.toFixed(1)}%`
              : 'No limit set'}
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-base-300/60">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${memoryBarTone}`}
              style={{ width: `${Math.max(memoryPercent, memoryPercent > 0 ? 1 : 0)}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-base-300 bg-base-200/40 p-3.5">
          <div className="flex items-center gap-2 text-base-content/55">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-warning/10 text-warning">
              <HardDrive className="size-3.5" />
            </span>
            <span className="text-[13px] font-medium">Block I/O</span>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] text-base-content/45">Write</span>
              <span className="font-display text-[15px] font-medium tabular-nums text-base-content">
                {formatBytes(blockWrite)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] text-base-content/45">Read</span>
              <span className="font-display text-[15px] font-medium tabular-nums text-base-content">
                {formatBytes(blockRead)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-base-300 bg-base-200/40 p-3.5">
          <div className="flex items-center gap-2 text-base-content/55">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-info/10 text-info">
              <Network className="size-3.5" />
            </span>
            <span className="text-[13px] font-medium">Network</span>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] text-base-content/45">Received</span>
              <span className="font-display text-[15px] font-medium tabular-nums text-base-content">
                {formatBytes(networkReceived)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] text-base-content/45">Sent</span>
              <span className="font-display text-[15px] font-medium tabular-nums text-base-content">
                {formatBytes(networkSent)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-base-content">Activity</h2>
        <span className="inline-flex items-center gap-1.5 text-[13px] text-base-content/45">
          <span className="size-1.5 animate-pulse rounded-full bg-success" />
          Live · last {stats.length} {stats.length === 1 ? 'sample' : 'samples'}
        </span>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-3">
        <StatsChart title="CPU usage" unit="%" data={cpuData} options={percentOptions} />
        <StatsChart title="Memory usage" unit="MB" data={memoryData} options={bytesOptions} />
        <StatsChart title="Block I/O" unit="MB" data={blockIoData} options={multiSeriesOptions} />
        <StatsChart title="Network I/O" unit="MB" data={networkData} options={multiSeriesOptions} />
      </div>
    </div>
  );
}

export default ContainerStats;
