import { Navbar } from "@/components/navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ArrowLeft, ShoppingBag, User, Phone, MapPin, Calendar, Loader2, CheckCircle, XCircle, Truck, Clock, Plus, Pencil, Trash2, Package } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import type { JerseyRedemption, User as UserType, ShopProduct } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

type RedemptionWithUser = JerseyRedemption & { user: UserType };

export default function ShopManagementPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ShopProduct | null>(null);
  const [productForm, setProductForm] = useState({
    name: "",
    description: "",
    points: 0,
    quantity: 999999,
    isPopular: false,
    isNew: false,
    isActive: true,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const { data: redemptions = [], isLoading } = useQuery<RedemptionWithUser[]>({
    queryKey: ['/api/admin/jersey-redemptions'],
    refetchInterval: 30000,
  });

  const { data: products = [], isLoading: productsLoading } = useQuery<ShopProduct[]>({
    queryKey: ['/api/admin/shop-products'],
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const response = await apiRequest('PUT', `/api/admin/jersey-redemptions/${id}/status`, { status });
      return response.json();
    },
    onSuccess: (_, variables) => {
      toast({
        title: "Status Updated",
        description: `Redemption has been ${variables.status}.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/jersey-redemptions'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update status.",
        variant: "destructive",
      });
    },
  });

  const createProductMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch('/api/admin/shop-products', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create product');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product Created", description: "The product has been added to the shop." });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/shop-products'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shop-products'] });
      resetForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateProductMutation = useMutation({
    mutationFn: async ({ id, formData }: { id: number; formData: FormData }) => {
      const response = await fetch(`/api/admin/shop-products/${id}`, {
        method: 'PUT',
        body: formData,
        credentials: 'include',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update product');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product Updated", description: "The product has been updated." });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/shop-products'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shop-products'] });
      resetForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest('DELETE', `/api/admin/shop-products/${id}`);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product Deleted", description: "The product has been removed from the shop." });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/shop-products'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shop-products'] });
      setDeleteConfirmId(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setShowProductDialog(false);
    setEditingProduct(null);
    setProductForm({ name: "", description: "", points: 0, quantity: 999999, isPopular: false, isNew: false, isActive: true });
    setImageFile(null);
  };

  const handleEditProduct = (product: ShopProduct) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      description: product.description || "",
      points: product.points,
      quantity: product.quantity,
      isPopular: product.isPopular,
      isNew: product.isNew,
      isActive: product.isActive,
    });
    setShowProductDialog(true);
  };

  const handleSubmitProduct = () => {
    if (!productForm.name.trim()) {
      toast({ title: "Name required", description: "Please enter a product name.", variant: "destructive" });
      return;
    }
    if (productForm.points <= 0) {
      toast({ title: "Invalid points", description: "Points must be greater than 0.", variant: "destructive" });
      return;
    }

    const formData = new FormData();
    formData.append('name', productForm.name);
    formData.append('description', productForm.description);
    formData.append('points', productForm.points.toString());
    formData.append('quantity', productForm.quantity.toString());
    formData.append('isPopular', productForm.isPopular.toString());
    formData.append('isNew', productForm.isNew.toString());
    formData.append('isActive', productForm.isActive.toString());
    if (imageFile) {
      formData.append('image', imageFile);
    }

    if (editingProduct) {
      updateProductMutation.mutate({ id: editingProduct.id, formData });
    } else {
      createProductMutation.mutate(formData);
    }
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case "approved":
        return <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300"><CheckCircle className="w-3 h-3 mr-1" />Approved</Badge>;
      case "rejected":
        return <Badge variant="outline" className="bg-red-100 text-red-800 border-red-300"><XCircle className="w-3 h-3 mr-1" />Rejected</Badge>;
      case "shipped":
        return <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-300"><Truck className="w-3 h-3 mr-1" />Shipped</Badge>;
      default:
        return <Badge variant="outline">{status || "Unknown"}</Badge>;
    }
  };

  const pendingCount = redemptions.filter(r => r.status === "pending").length;
  const approvedCount = redemptions.filter(r => r.status === "approved").length;
  const shippedCount = redemptions.filter(r => r.status === "shipped").length;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <main className="main-content max-w-7xl mx-auto pt-20 pb-6 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/admin")}
            className="mr-4"
            data-testid="button-back-to-admin"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Shop Management</h1>
            <p className="mt-1 text-gray-600">Manage products and redemption requests</p>
          </div>
        </div>

        <Tabs defaultValue="redemptions" className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="redemptions" data-testid="tab-redemptions">
              <ShoppingBag className="w-4 h-4 mr-2" />
              Redemptions
            </TabsTrigger>
            <TabsTrigger value="products" data-testid="tab-products">
              <Package className="w-4 h-4 mr-2" />
              Manage Items
            </TabsTrigger>
          </TabsList>

          <TabsContent value="redemptions">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <Card className="bg-yellow-50 border-yellow-200">
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-yellow-700">{pendingCount}</div>
                  <div className="text-sm text-yellow-600">Pending</div>
                </CardContent>
              </Card>
              <Card className="bg-green-50 border-green-200">
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-green-700">{approvedCount}</div>
                  <div className="text-sm text-green-600">Approved</div>
                </CardContent>
              </Card>
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-blue-700">{shippedCount}</div>
                  <div className="text-sm text-blue-600">Shipped</div>
                </CardContent>
              </Card>
            </div>

            <Card className="shadow-sm border border-gray-200 mb-6">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center text-lg">
                  <ShoppingBag className="h-5 w-5 mr-2 text-teal-600" />
                  Product Redemptions ({redemptions.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
                  </div>
                ) : redemptions.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <ShoppingBag className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No product redemptions yet</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Points</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Shipping Address</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {redemptions.map((redemption) => (
                          <tr key={redemption.id} className="hover:bg-gray-50" data-testid={`row-redemption-${redemption.id}`}>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <User className="h-4 w-4 text-gray-400 mr-2" />
                                <div>
                                  <span className="text-sm font-medium text-gray-900">{redemption.user.username}</span>
                                  <p className="text-xs text-gray-500">{redemption.user.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <span className="text-sm font-medium text-gray-900">
                                {redemption.productName || "Jersey (Legacy)"}
                              </span>
                              {redemption.productId && (
                                <p className="text-xs text-gray-500">ID: {redemption.productId}</p>
                              )}
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <span className="text-sm font-bold text-blue-600">
                                {redemption.pointsRedeemed.toLocaleString()} pts
                              </span>
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex items-start">
                                <MapPin className="h-4 w-4 text-gray-400 mr-2 mt-0.5" />
                                <span className="text-sm text-gray-600 max-w-xs truncate" title={redemption.shippingAddress}>
                                  {redemption.shippingAddress}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <Phone className="h-4 w-4 text-gray-400 mr-2" />
                                <span className="text-sm text-gray-600">{redemption.phoneNumber}</span>
                              </div>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              {getStatusBadge(redemption.status)}
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <Calendar className="h-4 w-4 text-gray-400 mr-2" />
                                <span className="text-sm text-gray-500">
                                  {format(new Date(redemption.createdAt), "MMM dd, yyyy")}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <div className="flex gap-2">
                                {redemption.status === "pending" && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-green-600 border-green-300 hover:bg-green-50"
                                      onClick={() => updateStatusMutation.mutate({ id: redemption.id, status: "approved" })}
                                      disabled={updateStatusMutation.isPending}
                                      data-testid={`button-approve-${redemption.id}`}
                                    >
                                      <CheckCircle className="h-4 w-4 mr-1" />
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-red-600 border-red-300 hover:bg-red-50"
                                      onClick={() => updateStatusMutation.mutate({ id: redemption.id, status: "rejected" })}
                                      disabled={updateStatusMutation.isPending}
                                      data-testid={`button-reject-${redemption.id}`}
                                    >
                                      <XCircle className="h-4 w-4 mr-1" />
                                      Reject
                                    </Button>
                                  </>
                                )}
                                {redemption.status === "approved" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-blue-600 border-blue-300 hover:bg-blue-50"
                                    onClick={() => updateStatusMutation.mutate({ id: redemption.id, status: "shipped" })}
                                    disabled={updateStatusMutation.isPending}
                                    data-testid={`button-ship-${redemption.id}`}
                                  >
                                    <Truck className="h-4 w-4 mr-1" />
                                    Mark Shipped
                                  </Button>
                                )}
                                {(redemption.status === "rejected" || redemption.status === "shipped") && (
                                  <span className="text-xs text-gray-400">No actions</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="products">
            <Card className="shadow-sm border border-gray-200">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="flex items-center text-lg">
                  <Package className="h-5 w-5 mr-2 text-blue-600" />
                  Shop Products ({products.length})
                </CardTitle>
                <Button
                  onClick={() => {
                    resetForm();
                    setShowProductDialog(true);
                  }}
                  className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
                  data-testid="button-add-product"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Product
                </Button>
              </CardHeader>
              <CardContent>
                {productsLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                  </div>
                ) : products.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <Package className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No products yet. Add your first product!</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Image</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Points</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tags</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {products.map((product) => (
                          <tr key={product.id} className="hover:bg-gray-50" data-testid={`row-product-${product.id}`}>
                            <td className="px-4 py-4 whitespace-nowrap">
                              {product.imageUrl ? (
                                <img src={product.imageUrl} alt={product.name} className="w-12 h-12 object-contain rounded-lg bg-gray-100" />
                              ) : (
                                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                                  <Package className="w-6 h-6 text-gray-400" />
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-4">
                              <div className="text-sm font-medium text-gray-900">{product.name}</div>
                              {product.description && (
                                <div className="text-xs text-gray-500 truncate max-w-xs">{product.description}</div>
                              )}
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <span className="text-sm font-bold text-blue-600">{product.points.toLocaleString()} pts</span>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <div className="flex gap-1">
                                {product.isPopular && (
                                  <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-300 text-xs">Popular</Badge>
                                )}
                                {product.isNew && (
                                  <Badge variant="outline" className="bg-green-100 text-green-700 border-green-300 text-xs">New</Badge>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <Badge variant={product.isActive ? "default" : "secondary"}>
                                {product.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleEditProduct(product)}
                                  data-testid={`button-edit-product-${product.id}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-red-600 border-red-300 hover:bg-red-50"
                                  onClick={() => setDeleteConfirmId(product.id)}
                                  data-testid={`button-delete-product-${product.id}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={showProductDialog} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Edit Product" : "Add New Product"}</DialogTitle>
            <DialogDescription>
              {editingProduct ? "Update the product details below." : "Fill in the details to add a new product to the shop."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Product Name *</Label>
              <Input
                id="name"
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                placeholder="Enter product name"
                data-testid="input-product-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                placeholder="Enter product description"
                rows={3}
                data-testid="input-product-description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="points">Points *</Label>
              <Input
                id="points"
                type="number"
                value={productForm.points}
                onChange={(e) => setProductForm({ ...productForm, points: parseInt(e.target.value) || 0 })}
                min={1}
                data-testid="input-product-points"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="image">Product Image</Label>
              <Input
                id="image"
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                data-testid="input-product-image"
              />
              {editingProduct?.imageUrl && !imageFile && (
                <p className="text-xs text-gray-500">Current image will be kept if no new image is uploaded.</p>
              )}
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Switch
                  id="isPopular"
                  checked={productForm.isPopular}
                  onCheckedChange={(checked) => setProductForm({ ...productForm, isPopular: checked })}
                  data-testid="switch-product-popular"
                />
                <Label htmlFor="isPopular">Popular</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="isNew"
                  checked={productForm.isNew}
                  onCheckedChange={(checked) => setProductForm({ ...productForm, isNew: checked })}
                  data-testid="switch-product-new"
                />
                <Label htmlFor="isNew">New</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  checked={productForm.isActive}
                  onCheckedChange={(checked) => setProductForm({ ...productForm, isActive: checked })}
                  data-testid="switch-product-active"
                />
                <Label htmlFor="isActive">Active</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetForm} data-testid="button-cancel-product">
              Cancel
            </Button>
            <Button
              onClick={handleSubmitProduct}
              disabled={createProductMutation.isPending || updateProductMutation.isPending}
              className="bg-gradient-to-r from-blue-500 to-indigo-600"
              data-testid="button-submit-product"
            >
              {(createProductMutation.isPending || updateProductMutation.isPending) ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</>
              ) : (
                editingProduct ? "Update Product" : "Add Product"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteConfirmId !== null} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Product</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this product? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)} data-testid="button-cancel-delete">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirmId && deleteProductMutation.mutate(deleteConfirmId)}
              disabled={deleteProductMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteProductMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
