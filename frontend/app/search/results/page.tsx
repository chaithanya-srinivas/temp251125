'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import { Search, Filter, ArrowLeft, Sparkles } from 'lucide-react';
import CreatorCard from '@/components/CreatorCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import ErrorMessage from '@/components/ErrorMessage';
import apiClient from '@/lib/api/client';
import { SearchResponse } from '@/types';

function SearchResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const query = searchParams.get('q') || '';

  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (query) {
      performSearch(query);
    } else {
      setLoading(false);
      setError('No search query provided');
    }
  }, [query]);

  const performSearch = async (searchQuery: string) => {
    try {
      setLoading(true);
      setError('');
      const response = await apiClient.post('/api/search', { query: searchQuery });
      setResults(response.data);
    } catch (err: unknown) {
      console.error('Search error:', err);
      setError('Failed to perform search. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleNewSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newQuery = formData.get('query') as string;
    if (newQuery.trim()) {
      router.push(`/search/results?q=${encodeURIComponent(newQuery)}`);
    }
  };

  return (
    <div className="min-h-screen bg-black">
      {/* Header */}
      <header className="bg-gray-950 border-b border-gray-800 sticky top-0 z-50 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-10 py-4">
          <div className="flex items-center gap-4 mb-4">
            <button
              onClick={() => router.push('/dashboard')}
              className="p-2 text-gray-400 hover:text-white border border-gray-700 rounded-xl hover:border-purple-500 transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-bold text-white">Search Results</h1>
          </div>

          {/* Search Bar */}
          <form onSubmit={handleNewSearch} className="relative">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
              <Search className="w-5 h-5" />
            </div>
            <input
              type="text"
              name="query"
              defaultValue={query}
              placeholder="Search for creators..."
              className="w-full pl-12 pr-4 py-3 bg-gray-900 border border-gray-700 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all placeholder:text-gray-500"
            />
          </form>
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
          <div className="py-24">
            <LoadingSpinner size="lg" />
            <p className="text-center text-gray-400 mt-6">Searching for creators...</p>
          </div>
        ) : results ? (
          <>
            {/* Search Info */}
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-4">
                <Sparkles className="w-6 h-6 text-purple-400" />
                <h2 className="text-xl font-bold text-white">
                  Found {results.total_results} creator{results.total_results !== 1 ? 's' : ''}
                </h2>
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <p className="text-gray-400 text-sm mb-2">Your search:</p>
                <p className="text-white font-medium mb-3">{results.query}</p>

                {results.parsed_filters && Object.keys(results.parsed_filters).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {results.parsed_filters.niche && (
                      <span className="px-3 py-1 bg-purple-500/20 text-purple-400 text-xs rounded-full border border-purple-500/50">
                        Niche: {results.parsed_filters.niche}
                      </span>
                    )}
                    {results.parsed_filters.location && (
                      <span className="px-3 py-1 bg-blue-500/20 text-blue-400 text-xs rounded-full border border-blue-500/50">
                        Location: {results.parsed_filters.location}
                      </span>
                    )}
                    {results.parsed_filters.followers_min && (
                      <span className="px-3 py-1 bg-green-500/20 text-green-400 text-xs rounded-full border border-green-500/50">
                        Min Followers: {results.parsed_filters.followers_min.toLocaleString()}
                      </span>
                    )}
                    {results.parsed_filters.followers_max && (
                      <span className="px-3 py-1 bg-green-500/20 text-green-400 text-xs rounded-full border border-green-500/50">
                        Max Followers: {results.parsed_filters.followers_max.toLocaleString()}
                      </span>
                    )}
                    {results.parsed_filters.platform && (
                      <span className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-xs rounded-full border border-yellow-500/50">
                        Platform: {results.parsed_filters.platform}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Results Grid */}
            {results.results.length === 0 ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-16 text-center">
                <Filter className="w-16 h-16 text-gray-700 mx-auto mb-4" />
                <h3 className="text-2xl font-bold text-white mb-2">No creators found</h3>
                <p className="text-gray-400 mb-6">
                  Try adjusting your search criteria or using different keywords
                </p>
                <button
                  onClick={() => router.push('/dashboard')}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-purple-500/50 transition-all"
                >
                  Back to Dashboard
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                  {results.results.map((creator) => (
                    <CreatorCard key={creator.user_id} creator={creator} />
                  ))}
                </div>

                {/* AI Insights */}
                <div className="bg-gradient-to-br from-purple-600 to-blue-500 rounded-xl p-8 text-white">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold mb-2">AI Matching Insights</h3>
                      <p className="text-white/90">
                        Results are ranked by fit score, calculated using multiple factors including follower count,
                        engagement rate, niche alignment, location match, and platform presence. Higher scores indicate
                        better alignment with your search criteria.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-16 text-center">
            <Search className="w-16 h-16 text-gray-700 mx-auto mb-4" />
            <h3 className="text-2xl font-bold text-white mb-2">Start searching</h3>
            <p className="text-gray-400">
              Use the search bar above to find creators
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default function SearchResultsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    }>
      <SearchResultsContent />
    </Suspense>
  );
}
