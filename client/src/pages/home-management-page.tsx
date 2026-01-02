import { Navbar } from "@/components/navbar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { ArrowLeft, Home, Upload, Loader2, Save, Image as ImageIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useRef, useEffect } from "react";
import type { HomeSettings } from "@shared/schema";

export default function HomeManagementPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [heroCtaText, setHeroCtaText] = useState("Start the Fun");
  const [specialOfferHeading, setSpecialOfferHeading] = useState("Special Offer");
  const [specialOfferSubheading, setSpecialOfferSubheading] = useState("Exclusive deals for our members");
  
  const [heroImage, setHeroImage] = useState<File | null>(null);
  const [referEarnImage, setReferEarnImage] = useState<File | null>(null);
  const [earnPointsImage, setEarnPointsImage] = useState<File | null>(null);
  const [specialOfferImage, setSpecialOfferImage] = useState<File | null>(null);
  const [shopImage, setShopImage] = useState<File | null>(null);
  
  const heroImageRef = useRef<HTMLInputElement>(null);
  const referEarnImageRef = useRef<HTMLInputElement>(null);
  const earnPointsImageRef = useRef<HTMLInputElement>(null);
  const specialOfferImageRef = useRef<HTMLInputElement>(null);
  const shopImageRef = useRef<HTMLInputElement>(null);

  const { data: settings, isLoading } = useQuery<HomeSettings>({
    queryKey: ['/api/home-settings'],
    staleTime: 0,
  });

  useEffect(() => {
    if (settings) {
      setHeroCtaText(settings.heroCtaText || "Start the Fun");
      setSpecialOfferHeading(settings.specialOfferHeading || "Special Offer");
      setSpecialOfferSubheading(settings.specialOfferSubheading || "Exclusive deals for our members");
    }
  }, [settings]);

  const updateSettingsMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch('/api/admin/home-settings', {
        method: 'PUT',
        body: formData,
        credentials: 'include',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update settings');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Settings Updated", description: "Home page settings have been saved." });
      queryClient.invalidateQueries({ queryKey: ['/api/home-settings'] });
      setHeroImage(null);
      setReferEarnImage(null);
      setEarnPointsImage(null);
      setSpecialOfferImage(null);
      setShopImage(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleSave = () => {
    const formData = new FormData();
    formData.append('heroCtaText', heroCtaText);
    formData.append('specialOfferHeading', specialOfferHeading);
    formData.append('specialOfferSubheading', specialOfferSubheading);
    
    if (heroImage) formData.append('heroImage', heroImage);
    if (referEarnImage) formData.append('referEarnImage', referEarnImage);
    if (earnPointsImage) formData.append('earnPointsImage', earnPointsImage);
    if (specialOfferImage) formData.append('specialOfferImage', specialOfferImage);
    if (shopImage) formData.append('shopImage', shopImage);
    
    updateSettingsMutation.mutate(formData);
  };

  const ImageUploadCard = ({ 
    title, 
    description, 
    currentUrl, 
    selectedFile, 
    inputRef, 
    onFileChange 
  }: { 
    title: string; 
    description: string; 
    currentUrl?: string | null; 
    selectedFile: File | null;
    inputRef: React.RefObject<HTMLInputElement>;
    onFileChange: (file: File | null) => void;
  }) => (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div 
          className="relative border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors"
          onClick={() => inputRef.current?.click()}
        >
          {selectedFile ? (
            <div className="space-y-2">
              <img 
                src={URL.createObjectURL(selectedFile)} 
                alt="Preview" 
                className="max-h-32 mx-auto rounded-lg object-cover"
              />
              <p className="text-sm text-muted-foreground">{selectedFile.name}</p>
              <Badge variant="secondary">New image selected</Badge>
            </div>
          ) : currentUrl ? (
            <div className="space-y-2">
              <img 
                src={currentUrl} 
                alt="Current" 
                className="max-h-32 mx-auto rounded-lg object-cover"
              />
              <p className="text-sm text-muted-foreground">Current image</p>
            </div>
          ) : (
            <div className="space-y-2">
              <ImageIcon className="w-12 h-12 mx-auto text-gray-400" />
              <p className="text-sm text-muted-foreground">Click to upload image</p>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onFileChange(e.target.files?.[0] || null)}
          />
        </div>
      </CardContent>
    </Card>
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navbar />
        <main className="max-w-7xl mx-auto px-4 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <Button 
            variant="ghost" 
            onClick={() => setLocation("/admin")}
            className="mb-4"
            data-testid="button-back-admin"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Admin Panel
          </Button>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Home className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Home Page Management</h1>
                <p className="text-sm text-muted-foreground">Customize the home page content and images</p>
              </div>
            </div>
            
            <Button 
              onClick={handleSave}
              disabled={updateSettingsMutation.isPending}
              className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600"
              data-testid="button-save-settings"
            >
              {updateSettingsMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Save Changes
            </Button>
          </div>
        </div>

        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Hero Section</CardTitle>
              <CardDescription>The main banner at the top of the home page</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <ImageUploadCard
                  title="Hero Banner Image"
                  description="Main background image for the hero section"
                  currentUrl={settings?.heroImageUrl}
                  selectedFile={heroImage}
                  inputRef={heroImageRef}
                  onFileChange={setHeroImage}
                />
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="heroCtaText">Call-to-Action Button Text</Label>
                    <Input
                      id="heroCtaText"
                      value={heroCtaText}
                      onChange={(e) => setHeroCtaText(e.target.value)}
                      placeholder="Start the Fun"
                      className="mt-2"
                      data-testid="input-hero-cta"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-6">
            <ImageUploadCard
              title="Refer & Earn Section"
              description="Image for the referral section"
              currentUrl={settings?.referEarnImageUrl}
              selectedFile={referEarnImage}
              inputRef={referEarnImageRef}
              onFileChange={setReferEarnImage}
            />
            <ImageUploadCard
              title="How to Earn Points"
              description="Image explaining how to earn points"
              currentUrl={settings?.earnPointsImageUrl}
              selectedFile={earnPointsImage}
              inputRef={earnPointsImageRef}
              onFileChange={setEarnPointsImage}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Special Offer Section</CardTitle>
              <CardDescription>Customizable offer section with heading and image</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <ImageUploadCard
                  title="Special Offer Image"
                  description="Image for the special offer section"
                  currentUrl={settings?.specialOfferImageUrl}
                  selectedFile={specialOfferImage}
                  inputRef={specialOfferImageRef}
                  onFileChange={setSpecialOfferImage}
                />
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="specialOfferHeading">Heading</Label>
                    <Input
                      id="specialOfferHeading"
                      value={specialOfferHeading}
                      onChange={(e) => setSpecialOfferHeading(e.target.value)}
                      placeholder="Special Offer"
                      className="mt-2"
                      data-testid="input-offer-heading"
                    />
                  </div>
                  <div>
                    <Label htmlFor="specialOfferSubheading">Subheading</Label>
                    <Input
                      id="specialOfferSubheading"
                      value={specialOfferSubheading}
                      onChange={(e) => setSpecialOfferSubheading(e.target.value)}
                      placeholder="Exclusive deals for our members"
                      className="mt-2"
                      data-testid="input-offer-subheading"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <ImageUploadCard
            title="Shop Section"
            description="Banner image for the shop section"
            currentUrl={settings?.shopImageUrl}
            selectedFile={shopImage}
            inputRef={shopImageRef}
            onFileChange={setShopImage}
          />
        </div>
      </main>
    </div>
  );
}

function Badge({ children, variant = "default" }: { children: React.ReactNode; variant?: "default" | "secondary" }) {
  return (
    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
      variant === "secondary" 
        ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
        : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
    }`}>
      {children}
    </span>
  );
}
