"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Coins, Users, Package, ShoppingBag, Calendar, Diamond, Home, LogOut, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export function GameShell({ children }: { children: React.ReactNode }) {
  const [coins, setCoins] = useState<number>(0);
  const [goldBars, setGoldBars] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  useEffect(() => {
    loadCurrencies();

    // Set up real-time subscription for currency updates
    const channel = supabase
      .channel("currency-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "user_state",
        },
        () => {
          loadCurrencies();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "inventory",
        },
        () => {
          loadCurrencies();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadCurrencies = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Load coins from user_state
      const { data: userState } = await supabase
        .from("user_state")
        .select("coins")
        .eq("user_id", user.id)
        .single();

      setCoins(userState?.coins || 0);

      // Load gold bars from inventory
      const { data: inventory } = await supabase
        .from("inventory")
        .select("qty")
        .eq("user_id", user.id)
        .eq("gift_id", "gold_bar")
        .single();

      setGoldBars(inventory?.qty || 0);
    } catch (error) {
      console.error("Error loading currencies:", error);
    } finally {
      setLoading(false);
    }
  };

  const navItems = [
    { href: "/", icon: Home, label: "Dashboard" },
    { href: "/friends", icon: Users, label: "Friends" },
    { href: "/store", icon: ShoppingBag, label: "Store" },
    { href: "/inventory", icon: Package, label: "Inventory" },
    { href: "/events", icon: Calendar, label: "Events" },
  ];

  const isActive = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname.startsWith(href);
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      router.push("/login");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to sign out",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 pb-20">
      {/* Currency Display Bar */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              {/* Coins */}
              <div className="flex items-center gap-2 bg-yellow-500/10 px-3 py-1.5 rounded-full border border-yellow-500/20">
                <Coins className="h-5 w-5 text-yellow-600 dark:text-yellow-500" />
                <span className="font-semibold text-sm">
                  {loading ? "..." : coins.toLocaleString()}
                </span>
              </div>

              {/* Gold Bars */}
              <div className="flex items-center gap-2 bg-orange-500/10 px-3 py-1.5 rounded-full border border-orange-500/20">
                <Diamond className="h-5 w-5 text-orange-600 dark:text-orange-500" />
                <span className="font-semibold text-sm">
                  {loading ? "..." : goldBars.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Logo and Settings */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2">
                <Coins className="h-6 w-6 text-primary" />
                <span className="text-lg font-bold">CoinHero</span>
              </div>

              {/* Settings Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9">
                    <Settings className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleSignOut}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 z-50">
        <div className="max-w-7xl mx-auto px-2">
          <div className="flex items-center justify-around">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);

              return (
                <Link key={item.href} href={item.href} className="flex-1">
                  <Button
                    variant="ghost"
                    className={cn(
                      "w-full h-16 flex flex-col items-center justify-center gap-1 rounded-none",
                      active && "text-primary bg-primary/5"
                    )}
                  >
                    <Icon className={cn("h-5 w-5", active && "text-primary")} />
                    <span className="text-xs">{item.label}</span>
                  </Button>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}

