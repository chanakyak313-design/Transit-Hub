import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function useFavorites() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const favoritesQuery = useQuery({
    queryKey: ["favorites"],
    queryFn: () => api.favorites.list(),
    enabled: isAuthenticated,
    staleTime: 15000,
  });

  const addMutation = useMutation({
    mutationFn: (stopId: string) => api.favorites.add(stopId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
      toast.success("Stop saved to favorites");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Could not save favorite");
    },
  });

  const removeMutation = useMutation({
    mutationFn: (stopId: string) => api.favorites.remove(stopId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
      toast.success("Removed from favorites");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Could not remove favorite");
    },
  });

  const favoriteIds = new Set(
    (favoritesQuery.data ?? []).map((fav) => fav.stop_id)
  );

  const toggleFavorite = (stopId: string) => {
    if (!isAuthenticated) {
      toast.info("Sign in to save favorite stops");
      return;
    }
    if (favoriteIds.has(stopId)) {
      removeMutation.mutate(stopId);
    } else {
      addMutation.mutate(stopId);
    }
  };

  return {
    favorites: favoritesQuery.data ?? [],
    isLoading: favoritesQuery.isLoading,
    isError: favoritesQuery.isError,
    refetch: favoritesQuery.refetch,
    favoriteIds,
    toggleFavorite,
    addFavorite: addMutation.mutate,
    removeFavorite: removeMutation.mutate,
    isToggling: addMutation.isPending || removeMutation.isPending,
  };
}
