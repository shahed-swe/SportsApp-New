import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from 'react-i18next';
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/navbar";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Gift, 
  CheckCircle, 
  AlertCircle,
  ArrowLeft,
  Wallet,
  Trophy,
  Mail,
  Clock,
  ShoppingCart,
  AlertTriangle
} from "lucide-react";

interface UserProfile {
  id: number;
  fullName: string;
  username: string;
  isVerified: boolean;
  points: number;
}

interface AmazonRedemptionHistory {
  id: number;
  pointsRedeemed: number;
  voucherAmount: number;
  status: string;
  email: string;
  createdAt: string;
}

export default function WinAmazonVoucherPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [showEmailForm, setShowEmailForm] = useState(false);
  
  const MIN_POINTS_REQUIRED = 10;
  const calculateVoucherAmount = (points: number) => Math.floor(points / 10);

  const { data: userProfile, isLoading: profileLoading } = useQuery<UserProfile>({
    queryKey: ["/api/users/profile", user?.id],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/users/${user?.id}/profile`);
      return await response.json();
    },
    enabled: !!user?.id,
    refetchInterval: 2000,
    refetchOnWindowFocus: true,
    staleTime: 1000,
    gcTime: 5 * 60 * 1000,
  });

  const { data: redemptionHistory = [] } = useQuery<AmazonRedemptionHistory[]>({
    queryKey: ["/api/users", user?.id, "amazon-voucher-redemptions"],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/users/${user?.id}/amazon-voucher-redemptions`);
      return await response.json();
    },
    enabled: !!user?.id,
    staleTime: 10000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval: 30000,
  });

  const currentPoints = userProfile?.points || 0;
  const canRedeem = currentPoints >= MIN_POINTS_REQUIRED;
  const pointsNeeded = MIN_POINTS_REQUIRED - currentPoints;
  const voucherAmount = calculateVoucherAmount(currentPoints);

  const redeemAmazonVoucherMutation = useMutation({
    mutationFn: async (emailAddress: string) => {
      const response = await apiRequest("POST", `/api/users/${user?.id}/redeem-amazon-voucher`, {
        pointsRedeemed: currentPoints,
        email: emailAddress,
      });
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users/profile", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "amazon-voucher-redemptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "profile"] });
      
      queryClient.setQueryData(["/api/users/profile", user?.id], (oldData: any) => {
        if (oldData) {
          return { ...oldData, points: 0 };
        }
        return oldData;
      });
      
      setShowEmailForm(false);
      setEmail("");
      toast({
        title: t('amazonVoucher.submittedTitle', { defaultValue: 'Request Submitted!' }),
        description: t('amazonVoucher.submittedMessage', { defaultValue: 'Your Amazon voucher request has been submitted for review.' }),
      });
    },
    onError: (error: any) => {
      toast({
        title: t('amazonVoucher.redemptionFailed', { defaultValue: 'Redemption Failed' }),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleRedeem = () => {
    if (currentPoints < MIN_POINTS_REQUIRED) {
      toast({
        title: t('amazonVoucher.insufficientPoints', { defaultValue: 'Insufficient Points' }),
        description: t('amazonVoucher.insufficientMessage', { defaultValue: 'You need at least 10 points to redeem.' }),
        variant: "destructive",
      });
      return;
    }
    setShowEmailForm(true);
  };

  const handleSubmitRedemption = () => {
    if (!email || !email.includes('@')) {
      toast({
        title: t('amazonVoucher.invalidEmail', { defaultValue: 'Invalid Email' }),
        description: t('amazonVoucher.invalidEmailMessage', { defaultValue: 'Please enter a valid email address.' }),
        variant: "destructive",
      });
      return;
    }
    redeemAmazonVoucherMutation.mutate(email);
  };

  if (profileLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
            <p className="text-gray-600">{t('amazonVoucher.loadingPage', { defaultValue: 'Loading...' })}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <main className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            onClick={() => setLocation(`/profile/${user?.id}`)}
            className="p-2"
            data-testid="button-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-3xl font-bold text-gray-900">{t('amazonVoucher.pageTitle', { defaultValue: 'Win Amazon Voucher' })}</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5" />
                {t('amazonVoucher.yourPoints', { defaultValue: 'Your Points' })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center">
                <div className="text-4xl font-bold text-blue-600 mb-2" data-testid="text-current-points">{currentPoints}</div>
                <div className="text-sm text-gray-600">{t('amazonVoucher.availablePoints', { defaultValue: 'Available Points' })}</div>
              </div>

              <div className="bg-gradient-to-r from-orange-50 to-yellow-50 p-4 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">{t('amazonVoucher.voucherValue', { defaultValue: 'Voucher Value' })}</span>
                  <span className="text-lg font-bold text-orange-600" data-testid="text-voucher-amount">₹{voucherAmount}</span>
                </div>
                <div className="text-xs text-gray-500">
                  {t('amazonVoucher.conversion', { defaultValue: '10 points = ₹1 Amazon Voucher' })}
                </div>
              </div>

              {canRedeem ? (
                <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <span className="font-medium text-green-800">{t('amazonVoucher.readyToRedeem', { defaultValue: 'Ready to Redeem!' })}</span>
                  </div>
                  <p className="text-sm text-green-700">
                    {t('amazonVoucher.enoughPoints', { amount: voucherAmount, defaultValue: `You can redeem ₹${voucherAmount} Amazon voucher!` })}
                  </p>
                </div>
              ) : (
                <div className="bg-orange-50 border border-orange-200 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertCircle className="h-5 w-5 text-orange-600" />
                    <span className="font-medium text-orange-800">{t('amazonVoucher.needMorePoints', { defaultValue: 'Need More Points' })}</span>
                  </div>
                  <p className="text-sm text-orange-700">
                    {t('amazonVoucher.needMorePointsMessage', { count: pointsNeeded, defaultValue: `You need ${pointsNeeded} more points to redeem.` })}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-orange-600" />
                {t('amazonVoucher.getVoucher', { defaultValue: 'Get Amazon Voucher' })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center p-6 bg-gradient-to-br from-orange-500 to-yellow-500 text-white rounded-lg">
                <ShoppingCart className="h-12 w-12 mx-auto mb-3" />
                <div className="text-2xl font-bold mb-1">₹{voucherAmount}</div>
                <div className="text-orange-100">{t('amazonVoucher.amazonVoucher', { defaultValue: 'Amazon Voucher' })}</div>
              </div>

              <div className="bg-yellow-50 border border-yellow-300 p-4 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="font-medium text-yellow-800 block mb-1">{t('amazonVoucher.warningTitle', { defaultValue: 'Important Notice' })}</span>
                    <p className="text-sm text-yellow-700">
                      {t('amazonVoucher.warningMessage', { defaultValue: 'Your points will be reset to 0 immediately after submission. The voucher will be sent to your email after admin approval.' })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">{t('amazonVoucher.minimumRequired', { defaultValue: 'Minimum Required' })}</span>
                  <span className="font-medium">{MIN_POINTS_REQUIRED} {t('amazonVoucher.points', { defaultValue: 'points' })}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">{t('amazonVoucher.yourPointsLabel', { defaultValue: 'Your Points' })}</span>
                  <span className="font-medium">{currentPoints}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">{t('amazonVoucher.voucherValue', { defaultValue: 'Voucher Value' })}:</span>
                  <span className="font-medium text-orange-600">₹{voucherAmount}</span>
                </div>
              </div>

              {showEmailForm ? (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="email" className="text-sm font-medium">
                      {t('amazonVoucher.enterEmail', { defaultValue: 'Enter your email to receive the voucher' })}
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('amazonVoucher.emailPlaceholder', { defaultValue: 'your@email.com' })}
                      className="mt-1"
                      data-testid="input-email"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleSubmitRedemption}
                      disabled={redeemAmazonVoucherMutation.isPending}
                      className="flex-1 bg-orange-600 hover:bg-orange-700"
                      data-testid="button-submit-redemption"
                    >
                      {redeemAmazonVoucherMutation.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          {t('common.submit', { defaultValue: 'Submitting...' })}
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4 mr-2" />
                          {t('amazonVoucher.submitRequest', { defaultValue: 'Submit Request' })}
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={() => setShowEmailForm(false)}
                      variant="outline"
                      disabled={redeemAmazonVoucherMutation.isPending}
                      data-testid="button-cancel"
                    >
                      {t('common.cancel', { defaultValue: 'Cancel' })}
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  onClick={handleRedeem}
                  disabled={!canRedeem || redeemAmazonVoucherMutation.isPending}
                  className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-gray-300"
                  size="lg"
                  data-testid="button-redeem-voucher"
                >
                  {redeemAmazonVoucherMutation.isPending ? (
                    t('common.loading', { defaultValue: 'Loading...' })
                  ) : canRedeem ? (
                    `${t('amazonVoucher.getVoucher', { defaultValue: 'Get Amazon Voucher' })} ₹${voucherAmount}`
                  ) : (
                    t('amazonVoucher.needMorePointsMessage', { count: pointsNeeded, defaultValue: `Need ${pointsNeeded} more points` })
                  )}
                </Button>
              )}

              <p className="text-xs text-gray-500 text-center">
                {t('amazonVoucher.approvalNote', { defaultValue: 'Voucher will be sent to your email after admin approval (usually within 24-48 hours).' })}
              </p>
            </CardContent>
          </Card>
        </div>

        {redemptionHistory.length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                {t('amazonVoucher.redemptionHistory', { defaultValue: 'Redemption History' })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {redemptionHistory.map((redemption) => (
                  <div key={redemption.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg" data-testid={`card-redemption-${redemption.id}`}>
                    <div className="flex-1">
                      <div className="font-medium text-orange-600">₹{redemption.voucherAmount} Amazon Voucher</div>
                      <div className="text-sm text-gray-600">
                        {redemption.pointsRedeemed} {t('amazonVoucher.points', { defaultValue: 'points' })} • {redemption.email}
                      </div>
                      <div className="text-xs text-gray-500">
                        {new Date(redemption.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {redemption.status === "pending" && (
                        <Clock className="h-4 w-4 text-orange-500" />
                      )}
                      {redemption.status === "approved" && (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      )}
                      {redemption.status === "rejected" && (
                        <AlertCircle className="h-4 w-4 text-red-500" />
                      )}
                      <Badge 
                        variant={
                          redemption.status === "approved" 
                            ? "default" 
                            : redemption.status === "rejected"
                            ? "destructive"
                            : "secondary"
                        }
                        className={
                          redemption.status === "approved" 
                            ? "bg-green-600" 
                            : redemption.status === "rejected"
                            ? "bg-red-600"
                            : "bg-orange-500"
                        }
                      >
                        {redemption.status === "pending" 
                          ? t('amazonVoucher.statusPending', { defaultValue: 'Pending' })
                          : redemption.status === "approved"
                          ? t('amazonVoucher.statusApproved', { defaultValue: 'Approved' }) 
                          : redemption.status === "rejected"
                          ? t('amazonVoucher.statusRejected', { defaultValue: 'Rejected' })
                          : redemption.status
                        }
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
