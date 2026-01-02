import { useState, useEffect } from "react";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { ArrowLeft, Coins, Save, Loader2, UserPlus, FileText, Target, Users, Heart } from "lucide-react";
import { useLocation } from "wouter";
import type { PointSettings } from "@shared/schema";

export default function PointSystemManagementPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [signupPoints, setSignupPoints] = useState(20);
  const [firstPostPoints, setFirstPostPoints] = useState(20);
  const [drillApprovalPoints, setDrillApprovalPoints] = useState(10);
  const [referralPoints, setReferralPoints] = useState(25);
  const [reactionPoints, setReactionPoints] = useState(1);

  const { data: settings, isLoading } = useQuery<PointSettings>({
    queryKey: ['/api/point-settings'],
    queryFn: async () => {
      const response = await fetch('/api/point-settings');
      if (!response.ok) throw new Error('Failed to fetch point settings');
      return response.json();
    },
  });

  useEffect(() => {
    if (settings) {
      setSignupPoints(settings.signupPoints);
      setFirstPostPoints(settings.firstPostPoints);
      setDrillApprovalPoints(settings.drillApprovalPoints);
      setReferralPoints(settings.referralPoints);
      setReactionPoints(settings.reactionPoints);
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<PointSettings>) => {
      const response = await apiRequest('PUT', '/api/admin/point-settings', data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Settings Saved",
        description: "Point values have been updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/point-settings'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save settings.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateMutation.mutate({
      signupPoints,
      firstPostPoints,
      drillApprovalPoints,
      referralPoints,
      reactionPoints,
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main className="main-content max-w-4xl mx-auto pt-20 pb-6 px-4">
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-yellow-600" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <main className="main-content max-w-4xl mx-auto pt-20 pb-6 px-4">
        <Button
          variant="ghost"
          className="mb-4"
          onClick={() => setLocation("/admin")}
          data-testid="button-back-admin"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Admin
        </Button>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Coins className="h-8 w-8 text-yellow-500" />
            Point System Management
          </h1>
          <p className="mt-2 text-gray-600">Configure how many points users earn for different actions</p>
        </div>

        <Card className="shadow-lg border-0">
          <CardHeader className="border-b bg-gradient-to-r from-yellow-50 to-amber-50">
            <CardTitle className="text-xl text-gray-900">Point Configuration</CardTitle>
            <CardDescription>Set the number of points awarded for each action</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid gap-6">
              <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-lg border border-blue-100">
                <div className="h-12 w-12 bg-blue-500 rounded-lg flex items-center justify-center shrink-0">
                  <UserPlus className="h-6 w-6 text-white" />
                </div>
                <div className="flex-1">
                  <Label htmlFor="signupPoints" className="text-base font-semibold text-gray-900">
                    Signup Points
                  </Label>
                  <p className="text-sm text-gray-600">Points awarded when a new user registers</p>
                </div>
                <Input
                  id="signupPoints"
                  type="number"
                  min={0}
                  value={signupPoints}
                  onChange={(e) => setSignupPoints(parseInt(e.target.value) || 0)}
                  className="w-24 text-center font-bold text-lg"
                  data-testid="input-signup-points"
                />
              </div>

              <div className="flex items-center gap-4 p-4 bg-green-50 rounded-lg border border-green-100">
                <div className="h-12 w-12 bg-green-500 rounded-lg flex items-center justify-center shrink-0">
                  <FileText className="h-6 w-6 text-white" />
                </div>
                <div className="flex-1">
                  <Label htmlFor="firstPostPoints" className="text-base font-semibold text-gray-900">
                    First Post Points
                  </Label>
                  <p className="text-sm text-gray-600">Points awarded when user creates their first post</p>
                </div>
                <Input
                  id="firstPostPoints"
                  type="number"
                  min={0}
                  value={firstPostPoints}
                  onChange={(e) => setFirstPostPoints(parseInt(e.target.value) || 0)}
                  className="w-24 text-center font-bold text-lg"
                  data-testid="input-first-post-points"
                />
              </div>

              <div className="flex items-center gap-4 p-4 bg-orange-50 rounded-lg border border-orange-100">
                <div className="h-12 w-12 bg-orange-500 rounded-lg flex items-center justify-center shrink-0">
                  <Target className="h-6 w-6 text-white" />
                </div>
                <div className="flex-1">
                  <Label htmlFor="drillApprovalPoints" className="text-base font-semibold text-gray-900">
                    Drill Approval Points
                  </Label>
                  <p className="text-sm text-gray-600">Points awarded when user's drill video is approved</p>
                </div>
                <Input
                  id="drillApprovalPoints"
                  type="number"
                  min={0}
                  value={drillApprovalPoints}
                  onChange={(e) => setDrillApprovalPoints(parseInt(e.target.value) || 0)}
                  className="w-24 text-center font-bold text-lg"
                  data-testid="input-drill-approval-points"
                />
              </div>

              <div className="flex items-center gap-4 p-4 bg-purple-50 rounded-lg border border-purple-100">
                <div className="h-12 w-12 bg-purple-500 rounded-lg flex items-center justify-center shrink-0">
                  <Users className="h-6 w-6 text-white" />
                </div>
                <div className="flex-1">
                  <Label htmlFor="referralPoints" className="text-base font-semibold text-gray-900">
                    Referral Points
                  </Label>
                  <p className="text-sm text-gray-600">Points awarded to both referrer and referred user</p>
                </div>
                <Input
                  id="referralPoints"
                  type="number"
                  min={0}
                  value={referralPoints}
                  onChange={(e) => setReferralPoints(parseInt(e.target.value) || 0)}
                  className="w-24 text-center font-bold text-lg"
                  data-testid="input-referral-points"
                />
              </div>

              <div className="flex items-center gap-4 p-4 bg-pink-50 rounded-lg border border-pink-100">
                <div className="h-12 w-12 bg-pink-500 rounded-lg flex items-center justify-center shrink-0">
                  <Heart className="h-6 w-6 text-white" />
                </div>
                <div className="flex-1">
                  <Label htmlFor="reactionPoints" className="text-base font-semibold text-gray-900">
                    Reaction Points
                  </Label>
                  <p className="text-sm text-gray-600">Points awarded to post owner when someone reacts</p>
                </div>
                <Input
                  id="reactionPoints"
                  type="number"
                  min={0}
                  value={reactionPoints}
                  onChange={(e) => setReactionPoints(parseInt(e.target.value) || 0)}
                  className="w-24 text-center font-bold text-lg"
                  data-testid="input-reaction-points"
                />
              </div>
            </div>

            <div className="mt-8 flex justify-end">
              <Button
                onClick={handleSave}
                disabled={updateMutation.isPending}
                className="bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-600 hover:to-amber-700 text-white px-8"
                data-testid="button-save-point-settings"
              >
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Settings
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6 shadow-sm border border-gray-200">
          <CardHeader>
            <CardTitle className="text-lg">Point System Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
              <div className="p-3 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{signupPoints}</div>
                <div className="text-xs text-gray-600">Signup</div>
              </div>
              <div className="p-3 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{firstPostPoints}</div>
                <div className="text-xs text-gray-600">First Post</div>
              </div>
              <div className="p-3 bg-orange-50 rounded-lg">
                <div className="text-2xl font-bold text-orange-600">{drillApprovalPoints}</div>
                <div className="text-xs text-gray-600">Drill Approval</div>
              </div>
              <div className="p-3 bg-purple-50 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">{referralPoints}</div>
                <div className="text-xs text-gray-600">Referral</div>
              </div>
              <div className="p-3 bg-pink-50 rounded-lg">
                <div className="text-2xl font-bold text-pink-600">{reactionPoints}</div>
                <div className="text-xs text-gray-600">Reaction</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
