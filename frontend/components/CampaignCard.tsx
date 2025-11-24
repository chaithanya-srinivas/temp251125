import Link from 'next/link';
import { Calendar, DollarSign, Package } from 'lucide-react';
import { CampaignBrief } from '@/types';

interface CampaignCardProps {
  campaign: CampaignBrief;
  userType: 'brand' | 'creator';
}

export default function CampaignCard({ campaign, userType }: CampaignCardProps) {
  const getStatusColor = (status: CampaignBrief['status']) => {
    switch (status) {
      case 'accepted': return 'bg-green-500/20 text-green-400 border-green-500/50';
      case 'pending': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50';
      case 'declined': return 'bg-red-500/20 text-red-400 border-red-500/50';
      case 'discussing': return 'bg-blue-500/20 text-blue-400 border-blue-500/50';
      case 'completed': return 'bg-purple-500/20 text-purple-400 border-purple-500/50';
      case 'cancelled': return 'bg-gray-500/20 text-gray-400 border-gray-500/50';
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/50';
    }
  };

  const getStatusLabel = (status: CampaignBrief['status']) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <Link href={`/campaigns/${campaign.brief_id}`}>
      <div className="group bg-gray-900 border border-gray-800 rounded-xl p-6 hover:border-purple-500 hover:shadow-lg hover:shadow-purple-500/20 transition-all duration-300 cursor-pointer">
        {/* Header */}
        <div className="flex justify-between items-start mb-4">
          <div className="flex-1">
            <h3 className="text-lg font-bold text-white mb-1 group-hover:text-purple-400 transition-colors">
              {campaign.campaign_title}
            </h3>
            <p className="text-gray-400 text-sm">
              {userType === 'brand'
                ? `To: @${campaign.creator_username || campaign.creator_name}`
                : `From: ${campaign.brand_name}`
              }
            </p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(campaign.status)}`}>
            {getStatusLabel(campaign.status)}
          </span>
        </div>

        {/* Description */}
        <p className="text-gray-300 text-sm mb-4 line-clamp-2">
          {campaign.description}
        </p>

        {/* Details */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="flex items-center gap-2 text-gray-400 text-sm">
            <DollarSign className="w-4 h-4 text-green-400" />
            <span className="text-white font-medium">${campaign.budget.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2 text-gray-400 text-sm">
            <Calendar className="w-4 h-4 text-blue-400" />
            <span>{formatDate(campaign.deadline)}</span>
          </div>
        </div>

        {/* Deliverables */}
        <div className="border-t border-gray-800 pt-3">
          <div className="flex items-start gap-2 text-gray-400 text-sm">
            <Package className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <p className="line-clamp-1">{campaign.deliverables}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center mt-4 pt-3 border-t border-gray-800">
          <span className="text-xs text-gray-500">
            Sent {formatDate(campaign.sent_at)}
          </span>
          {campaign.responded_at && (
            <span className="text-xs text-gray-500">
              Responded {formatDate(campaign.responded_at)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
