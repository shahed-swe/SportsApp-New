import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Navbar } from "@/components/navbar";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  ArrowLeft,
  Mail,
  Clock,
  Settings,
  History,
  Play,
  User,
  Calendar,
  CheckCircle,
  AlertCircle,
  Loader2,
  Save
} from "lucide-react";

interface RetentionSettings {
  id: number;
  isEnabled: boolean;
  tier1Days: number;
  tier2Days: number;
  tier3Days: number;
  tier1Subject: string;
  tier1Body: string;
  tier2Subject: string;
  tier2Body: string;
  tier3Subject: string;
  tier3Body: string;
  updatedAt: string;
}

interface RetentionLog {
  id: number;
  userId: number;
  tier: string;
  emailSubject: string;
  emailBody: string;
  sentAt: string;
  user?: {
    id: number;
    fullName: string;
    username: string;
    email: string;
  };
}

export default function RetentionManagementPage() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [formData, setFormData] = useState<Partial<RetentionSettings>>({});
  const [hasChanges, setHasChanges] = useState(false);
  const [testEmail, setTestEmail] = useState("");

  const { data: settings, isLoading: settingsLoading } = useQuery<RetentionSettings>({
    queryKey: ["/api/admin/retention/settings"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/admin/retention/settings");
      const data = await response.json();
      setFormData(data);
      return data;
    },
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery<RetentionLog[]>({
    queryKey: ["/api/admin/retention/logs"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/admin/retention/logs");
      return await response.json();
    },
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<RetentionSettings>) => {
      const response = await apiRequest("PUT", "/api/admin/retention/settings", data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/retention/settings"] });
      setHasChanges(false);
      toast({
        title: "Settings saved",
        description: "Retention email settings have been updated.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to save settings",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const triggerEmailsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/retention/trigger");
      return await response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/retention/logs"] });
      toast({
        title: "Emails triggered",
        description: `Sent ${data.emailsSent || 0} retention emails.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to trigger emails",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const sendTestEmailMutation = useMutation({
    mutationFn: async (email: string) => {
      const response = await apiRequest("POST", "/api/admin/retention/test-email", { email });
      return await response.json();
    },
    onSuccess: (data) => {
      toast({
        title: data.success ? "Test email sent!" : "Failed to send",
        description: data.message,
        variant: data.success ? "default" : "destructive",
      });
      if (data.success) {
        setTestEmail("");
      }
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send test email",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleInputChange = (field: keyof RetentionSettings, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    updateSettingsMutation.mutate(formData);
  };

  const handleToggleEnabled = (enabled: boolean) => {
    const newData = { ...formData, isEnabled: enabled };
    setFormData(newData);
    updateSettingsMutation.mutate(newData);
  };

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case "tier1":
        return <Badge className="bg-blue-600">Tier 1</Badge>;
      case "tier2":
        return <Badge className="bg-orange-600">Tier 2</Badge>;
      case "tier3":
        return <Badge className="bg-red-600">Tier 3</Badge>;
      default:
        return <Badge className="bg-gray-600">{tier}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  if (settingsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navbar />
        <div className="flex items-center justify-center h-96">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navbar />
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/admin")}
            data-testid="button-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Retention Email Management
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Configure automated emails for inactive users
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="enabled-toggle">System Enabled</Label>
              <Switch
                id="enabled-toggle"
                checked={formData.isEnabled || false}
                onCheckedChange={handleToggleEnabled}
                data-testid="switch-retention-enabled"
              />
            </div>
            {formData.isEnabled && (
              <Button
                onClick={() => triggerEmailsMutation.mutate()}
                disabled={triggerEmailsMutation.isPending}
                variant="outline"
                data-testid="button-trigger-emails"
              >
                {triggerEmailsMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                Test Trigger
              </Button>
            )}
          </div>
        </div>

        {!formData.isEnabled && (
          <Card className="mb-6 border-orange-200 bg-orange-50 dark:bg-orange-900/20 dark:border-orange-800">
            <CardContent className="py-4">
              <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
                <AlertCircle className="h-5 w-5" />
                <span>Retention email system is currently disabled. Enable it to start sending automated emails.</span>
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="settings" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2" data-testid="tabs-retention">
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              Settings & Templates
            </TabsTrigger>
            <TabsTrigger value="logs" data-testid="tab-logs">
              <History className="h-4 w-4 mr-2" />
              Email Logs ({logs.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Test Email Configuration
                </CardTitle>
                <CardDescription>
                  Send a test email to verify your email setup is working
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 items-end">
                  <div className="flex-1">
                    <Label htmlFor="testEmail">Email Address</Label>
                    <Input
                      id="testEmail"
                      type="email"
                      placeholder="Enter email address to test"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      data-testid="input-test-email"
                    />
                  </div>
                  <Button
                    onClick={() => testEmail && sendTestEmailMutation.mutate(testEmail)}
                    disabled={!testEmail || sendTestEmailMutation.isPending}
                    className="bg-gradient-to-r from-green-600 to-emerald-600"
                    data-testid="button-send-test-email"
                  >
                    {sendTestEmailMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Mail className="h-4 w-4 mr-2" />
                    )}
                    Send Test Email
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Inactivity Thresholds
                </CardTitle>
                <CardDescription>
                  Set the number of days after which each tier email is sent
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="tier1Days">Tier 1 (days)</Label>
                  <Input
                    id="tier1Days"
                    type="number"
                    min="1"
                    value={formData.tier1Days || 2}
                    onChange={(e) => handleInputChange("tier1Days", parseInt(e.target.value))}
                    data-testid="input-tier1-days"
                  />
                </div>
                <div>
                  <Label htmlFor="tier2Days">Tier 2 (days)</Label>
                  <Input
                    id="tier2Days"
                    type="number"
                    min="1"
                    value={formData.tier2Days || 5}
                    onChange={(e) => handleInputChange("tier2Days", parseInt(e.target.value))}
                    data-testid="input-tier2-days"
                  />
                </div>
                <div>
                  <Label htmlFor="tier3Days">Tier 3 (days)</Label>
                  <Input
                    id="tier3Days"
                    type="number"
                    min="1"
                    value={formData.tier3Days || 10}
                    onChange={(e) => handleInputChange("tier3Days", parseInt(e.target.value))}
                    data-testid="input-tier3-days"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Tier 1 Email Template
                </CardTitle>
                <CardDescription>
                  Sent after {formData.tier1Days || 2} days of inactivity
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="tier1Subject">Subject</Label>
                  <Input
                    id="tier1Subject"
                    value={formData.tier1Subject || ""}
                    onChange={(e) => handleInputChange("tier1Subject", e.target.value)}
                    placeholder="Email subject line"
                    data-testid="input-tier1-subject"
                  />
                </div>
                <div>
                  <Label htmlFor="tier1Body">Body</Label>
                  <Textarea
                    id="tier1Body"
                    value={formData.tier1Body || ""}
                    onChange={(e) => handleInputChange("tier1Body", e.target.value)}
                    placeholder="Email body content"
                    rows={4}
                    data-testid="input-tier1-body"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Tier 2 Email Template
                </CardTitle>
                <CardDescription>
                  Sent after {formData.tier2Days || 5} days of inactivity
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="tier2Subject">Subject</Label>
                  <Input
                    id="tier2Subject"
                    value={formData.tier2Subject || ""}
                    onChange={(e) => handleInputChange("tier2Subject", e.target.value)}
                    placeholder="Email subject line"
                    data-testid="input-tier2-subject"
                  />
                </div>
                <div>
                  <Label htmlFor="tier2Body">Body</Label>
                  <Textarea
                    id="tier2Body"
                    value={formData.tier2Body || ""}
                    onChange={(e) => handleInputChange("tier2Body", e.target.value)}
                    placeholder="Email body content"
                    rows={4}
                    data-testid="input-tier2-body"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Tier 3 Email Template
                </CardTitle>
                <CardDescription>
                  Sent after {formData.tier3Days || 10} days of inactivity
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="tier3Subject">Subject</Label>
                  <Input
                    id="tier3Subject"
                    value={formData.tier3Subject || ""}
                    onChange={(e) => handleInputChange("tier3Subject", e.target.value)}
                    placeholder="Email subject line"
                    data-testid="input-tier3-subject"
                  />
                </div>
                <div>
                  <Label htmlFor="tier3Body">Body</Label>
                  <Textarea
                    id="tier3Body"
                    value={formData.tier3Body || ""}
                    onChange={(e) => handleInputChange("tier3Body", e.target.value)}
                    placeholder="Email body content"
                    rows={4}
                    data-testid="input-tier3-body"
                  />
                </div>
              </CardContent>
            </Card>

            {hasChanges && (
              <div className="flex justify-end">
                <Button
                  onClick={handleSave}
                  disabled={updateSettingsMutation.isPending}
                  className="bg-gradient-to-r from-blue-600 to-purple-600"
                  data-testid="button-save-settings"
                >
                  {updateSettingsMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Save Changes
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="logs">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Email Logs
                </CardTitle>
                <CardDescription>
                  History of all retention emails sent
                </CardDescription>
              </CardHeader>
              <CardContent>
                {logsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : logs.length === 0 ? (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No retention emails have been sent yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {logs.map((log) => (
                      <div
                        key={log.id}
                        className="border rounded-lg p-4 bg-white dark:bg-gray-800"
                        data-testid={`log-item-${log.id}`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {getTierBadge(log.tier)}
                            <span className="font-medium text-gray-900 dark:text-white">
                              {log.user?.fullName || log.user?.username || `User #${log.userId}`}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-sm text-gray-500">
                            <Calendar className="h-4 w-4" />
                            {formatDate(log.sentAt)}
                          </div>
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-300 mb-1">
                          <strong>Subject:</strong> {log.emailSubject}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400 truncate">
                          {log.emailBody}
                        </div>
                        {log.user?.email && (
                          <div className="flex items-center gap-1 mt-2 text-xs text-gray-400">
                            <Mail className="h-3 w-3" />
                            {log.user.email}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
