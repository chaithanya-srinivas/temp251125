'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Search, LogOut, Sparkles, TrendingUp, CreditCard, Users, Package } from 'lucide-react';
import StatCard from '@/components/StatCard';
import CampaignCard from '@/components/CampaignCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import ErrorMessage from '@/components/ErrorMessage';
import apiClient from '@/lib/api/client';
import { DashboardStats, CampaignBrief } from '@/types';

export default function BrandDashboardPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    } else if (user && user.user_type !== 'brand') {
      router.push('/dashboard/creator');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && user.user_type === 'brand') {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [statsRes, campaignsRes] = await Promise.all([
        apiClient.get('/api/brands/dashboard/stats'),
        apiClient.get('/api/brands/campaigns?limit=5')
      ]);
      setStats(statsRes.data);
      setCampaigns(campaignsRes.data.campaigns || []);
    } catch (err: unknown) {
      console.error('Dashboard fetch error:', err);
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search/results?q=${encodeURIComponent(searchQuery)}`);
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
              <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-blue-500 rounded-xl flex items-center justify-center text-white font-bold">
                {user.display_name?.charAt(0) || user.username.charAt(0).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">
                  {user.display_name || user.username}
                </h1>
                <p className="text-gray-400 text-sm">Brand Dashboard</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-2 px-4 py-2 text-gray-300 hover:text-white border border-gray-700 rounded-xl hover:border-purple-500 transition-all"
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

        {/* Search Section */}
        <div className="bg-gradient-to-br from-purple-600 to-blue-500 rounded-3xl p-12 mb-12 relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS1vcGFjaXR5PSIwLjEiIHN0cm9rZS13aWR0aD0iMSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNncmlkKSIvPjwvc3ZnPg==')] opacity-20"></div>

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full text-sm mb-6 text-white">
              <Sparkles className="w-4 h-4" />
              AI-Powered Creator Search
            </div>

            <h2 className="text-4xl font-bold mb-4 text-white">
              Find your perfect creator match
            </h2>
            <p className="text-xl text-white/90 mb-8 max-w-2xl">
              Search using natural language. Try: "fitness influencers in Mumbai with 50k+ followers"
            </p>

            <form onSubmit={handleSearch} className="max-w-3xl">
              <div className="relative">
                <div className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-400">
                  <Search className="w-6 h-6" />
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Describe the creator you're looking for..."
                  className="w-full pl-16 pr-6 py-5 bg-white text-gray-900 rounded-2xl text-lg focus:outline-none focus:ring-4 focus:ring-white/30 transition-all placeholder:text-gray-500"
                />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="text-white/80 text-sm">Try:</span>
                {['tech reviewers in Bangalore', 'food bloggers with 100k followers', 'fashion creators in Delhi'].map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setSearchQuery(example)}
                    className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white text-sm rounded-full transition-all"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </form>
          </div>
        </div>

        {/* Stats Section */}
        {loading ? (
          <div className="py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <>
            <div className="mb-12">
              <h3 className="text-2xl font-bold text-white mb-6">Your Stats</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                  title="Total Searches"
                  value={stats?.total_searches || 0}
                  icon={Search}
                  subtitle="Lifetime searches"
                />
                <StatCard
                  title="Active Campaigns"
                  value={stats?.active_campaigns || 0}
                  icon={TrendingUp}
                  subtitle="Currently running"
                />
                <StatCard
                  title="Credits Remaining"
                  value={stats?.credits_remaining || 100}
                  icon={CreditCard}
                  subtitle="Contact reveals available"
                />
                <StatCard
                  title="Contacts Revealed"
                  value={stats?.contacts_revealed || 0}
                  icon={Users}
                  subtitle="Total unlocked"
                />
              </div>
            </div>

            {/* Active Campaigns */}
            <div className="mb-12">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-white">Active Campaigns</h3>
                <button
                  onClick={() => router.push('/campaigns')}
                  className="text-purple-400 hover:text-purple-300 font-medium"
                >
                  View All →
                </button>
              </div>

              {campaigns.length === 0 ? (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-12 text-center">
                  <Package className="w-16 h-16 text-gray-700 mx-auto mb-4" />
                  <h4 className="text-xl font-bold text-white mb-2">No active campaigns</h4>
                  <p className="text-gray-400 mb-6">
                    Start by searching for creators and sending campaign briefs
                  </p>
                  <button
                    onClick={() => setSearchQuery('fitness creators')}
                    className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-purple-500/50 transition-all"
                  >
                    Search Creators
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {campaigns.slice(0, 4).map((campaign) => (
                    <CampaignCard key={campaign.brief_id} campaign={campaign} userType="brand" />
                  ))}
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 hover:border-purple-500 transition-all">
                <div className="w-12 h-12 bg-gradient-to-br from-purple-600 to-purple-400 rounded-xl flex items-center justify-center mb-4">
                  <Search className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Search History</h3>
                <p className="text-gray-400 mb-4">
                  View your previous searches and saved creators
                </p>
                <button className="text-purple-400 hover:text-purple-300 font-medium">
                  View history →
                </button>
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 hover:border-blue-500 transition-all">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-blue-400 rounded-xl flex items-center justify-center mb-4">
                  <Package className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Create Campaign</h3>
                <p className="text-gray-400 mb-4">
                  Start a new campaign and invite creators
                </p>
                <button
                  onClick={() => router.push('/campaigns/create')}
                  className="text-blue-400 hover:text-blue-300 font-medium"
                >
                  Create campaign →
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
