import { useCallback, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import type { CarouselBanner } from '@shared/schema';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PostcardCarousel } from '@/components/postcard-carousel';

const ANIMATION_VARIANTS = {
  fadeInUp: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 }
  },
  fadeInDown: {
    initial: { opacity: 0, y: -30 },
    animate: { opacity: 1, y: 0 }
  },
  scaleIn: {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 }
  }
};

export default function LandingPage(): React.JSX.Element {
  const [, setLocation] = useLocation();

  const handleSignupClick = useCallback(() => setLocation('/signup'), [setLocation]);
  const handleLoginClick = useCallback(() => setLocation('/login'), [setLocation]);

  // Fetch carousel banners from admin
  const { data: carouselBanners = [] } = useQuery<CarouselBanner[]>({
    queryKey: ['/api/carousel-banners'],
    queryFn: async () => {
      const response = await fetch('/api/carousel-banners');
      if (!response.ok) throw new Error('Failed to fetch carousel banners');
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  // Carousel setup with autoplay
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, [
    Autoplay({ delay: 4000, stopOnInteraction: false })
  ]);
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;
    
    const onSelect = () => {
      setCurrentSlide(emblaApi.selectedScrollSnap());
    };
    
    emblaApi.on('select', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  return (
    <div className="landing-page min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-green-800 relative overflow-hidden">
      {/* Background Overlay */}
      <div className="absolute inset-0 bg-black bg-opacity-20"></div>
      
      {/* Main Container */}
      <div className="relative z-20 min-h-screen flex flex-col">
        {/* Header */}
        <header className="flex-shrink-0 pt-28 pb-12 text-center">
          <motion.h1 
            {...ANIMATION_VARIANTS.fadeInDown}
            transition={{ duration: 0.8 }}
            className="text-4xl md:text-6xl font-bold text-white mb-3 font-inter"
          >
            <span className="text-white">SPORTS</span>
            <span className="text-yellow-300">APP</span>
          </motion.h1>
          <motion.p 
            {...ANIMATION_VARIANTS.fadeInUp}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-lg md:text-xl text-blue-100 font-medium mb-3"
          >
            The Ultimate Sports Community
          </motion.p>
          <motion.div 
            {...ANIMATION_VARIANTS.fadeInUp}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="text-base md:text-lg font-bold tracking-wide flex items-center justify-center gap-2 relative"
          >
            <span className="absolute -left-6 text-yellow-300 animate-pulse">✨</span>
            <span className="absolute -right-6 text-yellow-300 animate-pulse delay-500">✨</span>
            <span className="bg-gradient-to-r from-yellow-400 via-yellow-300 to-yellow-500 bg-clip-text text-transparent drop-shadow-lg">
              Earn money for likes
            </span>
          </motion.div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex items-center justify-center px-2 md:px-4 pb-2 -mt-16">
          <div className="w-full max-w-5xl">
            <motion.div
              {...ANIMATION_VARIANTS.scaleIn}
              transition={{ duration: 0.8, delay: 0.5 }}
            >
              {/* Admin-controlled carousel or fallback to default */}
              {carouselBanners.length > 0 ? (
                <div className="relative w-full max-w-4xl mx-auto px-4">
                  <div className="overflow-hidden rounded-2xl shadow-2xl" ref={emblaRef}>
                    <div className="flex">
                      {carouselBanners.map((banner) => (
                        <div key={banner.id} className="flex-[0_0_100%] min-w-0">
                          <div className="relative">
                            <img 
                              src={banner.imageUrl} 
                              alt={banner.description || 'Banner'} 
                              className="w-full h-auto rounded-t-2xl"
                            />
                            {banner.description && (
                              <div className="bg-white/95 backdrop-blur-sm py-4 px-6 rounded-b-2xl">
                                <p className="text-gray-700 text-sm md:text-base text-center">{banner.description}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {carouselBanners.length > 1 && (
                    <>
                      <button
                        onClick={scrollPrev}
                        className="absolute left-0 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 backdrop-blur-sm p-2 rounded-full shadow-lg transition-all z-10"
                        aria-label="Previous slide"
                      >
                        <ChevronLeft className="h-6 w-6 text-white" />
                      </button>
                      <button
                        onClick={scrollNext}
                        className="absolute right-0 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 backdrop-blur-sm p-2 rounded-full shadow-lg transition-all z-10"
                        aria-label="Next slide"
                      >
                        <ChevronRight className="h-6 w-6 text-white" />
                      </button>
                      
                      <div className="flex justify-center mt-4 gap-2">
                        {carouselBanners.map((_, index) => (
                          <button
                            key={index}
                            onClick={() => emblaApi?.scrollTo(index)}
                            className={`h-2 rounded-full transition-all ${
                              index === currentSlide 
                                ? 'bg-yellow-400 w-8' 
                                : 'bg-white/40 hover:bg-white/60 w-2'
                            }`}
                            aria-label={`Go to slide ${index + 1}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <PostcardCarousel />
              )}
            </motion.div>

            {/* CTA Section */}
            <section className="text-center mb-4 mt-6">
              <motion.div
                {...ANIMATION_VARIANTS.fadeInUp}
                transition={{ duration: 0.8, delay: 0.8 }}
                className="flex flex-row items-center justify-center gap-4"
              >
                <Button
                  onClick={handleSignupClick}
                  size="lg"
                  className="bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 text-white font-normal py-3 px-6 text-base rounded-lg shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-200 min-h-[48px] min-w-[140px]"
                  data-testid="button-signup-landing"
                >
                  Sign Up
                </Button>
                <Button
                  onClick={handleLoginClick}
                  size="lg"
                  className="bg-white/10 hover:bg-white/20 text-white font-normal py-3 px-6 text-base rounded-lg shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-200 min-h-[48px] min-w-[100px] border border-white/30"
                  data-testid="button-login-landing"
                >
                  Login
                </Button>
              </motion.div>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 1.0 }}
                className="text-white/70 text-sm mt-3"
              >
                Join thousands of athletes and sports fans today
              </motion.p>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
