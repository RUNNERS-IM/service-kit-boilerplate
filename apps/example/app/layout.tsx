import "@runners/flow/style.css";
import "./example.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body>{children}</body></html>;
}
