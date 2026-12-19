import "./flow.css";

/** The three new batch screens share flow.css (nb-, cp-, cf- classes). */
export default function NewBatchLayout({ children }: LayoutProps<"/app/new">) {
  return children;
}
