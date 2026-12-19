import "./dev.css";

export default function DevelopersLayout({ children }: LayoutProps<"/app/developers">) {
  return <div className="dv-root">{children}</div>;
}
