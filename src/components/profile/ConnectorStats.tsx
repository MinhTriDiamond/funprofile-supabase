import { useState } from "react";
import { Link } from "react-router-dom";
import { prefetchUsersIConnect, useProfileConnectorStats } from "@/hooks/useConnector";
import { ChooseConnectorDialog } from "@/components/profile/ChooseConnectorDialog";

interface ConnectorStatsProps {
  userId: string;
  username?: string | null;
  isOwnProfile?: boolean;
}

/**
 * Connector & Connections statistics shown next to the name/@username on
 * every profile (Ái Vân, 2026-12-28):
 *   Connector: @username | Connections: N
 * The Connector @username opens that Connector's profile; the Connections
 * number opens the list of users this profile owner officially connected
 * (/:username/connections), where each @username links to that profile.
 * Data comes from the existing Connector system (connector_links with
 * status "confirmed") — no scoring or eligibility rules change here.
 */
export const ConnectorStats = ({ userId, username, isOwnProfile }: ConnectorStatsProps) => {
  const [chooseOpen, setChooseOpen] = useState(false);
  const { data, isLoading, isError } = useProfileConnectorStats(userId);
  const warmList = () => prefetchUsersIConnect(userId);

  if (isError) return null;

  const connectorUsername = data?.connectorProfile?.username ?? null;
  const connectionsCount = data?.connectionsCount ?? 0;
  const connectionsHref = username ? `/${username}/connections` : "/connector/given";

  return (
    <div
      data-connector-stats
      aria-busy={isLoading || undefined}
      className="mt-1 flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-green-700"
    >
      <span className="inline-flex min-w-0 max-w-full flex-wrap items-baseline gap-x-1">
        <span className="shrink-0">Connector:</span>
        {isLoading ? (
          <span className="text-muted-foreground">…</span>
        ) : connectorUsername ? (
          <Link
            to={`/${connectorUsername}`}
            className="min-w-0 break-all font-bold text-green-600 hover:text-primary hover:underline touch-manipulation"
          >
            @{connectorUsername}
          </Link>
        ) : (
          <span className="text-muted-foreground">Chưa có Connector</span>
        )}
        {!isLoading && !connectorUsername && isOwnProfile && (
          <button
            type="button"
            onClick={() => setChooseOpen(true)}
            className="font-bold text-green-600 hover:text-primary hover:underline touch-manipulation"
          >
            Chọn Connector
          </button>
        )}
      </span>
      <span aria-hidden="true" className="shrink-0 text-muted-foreground">|</span>
      <span className="inline-flex shrink-0 items-baseline gap-x-1">
        <span>Connections:</span>
        {isLoading ? (
          <span className="text-muted-foreground">…</span>
        ) : (
          <Link
            to={connectionsHref}
            className="font-bold text-green-600 hover:text-primary hover:underline touch-manipulation"
            aria-label={`Connections: ${connectionsCount}`}
            onMouseEnter={warmList}
            onTouchStart={warmList}
            onFocus={warmList}
          >
            {connectionsCount}
          </Link>
        )}
      </span>
      {isOwnProfile && (
        <ChooseConnectorDialog
          open={chooseOpen}
          onOpenChange={setChooseOpen}
          myUserId={userId}
        />
      )}
    </div>
  );
};
