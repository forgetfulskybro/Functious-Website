import { normalizePlatform } from "@/lib/platform";
import MetricsClient from "./MetricsClient";

export default async function MetricsPage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string }>;
}) {
  const { platform } = await searchParams;
  const resolved = normalizePlatform(platform) ?? "fluxer";

  return <MetricsClient platform={resolved} />;
}
