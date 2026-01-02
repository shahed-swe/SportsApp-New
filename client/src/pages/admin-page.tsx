import { Navbar } from "@/components/navbar";
import { Card, CardContent } from "@/components/ui/card";
import { useLocation } from "wouter";
import { Users, BarChart3, FileText, Shield, Gift, Target, Trophy, ShoppingCart, MessageSquare, ShoppingBag, Mail, Home, Image as ImageIcon, Coins } from "lucide-react";
import { memo, useCallback } from "react";

// Memoized admin card component for better performance
const AdminCard = memo(({ title, description, icon: Icon, color, onClick, disabled = false }: any) => (
  <Card 
    className={`shadow-sm border border-gray-200 transition-shadow cursor-pointer ${
      disabled 
        ? 'opacity-50 cursor-not-allowed' 
        : 'hover:shadow-md'
    }`}
    onClick={disabled ? undefined : onClick}
  >
    <CardContent className="p-6">
      <div className="flex items-center mb-4">
        <div className={`h-12 w-12 ${disabled ? 'bg-gray-400' : color} rounded-lg flex items-center justify-center`}>
          <Icon className="h-6 w-6 text-white" />
        </div>
        <div className="ml-4">
          <h3 className={`text-lg font-semibold ${disabled ? 'text-gray-500' : 'text-gray-900'}`}>{title}</h3>
          <p className={`text-sm ${disabled ? 'text-gray-400' : 'text-gray-600'}`}>{description}</p>
        </div>
      </div>
      <div className={`text-2xl font-bold mb-2 ${disabled ? 'text-gray-400' : 'text-gray-600'}`}>---</div>
      <p className={`text-sm ${disabled ? 'text-gray-400' : 'text-gray-500'}`}>
        {disabled ? 'Coming soon' : 'Management panel'}
      </p>
    </CardContent>
  </Card>
));

function AdminPage() {
  const [, setLocation] = useLocation();
  
  // Memoized navigation handlers
  const handleNavigate = useCallback((path: string) => {
    setLocation(path);
  }, [setLocation]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      {/* Admin Dashboard Content */}
      <main className="main-content max-w-7xl mx-auto pt-20 pb-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="mt-2 text-gray-600">Manage your SportsApp platform</p>
        </div>

        {/* Admin Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* User Management Card */}
          <AdminCard
            title="User Management"
            description="Manage registered users"
            icon={Users}
            color="bg-blue-600"
            onClick={() => handleNavigate("/user-management")}
          />

          {/* Analytics Card */}
          <AdminCard
            title="Analytics"
            description="Coming soon"
            icon={BarChart3}
            color="bg-gray-400"
            disabled={true}
          />

          {/* Post Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/post-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-green-600 rounded-lg flex items-center justify-center">
                  <FileText className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Post Management</h3>
                  <p className="text-sm text-gray-600">Manage posts & reports</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-green-600 mb-2">---</div>
              <p className="text-sm text-gray-500">Handle posts and reports</p>
            </CardContent>
          </Card>

          {/* Verification Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/verification-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-purple-600 rounded-lg flex items-center justify-center">
                  <Shield className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Verification Management</h3>
                  <p className="text-sm text-gray-600">Review verification requests</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-purple-600 mb-2">---</div>
              <p className="text-sm text-gray-500">Pending verifications</p>
            </CardContent>
          </Card>

          {/* Redeem Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/redeem-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-orange-600 rounded-lg flex items-center justify-center">
                  <Gift className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Redeem Management</h3>
                  <p className="text-sm text-gray-600">Approve cash redemptions</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-orange-600 mb-2">---</div>
              <p className="text-sm text-gray-500">Pending cash redemptions</p>
            </CardContent>
          </Card>

          {/* Amazon Voucher Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/amazon-voucher-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-yellow-500 rounded-lg flex items-center justify-center">
                  <ShoppingCart className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Amazon Voucher</h3>
                  <p className="text-sm text-gray-600">Approve Amazon vouchers</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-yellow-500 mb-2">---</div>
              <p className="text-sm text-gray-500">Pending Amazon vouchers</p>
            </CardContent>
          </Card>

          {/* Drill Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/drill-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-indigo-600 rounded-lg flex items-center justify-center">
                  <Target className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Drill Management</h3>
                  <p className="text-sm text-gray-600">Review uploaded drills</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-indigo-600 mb-2">---</div>
              <p className="text-sm text-gray-500">Pending drill reviews</p>
            </CardContent>
          </Card>

          {/* Tryout Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/tryout-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-green-600 rounded-lg flex items-center justify-center">
                  <Trophy className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Tryout Management</h3>
                  <p className="text-sm text-gray-600">Manage tryouts & applications</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-green-600 mb-2">---</div>
              <p className="text-sm text-gray-500">Active tryouts</p>
            </CardContent>
          </Card>

          {/* Contact Us Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/contact-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-pink-600 rounded-lg flex items-center justify-center">
                  <MessageSquare className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Contact Us</h3>
                  <p className="text-sm text-gray-600">View contact submissions</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-pink-600 mb-2">---</div>
              <p className="text-sm text-gray-500">Contact form entries</p>
            </CardContent>
          </Card>

          {/* Shop Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/shop-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-teal-600 rounded-lg flex items-center justify-center">
                  <ShoppingBag className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Shop Management</h3>
                  <p className="text-sm text-gray-600">Manage product redemptions</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-teal-600 mb-2">---</div>
              <p className="text-sm text-gray-500">Product orders</p>
            </CardContent>
          </Card>

          {/* Retention Email Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/retention-management")}
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-indigo-600 rounded-lg flex items-center justify-center">
                  <Mail className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Retention Emails</h3>
                  <p className="text-sm text-gray-600">Manage re-engagement emails</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-indigo-600 mb-2">---</div>
              <p className="text-sm text-gray-500">Automated email campaigns</p>
            </CardContent>
          </Card>

          {/* Home Page Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/home-management")}
            data-testid="card-home-management"
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-orange-500 rounded-lg flex items-center justify-center">
                  <Home className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Home Page</h3>
                  <p className="text-sm text-gray-600">Customize home page content</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-orange-500 mb-2">---</div>
              <p className="text-sm text-gray-500">Images and text settings</p>
            </CardContent>
          </Card>

          {/* Landing Page Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/landing-page-management")}
            data-testid="card-landing-page-management"
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-pink-500 rounded-lg flex items-center justify-center">
                  <ImageIcon className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Landing Page</h3>
                  <p className="text-sm text-gray-600">Manage carousel banners</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-pink-500 mb-2">---</div>
              <p className="text-sm text-gray-500">Add, edit, remove banners</p>
            </CardContent>
          </Card>

          {/* Point System Management Card */}
          <Card 
            className="shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => setLocation("/point-system-management")}
            data-testid="card-point-system-management"
          >
            <CardContent className="p-6">
              <div className="flex items-center mb-4">
                <div className="h-12 w-12 bg-yellow-500 rounded-lg flex items-center justify-center">
                  <Coins className="h-6 w-6 text-white" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">Point System</h3>
                  <p className="text-sm text-gray-600">Configure point values</p>
                </div>
              </div>
              <div className="text-2xl font-bold text-yellow-500 mb-2">---</div>
              <p className="text-sm text-gray-500">Signup, drills, referral points</p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default AdminPage;
