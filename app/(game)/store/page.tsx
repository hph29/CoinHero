"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ShoppingBag, Diamond, Ticket } from "lucide-react";
import type { Reward } from "@/lib/types";

// Available rewards in the store
const AVAILABLE_REWARDS: Reward[] = [
  {
    id: "dining_outside",
    name: "Dining Outside",
    description: "Enjoy a delicious meal at your favorite restaurant! This coupon can be redeemed for a dining experience.",
    cost: 100,
    coupon_id: "dining_outside_coupon",
    icon: "ticket",
  },
];

export default function StorePage() {
  const [goldBars, setGoldBars] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const { toast } = useToast();
  const supabase = createClient();

  useEffect(() => {
    loadGoldBars();
  }, []);

  const loadGoldBars = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to view the store",
          variant: "destructive",
        });
        return;
      }

      // Get gold bar count from inventory
      const { data, error } = await supabase
        .from("inventory")
        .select("qty")
        .eq("user_id", user.id)
        .eq("gift_id", "gold_bar")
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        throw error;
      }

      setGoldBars(data?.qty || 0);
    } catch (error: any) {
      console.error("Error loading gold bars:", error);
      toast({
        title: "Error",
        description: "Failed to load your gold bars",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const purchaseReward = async (reward: Reward) => {
    if (goldBars < reward.cost) {
      toast({
        title: "Insufficient gold bars",
        description: `You need ${reward.cost} gold bars to purchase this reward. You have ${goldBars}.`,
        variant: "destructive",
      });
      return;
    }

    setPurchasing(reward.id);

    try {
      const { error } = await supabase.rpc("redeem_reward", {
        p_reward_id: reward.id,
        p_cost: reward.cost,
      });

      if (error) throw error;

      toast({
        title: "Purchase successful! 🎉",
        description: `You've redeemed ${reward.name}! Check your inventory to use it.`,
      });

      // Reload gold bars
      await loadGoldBars();
    } catch (error: any) {
      console.error("Error purchasing reward:", error);
      toast({
        title: "Purchase failed",
        description: error.message || "Failed to purchase reward",
        variant: "destructive",
      });
    } finally {
      setPurchasing(null);
    }
  };

  const getRewardIcon = (iconName?: string) => {
    switch (iconName) {
      case "ticket":
        return <Ticket className="h-12 w-12 text-purple-500" />;
      default:
        return <ShoppingBag className="h-12 w-12 text-primary" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <ShoppingBag className="h-12 w-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Loading store...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">Reward Store</h1>
        <p className="text-muted-foreground">Redeem your gold bars for amazing rewards!</p>
      </div>

      {/* Available Rewards */}
      <div>
        <h2 className="text-2xl font-semibold mb-4">Available Rewards</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {AVAILABLE_REWARDS.map((reward) => {
            const canAfford = goldBars >= reward.cost;
            const isPurchasing = purchasing === reward.id;

            return (
              <Card key={reward.id} className={!canAfford ? "opacity-60" : ""}>
                <CardHeader>
                  <div className="flex items-center justify-center mb-4">
                    {getRewardIcon(reward.icon)}
                  </div>
                  <CardTitle className="text-center">{reward.name}</CardTitle>
                  <CardDescription className="text-center">
                    {reward.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-center gap-2">
                    <Diamond className="h-5 w-5 text-yellow-500" />
                    <span className="text-xl font-bold">{reward.cost}</span>
                    <span className="text-muted-foreground">Gold Bars</span>
                  </div>
                  <Button
                    className="w-full"
                    onClick={() => purchaseReward(reward)}
                    disabled={!canAfford || isPurchasing}
                  >
                    {isPurchasing ? "Purchasing..." : canAfford ? "Redeem" : "Insufficient Gold Bars"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

