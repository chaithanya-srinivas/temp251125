import Link from 'next/link';
import { MapPin, Users, CheckCircle } from 'lucide-react';
import { Creator } from '@/types';

interface CreatorCardProps {
  creator: Creator;
}

export default function CreatorCard({ creator }: CreatorCardProps) {
  const getVerificationColor = (status: string) => {
    switch (status) {
      case 'premium': return 'text-purple-400';
      case 'trusted': return 'text-blue-400';
      default: return 'text-gray-400';
    }
  };

  const getVerificationLabel = (status: string) => {
    switch (status) {
      case 'premium': return 'Premium';
      case 'trusted': return 'Trusted';
      default: return 'Basic';
    }
  };

  return (
    <Link href={`/creator/${creator.user_id}`}>
      <div className="group bg-gray-900 border-2 border-gray-800 rounded-xl p-6 hover:border-purple-500 hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300 cursor-pointer">
        {/* Fit Score Badge */}
        {creator.overall_fit_score !== undefined && (
          <div className="flex justify-between items-start mb-4">
            <div className="bg-gradient-to-r from-purple-600 to-blue-500 text-white px-4 py-2 rounded-full font-bold text-sm">
              {Math.round(creator.overall_fit_score)}% Match
            </div>
            <div className={`flex items-center gap-1 ${getVerificationColor(creator.verification_status)}`}>
              <CheckCircle className="w-4 h-4" />
              <span className="text-xs font-medium">{getVerificationLabel(creator.verification_status)}</span>
            </div>
          </div>
        )}

        {/* Creator Info */}
        <div className="mb-4">
          <h3 className="text-xl font-bold text-white mb-1 group-hover:text-purple-400 transition-colors">
            {creator.display_name || creator.username}
          </h3>
          <p className="text-gray-400 text-sm">@{creator.username}</p>
        </div>

        {/* Bio */}
        {creator.bio && (
          <p className="text-gray-300 text-sm mb-4 line-clamp-2">
            {creator.bio}
          </p>
        )}

        {/* Stats */}
        <div className="flex items-center gap-4 mb-4 text-sm">
          <div className="flex items-center gap-1 text-gray-400">
            <Users className="w-4 h-4" />
            <span>{creator.total_followers.toLocaleString()} followers</span>
          </div>
          <div className="flex items-center gap-1 text-gray-400">
            <span>{creator.platform_count} platforms</span>
          </div>
        </div>

        {/* Location */}
        {(creator.location_city || creator.location_state) && (
          <div className="flex items-center gap-1 text-gray-400 text-sm mb-4">
            <MapPin className="w-4 h-4" />
            <span>
              {creator.location_city}{creator.location_city && creator.location_state ? ', ' : ''}{creator.location_state}
            </span>
          </div>
        )}

        {/* Fit Reasons */}
        {creator.fit_reasons && creator.fit_reasons.length > 0 && (
          <div className="border-t border-gray-800 pt-4">
            <p className="text-xs font-medium text-gray-500 mb-2">Why they're a good fit:</p>
            <div className="space-y-1">
              {creator.fit_reasons.slice(0, 3).map((reason, index) => (
                <p key={index} className="text-xs text-gray-400 flex items-start gap-2">
                  <span className="text-purple-400">✓</span>
                  <span>{reason}</span>
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}
