import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";

import { cn } from "@/lib/utils";
import { getAvatarUrl } from "@/lib/imageTransform";

const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn("relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full", className)}
    {...props}
  />
));
Avatar.displayName = AvatarPrimitive.Root.displayName;

interface AvatarImageProps extends React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image> {
  /** Size hint for optimization: 'sm' (40px), 'md' (128px), 'lg' (256px) */
  sizeHint?: 'sm' | 'md' | 'lg';
  /** Skip Cloudflare Image transformation */
  skipTransform?: boolean;
}

const AvatarImage = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Image>,
  AvatarImageProps
>(({ className, src, sizeHint = 'md', skipTransform = false, onError, referrerPolicy, loading, decoding, ...props }, ref) => {
  const optimizedSrc = React.useMemo(() => {
    if (!src || skipTransform) return src;
    return getAvatarUrl(src, sizeHint);
  }, [src, sizeHint, skipTransform]);
  const [currentSrc, setCurrentSrc] = React.useState(optimizedSrc);

  const failedSrcRef = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    failedSrcRef.current = undefined;
    setCurrentSrc((prev) => prev === optimizedSrc ? prev : optimizedSrc);
  }, [optimizedSrc]);

  return (
    <AvatarPrimitive.Image
      ref={ref}
      src={currentSrc}
      // media.fun.rich blocks hotlinking by Referer on some surfaces.
      referrerPolicy={referrerPolicy ?? "no-referrer"}
      loading={loading ?? "lazy"}
      decoding={decoding ?? "async"}
      onError={(event) => {
        // If the transformed image fails, retry the original avatar once
        // before Radix falls back to initials.
        if (src && currentSrc !== src && failedSrcRef.current !== currentSrc) {
          failedSrcRef.current = currentSrc;
          setCurrentSrc(src);
          return;
        }
        onError?.(event);
      }}
      className={cn("aspect-square h-full w-full object-cover", className)}
      {...props}
    />
  );
});
AvatarImage.displayName = AvatarPrimitive.Image.displayName;

const AvatarFallback = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Fallback>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    className={cn("flex h-full w-full items-center justify-center rounded-full bg-muted", className)}
    {...props}
  />
));
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName;

export { Avatar, AvatarImage, AvatarFallback };
