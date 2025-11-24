import { FitFactor } from '@/types';

interface FitScoreBreakdownProps {
  factors: FitFactor[];
}

export default function FitScoreBreakdown({ factors }: FitScoreBreakdownProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-blue-500';
    if (score >= 40) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getScoreTextColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-blue-400';
    if (score >= 40) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
      <h3 className="text-lg font-bold text-white mb-4">Fit Score Breakdown</h3>

      <div className="space-y-4">
        {factors.map((factor, index) => (
          <div key={index} className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-300">{factor.factor}</span>
              <span className={`text-sm font-bold ${getScoreTextColor(factor.score)}`}>
                {Math.round(factor.score)}%
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-gray-800 rounded-full h-2 overflow-hidden">
              <div
                className={`h-full ${getScoreColor(factor.score)} transition-all duration-500`}
                style={{ width: `${factor.score}%` }}
              />
            </div>

            {/* Reason */}
            <p className="text-xs text-gray-400">{factor.reason}</p>
          </div>
        ))}
      </div>

      {/* Overall Score */}
      {factors.length > 0 && (
        <div className="mt-6 pt-6 border-t border-gray-800">
          <div className="flex justify-between items-center">
            <span className="text-base font-bold text-white">Overall Match</span>
            <span className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
              {Math.round(factors.reduce((sum, f) => sum + f.score, 0) / factors.length)}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
