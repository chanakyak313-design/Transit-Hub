import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { cn } from "../../utils/cn";

interface FavoriteButtonProps {
  isFavorite: boolean;
  onToggle: () => void;
  disabled?: boolean;
  stopName?: string;
  className?: string;
}

export function FavoriteButton({
  isFavorite,
  onToggle,
  disabled = false,
  stopName,
  className,
}: FavoriteButtonProps) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      animate={isFavorite ? { scale: [1, 1.22, 1] } : { scale: 1 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      disabled={disabled}
      aria-label={
        isFavorite
          ? `Remove ${stopName ?? "stop"} from favorites`
          : `Add ${stopName ?? "stop"} to favorites`
      }
      aria-pressed={isFavorite}
      className={cn(
        "inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
        isFavorite
          ? "border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
          : "border-slate-200 bg-white/80 text-slate-500 hover:text-rose-500 dark:border-slate-700/70 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:text-rose-400",
        disabled && "cursor-not-allowed opacity-60",
        className
      )}
    >
      <Heart
        className={cn("h-5 w-5 transition-transform", isFavorite && "fill-rose-500")}
      />
    </motion.button>
  );
}
