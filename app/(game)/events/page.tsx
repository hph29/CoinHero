"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Inbox,
  Send,
  ShoppingCart,
  Ticket,
  Gift,
  Calendar,
  Check,
  X,
  Coins,
  Diamond
} from "lucide-react";
import type {
  GiftTransactionWithProfiles,
  CouponTransaction,
  GiftRequestWithProfile,
  Profile,
  Inventory
} from "@/lib/types";
import { formatNumber } from "@/lib/utils";

type GiftTransactionWithProfile = {
  id: string;
  from_user_id: string;
  to_user_id: string;
  gift_id: string;
  qty: number;
  message: string | null;
  created_at: string;
  from_profile?: Profile;
  to_profile?: Profile;
};

export default function EventsPage() {
  const [receivedGifts, setReceivedGifts] = useState<GiftTransactionWithProfile[]>([]);
  const [sentGifts, setSentGifts] = useState<GiftTransactionWithProfile[]>([]);
  const [couponTransactions, setCouponTransactions] = useState<CouponTransaction[]>([]);
  const [giftRequests, setGiftRequests] = useState<GiftRequestWithProfile[]>([]);
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingRequest, setProcessingRequest] = useState<string | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const { toast } = useToast();
  const supabase = createClient();

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Load received gifts
      const { data: received, error: receivedError } = await supabase
        .from("gift_transactions")
        .select("*")
        .eq("to_user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (receivedError) throw receivedError;

      // Load sent gifts
      const { data: sent, error: sentError } = await supabase
        .from("gift_transactions")
        .select("*")
        .eq("from_user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (sentError) throw sentError;

      // Get all unique user IDs from transactions
      const fromUserIds = (received || []).map(g => g.from_user_id);
      const toUserIds = (sent || []).map(g => g.to_user_id);
      const allUserIds = [...new Set([...fromUserIds, ...toUserIds])];

      // Load profiles for all users involved in transactions
      if (allUserIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from("profiles")
          .select("*")
          .in("id", allUserIds);

        if (profilesError) throw profilesError;

        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

        setReceivedGifts((received || []).map(g => ({
          ...g,
          from_profile: profileMap.get(g.from_user_id),
        })));

        setSentGifts((sent || []).map(g => ({
          ...g,
          to_profile: profileMap.get(g.to_user_id),
        })));
      } else {
        setReceivedGifts(received || []);
        setSentGifts(sent || []);
      }

      // Load coupon transactions
      const { data: couponTxns, error: couponError } = await supabase
        .from("coupon_transactions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (couponError) throw couponError;
      setCouponTransactions(couponTxns || []);

      // Load inventory to check if user can accept requests
      const { data: inventoryData, error: inventoryError } = await supabase
        .from("inventory")
        .select("*")
        .eq("user_id", user.id);

      if (inventoryError) throw inventoryError;
      setInventory(inventoryData || []);

      // Load gift requests (received)
      const { data: requests, error: requestsError } = await supabase
        .from("gift_requests")
        .select("*")
        .eq("to_user_id", user.id)
        .order("created_at", { ascending: false });

      if (requestsError) throw requestsError;

      // Load profiles for requesters
      const requesterIds = (requests || []).map(r => r.from_user_id);
      if (requesterIds.length > 0) {
        const { data: requesterProfiles, error: requesterProfilesError } = await supabase
          .from("profiles")
          .select("*")
          .in("id", requesterIds);

        if (requesterProfilesError) throw requesterProfilesError;

        const requesterProfileMap = new Map(requesterProfiles?.map(p => [p.id, p]) || []);

        setGiftRequests((requests || []).map(r => ({
          ...r,
          from_profile: requesterProfileMap.get(r.from_user_id),
        })));
      } else {
        setGiftRequests(requests || []);
      }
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

  const getGiftIcon = (giftId: string) => {
    if (giftId === "gold_bar") return <Diamond className="h-5 w-5 text-yellow-500" />;
    if (giftId.endsWith("_coupon")) return <Ticket className="h-5 w-5 text-purple-500" />;
    return <Gift className="h-5 w-5" />;
  };

  const getGiftName = (giftId: string) => {
    if (giftId === "gold_bar") return "Gold Bar";
    if (giftId === "dining_outside_coupon") return "Dining Outside Coupon";
    return giftId.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
  };

  const hasEnoughCurrency = (currencyType: string, requiredQty: number) => {
    const item = inventory.find(i => i.gift_id === currencyType);
    return item && item.qty >= requiredQty;
  };

  const acceptRequest = async (requestId: string) => {
    setProcessingRequest(requestId);

    try {
      const { error } = await supabase.rpc("accept_gift_request", {
        p_request_id: requestId,
      });

      if (error) throw error;

      toast({
        title: "Request accepted! ✅",
        description: "You've successfully sent the requested gift!",
      });

      await loadEvents();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessingRequest(null);
    }
  };

  const rejectRequest = async () => {
    if (!selectedRequest) return;

    setProcessingRequest(selectedRequest);

    try {
      const { error } = await supabase.rpc("reject_gift_request", {
        p_request_id: selectedRequest,
        p_rejection_reason: rejectionReason.trim() || null,
      });

      if (error) throw error;

      toast({
        title: "Request rejected",
        description: "The gift request has been declined.",
      });

      setRejectDialogOpen(false);
      setSelectedRequest(null);
      setRejectionReason("");
      await loadEvents();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessingRequest(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Calendar className="h-12 w-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Loading events...</p>
        </div>
      </div>
    );
  }

  const pendingRequests = giftRequests.filter(r => r.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">Events</h1>
        <p className="text-muted-foreground">Your gift requests, transactions, and activity</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Gift Requests */}
        {pendingRequests.length > 0 && (
          <Card className="col-span-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-orange-500" />
                Gift Requests
                <Badge variant="default">{pendingRequests.length}</Badge>
              </CardTitle>
              <CardDescription>Incoming gift requests from friends</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {pendingRequests.map((request) => (
                  <div
                    key={request.id}
                    className="flex items-start justify-between p-4 rounded-lg border bg-card"
                  >
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Gift className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-semibold">
                            {request.from_profile?.display_name || "Unknown"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Requesting {request.qty} {getGiftName(request.currency_type)}
                            {request.qty > 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      {request.message && (
                        <div className="ml-12 p-3 rounded-md bg-muted/50 border-l-2 border-primary">
                          <p className="text-sm italic">&quot;{request.message}&quot;</p>
                        </div>
                      )}
                      <p className="ml-12 text-xs text-muted-foreground">
                        {new Date(request.created_at).toLocaleDateString()} at{" "}
                        {new Date(request.created_at).toLocaleTimeString()}
                      </p>
                    </div>
                    <div className="flex gap-2 ml-4">
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => acceptRequest(request.id)}
                        disabled={
                          processingRequest === request.id ||
                          !hasEnoughCurrency(request.currency_type, request.qty)
                        }
                        title={
                          !hasEnoughCurrency(request.currency_type, request.qty)
                            ? `You need ${request.qty} ${getGiftName(request.currency_type)}${request.qty > 1 ? 's' : ''} to accept this request`
                            : ''
                        }
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedRequest(request.id);
                          setRejectDialogOpen(true);
                        }}
                        disabled={processingRequest === request.id}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Received Gifts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Inbox className="h-5 w-5 text-green-500" />
              Received Gifts
            </CardTitle>
            <CardDescription>Recent gifts from friends</CardDescription>
          </CardHeader>
          <CardContent>
            {receivedGifts.length === 0 ? (
              <div className="text-center py-8">
                <Inbox className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No gifts received yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {receivedGifts.map((gift) => (
                  <div
                    key={gift.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center space-x-3">
                      {getGiftIcon(gift.gift_id)}
                      <div>
                        <p className="font-semibold">
                          {gift.qty}x {getGiftName(gift.gift_id)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          From {gift.from_profile?.display_name || "Unknown"}
                        </p>
                        {gift.message && (
                          <div className="mt-2 p-2 rounded-md bg-background border-l-2 border-green-500">
                            <p className="text-sm italic">&quot;{gift.message}&quot;</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {new Date(gift.created_at).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sent Gifts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-blue-500" />
              Sent Gifts
            </CardTitle>
            <CardDescription>Gifts you&apos;ve sent to friends</CardDescription>
          </CardHeader>
          <CardContent>
            {sentGifts.length === 0 ? (
              <div className="text-center py-8">
                <Send className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No gifts sent yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {sentGifts.map((gift) => (
                  <div
                    key={gift.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center space-x-3">
                      {getGiftIcon(gift.gift_id)}
                      <div>
                        <p className="font-semibold">
                          {gift.qty}x {getGiftName(gift.gift_id)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          To {gift.to_profile?.display_name || "Unknown"}
                        </p>
                        {gift.message && (
                          <div className="mt-2 p-2 rounded-md bg-background border-l-2 border-blue-500">
                            <p className="text-sm italic">&quot;{gift.message}&quot;</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {new Date(gift.created_at).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Coupon Activity */}
        <Card className="col-span-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-purple-500" />
              Coupon Activity
            </CardTitle>
            <CardDescription>Your coupon purchases and redemptions</CardDescription>
          </CardHeader>
          <CardContent>
            {couponTransactions.length === 0 ? (
              <div className="text-center py-8">
                <Ticket className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No coupon activity yet</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Purchase rewards from the Store to get started
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {couponTransactions.map((txn) => (
                  <div
                    key={txn.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center space-x-3">
                      <Ticket className="h-5 w-5 text-purple-500" />
                      <div>
                        <p className="font-semibold">{getGiftName(txn.coupon_id)}</p>
                        <p className="text-sm text-muted-foreground">
                          {txn.transaction_type === "purchase" ? "Purchased" : "Redeemed"}
                          {txn.gold_bars_spent && ` for ${txn.gold_bars_spent} gold bars`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge variant={txn.transaction_type === "purchase" ? "secondary" : "default"}>
                        {txn.transaction_type}
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(txn.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Gift Request</DialogTitle>
            <DialogDescription>
              You can optionally provide a reason for rejecting this request.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rejectionReason">Reason (Optional)</Label>
              <Textarea
                id="rejectionReason"
                placeholder="Let them know why you can't fulfill this request..."
                value={rejectionReason}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                  setRejectionReason(e.target.value.slice(0, 500))
                }
                maxLength={500}
                rows={3}
                className="resize-none"
              />
              <p className="text-xs text-muted-foreground text-right">
                {rejectionReason.length}/500 characters
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false);
                setSelectedRequest(null);
                setRejectionReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={rejectRequest}
              disabled={processingRequest === selectedRequest}
            >
              {processingRequest === selectedRequest ? "Rejecting..." : "Reject Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
