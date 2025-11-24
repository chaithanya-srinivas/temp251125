'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LogOut, Package, TrendingUp, Clock, CheckCircle, Mail } from 'lucide-react';
import StatCard from '@/components/StatCard';
import CampaignCard from '@/components/CampaignCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import ErrorMessage from '@/components/ErrorMessage';
import apiClient from '@/lib/api/client';
import { DashboardStats, CampaignBrief, CampaignResponseRequest } from '@/types';

export default function CreatorDashboardPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [pendingCampaigns, setPendingCampaigns] = useState<CampaignBrief[]>([]);
  const [activeCampaigns, setActiveCampaigns] = useState<CampaignBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [respondingTo, setRespondingTo] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    } else if (user && user.user_type !== 'creator') {
      router.push('/dashboard');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && user.user_type === 'creator') {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [statsRes, campaignsRes] = await Promise.all([
        apiClient.get('/api/creators/dashboard/stats'),
        apiClient.get('/api/creators/campaigns')
      ]);
      setStats(statsRes.data);

      const campaigns = campaignsRes.data.campaigns || [];
      setPendingCampaigns(campaigns.filter((c: CampaignBrief) => c.status === 'pending'));
      setActiveCampaigns(campaigns.filter((c: CampaignBrief) => ['accepted', 'discussing'].includes(c.status)));
    } catch (err: unknown) {
      console.error('Dashboard fetch error:', err);
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleCampaignResponse = async (briefId: string, action: 'accept' | 'decline') => {
    try {
      setRespondingTo(briefId);
      const response: CampaignResponseRequest = { action };
      await apiClient.post(`/api/creators/campaigns/${briefId}/respond`, response);
      await fetchDashboardData();
    } catch (err: unknown) {
      console.error('Response error:', err);
      setError(`Failed to ${action} campaign`);
    } finally {
      setRespondingTo(null);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      {/* Header */}
      <header className="bg-gray-950 border-b border-gray-800 sticky top-0 z-50 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-10 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-500 rounded-xl flex items-center justify-center text-white font-bold">
                {user.display_name?.charAt(0) || user.username.charAt(0).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">
                  {user.display_name || user.username}
                </h1>
                <p className="text-gray-400 text-sm">Creator Dashboard</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-2 px-4 py-2 text-gray-300 hover:text-white border border-gray-700 rounded-xl hover:border-blue-500 transition-all"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-5 sm:px-10 py-12">
        {error && (
          <div className="mb-6">
            <ErrorMessage message={error} onDismiss={() => setError('')} />
          </div>
        )}

        {loading ? (
          <div className="py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <>
            {/* Stats Section */}
            <div className="mb-12">
              <h3 className="text-2xl font-bold text-white mb-6">Your Stats</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                  title="Requests Received"
                  value={stats?.campaigns_received || 0}
                  icon={Mail}
                  subtitle="Total campaign requests"
                />
                <StatCard
                  title="Completed"
                  value={stats?.campaigns_completed || 0}
                  icon={CheckCircle}
                  subtitle="Successfully finished"
                />
                <StatCard
                  title="Success Rate"
                  value={`${stats?.success_rate || 0}%`}
                  icon={TrendingUp}
                  subtitle="Acceptance rate"
                />
                <StatCard
                  title="Avg Response Time"
                  value={`${stats?.average_response_time || 0}h`}
                  icon={Clock}
                  subtitle="Time to respond"
                />
              </div>
            </div>

            {/* Pending Campaign Requests */}
            <div className="mb-12">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-white">
                  Incoming Requests
                  {pendingCampaigns.length > 0 && (
                    <span className="ml-3 px-3 py-1 bg-yellow-500/20 text-yellow-400 text-sm rounded-full">
                      {pendingCampaigns.length} pending
                    </span>
                  )}
                </h3>
              </div>

              {pendingCampaigns.length === 0 ? (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-12 text-center">
                  <Mail className="w-16 h-16 text-gray-700 mx-auto mb-4" />
                  <h4 className="text-xl font-bold text-white mb-2">No pending requests</h4>
                  <p className="text-gray-400">
                    You'll see new campaign requests from brands here
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {pendingCampaigns.map((campaign) => (
                    <div key={campaign.brief_id} className="bg-gray-900 border-2 border-yellow-500/50 rounded-xl p-6">
                      <div className="mb-4">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="text-xl font-bold text-white">{campaign.campaign_title}</h4>
                          <span className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-sm rounded-full border border-yellow-500/50">
                            Pending
                          </span>
                        </div>
                        <p className="text-gray-400 text-sm mb-1">From: {campaign.brand_name}</p>
                        <p className="text-gray-300 mb-3">{campaign.description}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                        <div>
                          <span className="text-gray-500">Budget:</span>
                          <span className="ml-2 text-green-400 font-bold">${campaign.budget.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Deadline:</span>
                          <span className="ml-2 text-white">
                            {new Date(campaign.deadline).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <div className="mb-4 text-sm">
                        <span className="text-gray-500">Deliverables:</span>
                        <p className="text-gray-300 mt-1">{campaign.deliverables}</p>
                      </div>

                      {campaign.additional_notes && (
                        <div className="mb-4 text-sm">
                          <span className="text-gray-500">Additional Notes:</span>
                          <p className="text-gray-300 mt-1">{campaign.additional_notes}</p>
                        </div>
                      )}

                      <div className="flex gap-3 pt-4 border-t border-gray-800">
                        <button
                          onClick={() => handleCampaignResponse(campaign.brief_id, 'accept')}
                          disabled={respondingTo === campaign.brief_id}
                          className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-green-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-green-500/50 disabled:opacity-50 transition-all"
                        >
                          {respondingTo === campaign.brief_id ? 'Processing...' : 'Accept'}
                        </button>
                        <button
                          onClick={() => handleCampaignResponse(campaign.brief_id, 'decline')}
                          disabled={respondingTo === campaign.brief_id}
                          className="flex-1 px-6 py-3 bg-gray-800 text-white font-semibold rounded-xl hover:bg-gray-700 disabled:opacity-50 transition-all"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Campaigns */}
            <div className="mb-12">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-white">Active Campaigns</h3>
                <button
                  onClick={() => router.push('/campaigns')}
                  className="text-blue-400 hover:text-blue-300 font-medium"
                >
                  View All →
                </button>
              </div>

              {activeCampaigns.length === 0 ? (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-12 text-center">
                  <Package className="w-16 h-16 text-gray-700 mx-auto mb-4" />
                  <h4 className="text-xl font-bold text-white mb-2">No active campaigns</h4>
                  <p className="text-gray-400">
                    Accepted campaigns will appear here
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {activeCampaigns.map((campaign) => (
                    <CampaignCard key={campaign.brief_id} campaign={campaign} userType="creator" />
                  ))}
                </div>
              )}
            </div>

            {/* Profile Completion */}
            <div className="bg-gradient-to-br from-blue-600 to-purple-500 rounded-xl p-8">
              <h3 className="text-2xl font-bold text-white mb-2">
                Complete Your Profile
              </h3>
              <p className="text-white/90 mb-6">
                Add your portfolio and social accounts to increase your chances of getting discovered
              </p>
              <button
                onClick={() => router.push('/creator/profile')}
                className="px-6 py-3 bg-white text-blue-600 font-semibold rounded-xl hover:shadow-lg transition-all"
              >
                Edit Profile
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
