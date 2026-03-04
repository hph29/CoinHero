"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Package, Gift, Diamond, Ticket, Coins, ArrowRightLeft } from "lucide-react";
import type { Inventory } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

const getGiftIcon = (giftId: string) => {
  switch (giftId) {
    case 'gold_bar':
      return <Diamond className="h-8 w-8 text-yellow-500" />;
    case 'dining_outside_coupon':
      return <Ticket className="h-8 w-8 text-purple-500" />;
    default:
      return <Gift className="h-8 w-8 text-primary" />;
  }
};

const getGiftName = (giftId: string) => {
  switch (giftId) {
    case 'gold_bar':
      return 'Gold Bar';
    case 'dining_outside_coupon':
      return 'Dining Outside Coupon';
    case 'coin_bag':
      return 'Coin Bag';
    case 'gem_pouch':
      return 'Gem Pouch';
    case 'treasure_chest':
      return 'Treasure Chest';
    default:
      return giftId.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }
};

const isCoupon = (giftId: string) => {
  return giftId.endsWith('_coupon');
};

export default function InventoryPage() {
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingCoupon, setUsingCoupon] = useState<string | null>(null);
  const [exchangeDialogOpen, setExchangeDialogOpen] = useState(false);
  const [exchangeQty, setExchangeQty] = useState(1);
  const [userCoins, setUserCoins] = useState(0);
  const [exchanging, setExchanging] = useState(false);
  const { toast } = useToast();
  const supabase = createClient();

  useEffect(() => {
    loadInventory();
    loadUserCoins();
  }, []);

  const loadInventory = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Load inventory
      const { data: inventoryData, error: inventoryError } = await supabase
        .from("inventory")
        .select("*")
        .eq("user_id", user.id);

      if (inventoryError) throw inventoryError;
      setInventory(inventoryData || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadUserCoins = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("user_state")
        .select("coins")
        .eq("user_id", user.id)
        .single();

      if (error) throw error;
      setUserCoins(data?.coins || 0);
    } catch (error: any) {
      console.error("Error loading coins:", error);
    }
  };

  const handleExchange = async () => {
    const cost = exchangeQty * 1000;
    if (userCoins < cost) {
      toast({
        title: "Not enough coins",
        description: `You need ${formatNumber(cost)} coins to exchange for ${exchangeQty} gold bar${exchangeQty > 1 ? 's' : ''}.`,
        variant: "destructive",
      });
      return;
    }

    setExchanging(true);

    try {
      const { data, error } = await supabase.rpc("exchange_coins_for_gold_bars", {
        p_qty: exchangeQty,
      });

      if (error) throw error;

      toast({
        title: "Exchange successful! 🎉",
        description: `You exchanged ${formatNumber(cost)} coins for ${exchangeQty} gold bar${exchangeQty > 1 ? 's' : ''}!`,
      });

      setExchangeDialogOpen(false);
      setExchangeQty(1);

      // Reload inventory and coins
      await loadInventory();
      await loadUserCoins();
    } catch (error: any) {
      console.error("Error exchanging:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to exchange coins",
        variant: "destructive",
      });
    } finally {
      setExchanging(false);
    }
  };

  const useCoupon = async (couponId: string) => {
    setUsingCoupon(couponId);

    try {
      const { error } = await supabase.rpc("use_coupon", {
        p_coupon_id: couponId,
      });

      if (error) throw error;

      toast({
        title: "Coupon used! ✅",
        description: `You've successfully redeemed your ${getGiftName(couponId)}!`,
      });

      // Reload inventory
      await loadInventory();
    } catch (error: any) {
      console.error("Error using coupon:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to use coupon",
        variant: "destructive",
      });
    } finally {
      setUsingCoupon(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Package className="h-12 w-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Loading inventory...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">Inventory</h1>
        <p className="text-muted-foreground">Your items and gift history</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Currencies Section */}
        <Card className="col-span-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-yellow-500" />
              Currencies
            </CardTitle>
            <CardDescription>Your currencies and exchange options</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* Always show Gold Bar */}
              <Card>
                <CardContent className="pt-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      {getGiftIcon('gold_bar')}
                      <div>
                        <p className="font-semibold">
                          {getGiftName('gold_bar')}
                        </p>
                        <Badge variant="secondary">
                          x{inventory.find(item => item.gift_id === 'gold_bar')?.qty || 0}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => setExchangeDialogOpen(true)}
                  >
                    <ArrowRightLeft className="h-4 w-4 mr-2" />
                    Exchange Coins
                  </Button>
                </CardContent>
              </Card>

              {/* Show other currencies (if any) */}
              {inventory.filter(item => !isCoupon(item.gift_id) && item.gift_id !== 'gold_bar').map((item) => (
                <Card key={item.gift_id}>
                  <CardContent className="pt-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        {getGiftIcon(item.gift_id)}
                        <div>
                          <p className="font-semibold">
                            {getGiftName(item.gift_id)}
                          </p>
                          <Badge variant="secondary">x{item.qty}</Badge>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Coupons Section */}
        <Card className="col-span-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-purple-500" />
              Coupons
            </CardTitle>
            <CardDescription>Redeemable rewards and vouchers</CardDescription>
          </CardHeader>
          <CardContent>
            {inventory.filter(item => isCoupon(item.gift_id)).length === 0 ? (
              <div className="text-center py-8">
                <Ticket className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No coupons available</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Purchase coupons from the Store using gold bars
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {inventory.filter(item => isCoupon(item.gift_id)).map((item) => (
                  <Card key={item.gift_id}>
                    <CardContent className="pt-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          {getGiftIcon(item.gift_id)}
                          <div>
                            <p className="font-semibold">
                              {getGiftName(item.gift_id)}
                            </p>
                            <Badge variant="secondary">x{item.qty}</Badge>
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => useCoupon(item.gift_id)}
                        disabled={usingCoupon === item.gift_id}
                      >
                        {usingCoupon === item.gift_id ? "Using..." : "Use Coupon"}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>


      </div>

      {/* Exchange Dialog */}
      <Dialog open={exchangeDialogOpen} onOpenChange={setExchangeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Exchange Coins for Gold Bars 💰</DialogTitle>
            <DialogDescription>
              Convert your coins into gold bars (1000 coins = 1 gold bar)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg bg-muted p-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Your coins:</span>
                <span className="font-semibold flex items-center gap-1">
                  <Coins className="h-4 w-4 text-yellow-500" />
                  {formatNumber(userCoins)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Max gold bars:</span>
                <span className="font-semibold">{Math.floor(userCoins / 1000)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="exchangeQty">Number of Gold Bars</Label>
              <Input
                id="exchangeQty"
                type="number"
                min="1"
                max={Math.floor(userCoins / 1000)}
                value={exchangeQty}
                onChange={(e) => setExchangeQty(Math.max(1, parseInt(e.target.value) || 1))}
              />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Exchange rate:</span>
                <span className="font-medium">1000 coins = 1 gold bar</span>
              </div>
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>Total cost:</span>
                <span className="text-yellow-600 dark:text-yellow-500">
                  {formatNumber(exchangeQty * 1000)} coins
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={handleExchange}
              disabled={exchanging || userCoins < exchangeQty * 1000}
            >
              {exchanging ? "Exchanging..." : `Exchange for ${exchangeQty} Gold Bar${exchangeQty > 1 ? 's' : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

