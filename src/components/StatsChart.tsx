import React from 'react';
import { Line } from 'react-chartjs-2';
import {
  CategoryScale,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Chart as ChartJS,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

interface StatsChartProps {
  title: string;
  unit?: string;
  data: any;
  options: any;
}

const StatsChart: React.FC<StatsChartProps> = ({ title, unit, data, options }) => {
  return (
    <section className="flex h-60 min-w-0 flex-col rounded-xl border border-base-300 bg-base-200/40 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium text-base-content">{title}</h3>
        {unit && <span className="text-[13px] text-base-content/40">{unit}</span>}
      </div>
      <div className="min-h-0 flex-1">
        <Line data={data} options={options} />
      </div>
    </section>
  );
};

export default StatsChart;
