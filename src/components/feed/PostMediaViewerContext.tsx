import { createContext, useContext, type ReactNode } from 'react';

/** Post-owned details keep reactions/comments attached to the same post across an album. */
export const PostMediaViewerContext = createContext<{
  renderDetails: (close: () => void) => ReactNode;
  onOpenChange: (open: boolean) => void;
} | null>(null);
export const usePostMediaViewer = () => useContext(PostMediaViewerContext);
