"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Users, UserPlus, Gift, Check, X, Coins } from "lucide-react";
import type { Friend, Profile, UserState } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

type FriendWithProfile = Friend & {
  friend_profile?: Profile;
  requester_profile?: Profile;
};

export default function FriendsPage() {
  const [friends, setFriends] = useState<FriendWithProfile[]>([]);
  const [pendingRequests, setPendingRequests] = useState<FriendWithProfile[]>([]);
  const [sentRequests, setSentRequests] = useState<FriendWithProfile[]>([]);
  const [friendEmail, setFriendEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [giftDialogOpen, setGiftDialogOpen] = useState(false);
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<string | null>(null);
  const [selectedFriendName, setSelectedFriendName] = useState<string>("");
  const [goldBarQty, setGoldBarQty] = useState(1);
  const [giftMessage, setGiftMessage] = useState("");
  const [requestQty, setRequestQty] = useState(1);
  const [requestMessage, setRequestMessage] = useState("");
  const [userCoins, setUserCoins] = useState(0);
  const { toast } = useToast();
  const supabase = createClient();

  useEffect(() => {
    loadFriends();
    loadUserCoins();
  }, []);

  const loadUserCoins = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userState } = await supabase
        .from("user_state")
        .select("coins")
        .eq("user_id", user.id)
        .single();

      if (userState) {
        setUserCoins(userState.coins);
      }
    } catch (error) {
      console.error("Error loading user coins:", error);
    }
  };

  const loadFriends = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Load accepted friends (where I'm the requester)
      const { data: myFriends, error: myFriendsError } = await supabase
        .from("friends")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "accepted");

      if (myFriendsError) throw myFriendsError;

      // Load accepted friends (where I'm the addressee)
      const { data: theirFriends, error: theirFriendsError } = await supabase
        .from("friends")
        .select("*")
        .eq("friend_id", user.id)
        .eq("status", "accepted");

      if (theirFriendsError) throw theirFriendsError;

      // Get all unique friend IDs
      const friendIds = [
        ...(myFriends || []).map(f => f.friend_id),
        ...(theirFriends || []).map(f => f.user_id),
      ];

      // Load profiles for all friends
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .in("id", friendIds);

      if (profilesError) throw profilesError;

      // Create a map of profiles
      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      // Combine and format friends list
      const allFriends = [
        ...(myFriends || []).map(f => ({
          ...f,
          friend_profile: profileMap.get(f.friend_id),
        })),
        ...(theirFriends || []).map(f => ({
          ...f,
          friend_profile: profileMap.get(f.user_id),
        })),
      ];

      setFriends(allFriends);

      // Load pending requests (received)
      const { data: pending, error: pendingError } = await supabase
        .from("friends")
        .select("*")
        .eq("friend_id", user.id)
        .eq("status", "pending");

      if (pendingError) throw pendingError;

      // Load profiles for pending requests
      const requesterIds = (pending || []).map(p => p.user_id);
      const { data: requesterProfiles, error: requesterProfilesError } = await supabase
        .from("profiles")
        .select("*")
        .in("id", requesterIds);

      if (requesterProfilesError) throw requesterProfilesError;

      const requesterProfileMap = new Map(requesterProfiles?.map(p => [p.id, p]) || []);

      setPendingRequests((pending || []).map(p => ({
        ...p,
        requester_profile: requesterProfileMap.get(p.user_id),
      })));

      // Load sent requests
      const { data: sent, error: sentError } = await supabase
        .from("friends")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "pending");

      if (sentError) throw sentError;

      // Load profiles for sent requests
      const sentFriendIds = (sent || []).map(s => s.friend_id);
      const { data: sentProfiles, error: sentProfilesError } = await supabase
        .from("profiles")
        .select("*")
        .in("id", sentFriendIds);

      if (sentProfilesError) throw sentProfilesError;

      const sentProfileMap = new Map(sentProfiles?.map(p => [p.id, p]) || []);

      setSentRequests((sent || []).map(s => ({
        ...s,
        friend_profile: sentProfileMap.get(s.friend_id),
      })));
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

  const sendFriendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading("send");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Find user by email
      const { data: targetProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", friendEmail)
        .single();

      if (profileError) {
        toast({
          title: "User not found",
          description: "No user found with that ID",
          variant: "destructive",
        });
        return;
      }

      // Insert friend request
      const { error } = await supabase.from("friends").insert({
        user_id: user.id,
        friend_id: targetProfile.id,
        status: "pending",
      });

      if (error) throw error;

      toast({
        title: "Friend request sent!",
        description: "Your request has been sent successfully.",
      });

      setFriendEmail("");
      loadFriends();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setActionLoading(null);
    }
  };

  const acceptFriendRequest = async (userId: string, friendId: string) => {
    const loadingKey = `${userId}-${friendId}`;
    setActionLoading(loadingKey);
    try {
      const { error } = await supabase
        .from("friends")
        .update({ status: "accepted" })
        .eq("user_id", userId)
        .eq("friend_id", friendId);

      if (error) throw error;

      toast({
        title: "Friend request accepted!",
        description: "You are now friends.",
      });

      loadFriends();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setActionLoading(null);
    }
  };

  const sendGift = async () => {
    if (!selectedFriend) return;

    const cost = goldBarQty * 1000;
    if (userCoins < cost) {
      toast({
        title: "Not enough coins",
        description: `You need ${formatNumber(cost)} coins to send ${goldBarQty} gold bar${goldBarQty > 1 ? 's' : ''}.`,
        variant: "destructive",
      });
      return;
    }

    setActionLoading("gift");

    try {
      const { error } = await supabase.rpc("send_gold_bar", {
        p_to_user_id: selectedFriend,
        p_qty: goldBarQty,
        p_message: giftMessage.trim() || null,
      });

      if (error) throw error;

      toast({
        title: "Gold bar sent!",
        description: `You sent ${goldBarQty} gold bar${goldBarQty > 1 ? 's' : ''} to ${selectedFriendName}! (Cost: ${formatNumber(cost)} coins)`,
      });

      setGiftDialogOpen(false);
      setSelectedFriend(null);
      setSelectedFriendName("");
      setGiftMessage("");
      setGoldBarQty(1);

      // Reload coins and friends
      loadUserCoins();
      loadFriends();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setActionLoading(null);
    }
  };

  const requestGift = async () => {
    if (!selectedFriend) return;

    setActionLoading("request");

    try {
      const { error } = await supabase.rpc("create_gift_request", {
        p_to_user_id: selectedFriend,
        p_currency_type: "gold_bar",
        p_qty: requestQty,
        p_message: requestMessage.trim() || null,
      });

      if (error) throw error;

      toast({
        title: "Request sent! 📨",
        description: `You requested ${requestQty} gold bar${requestQty > 1 ? 's' : ''} from ${selectedFriendName}!`,
      });

      setRequestDialogOpen(false);
      setSelectedFriend(null);
      setSelectedFriendName("");
      setRequestMessage("");
      setRequestQty(1);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Users className="h-12 w-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Loading friends...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">Friends</h1>
        <p className="text-muted-foreground">Connect with other heroes</p>
      </div>

      <Tabs defaultValue="friends" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="friends">
            Friends ({friends.length})
          </TabsTrigger>
          <TabsTrigger value="pending">
            Requests ({pendingRequests.length})
          </TabsTrigger>
          <TabsTrigger value="add">Add Friend</TabsTrigger>
        </TabsList>

        <TabsContent value="friends" className="space-y-4">
          {friends.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center">
                <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No friends yet. Start adding some!</p>
              </CardContent>
            </Card>
          ) : (
            friends.map((friend) => (
              <Card key={`${friend.user_id}-${friend.friend_id}`}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold">
                          {friend.friend_profile?.display_name || "Unknown"}
                        </p>
                        <Badge variant="secondary">Friend</Badge>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {/* Request Gift Dialog */}
                      <Dialog open={requestDialogOpen && selectedFriend === (friend.friend_profile?.id || friend.requester_profile?.id)} onOpenChange={(open) => {
                        setRequestDialogOpen(open);
                        if (!open) {
                          setSelectedFriend(null);
                          setSelectedFriendName("");
                          setRequestMessage("");
                          setRequestQty(1);
                        }
                      }}>
                        <DialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedFriend(friend.friend_profile?.id || friend.requester_profile?.id || null);
                              setSelectedFriendName(friend.friend_profile?.display_name || friend.requester_profile?.display_name || "");
                            }}
                          >
                            <Gift className="mr-2 h-4 w-4" />
                            Request Gift
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Request Gift 📨</DialogTitle>
                            <DialogDescription>
                              Request gold bars from {friend.friend_profile?.display_name || friend.requester_profile?.display_name}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label htmlFor="requestQty">Number of Gold Bars</Label>
                              <Input
                                id="requestQty"
                                type="number"
                                min="1"
                                value={requestQty}
                                onChange={(e) => setRequestQty(Math.max(1, parseInt(e.target.value) || 1))}
                              />
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor="requestMessage">Message (Optional)</Label>
                              <Textarea
                                id="requestMessage"
                                placeholder="Explain why you need this gift..."
                                value={requestMessage}
                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRequestMessage(e.target.value.slice(0, 500))}
                                maxLength={500}
                                rows={3}
                                className="resize-none"
                              />
                              <p className="text-xs text-muted-foreground text-right">
                                {requestMessage.length}/500 characters
                              </p>
                            </div>
                          </div>
                          <DialogFooter>
                            <Button
                              onClick={requestGift}
                              disabled={actionLoading === "request"}
                            >
                              {actionLoading === "request" ? "Sending..." : `Request ${requestQty} Gold Bar${requestQty > 1 ? 's' : ''}`}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>

                      {/* Send Gift Dialog */}
                      <Dialog open={giftDialogOpen && selectedFriend === (friend.friend_profile?.id || friend.requester_profile?.id)} onOpenChange={(open) => {
                        setGiftDialogOpen(open);
                        if (!open) {
                          setSelectedFriend(null);
                          setSelectedFriendName("");
                        }
                      }}>
                        <DialogTrigger asChild>
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedFriend(friend.friend_profile?.id || friend.requester_profile?.id || null);
                              setSelectedFriendName(friend.friend_profile?.display_name || friend.requester_profile?.display_name || "");
                            }}
                          >
                            <Gift className="mr-2 h-4 w-4" />
                            Send Gift
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Send Gold Bar 💎</DialogTitle>
                            <DialogDescription>
                              Send gold bars to {friend.friend_profile?.display_name || friend.requester_profile?.display_name}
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
                              <Label htmlFor="goldBarQty">Number of Gold Bars (1000 coins each)</Label>
                              <Input
                                id="goldBarQty"
                                type="number"
                                min="1"
                                max={Math.floor(userCoins / 1000)}
                                value={goldBarQty}
                                onChange={(e) => setGoldBarQty(Math.max(1, parseInt(e.target.value) || 1))}
                              />
                              <p className="text-sm text-muted-foreground">
                                Cost: {formatNumber(goldBarQty * 1000)} coins
                              </p>
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor="giftMessage">Personal Message (Optional)</Label>
                              <Textarea
                                id="giftMessage"
                                placeholder="Add a personal note to your gift..."
                                value={giftMessage}
                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setGiftMessage(e.target.value.slice(0, 500))}
                                maxLength={500}
                                rows={3}
                                className="resize-none"
                              />
                              <p className="text-xs text-muted-foreground text-right">
                                {giftMessage.length}/500 characters
                              </p>
                            </div>
                          </div>
                          <DialogFooter>
                            <Button
                              onClick={sendGift}
                              disabled={actionLoading === "gift" || userCoins < goldBarQty * 1000}
                            >
                              {actionLoading === "gift" ? "Sending..." : `Send ${goldBarQty} Gold Bar${goldBarQty > 1 ? 's' : ''}`}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="pending" className="space-y-4">
          {pendingRequests.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center">
                <UserPlus className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No pending requests</p>
              </CardContent>
            </Card>
          ) : (
            pendingRequests.map((request) => (
              <Card key={`${request.user_id}-${request.friend_id}`}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold">
                          {request.requester_profile?.display_name || "Unknown"}
                        </p>
                        <Badge>Pending</Badge>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        size="sm"
                        onClick={() => acceptFriendRequest(request.user_id, request.friend_id)}
                        disabled={actionLoading === `${request.user_id}-${request.friend_id}`}
                      >
                        <Check className="mr-2 h-4 w-4" />
                        Accept
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}

          {sentRequests.length > 0 && (
            <>
              <h3 className="text-lg font-semibold mt-6">Sent Requests</h3>
              {sentRequests.map((request) => (
                <Card key={`${request.user_id}-${request.friend_id}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                          <Users className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                          <p className="font-semibold">
                            {request.friend_profile?.display_name || "Unknown"}
                          </p>
                          <Badge variant="outline">Waiting</Badge>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </>
          )}
        </TabsContent>

        <TabsContent value="add">
          <Card>
            <CardHeader>
              <CardTitle>Add a Friend</CardTitle>
              <CardDescription>Enter your friend&apos;s user ID to send a request</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={sendFriendRequest} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="friendId">Friend User ID</Label>
                  <Input
                    id="friendId"
                    placeholder="Enter user ID"
                    value={friendEmail}
                    onChange={(e) => setFriendEmail(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Ask your friend for their user ID from their profile
                  </p>
                </div>
                <Button type="submit" disabled={actionLoading === "send"}>
                  <UserPlus className="mr-2 h-4 w-4" />
                  {actionLoading === "send" ? "Sending..." : "Send Request"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

