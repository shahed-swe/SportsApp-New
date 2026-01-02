import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, Target, Trophy, Copy, Check, Gift, Sparkles } from "lucide-react";
import { memo, useCallback, useState, useEffect } from "react";
import { LazyImage } from "@/components/lazy-image";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { HomeSettings } from "@shared/schema";
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import referBannerImage from '@assets/11_1763534212798.jpg';
import amazonOfferBanner from '@assets/12_1765222725664.jpg';
import shopBannerImage from '@assets/all2_1765520361126.jpg';
import earnPointsBanner from '@assets/earn2_1765529198521.jpg';
import winner1Image from '@assets/image_1766042907275.png';
import winner2Image from '@assets/Screenshot_2025-12-18_125444_1766042920338.png';
import winner3Image from '@assets/Screenshot_2025-12-18_125607_1766042929342.png';
import winner4Image from '@assets/Screenshot_2025-12-18_125333_1766042944534.png';


function HomePage() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const { t } = useTranslation();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  // Fetch referral status
  const { data: referralStatus } = useQuery({
    queryKey: ['referral-status', user?.id],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/users/${user?.id}/referral-status`);
      return response.json();
    },
    enabled: !!user?.id,
  });

  // Fetch home settings for dynamic content
  const { data: homeSettings } = useQuery<HomeSettings>({
    queryKey: ['/api/home-settings'],
    queryFn: async () => {
      const response = await fetch('/api/home-settings');
      if (!response.ok) throw new Error('Failed to fetch home settings');
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const showReferralBanner = referralStatus?.wasReferred && !referralStatus?.hasPostedFirstPost;

  // Static winners data with provided profile pictures
  const displayWinners = [
    { username: "navneet", reward: "Cricket Kit", profilePicture: winner1Image, id: 1 },
    { username: "golugupta2", reward: "Football", profilePicture: winner2Image, id: 2 },
    { username: "manishyadav", reward: "SportsApp Jersey", profilePicture: winner3Image, id: 3 },
    { username: "pankajyd5", reward: "Amazon Voucher, Shorts", profilePicture: winner4Image, id: 4 },
  ];

  // Winners carousel with autoplay every 3 seconds
  const [winnersCarouselRef, winnersCarouselApi] = useEmblaCarousel(
    { loop: true, align: 'center' },
    [Autoplay({ delay: 3000, stopOnInteraction: false })]
  );

  const [currentWinnerIndex, setCurrentWinnerIndex] = useState(0);

  useEffect(() => {
    if (!winnersCarouselApi) return;
    
    const onSelect = () => {
      setCurrentWinnerIndex(winnersCarouselApi.selectedScrollSnap());
    };
    
    winnersCarouselApi.on('select', onSelect);
    onSelect();
    
    return () => {
      winnersCarouselApi.off('select', onSelect);
    };
  }, [winnersCarouselApi]);

  // Impact stats data
  const impactStats = [
    { number: "200+", description: t('home.impactStats.drillsWeekly') },
    { number: "500+", description: t('home.impactStats.redemptions') },
    { number: "1000+", description: t('home.impactStats.activeUsers') },
  ];

  // Memoized navigation handlers for better performance
  const handleNavigate = useCallback((path: string) => {
    setLocation(path);
  }, [setLocation]);

  const handleProfileClick = useCallback((userId: number) => {
    setLocation(`/profile/${userId}`);
  }, [setLocation]);

  const handleCopyReferralLink = useCallback(() => {
    if (!user) return;
    const referralLink = `sportsapp.refer@${user?.username}`;
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    toast({
      title: "Copied!",
      description: "Referral link copied to clipboard",
    });
    setTimeout(() => setCopied(false), 2000);
  }, [user, toast]);

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar />
      
      {/* Spacer for fixed navbar */}
      <div className="pt-14 sm:pt-16" />
      
      {/* Referral Banner for users who haven't posted yet */}
      {showReferralBanner && (
        <div className="bg-gradient-to-r from-orange-500 to-pink-500 text-white py-4 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex items-center justify-center text-center">
            <Sparkles className="w-6 h-6 mr-2 flex-shrink-0" />
            <p className="text-sm sm:text-base font-semibold">
              Make your first post to unlock rewards for you and your friend!
            </p>
          </div>
        </div>
      )}
      
      {/* Hero Section - Banner */}
      <section className="relative">
        {homeSettings?.heroImageUrl ? (
          <div className="w-full">
            <img 
              src={homeSettings.heroImageUrl} 
              alt="Sports Banner" 
              className="w-full h-auto"
            />
          </div>
        ) : (
          <div className="w-full" style={{ aspectRatio: '4/3' }}>
            <div className="w-full h-full bg-gradient-to-br from-orange-500 via-red-500 to-pink-600" />
          </div>
        )}
        
        {/* CTA Button - Below the banner */}
        <div className="bg-white py-6 text-center">
          <Button
            onClick={() => handleNavigate("/feed")}
            size="lg"
            className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold py-5 px-12 rounded-xl shadow-2xl transform transition-all duration-200 hover:scale-105 hover:shadow-xl text-xl"
            data-testid="button-hero-cta"
          >
            {homeSettings?.heroCtaText || "Start the Fun!!"}
          </Button>
        </div>
      </section>

      {/* Impact Section - Horizontal Layout with Light Orange Background */}
      <section className="py-10 sm:py-12 bg-orange-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 text-center mb-8">Our Impact</h2>
          <div className={`flex ${isMobile ? 'flex-col gap-6' : 'flex-row justify-around items-center'}`}>
            {impactStats.map((stat, index) => (
              <div key={index} className="text-center px-6">
                <div className="text-4xl sm:text-5xl font-bold text-gray-900 mb-1">
                  {stat.number}
                </div>
                <p className="text-base sm:text-lg text-gray-700 font-medium">
                  {stat.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Refer & Earn Section */}
      <section className="py-16 sm:py-20 bg-gradient-to-br from-purple-50 to-pink-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Heading */}
          <div className="text-center mb-8">
            <h2 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-2">Refer & Earn</h2>
            <p className="text-lg text-gray-600">Invite friends and both of you earn bonus points!</p>
          </div>
          
          {/* Banner Image */}
          <div 
            className="mb-8 rounded-2xl overflow-hidden shadow-2xl cursor-pointer transition-transform hover:scale-[1.02]"
            onClick={() => handleNavigate("/refer-earn")}
          >
            <LazyImage
              src={homeSettings?.referEarnImageUrl || referBannerImage}
              alt="Refer your friend and earn bonus points"
              className="w-full h-auto object-cover"
            />
          </div>

          {/* Referral Link Card - Only shown to logged-in users */}
          {user ? (
            <div className="bg-white rounded-xl p-6 sm:p-8 shadow-lg max-w-2xl mx-auto">
              <h3 className="text-2xl font-bold text-gray-900 mb-4 text-center">Your Referral Link</h3>
              <div className="bg-gray-50 rounded-lg p-4 mb-4 border-2 border-dashed border-purple-300">
                <p className="text-lg font-mono text-purple-700 break-all text-center" data-testid="text-referral-link">
                  sportsapp.refer@{user?.username}
                </p>
              </div>
              <Button
                onClick={handleCopyReferralLink}
                className="w-full bg-purple-600 hover:bg-purple-700"
                size="lg"
                data-testid="button-copy-referral"
              >
                {copied ? (
                  <>
                    <Check className="w-5 h-5 mr-2" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5 mr-2" />
                    Copy Link
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="text-center">
              <Button
                onClick={() => handleNavigate("/signup")}
                size="lg"
                className="bg-purple-600 hover:bg-purple-700 text-white font-semibold py-4 px-12 rounded-lg shadow-lg"
                data-testid="button-signup-referral"
              >
                Sign Up to Get Your Referral Link
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* How to Earn Points Section */}
      <section className="py-8 sm:py-10 bg-gradient-to-br from-orange-50 to-amber-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-4">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-1">How to Earn Points?</h2>
            <p className="text-base text-gray-600 max-w-2xl mx-auto">
              Multiple ways to earn points and redeem them for amazing rewards!
            </p>
          </div>
          
          <div className="rounded-2xl overflow-hidden shadow-xl">
            <LazyImage
              src={homeSettings?.earnPointsImageUrl || earnPointsBanner}
              alt="How to Earn Points on SportsApp"
              className="w-full h-auto object-cover"
            />
          </div>
        </div>
      </section>

      {/* Special Offer Section */}
      <section className="py-8 sm:py-10 bg-gradient-to-br from-green-50 to-emerald-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Heading */}
          <div className="text-center mb-4">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-1">
              {homeSettings?.specialOfferHeading || "Special Offer"}
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              {homeSettings?.specialOfferSubheading || "Still unverified on SportsApp? We got you covered! Redeem your points for an Amazon voucher — no verification needed."}
            </p>
          </div>
          
          {/* Banner Image */}
          <div 
            className="rounded-2xl overflow-hidden shadow-2xl cursor-pointer transition-transform hover:scale-[1.02]"
            onClick={() => handleNavigate("/win-amazon-voucher")}
          >
            <LazyImage
              src={homeSettings?.specialOfferImageUrl || amazonOfferBanner}
              alt="Special Offer"
              className="w-full h-auto object-cover"
            />
          </div>
        </div>
      </section>

      {/* Shop Section */}
      <section className="py-16 sm:py-20 bg-gradient-to-br from-orange-50 to-amber-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Heading */}
          <div className="text-center mb-8">
            <h2 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-2">Shop at SportsApp</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Redeem your points for real sports gear! Get jerseys, equipment, and more from our exclusive shop.
            </p>
          </div>
          
          {/* Banner Image */}
          <div 
            className="mb-8 rounded-2xl overflow-hidden shadow-2xl cursor-pointer transition-transform hover:scale-[1.02]"
            onClick={() => handleNavigate("/shop")}
          >
            <img
              src={homeSettings?.shopImageUrl || shopBannerImage}
              alt="Redeem Points for Real Sports Gear"
              className="w-full h-auto object-cover"
            />
          </div>

          {/* CTA Button */}
          <div className="text-center">
            <Button
              onClick={() => handleNavigate("/shop")}
              size="lg"
              className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-semibold py-4 px-12 rounded-lg shadow-lg transform transition-all duration-200 hover:scale-105 hover:shadow-xl text-lg"
              data-testid="button-visit-shop"
            >
              <Gift className="w-5 h-5 mr-2" />
              Visit Shop
            </Button>
          </div>
        </div>
      </section>

      {/* Recent Winners Section */}
      <section className="py-16 sm:py-20 bg-orange-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">{t('home.recentWinners.title')}</h2>
          </div>
          
          <div className="overflow-hidden" ref={winnersCarouselRef}>
            <div className="flex">
              {displayWinners.map((winner) => (
                <div key={winner.id} className="flex-[0_0_100%] min-w-0 px-4">
                  <div className="text-center bg-white rounded-2xl p-8 shadow-lg max-w-sm mx-auto">
                    <div className="mb-4">
                      <img 
                        src={winner.profilePicture} 
                        alt={winner.username}
                        className="w-24 h-24 sm:w-32 sm:h-32 rounded-full mx-auto object-cover border-4 border-orange-200 shadow-md"
                      />
                    </div>
                    
                    <h3 className="text-xl font-bold text-gray-900 mb-3">
                      @{winner.username}
                    </h3>
                    
                    <div className="text-lg font-bold text-green-600 mb-2 flex items-center justify-center gap-2">
                      <Trophy className="w-5 h-5" />
                      Won
                    </div>
                    <div className="text-lg text-gray-700 font-semibold">
                      {winner.reward}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="flex justify-center gap-2 mt-6">
            {displayWinners.map((_, index) => (
              <button
                key={index}
                className={`w-3 h-3 rounded-full transition-all ${
                  index === currentWinnerIndex 
                    ? 'bg-orange-500 scale-110' 
                    : 'bg-gray-300 hover:bg-gray-400'
                }`}
                onClick={() => winnersCarouselApi?.scrollTo(index)}
                data-testid={`button-winner-dot-${index}`}
              />
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default memo(HomePage);
