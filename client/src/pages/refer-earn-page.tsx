import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { useIsMobile } from "@/hooks/use-mobile";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Copy, Check, Gift, Clock, CheckCircle, User } from "lucide-react";
import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { apiRequest } from "@/lib/queryClient";

export default function ReferEarnPage() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const { data: referrals = [], isLoading } = useQuery<any[]>({
    queryKey: ['referrals', user?.id],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/users/${user?.id}/referrals`);
      return response.json();
    },
    enabled: !!user?.id,
  });

  const handleCopyReferralLink = useCallback(() => {
    const referralLink = `sportsapp.refer@${user?.username}`;
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    toast({
      title: "Copied!",
      description: "Referral link copied to clipboard",
    });
    setTimeout(() => setCopied(false), 2000);
  }, [user, toast]);

  const pendingReferrals = referrals.filter((r: any) => r.status === "pending");
  const awardedReferrals = referrals.filter((r: any) => r.status === "awarded");

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      
      <div className={`flex-1 ${isMobile ? 'pt-20 px-4' : 'pt-24 px-8'} pb-16`}>
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center mb-4">
              <Gift className="w-12 h-12 text-purple-600 mr-3" />
              <h1 className="text-4xl font-bold text-gray-900">Refer & Earn</h1>
            </div>
            <p className="text-lg text-gray-600">
              Share your referral link and earn bonus points when your friends make their first post!
            </p>
          </div>

          {/* Referral Link Card */}
          <Card className="mb-8 border-2 border-purple-200 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50">
              <CardTitle className="text-2xl">Your Referral Link</CardTitle>
              <CardDescription>Share this link with your friends to earn points</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="bg-gray-50 rounded-lg p-4 mb-4 border-2 border-dashed border-purple-300">
                <p className="text-lg font-mono text-purple-700 break-all text-center" data-testid="text-referral-link-page">
                  sportsapp.refer@{user?.username}
                </p>
              </div>
              <Button
                onClick={handleCopyReferralLink}
                className="w-full bg-purple-600 hover:bg-purple-700"
                size="lg"
                data-testid="button-copy-referral-page"
              >
                {copied ? (
                  <>
                    <Check className="w-5 h-5 mr-2" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5 mr-2" />
                    Copy Referral Link
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Stats Cards */}
          <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-6 mb-8`}>
            <Card className="border-orange-200">
              <CardHeader>
                <CardTitle className="flex items-center text-orange-600">
                  <Clock className="w-5 h-5 mr-2" />
                  Pending Referrals
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-4xl font-bold text-orange-600">{pendingReferrals.length}</div>
                <p className="text-sm text-gray-600 mt-2">Waiting for first post</p>
              </CardContent>
            </Card>

            <Card className="border-green-200">
              <CardHeader>
                <CardTitle className="flex items-center text-green-600">
                  <CheckCircle className="w-5 h-5 mr-2" />
                  Successful Referrals
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-4xl font-bold text-green-600">{awardedReferrals.length}</div>
                <p className="text-sm text-gray-600 mt-2">Points earned: {awardedReferrals.length * 25}</p>
              </CardContent>
            </Card>
          </div>

          {/* Referral History */}
          <Card>
            <CardHeader>
              <CardTitle>Referral History</CardTitle>
              <CardDescription>Track all your referrals and their status</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-gray-500">Loading referrals...</div>
              ) : referrals.length === 0 ? (
                <div className="text-center py-12">
                  <Gift className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 text-lg mb-2">No referrals yet</p>
                  <p className="text-gray-400">Share your referral link to get started!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {referrals.map((referral: any) => (
                    <div
                      key={referral.id}
                      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200 hover:border-purple-300 transition-colors"
                      data-testid={`referral-item-${referral.id}`}
                    >
                      <div className="flex items-center space-x-4">
                        <Avatar className="h-12 w-12">
                          <AvatarImage src={referral.referredUser?.profilePicture || undefined} />
                          <AvatarFallback className="bg-purple-100 text-purple-700">
                            {referral.referredUser?.username?.charAt(0).toUpperCase() || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold text-gray-900">
                            @{referral.referredUser?.username}
                          </p>
                          <p className="text-sm text-gray-500">
                            {new Date(referral.createdAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center">
                        {referral.status === "pending" ? (
                          <div className="flex items-center bg-orange-100 text-orange-700 px-4 py-2 rounded-full">
                            <Clock className="w-4 h-4 mr-2" />
                            <span className="font-semibold text-sm">Pending</span>
                          </div>
                        ) : (
                          <div className="flex items-center bg-green-100 text-green-700 px-4 py-2 rounded-full">
                            <CheckCircle className="w-4 h-4 mr-2" />
                            <span className="font-semibold text-sm">Bonus Points</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Footer />
    </div>
  );
}
