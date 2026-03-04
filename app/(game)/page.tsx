"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { formatNumber, calculatePotentialEarnings, formatTimeAgo } from "@/lib/utils";
import { Coins, TrendingUp, Clock, Zap, CheckCircle2, Target, Sparkles } from "lucide-react";
import type { UserState, Profile, IncentiveStatus, IncentiveType } from "@/lib/types";
import { DAILY_INCENTIVES, formatCoinRate } from "@/lib/incentives";

export default function GameDashboard() {
  const [userState, setUserState] = useState<UserState | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [currentCoins, setCurrentCoins] = useState(0);
  const [potentialEarnings, setPotentialEarnings] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [incentiveStatus, setIncentiveStatus] = useState<IncentiveStatus | null>(null);
  const [togglingIncentive, setTogglingIncentive] = useState<IncentiveType | null>(null);
  const { toast } = useToast();
  const supabase = createClient();

  useEffect(() => {
    loadUserData();
    loadIncentiveStatus();
  }, []);

  useEffect(() => {
    if (!userState) return;

    // Update potential earnings every second
    const interval = setInterval(() => {
      const earnings = calculatePotentialEarnings(
        userState.last_claim_at,
        userState.coin_rate_per_sec
      );
      setPotentialEarnings(earnings);
      setCurrentCoins(userState.coins + earnings);
    }, 1000);

    return () => clearInterval(interval);
  }, [userState]);

  const loadUserData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Load user state
      const { data: stateData, error: stateError } = await supabase
        .from("user_state")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (stateError) throw stateError;

      // Load profile
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      setUserState(stateData);
      setProfile(profileData);
      setCurrentCoins(stateData.coins);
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

  const loadIncentiveStatus = async () => {
    try {
      const { data, error } = await supabase.rpc("get_today_incentives");

      if (error) throw error;

      setIncentiveStatus(data as IncentiveStatus);
    } catch (error: any) {
      console.error("Error loading incentive status:", error);
      // Don't show error toast for incentives, just log it
    }
  };

  const toggleIncentive = async (incentiveType: IncentiveType, isCompleted: boolean) => {
    setTogglingIncentive(incentiveType);

    try {
      const rpcFunction = isCompleted ? "unmark_incentive_complete" : "mark_incentive_complete";
      const { data, error } = await supabase.rpc(rpcFunction, {
        p_incentive_type: incentiveType,
      });

      if (error) throw error;

      toast({
        title: isCompleted ? "Incentive unmarked" : "Great job! 🎉",
        description: isCompleted
          ? "Incentive removed from today's list"
          : `Tomorrow's rate will be ${data.next_day_rate} coins/sec`,
      });

      // Reload incentive status
      await loadIncentiveStatus();
    } catch (error: any) {
      console.error("Error toggling incentive:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update incentive",
        variant: "destructive",
      });
    } finally {
      setTogglingIncentive(null);
    }
  };

  const handleClaimCoins = async () => {
    setClaiming(true);
    try {
      const { data, error } = await supabase.rpc("claim_coins");

      if (error) throw error;

      if (data && data.length > 0) {
        const result = data[0];

        toast({
          title: "Coins Claimed!",
          description: `You earned ${formatNumber(result.earned)} coins!`,
        });

        // Update local state
        setUserState((prev) =>
          prev
            ? {
              ...prev,
              coins: result.new_balance,
              last_claim_at: result.claimed_at,
            }
            : null
        );
        setCurrentCoins(result.new_balance);
        setPotentialEarnings(0);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setClaiming(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Coins className="h-12 w-12 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading your empire...</p>
        </div>
      </div>
    );
  }

  if (!userState || !profile) {
    return (
      <div className="text-center">
        <p className="text-destructive">Failed to load game data</p>
      </div>
    );
  }

  const progressPercentage = Math.min(
    (potentialEarnings / (userState.coin_rate_per_sec * 60)) * 100,
    100
  );

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">
          Welcome back, {profile.display_name || "Hero"}!
        </h1>
        <p className="text-muted-foreground">Your coin empire awaits</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Current Coins */}
        <Card className="col-span-full lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="h-6 w-6 text-yellow-500" />
              Total Coins
            </CardTitle>
            <CardDescription>Your accumulated wealth</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-5xl font-bold text-primary mb-4">
              {formatNumber(currentCoins)}
            </div>
            <Progress value={progressPercentage} className="h-3" />
            <p className="text-sm text-muted-foreground mt-2">
              Earning {formatNumber(potentialEarnings)} coins since last claim
            </p>
          </CardContent>
        </Card>

        {/* Coin Rate */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-green-500" />
              Coin Rate
            </CardTitle>
            <CardDescription>Current earning rate</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-3xl font-bold">{userState.coin_rate_per_sec}</div>
              <p className="text-sm text-muted-foreground">coins per second</p>
            </div>
            {incentiveStatus && (
              <div className="pt-3 border-t space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Yesterday's incentives:</span>
                  <Badge variant="secondary">
                    {incentiveStatus.completed_count_yesterday}/5
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Tomorrow's rate:</span>
                  <span className="font-semibold text-green-600">
                    {formatCoinRate(incentiveStatus.next_day_rate)}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Daily Incentives */}
      {incentiveStatus && (
        <Card className="border-2 border-purple-500/20 bg-gradient-to-br from-purple-50/50 to-blue-50/50 dark:from-purple-950/20 dark:to-blue-950/20">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-6 w-6 text-purple-500" />
                  Daily Incentives
                </CardTitle>
                <CardDescription>
                  Complete activities to boost tomorrow's coin rate
                </CardDescription>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-purple-600">
                  {incentiveStatus.completed_count_today}/5
                </div>
                <p className="text-xs text-muted-foreground">completed</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {DAILY_INCENTIVES.map((incentive) => {
                const isCompleted = incentiveStatus.completed_today.includes(incentive.type);
                const isToggling = togglingIncentive === incentive.type;

                return (
                  <div
                    key={incentive.type}
                    className={`flex items-center space-x-3 p-3 rounded-lg border transition-all ${isCompleted
                        ? "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800"
                        : "bg-white border-gray-200 dark:bg-gray-800 dark:border-gray-700"
                      }`}
                  >
                    <Checkbox
                      id={incentive.type}
                      checked={isCompleted}
                      onCheckedChange={() => toggleIncentive(incentive.type, isCompleted)}
                      disabled={isToggling}
                      className="h-5 w-5"
                    />
                    <label
                      htmlFor={incentive.type}
                      className="flex-1 cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{incentive.icon}</span>
                        <div className="flex-1">
                          <p className="font-medium">{incentive.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {incentive.description}
                          </p>
                        </div>
                      </div>
                    </label>
                    {isCompleted && (
                      <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Progress Summary */}
            <div className="mt-6 p-4 rounded-lg bg-gradient-to-r from-purple-100 to-blue-100 dark:from-purple-900/30 dark:to-blue-900/30">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-purple-600" />
                  <span className="font-semibold">Tomorrow's Earning Rate</span>
                </div>
                <div className="text-2xl font-bold text-purple-600">
                  {formatCoinRate(incentiveStatus.next_day_rate)}
                </div>
              </div>
              <Progress
                value={(incentiveStatus.completed_count_today / 5) * 100}
                className="h-2"
              />
              <p className="text-xs text-muted-foreground mt-2">
                {incentiveStatus.completed_count_today === 5
                  ? "🎉 All incentives completed! Maximum rate unlocked for tomorrow!"
                  : `Complete ${5 - incentiveStatus.completed_count_today} more to reach maximum rate (6 coins/sec)`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Claim Section */}
      <Card className="border-2 border-primary">
        <CardContent className="pt-6">
          <div className="text-center space-y-4">
            <div>
              <p className="text-sm text-muted-foreground mb-2">
                <Clock className="inline h-4 w-4 mr-1" />
                Last claimed {formatTimeAgo(userState.last_claim_at)}
              </p>
              <div className="text-4xl font-bold text-primary mb-2">
                +{formatNumber(potentialEarnings)}
              </div>
              <p className="text-muted-foreground">coins ready to claim</p>
            </div>
            <Button
              size="lg"
              onClick={handleClaimCoins}
              disabled={claiming || potentialEarnings === 0}
              className="w-full md:w-auto px-12"
            >
              <Zap className="mr-2 h-5 w-5" />
              {claiming ? "Claiming..." : "Claim Coins"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

