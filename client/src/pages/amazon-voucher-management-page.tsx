import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Navbar } from "@/components/navbar";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  ArrowLeft,
  ShoppingCart,
  CheckCircle,
  X,
  Clock,
  User,
  Mail,
  Calendar,
  AlertCircle
} from "lucide-react";

interface UserType {
  id: number;
  fullName: string;
  username: string;
  email: string;
  isVerified: boolean;
}

interface AmazonVoucherRedemptionRequest {
  id: number;
  pointsRedeemed: number;
  voucherAmount: number;
  status: string;
  email: string;
  createdAt: string;
  user: UserType;
}

export default function AmazonVoucherManagementPage() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");

  const { data: redemptions = [], isLoading } = useQuery<AmazonVoucherRedemptionRequest[]>({
    queryKey: ["/api/admin/amazon-voucher-redemptions"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/admin/amazon-voucher-redemptions");
      return await response.json();
    },
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval: 60000,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ redemptionId, status }: { redemptionId: number; status: string }) => {
      const response = await apiRequest("PUT", `/api/admin/amazon-voucher-redemptions/${redemptionId}/status`, {
        status,
      });
      return await response.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/amazon-voucher-redemptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      
      const redemption = redemptions.find(r => r.id === variables.redemptionId);
      if (redemption) {
        queryClient.invalidateQueries({ queryKey: ["/api/users", redemption.user.id, "amazon-voucher-redemptions"] });
        queryClient.invalidateQueries({ queryKey: ["/api/users/profile", redemption.user.id] });
      }
      
      toast({
        title: "Status updated successfully",
        description: `Amazon voucher redemption has been ${variables.status}.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleApprove = (redemptionId: number) => {
    updateStatusMutation.mutate({ redemptionId, status: "approved" });
  };

  const handleReject = (redemptionId: number) => {
    updateStatusMutation.mutate({ redemptionId, status: "rejected" });
  };

  const filteredRedemptions = redemptions.filter(redemption => 
    filter === "all" || redemption.status === filter
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-green-600";
      case "rejected":
        return "bg-red-600";
      case "pending":
        return "bg-yellow-500";
      default:
        return "bg-gray-500";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "rejected":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case "pending":
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const stats = {
    total: redemptions.length,
    pending: redemptions.filter(r => r.status === "pending").length,
    approved: redemptions.filter(r => r.status === "approved").length,
    rejected: redemptions.filter(r => r.status === "rejected").length,
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-500 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading Amazon voucher requests...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <main className="max-w-7xl mx-auto pt-20 pb-6 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            onClick={() => setLocation("/admin")}
            className="p-2"
            data-testid="button-back-to-admin"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-gray-900">Amazon Voucher Management</h1>
            <p className="text-gray-600">Review and approve Amazon voucher redemption requests</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
              <div className="text-sm text-gray-600">Total Requests</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-yellow-500">{stats.pending}</div>
              <div className="text-sm text-gray-600">Pending</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{stats.approved}</div>
              <div className="text-sm text-gray-600">Approved</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-red-600">{stats.rejected}</div>
              <div className="text-sm text-gray-600">Rejected</div>
            </CardContent>
          </Card>
        </div>

        <div className="mb-6 border-b border-gray-200">
          <div className="flex space-x-8">
            {["all", "pending", "approved", "rejected"].map((status) => (
              <button
                key={status}
                onClick={() => setFilter(status as any)}
                className={`py-2 px-1 border-b-2 font-medium text-sm capitalize transition-colors ${
                  filter === status
                    ? "border-yellow-500 text-yellow-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
                data-testid={`button-filter-${status}`}
              >
                {status}
                <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-gray-100">
                  {status === "all" 
                    ? stats.total 
                    : status === "pending"
                    ? stats.pending
                    : status === "approved"
                    ? stats.approved
                    : stats.rejected
                  }
                </span>
              </button>
            ))}
          </div>
        </div>

        {filteredRedemptions.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No requests found</h3>
              <p className="text-gray-600">
                {filter === "all" 
                  ? "No Amazon voucher redemption requests yet." 
                  : `No ${filter} requests at the moment.`
                }
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredRedemptions.map((redemption) => (
              <Card key={redemption.id} className="overflow-hidden" data-testid={`card-redemption-${redemption.id}`}>
                <CardContent className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="h-10 w-10 bg-yellow-100 rounded-full flex items-center justify-center">
                          <ShoppingCart className="h-5 w-5 text-yellow-600" />
                        </div>
                        <div>
                          <div className="font-semibold text-lg text-yellow-600">
                            ₹{redemption.voucherAmount} Amazon Voucher
                          </div>
                          <div className="text-sm text-gray-500">
                            {redemption.pointsRedeemed} points redeemed
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                        <div className="flex items-center gap-2 text-sm">
                          <User className="h-4 w-4 text-gray-400" />
                          <span className="text-gray-600">
                            {redemption.user?.fullName || 'Unknown'} (@{redemption.user?.username || 'unknown'})
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Mail className="h-4 w-4 text-gray-400" />
                          <span className="text-gray-600">{redemption.email}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Calendar className="h-4 w-4 text-gray-400" />
                          <span className="text-gray-600">
                            {new Date(redemption.createdAt).toLocaleDateString()} at {new Date(redemption.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-3">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(redemption.status)}
                        <Badge className={`${getStatusColor(redemption.status)} text-white capitalize`}>
                          {redemption.status}
                        </Badge>
                      </div>
                      
                      {redemption.status === "pending" && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700"
                            onClick={() => handleApprove(redemption.id)}
                            disabled={updateStatusMutation.isPending}
                            data-testid={`button-approve-${redemption.id}`}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleReject(redemption.id)}
                            disabled={updateStatusMutation.isPending}
                            data-testid={`button-reject-${redemption.id}`}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
