import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ShoppingBag, CheckCircle, Sparkles, Star, TrendingUp, Loader2, Zap } from "lucide-react";
import { memo, useCallback, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LazyImage } from "@/components/lazy-image";
import { motion } from "framer-motion";
import type { ShopProduct } from "@shared/schema";

interface Product {
  id: number;
  name: string;
  points: number;
  imageUrl: string | null;
  description: string | null;
  isPopular: boolean;
  isNew: boolean;
  quantity: number;
}

const ProductCard = memo(({ product, userPoints, onRedeem, index }: { 
  product: Product; 
  userPoints: number; 
  onRedeem: (product: Product) => void;
  index: number;
}) => {
  const canRedeem = userPoints >= product.points;
  const pointsNeeded = product.points - userPoints;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
    >
      <Card 
        className={`group overflow-hidden bg-white border-0 shadow-md hover:shadow-xl transition-all duration-300 rounded-2xl ${
          !canRedeem ? 'opacity-75' : ''
        }`}
        data-testid={`card-product-${product.id}`}
      >
        <div className="relative bg-gradient-to-br from-gray-50 to-gray-100 p-4">
          {product.isPopular && (
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3, type: "spring" }}
              className="absolute top-2 left-2 z-10"
            >
              <span className="inline-flex items-center gap-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold px-2 py-1 rounded-full shadow-lg">
                <Star className="w-3 h-3 fill-current" />
                Popular
              </span>
            </motion.div>
          )}
          {product.isNew && (
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3, type: "spring" }}
              className="absolute top-2 right-2 z-10"
            >
              <span className="inline-flex items-center gap-1 bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xs font-semibold px-2 py-1 rounded-full shadow-lg">
                <Zap className="w-3 h-3 fill-current" />
                New
              </span>
            </motion.div>
          )}
          
          <motion.div
            whileHover={{ scale: 1.05 }}
            transition={{ duration: 0.3 }}
            className="relative"
          >
            {product.imageUrl ? (
              <LazyImage
                src={product.imageUrl}
                alt={product.name}
                className="w-full h-32 sm:h-40 object-contain drop-shadow-sm"
              />
            ) : (
              <div className="w-full h-32 sm:h-40 flex items-center justify-center bg-gray-200 rounded-lg">
                <ShoppingBag className="w-12 h-12 text-gray-400" />
              </div>
            )}
          </motion.div>
        </div>
        
        <CardContent className="p-4 space-y-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-gray-900 line-clamp-1 group-hover:text-orange-600 transition-colors">
              {product.name}
            </h3>
            {product.description && (
              <p className="text-xs text-gray-500 mt-1 line-clamp-1">{product.description}</p>
            )}
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <Sparkles className="w-4 h-4 text-orange-500" />
              <span className="text-lg sm:text-xl font-bold bg-gradient-to-r from-orange-500 to-orange-600 bg-clip-text text-transparent">
                {product.points.toLocaleString()}
              </span>
              <span className="text-xs text-gray-400 font-medium">pts</span>
            </div>
          </div>
          
          {canRedeem ? (
            <motion.div whileTap={{ scale: 0.98 }}>
              <Button
                onClick={() => onRedeem(product)}
                className="w-full bg-gradient-to-r from-orange-500 via-orange-600 to-orange-700 hover:from-orange-600 hover:via-orange-700 hover:to-orange-800 text-white font-semibold py-2.5 rounded-xl shadow-lg shadow-orange-500/25 transition-all duration-300 hover:shadow-orange-500/40 text-sm"
                size="sm"
                data-testid={`button-redeem-${product.id}`}
              >
                <CheckCircle className="w-4 h-4 mr-1.5" />
                Redeem Now
              </Button>
            </motion.div>
          ) : (
            <div className="space-y-2">
              <Button
                disabled
                className="w-full bg-gray-200 text-gray-400 cursor-not-allowed font-medium py-2.5 rounded-xl text-sm border-0"
                size="sm"
                data-testid={`button-redeem-${product.id}-disabled`}
              >
                Redeem Now
              </Button>
              <div className="flex items-center justify-center gap-1 text-xs text-orange-600 font-medium">
                <TrendingUp className="w-3 h-3" />
                <span>{pointsNeeded.toLocaleString()} more pts needed</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
});

function ShopPage() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [showRedeemDialog, setShowRedeemDialog] = useState(false);
  const [shippingAddress, setShippingAddress] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [redeemQuantity, setRedeemQuantity] = useState(1);

  const { data: products = [], isLoading: productsLoading } = useQuery<Product[]>({
    queryKey: ['/api/shop-products'],
  });

  const sortedProducts = [...products].sort((a, b) => a.points - b.points);

  const { data: userProfile } = useQuery<{ points?: number }>({
    queryKey: ['/api/users', user?.id, 'profile'],
    enabled: !!user?.id,
  });

  const userPoints = userProfile?.points ?? 0;

  const redeemMutation = useMutation({
    mutationFn: async (data: { productId: number; productName: string; points: number; quantity: number; shippingAddress: string; phoneNumber: string; email: string }) => {
      const response = await apiRequest('POST', '/api/shop/redeem-product', {
        userId: user?.id,
        productId: data.productId.toString(),
        productName: data.productName,
        points: data.points,
        quantity: data.quantity,
        shippingAddress: data.shippingAddress,
        phoneNumber: data.phoneNumber,
        email: data.email,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Redemption Submitted!",
        description: `Your ${selectedProduct?.name} (x${redeemQuantity}) redemption request has been submitted for review.`,
      });
      setShowRedeemDialog(false);
      setShippingAddress("");
      setPhoneNumber("");
      setEmail("");
      setSelectedProduct(null);
      setRedeemQuantity(1);
      queryClient.invalidateQueries({ queryKey: ['/api/users', user?.id, 'profile'] });
    },
    onError: (error: any) => {
      toast({
        title: "Redemption Failed",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleRedeemClick = useCallback((product: Product) => {
    if (userPoints >= product.points) {
      setSelectedProduct(product);
      setRedeemQuantity(1);
      setShowRedeemDialog(true);
    }
  }, [userPoints]);

  const totalPoints = selectedProduct ? selectedProduct.points * redeemQuantity : 0;
  const maxQuantity = selectedProduct ? Math.floor(userPoints / selectedProduct.points) : 1;

  const handleSubmitRedemption = () => {
    if (!selectedProduct) return;
    if (redeemQuantity < 1) {
      toast({
        title: "Invalid Quantity",
        description: "Please select at least 1 item.",
        variant: "destructive",
      });
      return;
    }
    if (totalPoints > userPoints) {
      toast({
        title: "Insufficient Points",
        description: `You need ${totalPoints.toLocaleString()} points but only have ${userPoints.toLocaleString()}.`,
        variant: "destructive",
      });
      return;
    }
    if (!shippingAddress.trim()) {
      toast({
        title: "Address Required",
        description: "Please enter your shipping address.",
        variant: "destructive",
      });
      return;
    }
    if (!phoneNumber.trim() || phoneNumber.length < 10) {
      toast({
        title: "Phone Number Required",
        description: "Please enter a valid phone number.",
        variant: "destructive",
      });
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      toast({
        title: "Email Required",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }
    redeemMutation.mutate({
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      points: totalPoints,
      quantity: redeemQuantity,
      shippingAddress,
      phoneNumber,
      email,
    });
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 via-white to-gray-50 flex flex-col">
      <Navbar />
      
      <motion.section 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden bg-gradient-to-br from-orange-500 via-orange-600 to-orange-700 py-6 sm:py-8 mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center">
              <div className="p-2.5 bg-white/10 backdrop-blur-sm rounded-xl mr-3">
                <ShoppingBag className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  SportsApp Shop
                </h1>
                <p className="text-sm text-white/70 mt-0.5">
                  Turn achievements into rewards
                </p>
              </div>
            </div>
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="inline-flex items-center bg-white/15 backdrop-blur-md rounded-xl px-5 py-2.5 border border-white/20"
            >
              <Sparkles className="w-5 h-5 text-yellow-300 mr-2" />
              <span className="text-white/70 text-sm mr-2">Balance:</span>
              <span className="text-xl font-bold text-white">{userPoints.toLocaleString()}</span>
              <span className="text-white/60 text-sm ml-1">pts</span>
            </motion.div>
          </div>
        </div>
      </motion.section>

      <section className="py-10 sm:py-14 flex-1">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="text-center mb-10"
          >
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
              Available Products
            </h2>
            <p className="text-gray-500">{products.length} products • Sorted by points</p>
          </motion.div>
          
          {productsLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <ShoppingBag className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>No products available yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {sortedProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  userPoints={userPoints}
                  onRedeem={handleRedeemClick}
                  index={index}
                />
              ))}
            </div>
          )}

          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="mt-16 text-center bg-gradient-to-br from-orange-50 to-amber-50 rounded-3xl p-8 border border-orange-100"
          >
            <h3 className="text-xl font-bold text-gray-900 mb-3">Need more points?</h3>
            <p className="text-gray-600 mb-6 max-w-xl mx-auto">
              Earn points by posting content, completing drills, referring friends, and engaging with the community!
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button
                  onClick={() => setLocation("/drills")}
                  variant="outline"
                  className="border-2 border-orange-500 text-orange-600 hover:bg-orange-50 rounded-xl px-6"
                  data-testid="button-go-to-drills"
                >
                  Complete Drills
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button
                  onClick={() => setLocation("/refer-earn")}
                  variant="outline"
                  className="border-2 border-orange-500 text-orange-600 hover:bg-orange-50 rounded-xl px-6"
                  data-testid="button-go-to-refer"
                >
                  Refer Friends
                </Button>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      <Dialog open={showRedeemDialog} onOpenChange={(open) => {
        setShowRedeemDialog(open);
        if (!open) setRedeemQuantity(1);
      }}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">Redeem {selectedProduct?.name}</DialogTitle>
            <DialogDescription>
              Select quantity and enter shipping details.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="quantity" className="text-sm font-medium">Quantity</Label>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg w-10 h-10"
                  onClick={() => setRedeemQuantity(Math.max(1, redeemQuantity - 1))}
                  disabled={redeemQuantity <= 1}
                  data-testid="button-quantity-minus"
                >
                  -
                </Button>
                <Input
                  id="quantity"
                  type="number"
                  min={1}
                  max={maxQuantity}
                  value={redeemQuantity}
                  onChange={(e) => setRedeemQuantity(Math.max(1, Math.min(maxQuantity, parseInt(e.target.value) || 1)))}
                  className="rounded-xl w-20 text-center"
                  data-testid="input-quantity"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg w-10 h-10"
                  onClick={() => setRedeemQuantity(Math.min(maxQuantity, redeemQuantity + 1))}
                  disabled={redeemQuantity >= maxQuantity}
                  data-testid="button-quantity-plus"
                >
                  +
                </Button>
                <span className="text-sm text-gray-500">(max: {maxQuantity})</span>
              </div>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-orange-800">Total Points:</span>
                <span className="text-lg font-bold text-orange-600">{totalPoints.toLocaleString()} pts</span>
              </div>
              <div className="text-xs text-orange-600 mt-1">
                {selectedProduct?.points.toLocaleString()} pts × {redeemQuantity} = {totalPoints.toLocaleString()} pts
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="address" className="text-sm font-medium">Shipping Address</Label>
              <Input
                id="address"
                placeholder="Enter your complete shipping address"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                className="rounded-xl"
                data-testid="input-shipping-address"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className="text-sm font-medium">Phone Number</Label>
              <Input
                id="phone"
                placeholder="Enter your phone number"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="rounded-xl"
                data-testid="input-phone-number"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl"
                data-testid="input-email"
              />
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-sm text-amber-800">
                <strong>Note:</strong> Please provide correct details. Our team will reach out to you once your request is reviewed and approved.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setShowRedeemDialog(false)}
              className="rounded-xl"
              data-testid="button-cancel-redemption"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitRedemption}
              disabled={redeemMutation.isPending}
              className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-lg"
              data-testid="button-confirm-redemption"
            >
              {redeemMutation.isPending ? "Submitting..." : "Confirm Redemption"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}

export default memo(ShopPage);
