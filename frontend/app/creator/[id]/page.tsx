'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, Users, CheckCircle, Mail, Phone, Instagram, Eye, Send, DollarSign } from 'lucide-react';
import FitScoreBreakdown from '@/components/FitScoreBreakdown';
import LoadingSpinner from '@/components/LoadingSpinner';
import ErrorMessage from '@/components/ErrorMessage';
import apiClient from '@/lib/api/client';
import { Creator, FitFactor, ContactRevealResponse } from '@/types';

export default function CreatorProfilePage() {
  const params = useParams();
  const router = useRouter();
  const creatorId = params.id as string;

  const [creator, setCreator] = useState<Creator | null>(null);
  const [fitFactors, setFitFactors] = useState<FitFactor[]>([]);
  const [contactInfo, setContactInfo] = useState<ContactRevealResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [revealing, setRevealing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (creatorId) {
      fetchCreatorProfile();
    }
  }, [creatorId]);

  const fetchCreatorProfile = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get(`/api/creators/${creatorId}`);
      setCreator(response.data.creator);

      if (response.data.fit_factors) {
        setFitFactors(response.data.fit_factors);
      } else if (response.data.creator.overall_fit_score !== undefined) {
        setFitFactors([
          { factor: 'Overall Match', score: response.data.creator.overall_fit_score, reason: 'Combined score based on all factors' }
        ]);
      }
    } catch (err: unknown) {
      console.error('Profile fetch error:', err);
      setError('Failed to load creator profile');
    } finally {
      setLoading(false);
    }
  };

  const handleRevealContact = async () => {
    try {
      setRevealing(true);
      const response = await apiClient.post('/api/contact/reveal', { creator_id: creatorId });
      setContactInfo(response.data);
      setError('');
    } catch (err: unknown) {
      console.error('Reveal error:', err);
      setError('Failed to reveal contact information. You may not have enough credits.');
    } finally {
      setRevealing(false);
    }
  };

  const handleSendBrief = () => {
    router.push(`/campaigns/create?creator=${creatorId}`);
  };

  const getVerificationColor = (status: string) => {
    switch (status) {
      case 'premium': return 'text-purple-400 bg-purple-500/20 border-purple-500/50';
      case 'trusted': return 'text-blue-400 bg-blue-500/20 border-blue-500/50';
      default: return 'text-gray-400 bg-gray-500/20 border-gray-500/50';
    }
  };

  const getVerificationLabel = (status: string) => {
    switch (status) {
      case 'premium': return 'Premium Verified';
      case 'trusted': return 'Trusted Creator';
      default: return 'Basic Account';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!creator) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white mb-4">Creator not found</h2>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-500 text-white font-semibold rounded-xl"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      {/* Header */}
      <header className="bg-gray-950 border-b border-gray-800 sticky top-0 z-50 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-10 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.back()}
              className="p-2 text-gray-400 hover:text-white border border-gray-700 rounded-xl hover:border-purple-500 transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-bold text-white">Creator Profile</h1>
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

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Profile Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Creator Header */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-8">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h2 className="text-3xl font-bold text-white mb-2">
                    {creator.display_name || creator.username}
                  </h2>
                  <p className="text-gray-400 text-lg">@{creator.username}</p>
                </div>
                {creator.overall_fit_score !== undefined && (
                  <div className="bg-gradient-to-r from-purple-600 to-blue-500 text-white px-6 py-3 rounded-full font-bold text-xl">
                    {Math.round(creator.overall_fit_score)}% Match
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 mb-6">
                <span className={`px-4 py-2 rounded-full text-sm font-medium border flex items-center gap-2 ${getVerificationColor(creator.verification_status)}`}>
                  <CheckCircle className="w-4 h-4" />
                  {getVerificationLabel(creator.verification_status)}
                </span>
              </div>

              {creator.bio && (
                <p className="text-gray-300 text-lg mb-6 leading-relaxed">
                  {creator.bio}
                </p>
              )}

              {/* Stats */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-gray-950 border border-gray-700 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-gray-400 mb-2">
                    <Users className="w-5 h-5" />
                    <span className="text-sm">Followers</span>
                  </div>
                  <p className="text-2xl font-bold text-white">
                    {creator.total_followers.toLocaleString()}
                  </p>
                </div>

                <div className="bg-gray-950 border border-gray-700 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-gray-400 mb-2">
                    <CheckCircle className="w-5 h-5" />
                    <span className="text-sm">Platforms</span>
                  </div>
                  <p className="text-2xl font-bold text-white">
                    {creator.platform_count}
                  </p>
                </div>
              </div>

              {/* Location */}
              {(creator.location_city || creator.location_state) && (
                <div className="flex items-center gap-2 text-gray-300">
                  <MapPin className="w-5 h-5 text-purple-400" />
                  <span className="text-lg">
                    {creator.location_city}{creator.location_city && creator.location_state ? ', ' : ''}{creator.location_state}
                  </span>
                </div>
              )}
            </div>

            {/* Fit Reasons */}
            {creator.fit_reasons && creator.fit_reasons.length > 0 && (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-8">
                <h3 className="text-xl font-bold text-white mb-4">Why They're a Great Match</h3>
                <div className="space-y-3">
                  {creator.fit_reasons.map((reason, index) => (
                    <div key={index} className="flex items-start gap-3">
                      <div className="w-6 h-6 bg-purple-500/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                        <span className="text-purple-400 text-sm">✓</span>
                      </div>
                      <p className="text-gray-300">{reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Contact Information (if revealed) */}
            {contactInfo && (
              <div className="bg-gradient-to-br from-green-600 to-emerald-500 rounded-xl p-8 text-white">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    <Eye className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Contact Information Revealed</h3>
                    <p className="text-white/80 text-sm">
                      {contactInfo.credits_used} credit used • {contactInfo.credits_remaining} remaining
                    </p>
                  </div>
                </div>

                <div className="space-y-3 bg-white/10 rounded-xl p-6 backdrop-blur-sm">
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5" />
                    <div>
                      <p className="text-white/80 text-sm">Email</p>
                      <p className="font-mono font-bold">{contactInfo.email}</p>
                    </div>
                  </div>

                  {contactInfo.phone && (
                    <div className="flex items-center gap-3 pt-3 border-t border-white/20">
                      <Phone className="w-5 h-5" />
                      <div>
                        <p className="text-white/80 text-sm">Phone</p>
                        <p className="font-mono font-bold">{contactInfo.phone}</p>
                      </div>
                    </div>
                  )}

                  {contactInfo.instagram_handle && (
                    <div className="flex items-center gap-3 pt-3 border-t border-white/20">
                      <Instagram className="w-5 h-5" />
                      <div>
                        <p className="text-white/80 text-sm">Instagram</p>
                        <p className="font-mono font-bold">@{contactInfo.instagram_handle}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Actions & Fit Score */}
          <div className="space-y-6">
            {/* Action Buttons */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
              <h3 className="text-lg font-bold text-white mb-4">Actions</h3>

              {!contactInfo ? (
                <button
                  onClick={handleRevealContact}
                  disabled={revealing}
                  className="w-full px-6 py-4 bg-gradient-to-r from-green-600 to-emerald-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-green-500/50 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  {revealing ? (
                    <>
                      <LoadingSpinner size="sm" />
                      Revealing...
                    </>
                  ) : (
                    <>
                      <Eye className="w-5 h-5" />
                      Reveal Contact (1 Credit)
                    </>
                  )}
                </button>
              ) : (
                <div className="bg-green-500/20 border border-green-500/50 rounded-xl p-4 text-center">
                  <CheckCircle className="w-8 h-8 text-green-400 mx-auto mb-2" />
                  <p className="text-green-400 font-medium text-sm">Contact Revealed</p>
                </div>
              )}

              <button
                onClick={handleSendBrief}
                className="w-full px-6 py-4 bg-gradient-to-r from-purple-600 to-blue-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-purple-500/50 transition-all flex items-center justify-center gap-2"
              >
                <Send className="w-5 h-5" />
                Send Campaign Brief
              </button>
            </div>

            {/* Pricing Info */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-bold text-white mb-4">Estimated Pricing</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Instagram Post</span>
                  <span className="text-white font-bold flex items-center gap-1">
                    <DollarSign className="w-4 h-4" />
                    TBD
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Story</span>
                  <span className="text-white font-bold flex items-center gap-1">
                    <DollarSign className="w-4 h-4" />
                    TBD
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Reel</span>
                  <span className="text-white font-bold flex items-center gap-1">
                    <DollarSign className="w-4 h-4" />
                    TBD
                  </span>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-4">
                Contact creator for exact pricing
              </p>
            </div>

            {/* Fit Score Breakdown */}
            {fitFactors.length > 0 && (
              <FitScoreBreakdown factors={fitFactors} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
