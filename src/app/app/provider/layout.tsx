import "./provider.css";
import { ProviderSync } from "@/components/provider/shared";

export default function ProviderLayout({ children }: LayoutProps<"/app/provider">) {
  return (
    <div className="pd-root">
      <ProviderSync />
      {children}
    </div>
  );
}
